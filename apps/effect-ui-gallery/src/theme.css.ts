import { forced } from "@kutur-kit/effect-ui/conds";
import { free, page } from "@kutur-kit/effect-ui/looks";
import { corners, palette, scale, type } from "@kutur-kit/effect-ui/tokens";
// A style module: the gallery's theme, as one recipe for `<html>`. Each variant sets one group
// of @kutur-kit/effect-ui's knobs, so the four choices combine.
import * as Contrast from "@kutur-kit/strict-css/Contrast";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Token from "@kutur-kit/strict-css/Token";

// Each accent is the color of a fill under its `on` color and of a label on the page, so every
// pair keeps 4.5:1 both ways, in both schemes.
const colors = {
  blue: Css.lightDark("#0068d6", "#52a8ff"),
  mono: Css.lightDark("#171717", "#ededed"),
  violet: Css.lightDark("#7c3aed", "#a78bfa"),
  green: Css.lightDark("#15803d", "#4ade80"),
  amber: Css.lightDark("#b45309", "#fbbf24"),
  rose: Css.lightDark("#be123c", "#fb7185"),
};

// A theme's value replaces the token's under every condition, forced colors included, so each
// restates the system colors the palette takes there.
const accent = (ink: Css.Value<"color", never>) =>
  Token.theme(palette, {
    accent: { rest: ink, [forced]: Css.system("Highlight") },
    onAccent: {
      rest: Css.lightDark("#ffffff", "#0a0a0a"),
      [forced]: Css.system("HighlightText"),
    },
  });

const violet = accent(colors.violet);

const large = Token.theme(corners, { radius: "1rem" });

const roomy = Token.theme(scale, { density: 1.125 });

/**
 * The class of `<html>`, for `Style.htmlClass`: the page's colors and type, the scheme and the
 * picked themes. The server renders it, so the first paint has it, and the top layer inherits
 * it. The package's defaults need no theme.
 */
export const html = Recipe.make(free, {
  base: Look.merge(
    page.root,
    // The gallery's own typefaces, which src/styles.css loads.
    Token.theme(type, {
      sans: Css.fontStack("Geist Variable", "system-ui", "sans-serif"),
      mono: Css.fontStack("Geist Mono Variable", "ui-monospace", "monospace"),
    }),
  ),
  variants: {
    // The system's scheme is the build's, which states both on the root.
    scheme: {
      system: Look.empty,
      light: Look.make({ colorScheme: "light" }),
      dark: Look.make({ colorScheme: "dark" }),
    },
    accent: {
      blue: Look.empty,
      mono: accent(colors.mono),
      violet,
      green: accent(colors.green),
      amber: accent(colors.amber),
      rose: accent(colors.rose),
    },
    corner: {
      none: Token.theme(corners, { radius: "0rem" }),
      small: Look.empty,
      medium: Token.theme(corners, { radius: "0.75rem" }),
      large,
      // Every control a pill. A popup, a card and a modal surface stop at their own limits.
      full: Token.theme(corners, { radius: "9999px" }),
    },
    density: {
      compact: Look.empty,
      regular: Token.theme(scale, { density: 1 }),
      roomy,
    },
  },
});

/** The class of `<body>`: the size of the page's text. */
export const body = page.body;

/** The fill of each accent's swatch in the picker, whatever accent the page has. */
export const swatches = {
  blue: Look.make({ backgroundColor: colors.blue, contrast: Contrast.nothing }),
  mono: Look.make({ backgroundColor: colors.mono, contrast: Contrast.nothing }),
  violet: Look.make({ backgroundColor: colors.violet, contrast: Contrast.nothing }),
  green: Look.make({ backgroundColor: colors.green, contrast: Contrast.nothing }),
  amber: Look.make({ backgroundColor: colors.amber, contrast: Contrast.nothing }),
  rose: Look.make({ backgroundColor: colors.rose, contrast: Contrast.nothing }),
};

/** Themes for one region of a page: rounder corners, larger controls, another brand. */
export const region = Look.merge(large, roomy, violet);
