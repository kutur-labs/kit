import type { GeometryOptions, Label } from "../geometry.ts";
import type { Report } from "./group.ts";

import * as Predicate from "effect/Predicate";

import { ancestry, colorReader, located, scrollport, selectorOf } from "./dom.ts";
import { type Box, meet, viewportBox } from "./pixels.ts";

const area = (box: Box) => box.right > box.left && box.bottom > box.top;

// A display:contents wrapper owns the ink style but has no hit-test box.
const boxOwner = (node: Element) =>
  ancestry(node).find((part) => getComputedStyle(part).display !== "contents") ?? node;

// A clip path can hide a nonempty layout box. Let the browser resolve the
// shape. Include elements behind overlays and labels that ignore the pointer.
const reachesPath = (source: Element, box: Box, full: boolean) => {
  const node = boxOwner(source);
  const view = meet(box, viewportBox());

  if (!area(view)) return true;

  const sheet = new CSSStyleSheet();

  if (getComputedStyle(node).pointerEvents === "none") {
    sheet.replaceSync(selectorOf(node) + "{pointer-events:auto!important}");
    document.adoptedStyleSheets.push(sheet);
  }

  try {
    const samples = full ? [0.5, 0.06, 0.94] : [0.5, 0.1, 0.9, 0.25, 0.75];

    const test = full ? "every" : "some";

    return samples[test]((x) =>
      samples[test]((y) =>
        document
          .elementsFromPoint(
            view.left + (view.right - view.left) * x,
            view.top + (view.bottom - view.top) * y,
          )
          .includes(node),
      ),
    );
  } finally {
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((entry) => entry !== sheet);
  }
};

const clipped = (shown: Box, box: Box) =>
  Math.max(
    shown.left - box.left,
    box.right - shown.right,
    shown.top - box.top,
    box.bottom - shown.bottom,
  ) > 0.5;

const clips = (value: string) => ["hidden", "clip", "scroll", "auto"].includes(value);

// A Range covers the original characters even when an ellipsis replaces them.
// Reserve the ellipsis on the last painted line of a clamped block.
const ellipsis = (node: Element, css: CSSStyleDeclaration, box: Box, bounds: Box) => {
  const horizontal = css.textOverflow === "ellipsis" && node.scrollWidth > node.clientWidth;

  const clamped =
    Number(css.getPropertyValue("-webkit-line-clamp")) > 0 && node.scrollHeight > node.clientHeight;

  const line = parseFloat(css.lineHeight) || parseFloat(css.fontSize) * 1.2;

  if (!horizontal && !(clamped && box.bottom > bounds.bottom - line)) return bounds;
  const ctx = document.createElement("canvas").getContext("2d");

  if (!ctx) return bounds;
  ctx.font = css.font || css.fontSize + " " + css.fontFamily;
  const width = ctx.measureText("…").width;

  return css.direction === "rtl"
    ? { ...bounds, left: bounds.left + parseFloat(css.paddingLeft) + width }
    : { ...bounds, right: bounds.right - parseFloat(css.paddingRight) - width };
};

const clipBox = (ancestor: Element, css: CSSStyleDeclaration, box: Box, full: boolean) => {
  if (ancestor === document.documentElement || css.display === "inline") return box;
  const paint = /\b(paint|strict|content)\b/.test(css.contain);
  const x = paint || clips(css.overflowX);
  const y = paint || clips(css.overflowY);

  if (!x && !y) return box;
  const bounds = scrollport(ancestor, undefined);
  const edge = full ? ellipsis(ancestor, css, box, bounds) : bounds;

  return meet(box, {
    left: x ? edge.left : box.left,
    right: x ? edge.right : box.right,
    top: y ? edge.top : box.top,
    bottom: y ? edge.bottom : box.bottom,
  });
};

export const visiblePanelBox = (node: Element, box: Box, full = false) => {
  if (box.right + scrollX <= 0 || box.bottom + scrollY <= 0) return false;
  let shown = box;
  let path = false;
  const block = full ? blockOf(node) : undefined;

  for (const ancestor of ancestry(node)) {
    const css = getComputedStyle(ancestor);

    if (css.clipPath !== "none") path = true;
    shown = clipBox(ancestor, css, shown, ancestor === block);
  }

  if (full && clipped(shown, box)) return false;

  return area(shown) && (!path || reachesPath(node, shown, full));
};

export const panelVisible = (node: Element) =>
  node.checkVisibility({ visibilityProperty: true, opacityProperty: true }) &&
  !node.closest("[inert],[aria-hidden=true]");

// Direction controls and optional break points have no glyph of their own.
const normalize = (text: string) =>
  text
    .replaceAll(/[\u00ad\u200b\u2060\p{Bidi_Control}]/gu, "")
    .replaceAll(/\s+/g, " ")
    .trim();

