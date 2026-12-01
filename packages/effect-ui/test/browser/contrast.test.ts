// Runs in Chromium, once per variation: the contrast of the token pairs the looks draw text and
// marks with, as the browser computes the formulas in this scheme. The audit measures the pages'
// controls, and axe-core an app's text; this holds the tokens themselves. Forced colors replace
// every color with one of the user's palette, so there is nothing of the tokens to measure there.
import { describe, expect, it } from "vitest";

import { colorOf, media, rgba, type Token } from "./page.ts";

// WCAG 2.2's contrast ratio of two opaque colors.
const contrast = (first: Token, second: Token) => {
  const luminance = (token: Token) => {
    const [r = 0, g = 0, b = 0] = rgba(colorOf(token))
      .slice(0, 3)
      .map((channel) => {
        const value = channel / 255;

        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      });

    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };

  const [lighter = 0, darker = 0] = [luminance(first), luminance(second)].sort((a, b) => b - a);

  return (lighter + 0.05) / (darker + 0.05);
};

describe.skipIf(media.forcedColors)("the tokens", () => {
  // Text on the fill it is drawn on: 4.5:1 (WCAG 1.4.3).
  const text = [
    ["fg", "bg"],
    ["fgMuted", "bg"],
    ["fgMuted", "bgSubtle"],
    ["fgMuted", "bgHover"],
    ["accent", "bg"],
    ["danger", "bg"],
    ["onAccent", "accent"],
    ["onDanger", "danger"],
  ] as const satisfies ReadonlyArray<readonly [Token, Token]>;

  it.each(text)("%s reads on %s", (ink, fill) => {
    expect(contrast(ink, fill)).toBeGreaterThanOrEqual(4.5);
  });

  // The focus ring and a control's mark on the page: 3:1 (WCAG 1.4.11).
  it("the focus ring shows on the page", () => {
    expect(contrast("ring", "bg")).toBeGreaterThanOrEqual(3);
  });

  // A hairline is decoration: it must show, and stay fainter than text.
  it("a hairline shows on the page without reading as text", () => {
    expect(contrast("border", "bg")).toBeGreaterThan(1.1);
    expect(contrast("border", "bg")).toBeLessThan(2);
  });
});
