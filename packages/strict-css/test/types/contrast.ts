// What the check of contrast takes in the types: the shape of each statement, a surface's opaque
// fill and the placeholder of a field's control. Each refused program is under a
// `@ts-expect-error`, beside the one that answers it, which must compile. The ratios are the
// build's (test/compiler/contrast.test.ts).
import type * as Html from "effect/ui/html/Html";

import * as Cond from "../../src/Cond.ts";
import * as Contrast from "../../src/Contrast.ts";
import * as Css from "../../src/Css.ts";
import * as Style from "../../src/effect-ui/Style.ts";
import * as Forced from "../../src/Forced.ts";
import * as Look from "../../src/Look.ts";
import * as Motion from "../../src/Motion.ts";
import * as Part from "../../src/Part.ts";
import * as Recipe from "../../src/Recipe.ts";
import * as Surface from "../../src/Surface.ts";
import * as Token from "../../src/Token.ts";
import * as TypeScale from "../../src/TypeScale.ts";
import { strictCss } from "../../src/Vite.ts";
import { size } from "../animated.ts";

declare const h: Html.H<never>;

const forced = Cond.forcedColors;

// --- What the colors draw ------------------------------------------------------------------------

Look.make({ color: "#171717", contrast: Contrast.mark });

Look.make({
  contrast: {
    rest: Contrast.nothing({ because: "unchecked, the box draws its edge alone" }),
    [Cond.checked]: Contrast.mark,
  },
});

// Round c3 K3, K4: text of #eeeeee on white at 1.16:1, and text shown under the pointer alone,
// were taken by a statement that said no reason and that no report listed.
// @ts-expect-error -- nothing to read, with no reason
Look.make({ color: "#eeeeee", contrast: Contrast.nothing });

// @ts-expect-error -- and a blank one
Look.make({ color: "#eeeeee", contrast: Contrast.nothing({ because: "" }) });

Look.make({ opacity: 0.5, contrast: Contrast.inactive });

// @ts-expect-error -- a statement written as text
Look.make({ contrast: "text" });

// @ts-expect-error -- a branch whose value is no statement
Look.make({ contrast: { rest: Contrast.text, [Cond.hover]: "mark" } });

// @ts-expect-error -- a color where a statement is
Look.make({ contrast: "#000000" });

// --- What an element lies on ---------------------------------------------------------------------

const ground = Surface.ground("typesGround", { fill: "#ffffff", ink: "#171717" });

const raised = Surface.make(ground, {
  label: "typesRaised",
  fill: "#f4f4f4",
  ink: "#171717",
});

Look.make({ on: [ground] });

Look.make({ on: [raised, ground], color: "#171717" });

Look.merge(
  Surface.own({ label: "contrast1", fill: Css.rgb(0, 0, 0, 0.6), ink: "#ffffff" }),
  Look.make({ on: Surface.unknown }),
);

// @ts-expect-error -- no surface
Look.make({ on: [] });

// @ts-expect-error -- a look that is no surface
Look.make({ on: [Look.make({ color: "#000000" })] });

// @ts-expect-error -- a surface by its name
Look.make({ on: ["typesRaised"] });

// @ts-expect-error -- two looks that both say what they lie on
Look.merge(Look.make({ on: [ground] }), Look.make({ on: [raised] }));

Look.replace(Look.make({ on: [ground] }), Look.make({ on: [raised] }));

// --- A surface's fill ----------------------------------------------------------------------------

Surface.make(ground, {
  label: "typesOpaqueHex",
  fill: "#ffffffff",
  ink: "#171717",
});

Surface.make(ground, {
  label: "typesOpaqueRgb",
  fill: Css.rgb(255, 255, 255, 1),
  ink: "#171717",
});

Surface.make(ground, {
  label: "typesTransparent",
  // @ts-expect-error -- a fill that lets what is under it show
  fill: "transparent",
  ink: "#171717",
});

Surface.make(ground, {
  label: "typesHexAlpha",
  // @ts-expect-error -- a hex color of an alpha below its last step
  fill: "#ffffff80",
  ink: "#171717",
});

Surface.make(ground, {
  label: "typesShortAlpha",
  // @ts-expect-error -- a short hex color with an alpha
  fill: "#fff8",
  ink: "#171717",
});

Surface.make(ground, {
  label: "typesRgbAlpha",
  // @ts-expect-error -- a constructor given a literal alpha below 1
  fill: Css.rgb(255, 255, 255, 0.5),
  ink: "#171717",
});

