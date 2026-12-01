// Runs in Chromium, once per variation: the contrast of the token pairs the looks draw text and
// marks with, as the browser computes the formulas in this scheme. The audit measures the pages'
// controls, and axe-core an app's text; this holds the tokens themselves. Forced colors replace
// every color with one of the user's palette, so there is nothing of the tokens to measure there.
import { describe, expect, it } from "vitest";

import { colorOf, media, rgba, type Token } from "./page.ts";

type Rgb = readonly [number, number, number];

// A token as the color it shows over the fills under it, the lowest last: a field's fill is the
// text color over whatever it lies on, so it has no color of its own.
const shown = (...layers: ReadonlyArray<Token>): Rgb =>
  layers.reduceRight<Rgb>(
    (below, token) => {
      const [r, g, b, alpha] = rgba(colorOf(token));
      const mix = (top: number, bottom: number) => top * alpha + bottom * (1 - alpha);

      return [mix(r, below[0]), mix(g, below[1]), mix(b, below[2])];
    },
    [0, 0, 0],
  );

// WCAG 2.2's contrast ratio of two opaque colors.
const contrast = (first: Rgb, second: Rgb) => {
  const luminance = (color: Rgb) => {
    const [r = 0, g = 0, b = 0] = color.map((channel) => {
      const value = channel / 255;

      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });

    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };

  const [lighter = 0, darker = 0] = [luminance(first), luminance(second)].sort((a, b) => b - a);

  return (lighter + 0.05) / (darker + 0.05);
};

// What a field lies on: the page, a card or a dialog, and a card's footer.
const under = ["bg", "raised", "bgSubtle"] as const satisfies ReadonlyArray<Token>;

describe.skipIf(media.forcedColors)("the tokens", () => {
  // Text on the fill it is drawn on: 4.5:1 (WCAG 1.4.3).
  const text = [
    ["fg", "bg"],
    ["fgMuted", "bg"],
    ["fgMuted", "raised"],
    ["fgMuted", "bgSubtle"],
    ["fgMuted", "bgHover"],
    ["accent", "bg"],
    ["danger", "bg"],
    ["danger", "raised"],
    ["onAccent", "accent"],
    ["onDanger", "danger"],
  ] as const satisfies ReadonlyArray<readonly [Token, Token]>;

  it.each(text)("%s reads on %s", (ink, fill) => {
    expect(contrast(shown(ink), shown(fill))).toBeGreaterThanOrEqual(4.5);
  });

  // A field's value, its placeholder and the icon in its cap, on its fill over each surface.
  it.each(under)("a field's text and its placeholder read in a field on %s", (surface) => {
    const fill = shown("field", surface);

    expect(contrast(shown("fg"), fill)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(shown("fgMuted"), fill)).toBeGreaterThanOrEqual(4.5);
  });

  // A field's edge is a hairline, so its fill is what marks it at rest (WCAG 1.4.11, as the
  // audit's `hairline` option holds it).
  it.each(under)("a field's fill stands off %s", (surface) => {
    expect(contrast(shown("field", surface), shown(surface))).toBeGreaterThanOrEqual(1.05);
  });

  // The focus ring and a control's mark on the page: 3:1 (WCAG 1.4.11).
  it("the focus ring shows on the page", () => {
    expect(contrast(shown("ring"), shown("bg"))).toBeGreaterThanOrEqual(3);
  });

  // A hairline is decoration: it must show, and stay fainter than text.
  it("a hairline shows on the page without reading as text", () => {
    expect(contrast(shown("border"), shown("bg"))).toBeGreaterThan(1.1);
    expect(contrast(shown("border"), shown("bg"))).toBeLessThan(2);
  });
});
