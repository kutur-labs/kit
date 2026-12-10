// Runs in Chromium, once per variation: the rules the geometry of every control is derived from,
// measured on each size at each density. An icon's box is the line of the text beside it. The
// padding at an end that holds an icon is half of what the control's height leaves around that
// line, so the icon is concentric with the corner. A label and a caption start where the icon
// does. Edges are shadows and take no room, and forced colors keep an edge and a focus ring.

import { it } from "@effect/vitest";
import { Effect } from "effect";
import { BrowserHost } from "effect/ui/html";
import { describe, expect } from "vitest";

import { densityNames, Measures, sizes } from "../app/measures.ts";
import {
  container,
  cornerOf,
  focusByKeyboard,
  heightOf,
  media,
  radiusOf,
  ringOf,
  sized,
  smooth,
} from "./page.ts";

const cases = densityNames.flatMap((density) =>
  sizes.map((size) => ({ size, density, name: `${size} ${density}` })),
);

const mounted = Effect.gen(function* () {
  const root = yield* container();

  yield* BrowserHost.mountEffect(Measures, {}, root);

  const part = (name: string, drawn: string) => {
    const found = root.querySelector<HTMLElement>(`[data-case="${name}"] [data-part="${drawn}"]`);

    if (found === null) throw new Error(`The page draws no ${drawn} for ${name}.`);

    return found;
  };

  // What the rules give a case, from the radius and the density of the theme it is drawn in: a
  // control's height, the cap that leaves around its line, and its corner as a circle's radius.
  const given = (name: string, size: (typeof sizes)[number]) => {
    const within = root.querySelector(`[data-case="${name}"]`) ?? root;
    const height = heightOf(size, within);

    return { height, cap: (height - sized[size].line) / 2, corner: radiusOf(size, within) };
  };

  return Object.assign(part, { given });
});

const boxOf = (element: Element | null | undefined) => {
  if (element === null || element === undefined) throw new Error("No such element.");

  return element.getBoundingClientRect();
};

// Where an element lies and how large it is.
const placeOf = (element: Element) => {
  const { left, top, width, height } = boxOf(element);

  return [left, top, width, height];
};

// The box of the text directly inside an element, which starts where its first glyph does.
const textOf = (element: Element) => {
  const node = [...element.childNodes].find((child) => child.nodeType === Node.TEXT_NODE);

  if (node === undefined) throw new Error(`${element.tagName} holds no text.`);

  const range = document.createRange();
  range.selectNodeContents(node);

  return range.getBoundingClientRect();
};

