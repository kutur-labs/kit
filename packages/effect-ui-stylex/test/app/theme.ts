// An app's whole theme: a brand, two themes for regions, and the class of <html>.

import { page } from "@kutur-kit/effect-ui-stylex/looks";
import { palette, scale, corners } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

/**
 * A green accent and a warmer page, in both schemes. Every formula over them follows. A theme's
 * value replaces the token's under every condition, so each restates the system color the
 * palette takes under forced colors.
 */
export const brand = stylex.createTheme(palette, {
  accent: {
    default: "light-dark(#0b6b3a, #3ddc84)",
    "@media (forced-colors: active)": "Highlight",
  },
  onAccent: {
    default: "light-dark(#ffffff, #04210f)",
    "@media (forced-colors: active)": "HighlightText",
  },
  bg: { default: "light-dark(#fcfcfa, #0c0d0c)", "@media (forced-colors: active)": "Canvas" },
});

/** Rounder corners for one region, such as a marketing section. The brand around it stays. */
export const soft = stylex.createTheme(corners, { radius: "1rem" });

/** Larger controls for a region with room to spare, such as a sign-up form. */
export const roomy = stylex.createTheme(scale, { density: "1.125" });

/** The scheme an app stores: the system's, or one the user chose. */
export type Scheme = "system" | "light" | "dark";

/**
 * The class of `<html>`, for `HtmlHead.htmlClass`: the page colors, the scheme and the brand. The
 * server renders it, so the first paint has it, and the top layer inherits it.
 */
export const htmlClass = (scheme: Scheme): string =>
  stylex.attrs(page.root, page[scheme], brand).class ?? "";

/** The class of `<body>`, for `HtmlHead.bodyClass`: the size of the page's text. */
export const bodyClass = stylex.attrs(page.body).class ?? "";
