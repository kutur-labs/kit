import type { GeometryFinding, GeometryOptions } from "../geometry.ts";
import type { Rgba } from "./dom.ts";
import type { Capture, Image } from "./pixels.ts";

import { located, ratio } from "./dom.ts";
import { disabled } from "./group.ts";
import { cornersOf, decode, isInsideRounded } from "./pixels.ts";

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

export const compareSelection = (
  image: Image,
  items: readonly Element[],
  options: GeometryOptions,
  state: GeometryFinding["state"],
  issues: GeometryFinding[],
) => {
  const { distinct, stateContrast } = options;

  if (!distinct || !stateContrast) return;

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

  for (const a of samples) {
    if (!a.selected) continue;

    for (const b of samples) {
      if (!b.selected)
        contrast(
          located(a.node) + " / " + located(b.node),
          stateContrast,
          a.color,
          b.color,
          state,
          issues,
        );
    }
  }
};

export const hoverContrast = async (
  items: readonly Element[],
  expected: number,
  capture: Capture,
) => {
  const rect = {
    x: 0,
    y: 0,
    width: document.documentElement.clientWidth,
    height: document.documentElement.clientHeight,
  };

  const image = await decode(await capture(rect), rect);

  const samples = items.flatMap((node) =>
    node.matches(":hover") || node.closest(disabled) ? [] : [{ node, color: fill(image, node) }],
  );

  return async (issues: GeometryFinding[]) => {
    const hovered = samples.find((sample) => sample.node.matches(":hover"));

    if (!hovered) return;
    const after = await decode(await capture(rect), rect);
    contrast(
      located(hovered.node) + " rest / hover",
      expected,
      hovered.color,
      fill(after, hovered.node),
      "hover",
      issues,
    );
  };
};
