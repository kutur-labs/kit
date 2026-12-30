import type { RecordCheck } from "./group.ts";

import * as Predicate from "effect/Predicate";

import { Issue, type GeometryFinding, type GeometryOptions } from "../geometry.ts";
import { located, selectorOf } from "./dom.ts";
import { indicators as markersFor, inView } from "./group.ts";
import {
  type Box,
  type Capture,
  cornersOf,
  isInsideRounded,
  decode,
  type Image,
  type Rect,
} from "./pixels.ts";
import { compareSelection } from "./state-paint.ts";
import { type TextBox, graphics, labelOf, labelKind } from "./text-contract.ts";

const changed = (before: Image, after: Image, box: Box, node?: Element, threshold = 2 / 255) => {
  const corners = node ? cornersOf(node, box.right - box.left, box.bottom - box.top) : undefined;
  let count = 0;

  for (let y = Math.ceil(box.top); y < Math.floor(box.bottom); y++) {
    for (let x = Math.ceil(box.left); x < Math.floor(box.right); x++) {
      if (corners && !isInsideRounded(box, corners, x + 0.5, y + 0.5)) continue;
      const a = before.at(x, y);
      const b = after.at(x, y);

      // Compare integer channels. Subtracting normalized channels can round 2/255 up.
      if (
        a &&
        b &&
        a.some(
          (channel, index) =>
            Math.round(Math.abs(channel - (b[index] ?? 0)) * 255) > threshold * 255,
        )
      )
        count++;
    }
  }

  return count;
};

// Opacity preserves layout and hit testing. An inline or layered important
// opacity can win over an adopted sheet, so restore those overrides by value.
const withoutGraphics = async (nodes: readonly Element[], capture: () => Promise<Image>) => {
  if (!nodes.length) return capture();
  const sheet = new CSSStyleSheet();

  sheet.replaceSync(
    nodes.map(selectorOf).join(",") + "{opacity:0!important;transition:none!important}",
  );
  const restore = new Map<Element, string | null>();
  document.adoptedStyleSheets.push(sheet);

  try {
    for (const node of nodes) {
      if (getComputedStyle(node).getPropertyValue("opacity") === "0") continue;

      if (node instanceof HTMLElement || node instanceof SVGElement) {
        restore.set(node, node.getAttribute("style"));
        node.style.setProperty("transition", "none", "important");
        node.style.setProperty("opacity", "0", "important");
      }

      if (getComputedStyle(node).getPropertyValue("opacity") !== "0")
        throw new Error("Cannot isolate " + located(node));
    }

    return await capture();
  } finally {
    for (const [node, original] of restore) {
      if (original !== null) node.setAttribute("style", original);
      else if (node.hasAttribute("style")) node.removeAttribute("style");
    }

    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((entry) => entry !== sheet);
  }
};

const without = (item: Element, capture: Capture, rect: Rect) =>
  withoutGraphics([item], () => capture(rect).then((png) => decode(png, rect)));

export const annotate = async (
  png: string,
  rect: Rect,
  items: readonly Element[],
  issue: GeometryFinding,
) => {
  const bytes = Uint8Array.from(atob(png), (character) => character.codePointAt(0) ?? 0);
  const source = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
  const canvas = document.createElement("canvas");
  canvas.width = source.width;
  canvas.height = source.height;
  const ctx = canvas.getContext("2d");

  if (!ctx) throw new Error("Cannot annotate the audit screenshot");
  ctx.drawImage(source, 0, 0);
  source.close();
  ctx.scale(canvas.width / rect.width, canvas.height / rect.height);
  ctx.strokeStyle = "#ff3158";
  ctx.lineWidth = 2;

  for (const item of items) {
    if (!issue.at.includes(located(item))) continue;
    const box = item.getBoundingClientRect();
    ctx.strokeRect(box.left + 1, box.top + 1, box.width - 2, box.height - 2);
  }

  const y = items.some((item) => item.getBoundingClientRect().top < 30) ? rect.height - 28 : 0;
  ctx.fillStyle = "#15151b";
  ctx.fillRect(0, y, rect.width, 28);
  ctx.fillStyle = "white";
  ctx.font = "14px sans-serif";
  ctx.fillText(
    `${issue._tag} · ${issue.state} · ${issue.property} · expected ${issue.expected}, got ${issue.actual}`,
    8,
    y + 19,
    rect.width - 16,
  );

  return canvas.toDataURL();
};

const collectOverlap = (
  item: Element,
  candidates: readonly Element[],
  before: Image,
  hidden: Image,
  state: GeometryFinding["state"],
  issues: GeometryFinding[],
) => {
  const _tag = "PaintOverlap";

  for (const other of candidates) {
    const count = changed(before, hidden, other.getBoundingClientRect(), other);

    if (count)
      issues.push(
        Issue.make({
          _tag,
          at: located(item) + " / " + located(other),
          property: "changed pixels",
          expected: 0,
          actual: count,
          state,
        }),
      );
  }
};