const textVisible = (node: Element): boolean =>
  getComputedStyle(node).display === "contents"
    ? getComputedStyle(node).visibility === "visible" &&
      !!node.parentElement &&
      textVisible(node.parentElement)
    : panelVisible(node);

export const helper = (node: Element) =>
  ancestry(node).some((ancestor) => {
    const box = ancestor.getBoundingClientRect();
    const css = getComputedStyle(ancestor);

    if (css.position === "absolute" && box.right + scrollX <= 0 && parseFloat(css.left) < 0)
      return true;

    return (
      (box.width <= ancestor.currentCSSZoom || box.height <= ancestor.currentCSSZoom) &&
      (css.overflow !== "visible" ||
        css.clipPath !== "none" ||
        css.getPropertyValue("clip") !== "auto")
    );
  });

export interface TextBox extends Box {
  readonly node: Element;
}

const textNodes = (root: Element) => {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  const nodes: (Text | HTMLBRElement)[] = [];

  for (let part = walker.nextNode(); part; part = walker.nextNode()) {
    if (
      (part instanceof Text ||
        (part instanceof HTMLBRElement && getComputedStyle(part).display !== "none")) &&
      !part.parentElement?.closest("svg,script,style,[aria-hidden=true],[inert]")
    )
      nodes.push(part);
  }

  return nodes;
};

const hasInk = (node: Element) => {
  const css = getComputedStyle(node);
  const fill = css.getPropertyValue("-webkit-text-fill-color") || css.color;
  const read = colorReader();

  if (!read) throw new Error("Cannot read text colors");

  if (parseFloat(css.fontSize) <= 0) return false;

  if (read(fill)[3] > 0) return true;

  return ancestry(node).some((part) => {
    const style = getComputedStyle(part);

    return (
      style.backgroundClip === "text" &&
      (style.backgroundImage !== "none" || read(style.backgroundColor)[3] > 0)
    );
  });
};

const blockOf = (node: Element) =>
  ancestry(node).find((part) => !["inline", "contents"].includes(getComputedStyle(part).display));

// Retain source offsets through whitespace folding. A range over the entire
// text node would let one visible line stand in for every clipped line.
const runs = (root: Element) => {
  const parts: { source: Text; node: Element; offset: number; start: number; end: number }[] = [];
  let text = "";
  let previous: Element | undefined;

  for (const source of textNodes(root)) {
    const node = source.parentElement;

    if (!node || !textVisible(node) || helper(node)) continue;

    if (source instanceof HTMLBRElement) {
      text = text.trimEnd() + " ";
      continue;
    }

    const block = blockOf(node);

    if (previous && previous !== block) text = text.trimEnd() + " ";
    previous = block;

    for (const token of source.data.matchAll(/\s+|[^\s\u00ad\u200b\u2060\p{Bidi_Control}]+/gu)) {
      if (!token[0].trim()) {
        text = text.trimEnd() + " ";
        continue;
      }

      const start = text.length;
      text += token[0];
      parts.push({ source, node, offset: token.index, start, end: text.length });
    }
  }

  return { parts, text };
};

const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });

// Font metrics can extend beyond a one-em line box even for fully visible ink.
// Check each grapheme separately so a covered suffix cannot borrow visible pixels.
const textRects = (node: Element, source: Text, first: number, last: number) => {
  const size = parseFloat(getComputedStyle(node).fontSize);
  const boxes: TextBox[] = [];
  const range = document.createRange();

  for (const { index, segment } of segmenter.segment(source.data.slice(first, last))) {
    range.setStart(source, first + index);
    range.setEnd(source, first + index + segment.length);
    const rects = [...range.getClientRects()].filter(area);

    if (!rects.length) return [];

    for (const rect of rects) {
      const inset = Math.max(0, (rect.height - size) / 2);

      const box = {
        node,
        left: rect.left,
        right: rect.right,
        top: rect.top + inset,
        bottom: rect.bottom - inset,
      };

      if (!visiblePanelBox(node, box, true)) return [];
      boxes.push(box);
    }
  }

  return boxes;
};

