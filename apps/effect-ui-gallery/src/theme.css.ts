// A style module: the gallery's theme, as one recipe for `<html>`. Each variant sets one group
// of @kutur-kit/ui's knobs, so the four choices combine.
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Surface from "@kutur-kit/strict-css/Surface";
import * as Token from "@kutur-kit/strict-css/Token";
import { page, themes } from "@kutur-kit/ui/looks";
import { corners, ground, palette, scale, type } from "@kutur-kit/ui/tokens";

// The full gallery has a sticky header. Embedded examples omit it.
export const headerSize = "3.5rem";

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

// Under forced colors the browser draws the user's palette in place of an accent.
const accent = (ink: Css.Value<"color", never>) =>
  Token.theme(palette, { accent: ink, onAccent: Css.lightDark("#ffffff", "#0a0a0a") });

const violet = accent(colors.violet);

const large = Token.theme(corners, { radius: "1rem" });

const roomy = Token.theme(scale, { density: 1.125 });

/**
 * The class of `<html>`, for `Style.htmlClass`: the page's colors and type, the scheme and the
 * picked themes. The server renders it, so the first paint has it, and the top layer inherits
 * it. The package's defaults need no theme.
 */
export const html = Recipe.make(Part.make("gallery/html", Part.noFacts, { tokens: themes }), {
  base: Look.merge(
    page.root,
    // The gallery's own typefaces, which src/styles.css loads.
    Token.theme(type, {
      sans: Css.fontStack("Geist Variable", "system-ui", "sans-serif"),
      mono: Css.fontStack("Geist Mono Variable", "ui-monospace", "monospace"),
    }),
  ),
  variants: {
    stickyHeader: Recipe.flag(Look.make({ scrollPaddingBlockStart: Css.plus(headerSize, "5px") })),
    // The system's scheme is the build's, which states both on the root.
    scheme: {
      system: Look.empty,
      light: Surface.page(ground, { scheme: "light" }),
      dark: Surface.page(ground, { scheme: "dark" }),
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
  blue: Surface.decor({ fill: colors.blue }),
  mono: Surface.decor({ fill: colors.mono }),
  violet: Surface.decor({ fill: colors.violet }),
  green: Surface.decor({ fill: colors.green }),
  amber: Surface.decor({ fill: colors.amber }),
  rose: Surface.decor({ fill: colors.rose }),
};

/** Themes for one region of a page: rounder corners, larger controls, another brand. */
export const region = Look.merge(large, roomy, violet);
