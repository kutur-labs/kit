import { forced } from "@kutur-kit/effect-ui/conds";
import { free, page } from "@kutur-kit/effect-ui/looks";
import { corners, ground, palette, scale } from "@kutur-kit/effect-ui/tokens";
// A style module: an app's whole theme. A brand, two themes for regions, and the recipe of
// `<html>`.
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Surface from "@kutur-kit/strict-css/Surface";
import * as Token from "@kutur-kit/strict-css/Token";

/**
 * A green accent and a warmer page, in both schemes. Every formula over them follows. A theme's
 * value replaces the token's under every condition, so each restates the system color the
 * palette takes under forced colors.
 */
export const brand = Token.theme(palette, {
  accent: { rest: Css.lightDark("#0b6b3a", "#3ddc84"), [forced]: Css.system("Highlight") },
  onAccent: { rest: Css.lightDark("#ffffff", "#04210f"), [forced]: Css.system("HighlightText") },
  bg: { rest: Css.lightDark("#fcfcfa", "#0c0d0c"), [forced]: Css.system("Canvas") },
});

/** Rounder corners for one region, such as a marketing section. The brand around it stays. */
export const soft = Token.theme(corners, { radius: "1rem" });

/** Larger controls for a region with room to spare, such as a sign-up form. */
export const roomy = Token.theme(scale, { density: 1.125 });

/**
 * `<html>`: the page's colors and the brand, in the scheme an app stores. The build states both
 * schemes on the root, which the page follows where the app stores the system's; one the user
 * chose is a case of `Surface.page(ground, { scheme })`, which sets `colorScheme` over it. The server renders its class, so the first paint has it, and
 * the top layer inherits it.
 */
export const html = Recipe.make(free, {
  base: Look.merge(page.root, brand),
  variants: {
    scheme: Recipe.withDefault(
      {
        system: Look.empty,
        light: Surface.page(ground, { scheme: "light" }),
        dark: Surface.page(ground, { scheme: "dark" }),
      },
      "system",
    ),
  },
});

/** `<body>`: the size of the page's text. */
export const body = page.body;
