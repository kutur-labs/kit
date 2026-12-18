import type { GeometryFinding, GeometryOptions, StabilityOptions } from "../geometry.ts";
import type { Rgba } from "./dom.ts";
import type { Capture, Image } from "./pixels.ts";

import { luminance } from "../../color.ts";
import { ancestry, colorReader, located, ratio, selectorOf } from "./dom.ts";
import { disabled, inView, type RecordCheck } from "./group.ts";
import { textBoxes } from "./paint.ts";
import { cornersOf, decode, glyphsOf, isInsideRounded, type Rect } from "./pixels.ts";
import { fragmentBoxes, helper, labelOf, labelKind, type TextBox } from "./text-contract.ts";

// Sample the most frequent rendered colour inside each rounded control. A label,
// an icon and antialiasing should not decide which fill the user sees.
const fill = (image: Image, node: Element) => {
  const box = node.getBoundingClientRect();
  const corners = cornersOf(node, box.width, box.height);
  const counts = new Map<string, number>();
  let best = 0;
  let colour: Rgba | undefined;
  const stride = Math.max(1, Math.floor(Math.sqrt((box.width * box.height) / 4096)));

  for (let y = Math.ceil(box.top); y < box.bottom; y += stride) {
    for (let x = Math.ceil(box.left); x < box.right; x += stride) {
      if (!isInsideRounded(box, corners, x + 0.5, y + 0.5)) continue;
      const pixel = image.at(x, y);

      if (!pixel) continue;
      const key = pixel.join(",");
      const count = (counts.get(key) ?? 0) + 1;
      counts.set(key, count);

      if (count > best) {
        best = count;
        colour = pixel;
      }
    }
  }

  if (!colour) throw new Error("Cannot sample the fill of " + located(node));

  return colour;
};

const contrast = (
  at: string,
  expected: number,
  a: Rgba,
  b: Rgba,
  state: GeometryFinding["state"],
  issues: GeometryFinding[],
) => {
  const actual = ratio(a, b);
  const _tag = "StateContrast";

  if (actual < expected)
    issues.push({
      _tag,
      at,
      state,
      property: "fill contrast ratio",
      expected,
      actual,
    });
};

// A screen-reader label can have a full text range even when its wrapper
// clips it to one pixel. Ignore those ranges and decorative copies.
export const labelBoxes = (item: Element) =>
  [item, ...item.querySelectorAll("*")].flatMap((node) => {
    if (
      node.closest("svg,[aria-hidden=true],[inert]") ||
      !node.checkVisibility({ visibilityProperty: true, opacityProperty: true })
    )
      return [];

    const boxes = textBoxes(node);

    if (!boxes.length || helper(node)) return [];

    return boxes.map((box) => ({ ...box, node }));
  });

export const peakContrast = (image: Image, box: ReturnType<typeof textBoxes>[number]) => {
  let low = 1;
  let high = 0;

  for (let y = Math.ceil(box.top); y < Math.floor(box.bottom); y++) {
    for (let x = Math.ceil(box.left); x < Math.floor(box.right); x++) {
      const pixel = image.at(x, y);

      if (!pixel) continue;
      const light = luminance(pixel);
      low = Math.min(light, low);
      high = Math.max(light, high);
    }
  }

  return Math.max(1, (high + 0.05) / (low + 0.05));
};

type InkStyles = Map<Element, Record<string, string>>;

const transparent = "rgba(0, 0, 0, 0)";

const decorations = (colors: readonly { node: Element }[]) => {
  // Transparent text still reveals a background clipped to its glyphs.
  // Decorations can cross those same glyphs and contaminate the bare shot.
  const overlays = new Set(colors.flatMap(({ node }) => ancestry(node)));

  const styles = new Map<Element, Record<string, string>>();

  for (const node of overlays) {
    const css = getComputedStyle(node);
    const props: Record<string, string> = {};

    if (css.backgroundClip === "text") {
      props["background-image"] = "none";
      props["background-color"] = transparent;
    }

    if (css.textDecorationLine !== "none") props["text-decoration-color"] = transparent;

    if (Object.keys(props).length) styles.set(node, props);
  }

  return styles;
};

const inkStyles = (colors: readonly { node: Element; color: string }[]) => {
  const styles = decorations(colors);

  for (const { node, color } of colors) {
    const props = styles.get(node) ?? {};
    const css = getComputedStyle(node);

    // Native action labels live in the browser's shadow tree. Moving the
    // text inside its clipped box keeps the native button face unchanged.
    if (node instanceof HTMLInputElement) {
      props["inline-size"] = css.inlineSize;
      props["text-indent"] = "-100000px";
      styles.set(node, props);
      continue;
    }

    props["-webkit-text-fill-color"] = color;
    props["text-shadow"] = "none";

    if (parseFloat(css.getPropertyValue("-webkit-text-stroke-width")) > 0)
      props["-webkit-text-stroke-color"] = transparent;
    styles.set(node, props);
  }

  return styles;
};