describe.each(cases)("at $name", ({ size, name }) => {
  const { line } = sized[size];

  it.live("a control is as tall as its size times the density, on whole pixels", () =>
    Effect.gen(function* () {
      const part = yield* mounted;
      const { height } = part.given(name, size);

      for (const control of [
        "start",
        "end",
        "only",
        "label",
        "input",
        "bare",
        "number",
        "decrement",
        "combobox",
        "trigger",
      ]) {
        expect(boxOf(part(name, control)).height, control).toBe(height);
      }
    }),
  );

  it.live("an icon's box is the line of the text beside it", () =>
    Effect.gen(function* () {
      const part = yield* mounted;

      for (const control of ["start", "end", "only"]) {
        const icon = boxOf(part(name, control).querySelector("svg"));

        expect([icon.width, icon.height], control).toEqual([line, line]);
        expect(getComputedStyle(part(name, control)).lineHeight, control).toBe(`${line}px`);
      }

      for (const icon of part(name, "input").parentElement?.querySelectorAll("svg") ?? []) {
        expect([boxOf(icon).width, boxOf(icon).height]).toEqual([line, line]);
      }
    }),
  );

  it.live("an icon in a button's cap is as far from the end as from the top and the bottom", () =>
    Effect.gen(function* () {
      const part = yield* mounted;
      const { height, cap } = part.given(name, size);
      const start = boxOf(part(name, "start"));
      const startIcon = boxOf(part(name, "start").querySelector("svg"));
      const end = boxOf(part(name, "end"));
      const endIcon = boxOf(part(name, "end").querySelector("svg"));
      const only = boxOf(part(name, "only"));
      const onlyIcon = boxOf(part(name, "only").querySelector("svg"));

      expect(startIcon.left - start.left).toBe(cap);
      expect(startIcon.top - start.top).toBe(cap);
      expect(start.bottom - startIcon.bottom).toBe(cap);
      expect(end.right - endIcon.right).toBeCloseTo(cap, 3);
      expect(endIcon.top - end.top).toBe(cap);
      // One icon alone: a square, with the icon in its middle.
      expect([only.width, only.height]).toEqual([height, height]);
      expect([onlyIcon.left - only.left, onlyIcon.top - only.top]).toEqual([cap, cap]);
    }),
  );

  it.live("a label stands a gap further in than an icon, and a gap from the icon beside it", () =>
    Effect.gen(function* () {
      const part = yield* mounted;
      const { cap } = part.given(name, size);
      const label = part(name, "label");
      const start = part(name, "start");

      expect(textOf(label).left - boxOf(label).left).toBeCloseTo(cap + 6, 3);
      expect(boxOf(label).right - textOf(label).right).toBeCloseTo(cap + 6, 3);
      expect(textOf(start).left - boxOf(start.querySelector("svg")).right).toBeCloseTo(6, 3);
      expect(boxOf(start).right - textOf(start).right).toBeCloseTo(cap + 6, 3);
    }),
  );

  it.live("a field's icons sit in its caps, and its text a gap behind and before them", () =>
    Effect.gen(function* () {
      const part = yield* mounted;
      const { cap } = part.given(name, size);
      const input = part(name, "input");
      const field = boxOf(input);

      const [leading, trailing] = Array.from(
        input.parentElement?.querySelectorAll("svg") ?? [],
        boxOf,
      );

      expect((leading?.left ?? 0) - field.left).toBe(cap);
      expect((leading?.top ?? 0) - field.top).toBe(cap);
      expect(field.right - (trailing?.right ?? 0)).toBe(cap);
      expect(field.bottom - (trailing?.bottom ?? 0)).toBe(cap);
      expect(getComputedStyle(input).paddingLeft).toBe(`${cap + line + 6}px`);
      expect(getComputedStyle(input).paddingRight).toBe(`${cap + line + 6}px`);
      // Without an icon the text starts at the cap, where the icon would.
      expect(getComputedStyle(part(name, "bare")).paddingLeft).toBe(`${cap}px`);
      expect(getComputedStyle(part(name, "bare")).paddingRight).toBe(`${cap}px`);
    }),
  );

  it.live("a field's buttons fill its caps, their marks as far from its ends as an icon's", () =>
    Effect.gen(function* () {
      const part = yield* mounted;
      const { height, cap } = part.given(name, size);
      const number = boxOf(part(name, "number"));
      const minus = boxOf(part(name, "decrement").querySelector("svg"));
      const plus = boxOf(part(name, "increment").querySelector("svg"));
      const combobox = boxOf(part(name, "combobox"));
      const chevron = boxOf(part(name, "trigger").querySelector("svg"));

      expect([minus.width, minus.height]).toEqual([line, line]);
      expect([minus.left - number.left, minus.top - number.top]).toEqual([cap, cap]);
      expect(number.right - plus.right).toBeCloseTo(cap, 3);
      expect(boxOf(part(name, "increment")).width).toBe(height);
      expect(getComputedStyle(part(name, "number")).paddingLeft).toBe(`${cap + line + 6}px`);
      expect([chevron.width, chevron.height]).toEqual([line, line]);
      expect(combobox.right - chevron.right).toBeCloseTo(cap, 3);
      expect(chevron.top - combobox.top).toBe(cap);
      // A framed field's text starts at the cap, as an input's does.
      expect(getComputedStyle(part(name, "combobox")).paddingLeft).toBe(`${cap}px`);
    }),
  );

  it.live("a field's label and caption start where its icon does, a gap from the field", () =>
    Effect.gen(function* () {
      const part = yield* mounted;
      const input = part(name, "input");
      const icon = boxOf(input.parentElement?.querySelector("svg"));
      const label = part(name, "field-label");
      const caption = part(name, "caption");

      expect(textOf(label).left).toBe(icon.left);
      expect(textOf(caption).left).toBe(icon.left);
      expect(boxOf(input).top - boxOf(label).bottom).toBe(6);
      expect(boxOf(caption).top - boxOf(input).bottom).toBe(6);
      // Each is one line of the field's, so the three lines and the icon are one rhythm.
      expect([boxOf(label).height, boxOf(caption).height]).toEqual([line, line]);
    }),
  );

  it.live("a corner follows the size, smoothed where the browser draws corner shapes", () =>
    Effect.gen(function* () {
      const part = yield* mounted;

      for (const control of ["label", "input", "number", "combobox"]) {
        const computed = getComputedStyle(part(name, control));

        expect(computed.borderRadius, control).toBe(cornerOf(part.given(name, size).corner));

        if (smooth) {
          expect(computed.getPropertyValue("corner-shape"), control).toBe("superellipse(1.5)");
        }
      }
    }),
  );
});