const compareIndicator = async (
  options: GeometryOptions,
  state: GeometryFinding["state"],
  items: readonly Element[],
  issues: GeometryFinding[],
  capture: Capture,
  rect: Rect,
  before: Image,
) => {
  const { indicator, distinct } = options;
  const root = document.querySelector(options.root);

  if (!root || !indicator || !distinct) return false;

  // Forced colours can replace a sliding marker with the system highlight on the tab.
  // The selected and unselected controls must still pass the distinct paint check.
  if (
    matchMedia("(forced-colors: active)").matches &&
    root.querySelector(indicator) &&
    [...root.querySelectorAll(indicator)].every(
      (marker) => !marker.checkVisibility({ visibilityProperty: true }),
    )
  ) {
    return true;
  }

  const _tag = "IndicatorVisibility";

  for (const item of items) {
    if (item.getAttribute(distinct) !== "true" || !inView(root, item, options)) continue;
    let visible = false;

    for (const mark of markersFor(root, item, indicator, options.tolerance)) {
      const hidden = await without(mark, capture, rect);

      const box = mark.getBoundingClientRect();
      const target = item.getBoundingClientRect();

      const minimum = Math.max(
        4,
        Math.min(target.width, target.height, (box.width * box.height) / 4),
      );

      if (changed(before, hidden, box, mark, 4 / 255) >= minimum) visible = true;
    }

    if (!visible)
      issues.push(
        Issue.make({
          _tag,
          at: located(item),
          property: "visible selection indicator",
          expected: 1,
          actual: 0,
          state,
        }),
      );
  }

  return false;
};

const compareItems = async (
  options: GeometryOptions,
  state: GeometryFinding["state"],
  items: readonly Element[],
  visible: readonly Element[],
  issues: GeometryFinding[],
  capture: Capture,
  rect: Rect,
  before: Image,
) => {
  const exception = options.allowOverlap?.selector;
  const checked = visible.filter((item) => !exception || !item.matches(exception));

  const vertical = options.axis === "column";
  const start = vertical ? "top" : "left";

  const ordered = [...items].sort(
    (a, b) => a.getBoundingClientRect()[start] - b.getBoundingClientRect()[start],
  );

  const collectGap = (item: Element, hidden: Image) => {
    const _tag = "PaintSeparation";
    const box = item.getBoundingClientRect();
    const index = ordered.indexOf(item);

    for (const next of [index - 1, index + 1]) {
      const other = ordered[next];

      if (!other || !checked.includes(other)) continue;
      const peer = other.getBoundingClientRect();
      const [a, b] = next < index ? [peer, box] : [box, peer];

      const gap = vertical
        ? {
            left: Math.max(a.left, b.left),
            right: Math.min(a.right, b.right),
            top: a.bottom,
            bottom: b.top,
          }
        : {
            left: a.right,
            right: b.left,
            top: Math.max(a.top, b.top),
            bottom: Math.min(a.bottom, b.bottom),
          };

      const count = changed(before, hidden, gap);

      if (count)
        issues.push(
          Issue.make({
            _tag,
            at: located(item) + " / " + located(other),
            property: "changed pixels",
            expected: 0,
            actual: count,
            state,
          }),
        );
    }
  };

  const clipped = issues.some((issue) => Predicate.isTagged(issue, "Containment"));

  const inspect = async (item: Element) => {
    const box = item.getBoundingClientRect();

    if (box.left < 0 || box.top < 0 || box.right > rect.width || box.bottom > rect.height) {
      if (clipped) return;
      throw new Error("Scroll the complete group into view before checking pixels");
    }

    const hidden = await without(item, capture, rect);

    if (
      options.focusObscured &&
      item.matches(":focus-within") &&
      !changed(before, hidden, box, item)
    ) {
      const _tag = "FocusObscured";

      issues.push(
        Issue.make({
          _tag,
          at: located(item),
          property: "visible focused pixels",
          expected: 1,
          actual: 0,
          state,
        }),
      );
    }

    if (options.clearGap) collectGap(item, hidden);
    collectOverlap(
      item,
      checked.filter((other) => item !== other),
      before,
      hidden,
      state,
      issues,
    );
  };

  for (const item of checked) await inspect(item);
};

const checkIconPaint = async (
  items: readonly Element[],
  visible: readonly Element[],
  options: GeometryOptions,
  state: GeometryFinding["state"],
  issues: GeometryFinding[],
  record: RecordCheck,
  before: Image,
  capture: Capture,
  rect: Rect,
) => {
  for (const [index, item] of items.entries()) {
    if (labelKind(labelOf(options, index)) !== "icon") continue;

    if (!visible.includes(item)) {
      record(item, "iconPaint", "unmeasurable", "Outside the scrollport");
      continue;
    }

    const icons = graphics(item);

    if (!icons.length) continue;
    let painted = false;

    for (const icon of icons) {
      const hidden = await without(icon, capture, rect);

      if (changed(before, hidden, icon.getBoundingClientRect()) > 0) {
        painted = true;
        break;
      }
    }

    const _tag = "LabelVisibility";

    if (!painted)
      issues.push(
        Issue.make({
          _tag,
          at: located(item),
          state,
          property: "visible icon pixels",
          expected: 1,
          actual: 0,
        }),
      );
    record(item, "iconPaint", "checked");
  }
};

