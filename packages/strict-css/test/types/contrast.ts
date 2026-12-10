// What the check of contrast takes in the types: the shape of each statement, a surface's opaque
// fill and the placeholder of a field's control. Each refused program is under a
// `@ts-expect-error`, beside the one that answers it, which must compile. The ratios are the
// build's (test/compiler/contrast.test.ts).
import type * as Html from "effect/ui/html/Html";

import * as Cond from "../../src/Cond.ts";
import * as Contrast from "../../src/Contrast.ts";
import * as Css from "../../src/Css.ts";
import * as Style from "../../src/effect-ui/Style.ts";
import * as Look from "../../src/Look.ts";
import * as Part from "../../src/Part.ts";
import * as Recipe from "../../src/Recipe.ts";
import * as Surface from "../../src/Surface.ts";
import * as Token from "../../src/Token.ts";
import { strictCss } from "../../src/Vite.ts";

declare const h: Html.H<never>;

const forced = Cond.forcedColors;

// --- What the colors draw ------------------------------------------------------------------------

Look.make({ color: "#171717", contrast: Contrast.mark });

Look.make({ contrast: { rest: Contrast.nothing, [Cond.checked]: Contrast.mark } });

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
  name: "typesRaised",
  fill: { rest: "#f4f4f4", [forced]: Css.system("Canvas") },
  ink: { rest: "#171717", [forced]: Css.system("CanvasText") },
});

Look.make({ on: [ground] });

Look.make({ on: [raised, ground], color: "#171717" });

Look.make({ on: Surface.unknown, color: "#ffffff", backgroundColor: Css.rgb(0, 0, 0, 0.6) });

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
  name: "typesOpaqueHex",
  fill: { rest: "#ffffffff", [forced]: Css.system("Canvas") },
  ink: { rest: "#171717", [forced]: Css.system("CanvasText") },
});

Surface.make(ground, {
  name: "typesOpaqueRgb",
  fill: { rest: Css.rgb(255, 255, 255, 1), [forced]: Css.system("Canvas") },
  ink: { rest: "#171717", [forced]: Css.system("CanvasText") },
});

Surface.make(ground, {
  name: "typesTransparent",
  // @ts-expect-error -- a fill that lets what is under it show
  fill: { rest: "transparent", [forced]: Css.system("Canvas") },
  ink: { rest: "#171717", [forced]: Css.system("CanvasText") },
});

Surface.make(ground, {
  name: "typesHexAlpha",
  // @ts-expect-error -- a hex color of an alpha below its last step
  fill: { rest: "#ffffff80", [forced]: Css.system("Canvas") },
  ink: { rest: "#171717", [forced]: Css.system("CanvasText") },
});

Surface.make(ground, {
  name: "typesShortAlpha",
  // @ts-expect-error -- a short hex color with an alpha
  fill: { rest: "#fff8", [forced]: Css.system("Canvas") },
  ink: { rest: "#171717", [forced]: Css.system("CanvasText") },
});

Surface.make(ground, {
  name: "typesRgbAlpha",
  // @ts-expect-error -- a constructor given a literal alpha below 1
  fill: { rest: Css.rgb(255, 255, 255, 0.5), [forced]: Css.system("Canvas") },
  ink: { rest: "#171717", [forced]: Css.system("CanvasText") },
});

// @ts-expect-error -- a ground of a fill that lets the browser's canvas show
Surface.ground("typesSeeThrough", { fill: "transparent", ink: "#171717" });

const answering = Surface.ground("typesAnswering", {
  fill: { rest: "#ffffff", [forced]: Css.system("Canvas") },
  ink: { rest: "#171717", [forced]: Css.system("CanvasText") },
});

Surface.make(answering, {
  name: "typesUnanswered",
  // @ts-expect-error -- the ground's fill answers forced colors, and this one does not
  fill: "#f4f4f4",
  ink: { rest: "#171717", [forced]: Css.system("CanvasText") },
});

// @ts-expect-error -- a ground is themed by Surface.make
Token.theme(ground, { fill: "#000000" });

// A surface is a look: it merges, and Look.omit takes its statement out for an override.
const surfaced = Look.merge(raised, Look.make({ paddingInline: "1rem" }));

Part.override(Part.make(Part.noFacts, { tokens: [ground] }), Look.omit(surfaced, ["surface"]));

// --- A placeholder ---------------------------------------------------------------------------------

