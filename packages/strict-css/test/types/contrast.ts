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
  backgroundColor: "#ffffff",
  "::placeholder": { color: { [Cond.minWidth("48rem")]: "#5c5c5c" } },
});

// @ts-expect-error -- an input whose placeholder is the engine's grey where no branch holds
Style.on(h, "input", wide);

Style.on(
  h,
  "input",
  Look.make({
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
