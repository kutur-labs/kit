import type { RecordCheck } from "./group.ts";
import type { Capture, Image, Rect } from "./pixels.ts";

import { Issue, type GeometryFinding, type GeometryOptions } from "../geometry.ts";
import { keyLabel } from "./controls.ts";
import { located, selectorOf } from "./dom.ts";
import { labelShot } from "./state-paint.ts";

// Opacity preserves layout and hit testing. An inline or layered important
// opacity can win over an adopted sheet, so restore those overrides by value.
export const withoutGraphics = async (
  nodes: readonly Element[],
  capture: () => Promise<Image>,
  property: "opacity" | "object-position" = "opacity",
) => {
  if (!nodes.length) return capture();
  const value = property === "opacity" ? "0" : "100000px 0px";
  const sheet = new CSSStyleSheet();

  sheet.replaceSync(
    nodes.map(selectorOf).join(",") +
      "{" +
      property +
      ":" +
      value +
      "!important;transition:none!important}",
  );
  const restore = new Map<Element, string | null>();
  document.adoptedStyleSheets.push(sheet);

  try {
    for (const node of nodes) {
      if (getComputedStyle(node).getPropertyValue(property) === value) continue;

      if (node instanceof HTMLElement || node instanceof SVGElement) {
        restore.set(node, node.getAttribute("style"));
        node.style.setProperty("transition", "none", "important");
        node.style.setProperty(property, value, "important");
      }

      if (getComputedStyle(node).getPropertyValue(property) !== value)
        throw new Error("Cannot isolate " + located(node));
    }

    return await capture();
  } finally {
    for (const [node, original] of restore) {
      if (original === null) node.removeAttribute("style");
      else node.setAttribute("style", original);
    }

    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((entry) => entry !== sheet);
  }
};

// Forced colors can override transparent text fill. Hide only the text nodes,
// preserving the original boxes, system colors and text node identities.
const hideForcedText = (node: Element, wrappers: HTMLElement[]) => {
  for (const child of node.childNodes) {
    if (child.nodeType !== Node.TEXT_NODE || !child.textContent?.trim()) continue;
    const wrapper = document.createElement("auditink");
    wrapper.style.cssText =
      "all:unset!important;display:contents!important;visibility:hidden!important";
    child.replaceWith(wrapper);
    wrappers.push(wrapper);
    wrapper.append(child);
  }
};

const bareControls = async (items: readonly Element[], capture: Capture, rect: Rect) => {
  const nodes = items.flatMap((item) => [item, ...item.querySelectorAll("*")]);
  const icons = nodes.filter((node) => node.matches("svg > *,i:empty") && !items.includes(node));
  const images = nodes.filter((node) => node.matches("img,canvas,video"));
  const text = new Map<Element, undefined>();
  const wrappers: HTMLElement[] = [];
  const forced = matchMedia("(forced-colors: active)").matches;

  try {
    for (const node of nodes) {
      if (
        node.closest("svg") ||
        ![...node.childNodes].some(
          (child) => child.nodeType === Node.TEXT_NODE && child.textContent?.trim(),
        )
      )
        continue;

      if (forced && getComputedStyle(node).forcedColorAdjust !== "none")
        hideForcedText(node, wrappers);
      else text.set(node, undefined);
    }

    // Shift only the replaced content, leaving the image border and fill intact.
    const bare = () => labelShot(text, false, capture, rect);

    return await withoutGraphics(icons, () => withoutGraphics(images, bare, "object-position"));
  } finally {
    for (const wrapper of wrappers) wrapper.replaceWith(...wrapper.childNodes);
  }
};

const bounds = (box: DOMRect, before: Image, bare: Image) => {
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity;

  for (let y = Math.floor(box.top); y < Math.ceil(box.bottom); y++) {
    for (let x = Math.floor(box.left); x < Math.ceil(box.right); x++) {
      const a = before.each(x + 0.5, y + 0.5);
      const b = bare.each(x + 0.5, y + 0.5);

      if (
        !a.some((pixel, i) =>
          pixel.some((value, j) => Math.abs(value - (b[i]?.[j] ?? value)) > 8 / 255),
        )
      )
        continue;
      left = Math.min(left, x);
      right = Math.max(right, x + 1);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y + 1);
    }
  }

  return right > left ? { left, right, top, bottom } : undefined;
};