const overrideInk = (styles: InkStyles, restore: Map<HTMLElement, string | null>) => {
  // Layered important declarations outrank an adopted, unlayered rule.
  for (const [node, props] of styles) {
    if (!(node instanceof HTMLElement)) continue;
    const actual = getComputedStyle(node);

    for (const [name, value] of Object.entries(props)) {
      if (actual.getPropertyValue(name) === value) continue;

      if (!restore.has(node)) restore.set(node, node.getAttribute("style"));
      node.style.setProperty("transition", "none", "important");
      node.style.setProperty(name, value, "important");
    }
  }
};

const withInkStyles = async <A>(styles: InkStyles, capture: () => Promise<A>, pseudo = "") => {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(
    pseudo +
      [...styles]
        .map(
          ([node, props]) =>
            selectorOf(node) +
            "{transition:none!important;" +
            Object.entries(props)
              .map(([name, value]) => name + ":" + value + "!important")
              .join(";") +
            "}",
        )
        .join(""),
  );
  document.adoptedStyleSheets.push(sheet);
  const restore = new Map<HTMLElement, string | null>();

  try {
    overrideInk(styles, restore);

    return await capture();
  } finally {
    for (const [node, original] of restore) {
      if (original !== null) node.setAttribute("style", original);
      else if (node.hasAttribute("style")) node.removeAttribute("style");
    }

    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((entry) => entry !== sheet);
  }
};

const pseudoPalette = (node: Element) =>
  ["::before", "::after"]
    .map((pseudo) => {
      const css = getComputedStyle(node, pseudo);

      return css.content === "none"
        ? ""
        : selectorOf(node) +
            pseudo +
            "{forced-color-adjust:" +
            css.forcedColorAdjust +
            "!important}";
    })
    .join("");

const systemInk = (css: CSSStyleDeclaration) => {
  const props: Record<string, string> = {};
  props["forced-color-adjust"] = "none";
  props["-webkit-text-fill-color"] = css.color;
  props["text-shadow"] = css.textShadow;

  if (parseFloat(css.getPropertyValue("-webkit-text-stroke-width")) > 0)
    props["-webkit-text-stroke-color"] = css.color;

  for (const property of [
    "color",
    "background-color",
    "background-image",
    "border-top-color",
    "border-right-color",
    "border-bottom-color",
    "border-left-color",
    "outline-color",
    "box-shadow",
  ]) {
    props[property] = css.getPropertyValue(property);
  }

  return props;
};

// Forced colors can override transparent text fill. Freeze the system
// palette for both shots since styling a native border changes its paint.
export const withTextPalette = async <A>(
  nodes: Iterable<Element>,
  capture: (pinned: boolean) => Promise<A>,
) => {
  if (!matchMedia("(forced-colors: active)").matches) return capture(false);
  const styles: InkStyles = new Map();
  let pseudo = "";

  for (const node of nodes) {
    if (node instanceof HTMLInputElement) continue;
    const css = getComputedStyle(node);

    if (css.forcedColorAdjust === "none") continue;
    pseudo += pseudoPalette(node);

    // Keep an unrelated child surface in its original palette.
    for (const child of node.children) {
      if (!styles.has(child))
        styles.set(child, { "forced-color-adjust": getComputedStyle(child).forcedColorAdjust });
    }

    styles.set(node, systemInk(css));
  }

  return styles.size ? withInkStyles(styles, () => capture(true), pseudo) : capture(false);
};

// Changing color would recolor currentColor borders and icons too.
export const labelShot = async (
  labels: ReadonlyMap<Element, Rgba | undefined>,
  probe: boolean,
  capture: Capture,
  rect: Rect,
) => {
  const colors = [...labels].map(([node, ink]) => ({
    node,
    color: probe
      ? ink && luminance(ink) > 0.18
        ? "rgb(0, 0, 0)"
        : "rgb(255, 255, 255)"
      : "rgba(0, 0, 0, 0)",
  }));

  const styles = inkStyles(colors);

  return withInkStyles(styles, async () => decode(await capture(rect), rect));
};

const labelInk = (node: Element, rgba: (color: string) => Rgba) => {
  const css = getComputedStyle(node);

  if (
    ancestry(node).some((part) => {
      const style = getComputedStyle(part);

      return (
        style.backgroundClip === "text" ||
        style.opacity !== "1" ||
        style.filter !== "none" ||
        style.mixBlendMode !== "normal"
      );
    })
  )
    return undefined;

  return rgba(css.getPropertyValue("-webkit-text-fill-color") || css.color);
};