// @ts-expect-error -- a ground of a fill that lets the browser's canvas show
Surface.ground("typesSeeThrough", { fill: "transparent", ink: "#171717" });

// A ground's fill and ink are the page's: under forced colors the browser draws its Canvas and
// CanvasText, and a surface of it may carry a pair of its own.
const answering = Surface.ground("typesAnswering", { fill: "#ffffff", ink: "#171717" });

Surface.make(answering, {
  label: "typesPaired",
  fill: "#f4f4f4",
  ink: "#171717",
  forced: Forced.pair("highlight"),
});

Surface.make(answering, {
  label: "typesForcedByHand",
  // @ts-expect-error -- a fill under forced colors by hand
  fill: { rest: "#f4f4f4", [forced]: Css.system("Canvas") },
  ink: "#171717",
});

// @ts-expect-error -- a ground is themed by Surface.make
Token.theme(ground, { fill: "#000000" });

// A surface is a look: it merges, and Look.omit takes its statement out for an override.
const surfaced = Look.merge(raised, Look.make({ paddingInline: "1rem" }));

Part.override(
  Part.make("part", Part.noFacts, { tokens: [ground] }),
  Look.omit(surfaced, ["surface"]),
);

// --- A placeholder ---------------------------------------------------------------------------------

const field = Look.merge(
  Surface.own({ label: "contrast2", fill: "#ffffff", ink: "#171717" }),
  Look.make({ "::placeholder": { color: "#5c5c5c" } }),
);

// An input's own fill is set, so these are held for the placeholder alone.
const bare = Surface.own({ label: "contrast3", fill: "#ffffff", ink: "#171717" });

Style.on(h, "input", field);

Style.on(h, "textarea", field);

Style.on(h, "div", bare);

// @ts-expect-error -- an input whose placeholder is the engine's grey
Style.on(h, "input", bare);

// @ts-expect-error -- a textarea whose placeholder is the engine's grey
Style.on(h, "textarea", bare);

const part = Part.make("part", Part.noFacts);

Style.on(h, "input", Recipe.make(part, { base: field }));

Style.on(
  h,
  "input",
  Recipe.make(part, {
    base: bare,
    variants: {
      size: Recipe.withDefault(
        {
          sm: Look.make({ "::placeholder": { color: "#5c5c5c" } }),
          lg: Look.make({ "::placeholder": { color: "#4c4c4c" } }),
        },
        "sm",
      ),
    },
  }),
  { props: { size: undefined } },
);

// @ts-expect-error -- a recipe whose base and cases leave the placeholder to the engine
Style.on(h, "input", Recipe.make(part, { base: bare }));

// A placeholder colored in some cells alone is the engine's grey in the others.
const wide = Look.merge(
  Surface.own({ label: "contrast4", fill: "#ffffff", ink: "#171717" }),
  Look.make({ "::placeholder": { color: { [Cond.minWidth("48rem")]: "#5c5c5c" } } }),
);

// @ts-expect-error -- an input whose placeholder is the engine's grey where no branch holds
Style.on(h, "input", wide);

Style.on(
  h,
  "input",
  Look.merge(
    Surface.own({ label: "contrast5", fill: "#ffffff", ink: "#171717" }),
    Look.make({
      "::placeholder": { color: { rest: "#5c5c5c", [Cond.minWidth("48rem")]: "#4c4c4c" } },
    }),
  ),
);

// An element held by a record under another name is held as `h`'s of its tag.
// @ts-expect-error -- an input whose placeholder is the engine's grey
Style.on({ search: h.input }, "search", bare);

Style.on({ search: h.input }, "search", field);

// The engine fills these where no look does: #ededed on a button's ButtonFace is 1.02:1, on a
// mark's yellow 1.09:1.
const label = Look.make({ color: "#ededed" });

// @ts-expect-error -- a button the engine fills
Style.on(h, "button", label);

// @ts-expect-error -- a mark the engine fills
Style.on(h, "mark", label);

// @ts-expect-error -- a select the engine fills
Style.on(h, "select", label);

Style.on(h, "mark", Surface.own({ label: "contrast6", fill: "transparent", ink: "#ededed" }));

