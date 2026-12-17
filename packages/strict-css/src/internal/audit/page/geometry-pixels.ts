import { Issue, type GeometryFinding, type GeometryOptions } from "../geometry.ts";
import { located, selectorOf } from "./dom.ts";
import {
  type Capture,
  cornersOf,
  isInsideRounded,
  decode,
  type Image,
  type Rect,
} from "./pixels.ts";

const changed = (before: Image, after: Image, node: Element) => {
  const box = node.getBoundingClientRect();
  const corners = cornersOf(node, box.width, box.height);
  let count = 0;

  for (let y = Math.ceil(box.top); y < Math.floor(box.bottom); y++) {
    for (let x = Math.ceil(box.left); x < Math.floor(box.right); x++) {
      if (!isInsideRounded(box, corners, x + 0.5, y + 0.5)) continue;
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
    const count = changed(before, hidden, other);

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

export const inspectPaint = async (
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

  if (options.paint === "pixels") {
    const before = await decode(png, rect);
    const exception = options.allowOverlap?.selector;
    const checked = items.filter((item) => !exception || !item.matches(exception));

    for (const item of checked) {
      const box = item.getBoundingClientRect();

      if (box.left < 0 || box.top < 0 || box.right > rect.width || box.bottom > rect.height)
        throw new Error("Scroll the complete group into view before checking pixels");
      const hidden = await without(item, capture, rect);

      collectOverlap(
        item,
        checked.filter((other) => item !== other),
        before,
        hidden,
        state,
        issues,
      );
    }
  }

  return issues[0] && options.report ? annotate(png, rect, items, issues[0]) : undefined;
};
