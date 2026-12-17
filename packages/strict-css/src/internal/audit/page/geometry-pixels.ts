import * as Predicate from "effect/Predicate";

import { Issue, type GeometryFinding, type GeometryOptions } from "../geometry.ts";
import { located, selectorOf } from "./dom.ts";
import { indicators as markersFor } from "./group.ts";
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

const changed = (before: Image, after: Image, box: Box, node?: Element) => {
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
        a.some((channel, index) => Math.round(Math.abs(channel - (b[index] ?? 0)) * 255) > 2)
      )
        count++;
    }
  }

  return count;
};

// Opacity keeps hit testing and sibling layout intact, including :hover and :has().
const without = async (item: Element, capture: Capture, rect: Rect) => {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`${selectorOf(item)} { transition:none!important;opacity:0!important }`);
  document.adoptedStyleSheets.push(sheet);

  try {
    if (getComputedStyle(item).opacity !== "0") throw new Error("Cannot isolate " + located(item));

    return await decode(await capture(rect), rect);
  } finally {
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((entry) => entry !== sheet);
  }
};

export const annotate = async (
  png: string,
  rect: Rect,
  items: readonly Element[],
  issue: GeometryFinding,
) => {
  const source = new Image();
  source.src = "data:image/png;base64," + png;
  await source.decode();
  const canvas = document.createElement("canvas");
  canvas.width = source.width;
  canvas.height = source.height;
  const ctx = canvas.getContext("2d");

  if (!ctx) throw new Error("Cannot annotate the audit screenshot");
  ctx.drawImage(source, 0, 0);
  ctx.scale(source.width / rect.width, source.height / rect.height);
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

  if (!root || !indicator || !distinct || !root.querySelector(indicator)) return;

  // Forced colours can replace a sliding marker with the system highlight on the tab.
  // The selected and unselected controls must still pass the distinct paint check.
  if (
    matchMedia("(forced-colors: active)").matches &&
    [...root.querySelectorAll(indicator)].every(
      (marker) => !marker.checkVisibility({ visibilityProperty: true }),
    )
  )
    return;
  const _tag = "IndicatorVisibility";

  for (const item of items) {
    if (item.getAttribute(distinct) !== "true") continue;
    let visible = false;

    for (const mark of markersFor(root, item, indicator)) {
      const hidden = await without(mark, capture, rect);

      if (changed(before, hidden, item.getBoundingClientRect(), item) > 0) visible = true;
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
};

const comparePaint = async (
  options: GeometryOptions,
  state: GeometryFinding["state"],
  items: readonly Element[],
  issues: GeometryFinding[],
  capture: Capture,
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

  if (before && options.indicator)
    await compareIndicator(options, state, items, issues, capture, rect, before);

  if (before && options.paint === "pixels") {
    compareSelection(before, items, options, state, issues);
    const exception = options.allowOverlap?.selector;
    const checked = items.filter((item) => !exception || !item.matches(exception));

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
  }

  return issues[0] && options.report ? annotate(png, rect, items, issues[0]) : undefined;
};

// A moving indicator is a separate layer of paint. Keep it on one layer for every
// capture, or Chromium can rasterize its antialiased edge differently as peers disappear.
export const inspectPaint = async (...args: Parameters<typeof comparePaint>) => {
  const [options] = args;

  if (!options.indicator || options.paint !== "pixels") return comparePaint(...args);
  const root = document.querySelector(options.root);
  const indicators = [...(root?.querySelectorAll(options.indicator) ?? [])];

  if (!indicators.length) return comparePaint(...args);
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(indicators.map(selectorOf).join(",") + "{will-change:opacity!important}");
  document.adoptedStyleSheets.push(sheet);

  try {
    return await comparePaint(...args);
  } finally {
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((entry) => entry !== sheet);
  }
};
