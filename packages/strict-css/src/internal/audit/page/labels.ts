import type { GeometryOptions } from "../geometry.ts";
import type { Report } from "./group.ts";

import { located } from "./dom.ts";
import { textBoxes, type Box } from "./paint.ts";
import { helper } from "./text-contract.ts";

interface Fragment {
  readonly node: Element;
  readonly box: Box;
  readonly text: boolean;
}

const fragments = (item: Element): Fragment[] =>
  [item, ...item.querySelectorAll("*")].flatMap<Fragment>((node) => {
    if (
      helper(node) ||
      !node.checkVisibility({ opacityProperty: true, visibilityProperty: true }) ||
      (node.closest("svg") !== null && !node.matches("svg"))
    )
      return [];

    if (node.matches("svg,img,canvas,video,[role=img],i:empty"))
      return [{ node, box: node.getBoundingClientRect(), text: false }];

    return textBoxes(node).map((box) => ({ node, box, text: true }));
  });

// A Range exposes the line rectangle, not its baseline. Use the font's measured
// ascent and descent so different font sizes can share a baseline.
const baseline = (part: Fragment, context: CanvasRenderingContext2D) => {
  const css = getComputedStyle(part.node);
  context.font = [css.fontStyle, css.fontWeight, css.fontSize, css.fontFamily].join(" ");
  const metrics = context.measureText("Hg");

  return (
    (part.box.top +
      part.box.bottom +
      metrics.fontBoundingBoxAscent -
      metrics.fontBoundingBoxDescent) /
    2
  );
};

const collisions = (parts: readonly Fragment[], report: Report) => {
  for (const [i, part] of parts.entries()) {
    for (const peer of parts.slice(0, i)) {
      if (!part.text && !peer.text) continue;
      const a = part.box;
      const b = peer.box;

      const depth = Math.min(
        Math.min(a.right, b.right) - Math.max(a.left, b.left),
        Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top),
      );

      if (depth > 0)
        report(
          "TextCollision",
          located(part.node) + " / " + located(peer.node),
          "label intersection",
          0,
          depth,
        );
    }
  }
};

export const labels = (items: readonly Element[], options: GeometryOptions, report: Report) => {
  const groups = items.map(fragments);

  if (options.textCollision) collisions(groups.flat(), report);

  if (!options.baseline) return;

  const context = document.createElement("canvas").getContext("2d");

  if (!context) throw new Error("Cannot measure text baselines");
  let first: number | undefined;

  for (const parts of groups) {
    const part = parts.find((fragment) => fragment.text);

    if (!part) continue;
    const value = baseline(part, context);

    if (!Number.isFinite(value))
      throw new Error("Font metrics unavailable for " + located(part.node));
    first ??= value;
    report("BaselineAlignment", located(part.node), "first baseline", first, value);
  }
};