// Hit testing normally omits pointer-transparent overlays. Include them only
// during this synchronous probe. A clear hit area alone does not hide text.
const uncovered = (boxes: readonly TextBox[]) => {
  const read = colorReader();

  if (!read) throw new Error("Cannot read overlay colors");

  const opaque = (node: Element) => {
    const css = getComputedStyle(node);

    return (
      read(css.backgroundColor)[3] === 1 &&
      css.backgroundClip !== "text" &&
      ancestry(node).every((parent) => {
        const style = getComputedStyle(parent);

        return (
          style.opacity === "1" &&
          style.filter === "none" &&
          style.mixBlendMode === "normal" &&
          style.maskImage === "none"
        );
      })
    );
  };

  const exposed = (box: TextBox) => {
    const view = meet(box, viewportBox());

    if (!area(view)) return true;

    const stack = document.elementsFromPoint(
      (view.left + view.right) / 2,
      (view.top + view.bottom) / 2,
    );

    const owner = boxOwner(box.node);
    const index = stack.indexOf(owner);

    return (
      index < 0 ||
      !stack.slice(0, index).some((part) => {
        // Negative layers inside the control paint behind its own inline text.
        if (owner.contains(part) && parseFloat(getComputedStyle(part).zIndex) < 0) return false;

        return opaque(part);
      })
    );
  };

  const sheet = new CSSStyleSheet();
  sheet.replaceSync("*{pointer-events:auto!important}");
  document.adoptedStyleSheets.push(sheet);

  try {
    return boxes.every(exposed);
  } finally {
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((entry) => entry !== sheet);
  }
};

export const fragmentBoxes = (root: Element, expected?: string, bounds = false) => {
  const { parts, text } = runs(root);
  const needle = normalize(expected ?? text);

  if (!needle) return [];

  const match = (from: number) => {
    const boxes: TextBox[] = [];

    for (const { source, node, offset, start, end } of parts) {
      const first = Math.max(start, from);
      const last = Math.min(end, from + needle.length);

      if (first >= last) continue;

      if (!hasInk(node)) return [];
      const rects = textRects(node, source, offset + first - start, offset + last - start);

      if (!rects.length) return [];
      boxes.push(...rects);
    }

    return boxes;
  };

  for (let from = text.indexOf(needle); from >= 0; from = text.indexOf(needle, from + 1)) {
    const boxes = match(from);

    if (boxes.length && (!bounds || uncovered(boxes))) return boxes;
  }

  return [];
};

export const labelOf = (options: GeometryOptions, index: number) =>
  Predicate.isString(options.labels) ? options.labels : options.labels?.[index];

const explicitName = (node: Element) => {
  const ids = node.getAttribute("aria-labelledby")?.trim();

  return normalize(
    ids
      ? ids
          .split(/\s+/)
          .map((id) => document.getElementById(id)?.textContent ?? "")
          .join(" ")
      : (node.getAttribute("aria-label") ?? ""),
  );
};

export const graphics = (item: Element) =>
  [...item.querySelectorAll("svg,img,canvas,[role=img],i:empty")].filter(
    (node) =>
      node.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
      visiblePanelBox(node, node.getBoundingClientRect()),
  );

export const labelKind = (label: Label | undefined) =>
  Predicate.isString(label) ? label : label?.kind;

const screenText = (nodes: readonly Text[]) =>
  normalize(
    nodes
      .flatMap((part) =>
        part.parentElement &&
        helper(part.parentElement) &&
        part.parentElement.checkVisibility({ visibilityProperty: true })
          ? [part.data]
          : [],
      )
      .join(""),
  );

const matchesLabel = (
  item: Element,
  label: Label | undefined,
  nodes: readonly Text[],
  all: readonly Text[],
  bounds: boolean,
) => {
  const kind = labelKind(label);
  const expected = Predicate.isString(label) ? undefined : label?.text;
  const matches = (value: string) => value !== "" && (!expected || normalize(expected) === value);

  if (!panelVisible(item)) return false;

  if (kind === "text" || !kind) {
    if (
      nodes.some(
        (part) =>
          part.parentElement &&
          !textVisible(part.parentElement) &&
          !ancestry(part.parentElement).some((el) => getComputedStyle(el).display === "none"),
      )
    )
      return false;

    return matches(normalize(runs(item).text)) && fragmentBoxes(item, undefined, bounds).length > 0;
  }

  if (
    nodes.some(
      (part) => part.parentElement && textVisible(part.parentElement) && hasInk(part.parentElement),
    )
  )
    return false;
  const hidden = screenText(all);
  const name = explicitName(item);

  if (kind === "icon") {
    const accessible =
      name || hidden || normalize(item.querySelector("img[alt]")?.getAttribute("alt") ?? "");

    return graphics(item).length > 0 && matches(accessible);
  }

  return matches(hidden) && (!name || name === hidden);
};

export const checkLabel = (
  item: Element,
  label: Label | undefined,
  report: Report,
  bounds: boolean,
) => {
  const all = textNodes(item).filter((part) => part instanceof Text);

  const nodes = all.filter(
    (part) => part.data.trim() && part.parentElement && !helper(part.parentElement),
  );

  if (!label && !nodes.length) return false;
  const expected = Predicate.isString(label) ? undefined : label?.text;
  report(
    "LabelVisibility",
    located(item),
    (labelKind(label) ?? "text") + " label" + (expected ? " " + JSON.stringify(expected) : ""),
    1,
    Number(matchesLabel(item, label, nodes, all, bounds)),
  );

  return true;
};