// A fill set under a condition alone is the engine's at rest: #ffffff on Chromium's ButtonFace
// #efefef is 1.15:1, on WebKit's #c0c0c0 1.82:1 (scratchpad/verify-b2-contrast F2). A surface's
// fill has a value at rest.
Surface.own({
  label: "contrast7",
  // @ts-expect-error -- a fill only while the pointer is on it
  fill: { [Cond.hover]: "#003d82" },
  ink: "#ffffff",
});

Style.on(
  h,
  "button",
  Surface.own({
    label: "contrast8",
    fill: { rest: "#0050a8", [Cond.hover]: "#003d82" },
    ink: "#ffffff",
  }),
);

// S2: the engine fills and colors a button, an input, a select, a textarea, an option, a mark and
// a dialog, and colors a link: ButtonText on a #0050a8 surface is 2.71:1, a link's #0000ee 1.21:1,
// MarkText #000000 on #003d82 1.99:1, and a dialog's white text on its own Canvas 1:1
// (scratchpad/verify-b2-contrast F1, F13). Each is drawn with a Surface at rest.

// @ts-expect-error -- a dialog whose fill is Canvas
Style.on(h, "dialog", Look.make({ color: "#ffffff" }));

// @ts-expect-error -- an option whose fill is the engine's
Style.on(h, "option", Look.make({ color: "#171717" }));

// @ts-expect-error -- a button drawn clear, whose text is ButtonText
Style.on(h, "button", Surface.clear);

Style.on(h, "button", Look.merge(Surface.clear, Look.make({ color: "inherit" })));

// @ts-expect-error -- a link whose text is LinkText
Style.on(h, "a", Look.make({ textDecorationLine: "underline" }));

// @ts-expect-error -- a link whose text is the element around it's, which the build cannot know
Style.on(h, "a", Look.make({ color: "inherit" }));

// @ts-expect-error -- a color set only while hovered is the engine's at rest
Style.on(h, "a", Look.make({ color: { [Cond.hover]: "#003d82" } }));

// @ts-expect-error -- an input that colors no placeholder: the engine's grey
Style.on(h, "input", Surface.own({ label: "contrastBare", fill: "#ffffff", ink: "#171717" }));

const inked = Surface.own({ label: "contrast9", fill: "transparent", ink: "#171717" });

Style.on(h, "button", inked);

Style.on(h, "select", inked);

Style.on(h, "mark", inked);

Style.on(h, "a", Look.make({ color: "#0050a8" }));

Style.on(h, "dialog", Surface.own({ label: "contrast10", fill: "#ffffff", ink: "#171717" }));

Style.on(
  h,
  "input",
  Surface.own({ label: "contrast11", fill: "#ffffff", ink: "#171717", placeholder: "#5c5c5c" }),
);

Style.on(
  h,
  "textarea",
  Surface.make(ground, {
    label: "contrast12",
    fill: "#ffffff",
    ink: "#171717",
    placeholder: "#5c5c5c",
  }),
);

// A decor draws no text a reader reads: an input of a checkbox or a range, a button of an icon
// alone. It owes no placeholder, and the engine's text color is read nowhere.
Style.on(h, "input", Surface.decor({ fill: "#0050a8" }));

Style.on(h, "button", Surface.decor({ fill: "#0050a8" }));

// A recipe sets it in its base or in every case of a variant.
Style.on(
  h,
  "a",
  Recipe.make(part, {
    base: Look.empty,
    variants: {
      tone: Recipe.withDefault(
        { quiet: Look.make({ color: "#404040" }), loud: Look.make({ color: "#0050a8" }) },
        "quiet",
      ),
    },
  }),
  { props: { tone: undefined } },
);

Style.on(
  h,
  // @ts-expect-error -- a case that leaves the link's text to the engine
  "a",
  Recipe.make(part, {
    base: Look.empty,
    variants: {
      tone: Recipe.withDefault(
        { quiet: Look.make({ color: "#404040" }), loud: Look.empty },
        "quiet",
      ),
    },
  }),
  { props: { tone: undefined } },
);

// The schemes an app draws: each once, one at least, both in the order color-scheme writes them
// (test/compiler/options.test.ts holds the same to the run, for a config of JavaScript).
strictCss({ schemes: ["light"] });

strictCss({ schemes: ["dark"] });

strictCss({ schemes: ["light", "dark"] });

// @ts-expect-error -- both in the other order: one spelling, as the command's --schemes light,dark
strictCss({ schemes: ["dark", "light"] });