const compareInk = async (
  labels: ReadonlyMap<Element, Rgba | undefined>,
  boxes: readonly TextBox[],
  image: Image,
  capture: Capture,
  rect: Rect,
  estimate: (box: TextBox, actual: number) => void,
  report: (box: TextBox, actual: number) => void,
) => {
  const bare = await labelShot(labels, false, capture, rect);

  // A glyph can match part of a patterned background exactly. An opposite
  // fill locates even the strokes that disappear against that part.
  const probe = boxes.some((box) => labels.has(box.node) && peakContrast(bare, box) > 1.01)
    ? await labelShot(labels, true, capture, rect)
    : undefined;

  for (const box of boxes) {
    if (!labels.has(box.node)) continue;
    const ink = labels.get(box.node);
    const actual = glyphsOf(box, image, bare, ink, probe)?.contrast ?? 1;

    if (ink === undefined && actual > 1) estimate(box, actual);
    else report(box, actual);
  }
};

const checkInk = async (
  image: Image,
  boxes: readonly TextBox[],
  minimum: number,
  state: GeometryFinding["state"],
  issues: GeometryFinding[],
  capture: Capture,
  rect: Rect,
  _tag: "PanelContrast" | "LabelContrast" = "LabelContrast",
) => {
  if (!boxes.length) return;
  const rgba = colorReader();

  if (!rgba) throw new Error("Cannot read label colors");
  const forced = matchMedia("(forced-colors: active)").matches;
  const labels = new Map<Element, Rgba | undefined>();

  const failures = new Map<Element, GeometryFinding>();

  const report = (box: Pick<TextBox, "node">, actual: number) => {
    if (actual < (failures.get(box.node)?.actual ?? minimum))
      failures.set(box.node, {
        _tag,
        at: located(box.node),
        state,
        property: "text contrast against its backdrop",
        expected: minimum,
        actual,
      });
  };

  // Thin glyphs may never contain a fully covered pixel. Keep the best
  // estimate per text owner but still reject a completely missing glyph.
  const estimates = new Map<Element, number>();

  const estimate = (box: TextBox, actual: number) => {
    estimates.set(box.node, Math.max(estimates.get(box.node) ?? 1, actual));
  };

  for (const box of boxes) {
    if (forced && getComputedStyle(box.node).forcedColorAdjust !== "none")
      estimate(
        box,
        peakContrast(image, {
          left: Math.floor(box.left),
          top: Math.floor(box.top),
          right: Math.ceil(box.right),
          bottom: Math.ceil(box.bottom),
        }),
      );
    else if (!labels.has(box.node)) labels.set(box.node, labelInk(box.node, rgba));
  }

  if (labels.size) await compareInk(labels, boxes, image, capture, rect, estimate, report);

  for (const [node, actual] of estimates) report({ node }, actual);

  issues.push(...failures.values());
};

const collectLabel = (
  item: Element,
  index: number,
  visible: boolean,
  options: GeometryOptions,
  record: RecordCheck,
  forced: boolean,
) => {
  const kind = labelKind(labelOf(options, index));

  if (item.closest(disabled) || kind === "icon" || kind === "screen-reader") {
    record(
      item,
      "labelContrast",
      "skipped",
      item.closest(disabled) ? "Disabled member" : "No visible text required",
    );

    return [];
  }

  if (!visible) {
    record(item, "labelContrast", "unmeasurable", "Outside the scrollport");

    return [];
  }

  // Keep the original ranges for transparent text so the contrast finding
  // still explains why the visibility contract failed.
  const glyphs = fragmentBoxes(item);
  const parts = glyphs.length ? glyphs : labelBoxes(item);

  if (!parts.length) record(item, "labelContrast", "unmeasurable", "No text to sample");
  else recordInk(item, "labelContrast", parts, forced, record);

  return parts;
};

const recordInk = (
  item: Element,
  check: "labelContrast" | "panelContrast",
  parts: readonly TextBox[],
  forced: boolean,
  record: RecordCheck,
) => {
  const system = parts.some(
    ({ node }) => forced && getComputedStyle(node).forcedColorAdjust !== "none",
  );

  const effects = parts.some(({ node }) =>
    ancestry(node).some((part) => {
      const css = getComputedStyle(part);

      return (
        css.opacity !== "1" ||
        css.filter !== "none" ||
        css.mixBlendMode !== "normal" ||
        css.backgroundClip === "text"
      );
    }),
  );

  if (system || effects)
    record(
      item,
      check,
      "unmeasurable",
      system
        ? "System palette. Only peak contrast is available"
        : "Composited text. Only peak contrast is available",
    );
  else record(item, check, "checked");
};