const recordPaint = (
  items: readonly Element[],
  visible: readonly Element[],
  options: GeometryOptions,
  record: RecordCheck,
) => {
  for (const item of items) {
    if (!visible.includes(item)) {
      record(item, "paint", "unmeasurable", "Outside the scrollport");
    } else if (options.paint === "pixels") {
      if (options.allowOverlap && item.matches(options.allowOverlap.selector))
        record(item, "paint", "skipped", options.allowOverlap.because);
      else record(item, "paint", "checked");
    }
  }
};

const comparePaint = async (
  options: GeometryOptions,
  state: GeometryFinding["state"],
  items: readonly Element[],
  issues: GeometryFinding[],
  capture: Capture,
  record: RecordCheck,
  panel: readonly TextBox[],
) => {
  const rect = {
    x: 0,
    y: 0,
    width: document.documentElement.clientWidth,
    height: document.documentElement.clientHeight,
  };

  const png = await capture(rect);

  const before =
    options.indicator || options.paint === "pixels" ? await decode(png, rect) : undefined;

  const fallback =
    before &&
    options.indicator &&
    (await compareIndicator(options, state, items, issues, capture, rect, before));

  if (before && (options.paint === "pixels" || fallback)) {
    const root = document.querySelector(options.root);
    const visible = items.filter((node) => !root || inView(root, node, options));

    const palette =
      fallback && !options.selectionContrast ? { ...options, selectionContrast: 1.1 } : options;

    recordPaint(items, visible, options, record);

    // Compare siblings before changing text fill. Restoring text can rasterize
    // antialiased focus rings again, contaminating the comparison with the first shot.
    if (options.paint === "pixels") {
      await compareItems(options, state, items, visible, issues, capture, rect, before);
      await checkIconPaint(items, visible, options, state, issues, record, before, capture, rect);
    }

    await compareSelection(
      before,
      visible,
      palette,
      state,
      issues,
      capture,
      rect,
      record,
      panel,
      items,
    );
  }

  return issues[0] && options.report ? annotate(png, rect, items, issues[0]) : undefined;
};

// Read the page in its original stacking order. If hiding a neighbour changes
// one or two pixels, repeat on separate layers. Chromium can rasterize a
// corner or a glyph differently. A real intrusion still fails both passes.
const compareLayers = async (...args: Parameters<typeof comparePaint>) => {
  const [options, state, items, issues, capture, , panel] = args;
  const start = issues.length;
  const screenshot = await comparePaint(...args);

  const suspect = (issue: GeometryFinding) =>
    Predicate.isTagged(issue, "PaintOverlap") && issue.actual <= 2;

  if (!issues.slice(start).some(suspect)) return screenshot;
  const root = document.querySelector(options.root);

  const layers = [
    ...items,
    ...(options.indicator ? (root?.querySelectorAll(options.indicator) ?? []) : []),
  ];

  const sheet = new CSSStyleSheet();
  sheet.replaceSync(layers.map(selectorOf).join(",") + "{will-change:opacity!important}");
  document.adoptedStyleSheets.push(sheet);
  const repeated = issues.filter((issue) => Predicate.isTagged(issue, "Containment"));

  try {
    await comparePaint(
      { ...options, report: false },
      state,
      items,
      repeated,
      capture,
      () => {},
      panel,
    );
  } finally {
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((entry) => entry !== sheet);
  }

  for (let i = issues.length - 1; i >= start; i--) {
    const issue = issues[i];

    if (
      issue &&
      suspect(issue) &&
      !repeated.some((other) => other._tag === issue._tag && other.at === issue.at)
    )
      issues.splice(i, 1);
  }

  if (!issues[0]) return undefined;

  if (!options.report) return screenshot;

  const rect = {
    x: 0,
    y: 0,
    width: document.documentElement.clientWidth,
    height: document.documentElement.clientHeight,
  };

  return annotate(await capture(rect), rect, items, issues[0]);
};

// Forced colors can override the screenshot driver's transparent caret.
// Freeze it for the entire comparison without blurring the field.
export const inspectPaint = async (...args: Parameters<typeof comparePaint>) => {
  if (!document.activeElement?.matches("input,textarea,[contenteditable]"))
    return compareLayers(...args);

  const sheet = new CSSStyleSheet();
  sheet.replaceSync(":focus{caret-animation:manual!important;caret-color:transparent!important}");
  document.adoptedStyleSheets.push(sheet);

  try {
    return await compareLayers(...args);
  } finally {
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((entry) => entry !== sheet);
  }
};