// @ts-expect-error -- one scheme twice
strictCss({ schemes: ["light", "light"] });

// @ts-expect-error -- no scheme
strictCss({ schemes: [] });

// @ts-expect-error -- a scheme as text
strictCss({ schemes: "dark" });

// @ts-expect-error -- a scheme that is no scheme
strictCss({ schemes: ["normal"] });

// A part writes no scheme inline, where no check reads it: a surface or a look holds one
// (test/compiler/contrast.test.ts refuses the same when the facts are made).
// @ts-expect-error -- a part's facts that write colorScheme in every state
Part.facts({ writes: ["colorScheme"] });

// @ts-expect-error -- a part's facts that write color-scheme in some states
Part.facts({ sometimes: ["color-scheme"] });

// `all` resets color-scheme with every property: an inline `all: initial` draws the light scheme
// under a dark root (scratchpad/verify-s2-schemes all-initial).
// @ts-expect-error -- a part's facts that write all in some states
Part.facts({ sometimes: ["all"] });

Part.facts({ writes: ["opacity"], sometimes: ["transform"] });

// A list of names built elsewhere is text the types do not hold: the facts refuse it when made.
const written: ReadonlyArray<string> = ["transform"];

Part.facts({ sometimes: written });

// --- S8: large text is a statement of a size the check reads ------------------------------------

Contrast.large({ fontSize: size("1.5rem") });

Contrast.large({ fontSize: size("24px") });

Contrast.large({ fontSize: size("18pt") });

Contrast.large({ fontSize: size("2.25rem") });

Contrast.large({ fontSize: size("19px"), fontWeight: 700 });

Contrast.large({ fontSize: size("1.2rem"), fontWeight: 800 });

Contrast.large({ fontSize: size("14pt"), fontWeight: 900 });

// @ts-expect-error -- below 24px
Contrast.large({ fontSize: size("1.4rem") });

// @ts-expect-error -- and in px
Contrast.large({ fontSize: size("23px") });

// @ts-expect-error -- and in pt
Contrast.large({ fontSize: size("17pt") });

// @ts-expect-error -- a keyword the check does not read as a size
Contrast.large({ fontSize: "larger" });

// @ts-expect-error -- bold, below 18.67px
Contrast.large({ fontSize: size("18px"), fontWeight: 700 });

// @ts-expect-error -- a weight below bold
Contrast.large({ fontSize: size("1.2rem"), fontWeight: 600 });

// Round gemini1: 24px is large at any weight, and a look of no weight sets none, so a weight of
// its own merges with it.
Contrast.large({ fontSize: size("1.5rem"), fontWeight: 600 });

Look.merge(Contrast.large({ fontSize: size("1.5rem") }), Look.make({ fontWeight: 600 }));

// @ts-expect-error -- no weight a font has
Contrast.large({ fontSize: size("1.5rem"), fontWeight: 5000 });

// Round c3: every other `on` is a list, so a list of Surface.unknown alone is taken, by the run
// too; beside a surface it says two things.
const onRegion = Surface.make(
  Surface.ground("contrastOnGround", { fill: "#ffffff", ink: "#171717" }),
  {
    label: "contrastOnRegion",
    fill: "#f5f5f5",
    ink: "#171717",
  },
);

// @ts-expect-error -- Surface.unknown beside a surface
Look.make({ color: "#171717", on: [Surface.unknown, onRegion] });

Look.make({ color: "#171717", on: [Surface.unknown] });

Look.make({ color: "#171717", on: Surface.unknown });

// Round c1: the types took a contrast of rest alone on Surface.own, which the run refuses.
Surface.own({
  label: "contrastRestAlone",
  fill: "#ffffff",
  ink: "#171717",
  // @ts-expect-error -- one value is written without branches
  contrast: { rest: Contrast.mark },
});

// @ts-expect-error -- and on a look
Look.make({ color: "#171717", contrast: { rest: Contrast.mark } });

// Round c2 N1, N2: a line through the glyphs, or a stroke over them, in the ground's color left
// no glyph pixel in Chromium, Firefox and WebKit.
// @ts-expect-error -- a line thicker than 0.15em
Look.make({ textDecorationLine: "line-through", textDecorationThickness: "1.5em" });

// @ts-expect-error -- a thickness past 2px
Look.make({ textDecorationThickness: "3px" });

// @ts-expect-error -- in a frame of keyframes too
Motion.keyframes({ to: { textDecorationThickness: "0.2em" } });