describe.each(densityNames)("at the %s density", (density) => {
  it.live("sizes that a finger's target makes one height have one corner", () =>
    Effect.gen(function* () {
      const part = yield* mounted;

      const drawn = sizes.map((size) => {
        const label = part(`${size} ${density}`, "label");

        return {
          height: label.getBoundingClientRect().height,
          corner: getComputedStyle(label).borderRadius,
        };
      });

      for (const one of drawn) {
        for (const other of drawn) {
          if (one.height === other.height) expect(one.corner).toBe(other.corner);
        }
      }

      // Under a mouse every size has a height of its own, so the rule compares nothing there.
      // Under a finger the small and the medium size are both the target's height.
      if (media.coarse) expect(drawn[0]?.height).toBe(drawn[1]?.height);
    }),
  );
});

it.live("an edge is a shadow and takes no room, and forced colors draw it as an outline", () =>
  Effect.gen(function* () {
    const part = yield* mounted;

    for (const control of ["label", "input"]) {
      const computed = getComputedStyle(part("md default", control));
      const { outlineStyle, outlineWidth, outlineOffset } = computed;

      expect(computed.borderTopWidth, control).toBe("0px");
      expect(computed.boxShadow === "none", control).toBe(media.forcedColors);
      // The hairline, which forced colors drop: an outline of one pixel inside the box is the
      // edge there, so the box keeps its size.
      // `Forced.edge` writes the outline under forced colors alone.
      expect(
        media.forcedColors ? `${outlineStyle} ${outlineWidth} ${outlineOffset}` : outlineStyle,
        control,
      ).toBe(media.forcedColors ? "solid 1px -1px" : "none");
    }
  }),
);

it.live("the focus ring is 2px of the fill behind and 2px of the ring's, outside the box", () =>
  Effect.gen(function* () {
    const part = yield* mounted;

    for (const control of ["label", "only", "input"]) {
      const element = part("md default", control);
      const resting = placeOf(element);

      expect(ringOf(element), control).toBeUndefined();
      yield* focusByKeyboard(element);
      expect(ringOf(element), control).toBe("outside");
      // Drawn by a shadow or an outline, so focus moves nothing.
      expect(placeOf(element), control).toEqual(resting);

      const { outlineStyle, outlineWidth, outlineOffset, boxShadow } = getComputedStyle(element);

      // The outline is there for forced colors, where it is the ring: 2px, 2px off the box.
      expect(`${outlineStyle} ${outlineWidth} ${outlineOffset}`, control).toBe("solid 2px 2px");
      // Outside them it is transparent, and the shadow's first two layers are the ring: the
      // box's own corner carries it, so its outer corner is the control's plus 4px.
      expect(boxShadow === "none", control).toBe(media.forcedColors);
      element.blur();
    }
  }),
);