const compareFills = (
  image: Image,
  items: readonly Element[],
  options: GeometryOptions,
  state: GeometryFinding["state"],
  issues: GeometryFinding[],
  record: RecordCheck,
) => {
  const { distinct, selectionContrast } = options;

  if (!distinct || !selectionContrast) return;

  const samples = items.flatMap((node) =>
    node.closest(disabled)
      ? []
      : [
          {
            node,
            selected: node.getAttribute(distinct) === "true",
            color: fill(image, node),
          },
        ],
  );

  for (const sample of samples) {
    if (samples.some((peer) => peer.selected !== sample.selected))
      record(sample.node, "selectionContrast", "checked");
    else
      record(
        sample.node,
        "selectionContrast",
        "unmeasurable",
        "No enabled peer in the opposite state",
      );
  }

  for (const a of samples) {
    if (!a.selected) continue;

    for (const b of samples) {
      if (!b.selected)
        contrast(
          located(a.node) + " / " + located(b.node),
          selectionContrast,
          a.color,
          b.color,
          state,
          issues,
        );
    }
  }
};

const recordMissingFills = (
  all: readonly Element[],
  items: readonly Element[],
  record: RecordCheck,
) => {
  for (const item of all) {
    if (item.closest(disabled)) record(item, "selectionContrast", "skipped", "Disabled member");
    else if (!items.includes(item))
      record(item, "selectionContrast", "unmeasurable", "Outside the scrollport");
  }
};

export const compareSelection = async (
  image: Image,
  items: readonly Element[],
  options: GeometryOptions,
  state: GeometryFinding["state"],
  issues: GeometryFinding[],
  capture: Capture,
  rect: Rect,
  record: RecordCheck,
  panel: readonly TextBox[],
  all: readonly Element[],
) => {
  const forced = matchMedia("(forced-colors: active)").matches;
  const minimum = options.labelContrast ?? (forced || options.labels ? 1.1 : undefined);

  if (minimum) {
    const boxes = all.flatMap((item, index) =>
      collectLabel(item, index, items.includes(item), options, record, forced),
    );

    await checkInk(image, boxes, minimum, state, issues, capture, rect);
  }

  if (panel.length && options.paint === "pixels") {
    const visible = panel.filter(
      (box) =>
        box.left >= 0 && box.top >= 0 && box.right <= rect.width && box.bottom <= rect.height,
    );

    if (visible[0])
      await checkInk(
        image,
        visible,
        options.panelContrast ?? 1.1,
        state,
        issues,
        capture,
        rect,
        "PanelContrast",
      );

    if (visible.length < panel.length && panel[0])
      record(
        panel[0].node.closest("[role=tabpanel]") ?? panel[0].node,
        "panelContrast",
        "unmeasurable",
        "Text outside the viewport",
      );
    else if (visible[0])
      recordInk(
        visible[0].node.closest("[role=tabpanel]") ?? visible[0].node,
        "panelContrast",
        visible,
        forced,
        record,
      );
  }

  if (options.selectionContrast) recordMissingFills(all, items, record);
  compareFills(image, items, options, state, issues, record);
};

export const hoverContrast = async (
  { root, items }: { root: Element; items: readonly Element[] },
  options: StabilityOptions,
  { target, minimum }: { target: string; minimum: number },
  capture: Capture,
) => {
  const node = items.find((item) => selectorOf(item) === target);

  if (!node || node.closest(disabled)) throw new Error("Missing hover target " + target);

  // Playwright scrolls on hover. Sample rest after the same scroll, before
  // the pointer arrives, so clipped neighbours and the page cannot supply it.
  node.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

  const rect = {
    x: 0,
    y: 0,
    width: document.documentElement.clientWidth,
    height: document.documentElement.clientHeight,
  };

  const sample = async () => {
    const box = node.getBoundingClientRect();

    if (
      !inView(root, node, options) ||
      box.left < 0 ||
      box.top < 0 ||
      box.right > rect.width ||
      box.bottom > rect.height
    )
      throw new Error("Cannot see the full hover target " + target);

    return fill(await decode(await capture(rect), rect), node);
  };

  if (node.matches(":hover")) throw new Error("Hover target is not at rest " + target);
  const rest = await sample();

  return async (issues: GeometryFinding[]) => {
    if (!node.matches(":hover")) throw new Error("No enabled item changed from rest to hover");
    contrast(located(node) + " rest / hover", minimum, rest, await sample(), "hover", issues);
  };
};
