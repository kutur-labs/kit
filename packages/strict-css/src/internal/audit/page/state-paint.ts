import type { GeometryFinding, GeometryOptions, StabilityOptions } from "../geometry.ts";
import type { Rgba } from "./dom.ts";
import type { Capture, Image } from "./pixels.ts";

import { luminance } from "../../color.ts";
import { ancestry, colorReader, faded, located, ratio, selectorOf } from "./dom.ts";
import { disabled, inView } from "./group.ts";
import { alphaOf, textBoxes } from "./paint.ts";
import { cornersOf, decode, glyphsOf, isInsideRounded, type Rect } from "./pixels.ts";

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
      node.closest("svg,[aria-hidden=true]") ||
      !node.checkVisibility({ visibilityProperty: true, opacityProperty: true })
    )
      return [];

    const boxes = textBoxes(node);

    if (
      !boxes.length ||
      ancestry(node).some((ancestor) => {
        const rect = ancestor.getBoundingClientRect();

        return (
          (rect.width <= 1 || rect.height <= 1) &&
          (getComputedStyle(ancestor).overflow !== "visible" ||
            getComputedStyle(ancestor).clipPath !== "none")
        );
      })
    )
      return [];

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

  return (high + 0.05) / (low + 0.05);
};

type LabelBox = ReturnType<typeof labelBoxes>[number];

// Changing color would recolor currentColor borders and icons too.
const labelShot = async (
  labels: ReadonlyMap<Element, Rgba | undefined>,
  probe: boolean,
  capture: Capture,
  rect: Rect,
) => {
  const sheet = new CSSStyleSheet();

  const colors = [...labels].map(([node, ink]) => ({
    node,
    color: probe
      ? ink && luminance(ink) > 0.18
        ? "rgb(0, 0, 0)"
        : "rgb(255, 255, 255)"
      : "rgba(0, 0, 0, 0)",
  }));

  sheet.replaceSync(
    colors
      .map(
        ({ node, color }) =>
          selectorOf(node) +
          "{transition:none!important;-webkit-text-fill-color:" +
          color +
          "!important;text-shadow:none!important}",
      )
      .join(""),
  );
  document.adoptedStyleSheets.push(sheet);
  const restore = new Map<HTMLElement, string | null>();

  try {
    // Layered important declarations outrank an adopted, unlayered rule.
    // Override only labels that still paint ink and restore their exact markup.
    for (const { node, color } of colors) {
      if (!(node instanceof HTMLElement)) continue;
      const actual = getComputedStyle(node).getPropertyValue("-webkit-text-fill-color");

      if (actual === color) continue;
      restore.set(node, node.getAttribute("style"));
      node.style.setProperty("-webkit-text-fill-color", color, "important");
    }

    return await decode(await capture(rect), rect);
  } finally {
    for (const [node, original] of restore) {
      if (original === null) node.removeAttribute("style");
      else node.setAttribute("style", original);
    }

    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((entry) => entry !== sheet);
  }
};

const labelInk = (node: Element, rgba: (color: string) => Rgba) => {
  const css = getComputedStyle(node);

  if (
    css.backgroundClip === "text" ||
    ancestry(node).some((part) => {
      const style = getComputedStyle(part);

      return style.filter !== "none" || style.mixBlendMode !== "normal";
    })
  )
    return undefined;

  return faded(rgba(css.getPropertyValue("-webkit-text-fill-color") || css.color), alphaOf(node));
};

const checkInk = async (
  image: Image,
  items: readonly Element[],
  minimum: number,
  state: GeometryFinding["state"],
  issues: GeometryFinding[],
  capture: Capture,
  rect: Rect,
) => {
  const boxes = items.filter((item) => !item.closest(disabled)).flatMap(labelBoxes);

  if (!boxes.length) return;
  const rgba = colorReader();

  if (!rgba) throw new Error("Cannot read label colors");
  const forced = matchMedia("(forced-colors: active)").matches;
  const labels = new Map<Element, Rgba | undefined>();

  const report = (box: LabelBox, actual: number) => {
    const _tag = "LabelContrast";

    if (actual < minimum)
      issues.push({
        _tag,
        at: located(box.node),
        state,
        property: "text contrast against its backdrop",
        expected: minimum,
        actual,
      });
  };

  for (const box of boxes) {
    // System text can stay opaque even when its computed fill is transparent.
    if (forced && getComputedStyle(box.node).forcedColorAdjust !== "none")
      report(box, peakContrast(image, box));
    else labels.set(box.node, labelInk(box.node, rgba));
  }

  if (!labels.size) return;
  const bare = await labelShot(labels, false, capture, rect);

  // A glyph can match part of a patterned background exactly. An opposite
  // fill locates even the strokes that disappear against that part.
  const probe = boxes.some((box) => labels.has(box.node) && peakContrast(bare, box) > 1.01)
    ? await labelShot(labels, true, capture, rect)
    : undefined;

  for (const box of boxes) {
    if (!labels.has(box.node)) continue;
    const ink = labels.get(box.node);
    report(box, glyphsOf(box, image, bare, ink, probe)?.contrast ?? 1);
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
) => {
  const { distinct, selectionContrast, labelContrast } = options;

  const minimum =
    labelContrast ?? (matchMedia("(forced-colors: active)").matches ? 1.1 : undefined);

  if (minimum) await checkInk(image, items, minimum, state, issues, capture, rect);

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