// @ts-expect-error -- a stroke of text
Look.make({ WebkitTextStrokeWidth: "0.3em" });

export const thinLines = [
  Look.make({ textDecorationThickness: "from-font" }),
  Look.make({ textDecorationThickness: "0.15em" }),
  Look.make({ textDecorationThickness: "0.08em" }),
  Look.make({ WebkitTextStrokeWidth: 0 }),
  // Round c3: a link's underline of 1px and 2px, and no line or stroke in any unit.
  Look.make({ textDecorationThickness: { rest: "1px", [Cond.hover]: "2px" } }),
  Look.make({ textDecorationThickness: "0px" }),
  Look.make({ WebkitTextStrokeWidth: "0em" }),
];

// Round c2: sizes at the statement's own boundary, a fluid size whose least bound is large, and a
// size written as JavaScript prints no number. A text size is a size of a type scale.
const fluids = TypeScale.make({
  large: Css.fluid("1.5rem", Css.plus("1rem", "3vw"), "3.5rem"),
  small: Css.fluid("1rem", Css.plus("1rem", "3vw"), "2.5rem"),
  wide: Css.fluid("1.5rem", "4vw", "3rem"),
  xLarge: "x-large",
  large18: "large",
});

// @ts-expect-error -- S8: a size no scale made
Contrast.large({ fontSize: "1.5rem" });

export const largeAtBounds = [
  Contrast.large({ fontSize: size("18.67px"), fontWeight: 700 }),
  Contrast.large({ fontSize: size("1.17rem"), fontWeight: 700 }),
  Contrast.large({ fontSize: size("1.1875rem"), fontWeight: 700 }),
  Contrast.large({ fontSize: fluids.large }),
];

// @ts-expect-error -- 1.50rem is 1.5rem as JavaScript prints it
TypeScale.make({ heading: "1.50rem" });

// @ts-expect-error -- a fluid size whose least bound is not large
Contrast.large({ fontSize: fluids.small });

// @ts-expect-error -- just under 18.667px
Contrast.large({ fontSize: size("18.66px"), fontWeight: 700 });

// The types took a scale merged with the statement, which the build refused.
// @ts-expect-error -- large text drawn at half its size
Look.merge(Contrast.large({ fontSize: size("24px") }), Look.make({ color: "#848484", scale: 0.5 }));

Look.merge(
  Contrast.large({ fontSize: size("24px") }),
  Look.make({ color: "#848484", rotate: "90deg" }),
);

// @ts-expect-error -- the statement is a look of its own, with its size
Look.make({ color: "#848484", contrast: Contrast.large });

// Round c2: the types' refusal of a color of highlighted text was held by no type test.
// @ts-expect-error -- selected text takes its color from a Surface's ink
Look.make({ "::selection": { color: "#171717" } });

// @ts-expect-error -- and found text
Look.make({ "::target-text": { WebkitTextFillColor: "#171717" } });

// Round c3 K2b: a file input's button is filled by the engine (ButtonFace), which the build does
// not read: #767676 was drawn at 3.95:1 on Chromium's.
// @ts-expect-error -- the file button's color with no fill of its own
Look.make({ "::file-selector-button": { color: "#767676" } });

// @ts-expect-error -- and a select's picker
Look.make({ "::picker(select)": { color: "#767676" } });

Look.make({
  "::file-selector-button": Surface.own({ label: "contrastFile", fill: "#ffffff", ink: "#767676" }),
});

// Round c3: what the types took and the run or the build refused.
// @ts-expect-error -- large text of a clamp of the viewport, which zoom may not double
TypeScale.make({ heading: Css.clamp("1.5rem", "4vw", "3rem") });

Look.merge(
  Contrast.large({ fontSize: size("1.5rem") }),
  // @ts-expect-error -- large text turned about an axis, which the build reads as unknown
  Look.make({ color: "#767676", rotate: Css.turned("x", "45deg") }),
);

Contrast.large({ fontSize: fluids.wide });

// Round c3: x-large is 24px at the user's size, as the contrast pass reads it.
Contrast.large({ fontSize: fluids.xLarge });

// @ts-expect-error -- large is 18px
Contrast.large({ fontSize: fluids.large18 });

// @ts-expect-error -- and given as a look of its own (round c3 K2b as written)
Look.make({ "::file-selector-button": Look.make({ color: "#767676" }) });