const field = Look.make({
  color: "#171717",
  backgroundColor: "#ffffff",
  "::placeholder": { color: "#5c5c5c" },
});

// An input's own fill is set, so these are held for the placeholder alone.
const bare = Look.make({ color: "#171717", backgroundColor: "#ffffff" });

Style.on(h, "input", field);

Style.on(h, "textarea", field);

Style.on(h, "div", bare);

// @ts-expect-error -- an input whose placeholder is the engine's grey
Style.on(h, "input", bare);

// @ts-expect-error -- a textarea whose placeholder is the engine's grey
Style.on(h, "textarea", bare);

const part = Part.make(Part.noFacts);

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
const wide = Look.make({
  color: "#171717",
  backgroundColor: "#ffffff",
  "::placeholder": { color: { [Cond.minWidth("48rem")]: "#5c5c5c" } },
});

// @ts-expect-error -- an input whose placeholder is the engine's grey where no branch holds
Style.on(h, "input", wide);

Style.on(
  h,
  "input",
  Look.make({
    color: "#171717",
    backgroundColor: "#ffffff",
    "::placeholder": { color: { rest: "#5c5c5c", [Cond.minWidth("48rem")]: "#4c4c4c" } },
  }),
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

Style.on(h, "mark", Look.make({ color: "#ededed", backgroundColor: "transparent" }));

// A fill set under a condition alone is the engine's at rest: #ffffff on Chromium's ButtonFace
// #efefef is 1.15:1, on WebKit's #c0c0c0 1.82:1 (scratchpad/verify-b2-contrast F2).
Style.on(
  h,
  // @ts-expect-error -- a button filled only while the pointer is on it
  "button",
  Look.make({ color: "#ffffff", backgroundColor: { [Cond.hover]: "#003d82" } }),
);

Style.on(
  h,
  "button",
  Look.make({ color: "#ffffff", backgroundColor: { rest: "#0050a8", [Cond.hover]: "#003d82" } }),
);

// The engine colors the text of these where no look does: ButtonText on a #0050a8 surface is
// 2.71:1, a link's #0000ee 1.21:1, MarkText #000000 on #003d82 1.99:1, and a dialog's white text
// on its own Canvas 1:1 (scratchpad/verify-b2-contrast F1, F13). The build reads the surface's
// ink in their place, which they do not inherit.
const ghost = Look.make({ backgroundColor: "transparent" });

// @ts-expect-error -- a button whose text is ButtonText
Style.on(h, "button", ghost);

// @ts-expect-error -- an input whose text is FieldText
Style.on(h, "input", Look.merge(ghost, Look.make({ "::placeholder": { color: "#5c5c5c" } })));

// @ts-expect-error -- a select whose text is FieldText
Style.on(h, "select", ghost);

// @ts-expect-error -- a textarea whose text is FieldText
Style.on(h, "textarea", Look.merge(ghost, Look.make({ "::placeholder": { color: "#5c5c5c" } })));

// @ts-expect-error -- a mark whose text is MarkText
Style.on(h, "mark", Look.make({ backgroundColor: "#003d82" }));

// @ts-expect-error -- a link whose text is LinkText
Style.on(h, "a", Look.make({ textDecorationLine: "underline" }));

// @ts-expect-error -- a dialog whose fill is Canvas
Style.on(h, "dialog", Look.make({ color: "#ffffff" }));

// @ts-expect-error -- a dialog whose text is CanvasText
Style.on(h, "dialog", Look.make({ backgroundColor: "#0050a8" }));

// @ts-expect-error -- a color set only while hovered is the engine's at rest
Style.on(h, "a", Look.make({ color: { [Cond.hover]: "#003d82" } }));

const inked = Look.make({ color: "#171717", backgroundColor: "transparent" });

Style.on(h, "button", inked);

Style.on(h, "select", inked);

Style.on(h, "mark", inked);

Style.on(h, "a", Look.make({ color: "#0050a8" }));

Style.on(h, "a", Look.make({ WebkitTextFillColor: "#0050a8" }));

Style.on(h, "dialog", Look.make({ color: "#171717", backgroundColor: "#ffffff" }));

Style.on(h, "input", Look.merge(inked, Look.make({ "::placeholder": { color: "#5c5c5c" } })));

// An element that says it draws no text a reader reads leaves its text's color to the engine.
Style.on(h, "button", Look.make({ backgroundColor: "#0050a8", contrast: Contrast.nothing }));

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
