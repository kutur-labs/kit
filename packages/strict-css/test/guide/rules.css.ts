// Rules a value names: each is made in a style module, and is in the stylesheet where a look
// reads its value.
import * as CounterStyle from "@kutur-kit/strict-css/CounterStyle";
import * as Css from "@kutur-kit/strict-css/Css";
import * as CustomFunction from "@kutur-kit/strict-css/CustomFunction";
import * as FontFace from "@kutur-kit/strict-css/FontFace";
import * as FontFeatures from "@kutur-kit/strict-css/FontFeatures";
import * as FontPalette from "@kutur-kit/strict-css/FontPalette";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Motion from "@kutur-kit/strict-css/Motion";
import * as Page from "@kutur-kit/strict-css/Page";
import * as PositionTry from "@kutur-kit/strict-css/PositionTry";
import * as Surface from "@kutur-kit/strict-css/Surface";
import * as ViewTransition from "@kutur-kit/strict-css/ViewTransition";

// `@font-face`: a family is its faces, and a value of `fontFamily`.
const inter = FontFace.family(
  FontFace.make({
    sources: [
      FontFace.local("Inter"),
      FontFace.source(Css.url("/fonts/inter.woff2"), { format: "woff2" }),
    ],
    weight: [100, 900],
    display: "swap",
  }),
  FontFace.make({
    sources: [FontFace.source(Css.url("/fonts/inter-italic.woff2"), { format: "woff2" })],
    weight: [100, 900],
    style: "italic",
    display: "swap",
  }),
);

export const body = Look.make({ fontFamily: Css.fontStack(inter, "system-ui", "sans-serif") });

// `@font-palette-values`: the colors a family's color glyphs are drawn with, a value of
// `fontPalette`.
const muted = FontPalette.make(inter, { base: "dark", colors: [[0, "#808080"]] });

export const quiet = Look.make({ fontFamily: inter, fontPalette: muted });

// `@font-feature-values`: the font's alternates by names, which a value of
// `fontVariantAlternates` turns on. A name the rule lacks is a type error.
const alternates = FontFeatures.make(inter, {
  styleset: { rounded: [3, 5] },
  characterVariant: { slashedZero: [2] },
});

export const figures = Look.make({
  fontFamily: inter,
  fontVariantAlternates: FontFeatures.alternates(alternates, {
    styleset: ["rounded"],
    characterVariant: ["slashedZero"],
  }),
});

// `@function`: a value of one kind computed from typed parameters, and a call of it, a value of
// that kind (Chromium and WebKit).
const gutter = CustomFunction.make({ size: "length", steps: "number" }, "length", (p) =>
  Css.times(p.size, p.steps),
);

export const spaced = Look.make({
  paddingInline: CustomFunction.call(gutter, { size: "0.5rem", steps: 3 }),
});

// `@counter-style`: a value of `listStyleType`, and of a counter's `style`.
const dagger = CounterStyle.make({ system: "cyclic", symbols: ["†", "‡"], suffix: " " });

export const notes = Look.make({ listStyleType: dagger });

// `@position-try`: where an anchored element is placed when it overflows where its look places
// it. A browser tries the fallbacks in the order of the list.
const above = PositionTry.make({ positionArea: "block-start", marginBlockEnd: "4px" });

// It lies over whatever is under it where it is placed, so it paints a fill of its own.
export const popup = Look.merge(
  Surface.own({ label: "popup", fill: "#ffffff", ink: "#171717" }),
  Look.make({
    position: "absolute",
    positionArea: "block-end",
    marginBlockStart: "4px",
    positionTryFallbacks: Css.list("flip-inline", above),
  }),
);

// `@page`: the sheet an element is printed on, with its margin boxes and its first page.
const sheet = Page.make({
  size: ["a4", "portrait"],
  margins: { top: "20mm", right: "15mm", bottom: "20mm", left: "15mm" },
  boxes: { "bottom-center": { content: Css.content([Css.counter(Css.ident("page"))]) } },
  first: { margins: { top: "40mm" } },
});

export const report = Look.make({ page: sheet });

// A view transition: the name an element is snapshotted under, and the rules of that name's
// pseudo-elements. Two animations of one element are two lists of one length. A part takes no
// branch, so its keyframes move nothing: nothing could say what is drawn under reduced motion.
const fadeIn = Motion.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } });

const tintIn = Motion.keyframes({ from: { color: "#5a7a9a" } });

const hero = ViewTransition.make("hero", {
  navigation: "auto",
  // The browser moves and sizes the group: under reduced motion the stylesheet stops every
  // group, and the snapshots fade.
  group: { animationDuration: "300ms" },
  old: { animationName: "none" },
  new: {
    animationName: Css.list(fadeIn, tintIn),
    animationDuration: Css.list("200ms", "300ms"),
  },
});

export const card = Look.make({ viewTransitionName: hero });