// A comma and a lowercase descender sit below the center of capital letters.
// Compare their expected position in this font to the same baseline as H.
const keyOffset = (item: Element, key: string | undefined) => {
  if (!key || !/^[\p{P}\p{Sk}\p{Ll}]$/u.test(key)) return 0;
  const context = document.createElement("canvas").getContext("2d");

  if (!context) throw new Error("Cannot measure shortcut font");
  const css = getComputedStyle(item);

  // WebKit clamps negative descents to zero for marks above the baseline.
  // Read the glyph itself so punctuation keeps its natural position.
  const scale = parseFloat(css.fontSize) / 48;
  context.font = [css.fontStyle, css.fontWeight, "48px", css.fontFamily].join(" ");
  context.textAlign = "center";

  const center = (glyph: string) => {
    context.clearRect(0, 0, 128, 128);
    context.fillText(glyph, 64, 80);
    const { data: pixels, width } = context.getImageData(0, 0, 128, 128);
    const stride = 4 * width;
    let first = pixels.length;
    let last = -1;

    for (let i = 3; i < pixels.length; i += 4) {
      if ((pixels[i] ?? 0) <= 8) continue;
      first = Math.min(first, i);
      last = i;
    }

    if (last < 0) throw new Error("Cannot measure shortcut glyph " + glyph);

    return ((Math.floor(first / stride) + Math.floor(last / stride)) * scale) / 2;
  };

  return center(key) - center("H");
};

const checkInk = (
  item: Element,
  options: NonNullable<GeometryOptions["optical"]>,
  keycaps: boolean | undefined,
  box: DOMRect,
  ink: NonNullable<ReturnType<typeof bounds>>,
  finding: (
    tag: "OpticalCenter" | "ContentDensity",
    property: string,
    expected: number,
    actual: number,
  ) => void,
) => {
  const compare = (axis: string, delta: number, ratio: number, minimum: number | undefined) => {
    if (Math.abs(delta) > (options.tolerance ?? 2))
      finding("OpticalCenter", axis + " ink offset", 0, delta);

    if (minimum !== undefined && ratio < minimum)
      finding("ContentDensity", axis + " ink fraction", minimum, ratio);
  };

  const key = keycaps ? keyLabel(item) : undefined;
  const density = keycaps && !key;
  compare(
    "horizontal",
    (ink.left + ink.right - box.left - box.right) / 2,
    (ink.right - ink.left) / box.width,
    options.minWidthRatio ?? (density ? 0.16 : undefined),
  );

  const offset = options.tolerance === undefined ? keyOffset(item, key) : 0;
  compare(
    "vertical",
    (ink.top + ink.bottom - box.top - box.bottom) / 2 - offset,
    (ink.bottom - ink.top) / box.height,
    options.minHeightRatio ?? (density ? 0.2 : undefined),
  );
};

export const checkOptical = async (
  group: GeometryOptions,
  items: readonly Element[],
  visible: readonly Element[],
  state: GeometryFinding["state"],
  issues: GeometryFinding[],
  record: RecordCheck,
  before: Image,
  capture: Capture,
  rect: Rect,
) => {
  const options = group.optical;

  if (!options) return;
  const targets = items.filter((item) => !options.items || item.matches(options.items));

  const bare = await bareControls(
    targets.filter((node) => visible.includes(node)),
    capture,
    rect,
  );

  for (const item of targets) {
    if (!visible.includes(item)) {
      record(item, "optical", "unmeasurable", "Outside the scrollport");
      continue;
    }

    const box = item.getBoundingClientRect();
    const at = located(item);

    const finding = (
      _tag: "OpticalCenter" | "ContentDensity",
      property: string,
      expected: number,
      actual: number,
    ) => issues.push(Issue.make({ _tag, at, state, property, expected, actual }));

    const outside =
      box.left < 0 || box.top < 0 || box.right > rect.width || box.bottom > rect.height;

    const ink = outside ? undefined : bounds(box, before, bare);

    if (!ink) {
      const property = outside ? "control fully in viewport" : "visible ink";
      record(item, "optical", "unmeasurable", property);
      finding("OpticalCenter", property, 1, 0);
      continue;
    }

    checkInk(item, options, group.keycaps, box, ink, finding);
    record(item, "optical", "checked");
  }
};
