// What `Style.on` takes of an element that takes focus (WCAG 2.2 2.4.7): a look that removes
// the browser's focus ring at rest draws a focus of its own, or the drawing that shows it around
// the element is named. Each refused program is under a `@ts-expect-error`, beside the one that
// answers it, which must compile.
import type * as Html from "effect/ui/html/Html";

import * as Cond from "../../src/Cond.ts";
import * as Css from "../../src/Css.ts";
import * as Style from "../../src/effect-ui/Style.ts";
import * as Look from "../../src/Look.ts";
import * as Part from "../../src/Part.ts";
import * as Recipe from "../../src/Recipe.ts";
import * as Surface from "../../src/Surface.ts";
import * as Token from "../../src/Token.ts";

declare const h: Html.H<never>;

const bare = Look.merge(
  Surface.own({ name: "focus1", fill: "transparent", ink: "#171717" }),
  Look.make({ outlineStyle: "none" }),
);

const ringed = Look.merge(
  Surface.own({ name: "focus2", fill: "transparent", ink: "#171717" }),
  Look.make({ outlineStyle: { rest: "none", [Cond.focusVisible]: "solid" }, outlineWidth: "2px" }),
);

// An element of a control's tag takes focus.

// @ts-expect-error -- a button whose look removes the ring and draws no focus
Style.on(h, "button", bare);

// @ts-expect-error -- the same by an outline of no width, and of a transparent color
Style.on(h, "a", Look.make({ color: "#171717", outlineWidth: 0, outlineColor: "transparent" }));

Style.on(h, "button", ringed);

// An element that takes no focus may remove the ring.
Style.on(h, "div", bare);

// The ring drawn by the field around the element: `focus: { within }` names it.
const frame = Recipe.make(Part.make(Part.noFacts), {
  base: Look.make({
    outlineStyle: { rest: "none", [Cond.focusWithin]: "solid" },
    outlineWidth: "2px",
  }),
});

Style.on(h, "button", bare, { focus: { within: frame } });

// @ts-expect-error -- a drawing that shows no focus around it
Style.on(h, "button", bare, { focus: { within: Look.make({ color: "#171717" }) } });

// A part whose element is no control and takes focus says so in its facts.
const panel = Part.make(Part.facts({ focusable: true }));

const plain = Part.make(Part.facts({}));

// @ts-expect-error -- a focusable part's element whose look removes the ring
Style.on(h, "div", Recipe.make(panel, { base: bare }));

Style.on(h, "div", Recipe.make(plain, { base: bare }));

// A recipe shows the focus in a case of a variant, or a compound.
Style.on(
  h,
  "div",
  Recipe.make(panel, {
    base: bare,
    variants: { tone: { quiet: ringed, loud: Look.empty } },
  }),
  { props: { tone: "quiet" } },
);

// A highlighted item removes the ring in a case: its fill shows the focus while it is
// highlighted, and its base keeps the browser's ring.
Style.on(
  h,
  "div",
  Recipe.make(panel, {
    base: Look.make({ color: "#171717" }),
    variants: { highlighted: Recipe.flag(Look.make({ outlineColor: "transparent" })) },
  }),
  { props: { highlighted: true } },
);

// @ts-expect-error -- focusable is true or left out
Part.facts({ focusable: false });

// A branch shows focus where it is the element's own focus, alone or beside whether forced
// colors are on. Each of these removes the ring and shows none in some state of the page or of
// the element: focused and unfocused pixels are the same there (scratchpad/verify-b1-rules).
const fv = Cond.focusVisible;

const printed = Look.merge(
  Surface.own({ name: "focus3", fill: "transparent", ink: "#171717" }),
  Look.make({
    outlineWidth: "2px",
    outlineStyle: { rest: "none", [Cond.and(Cond.print, fv)]: "solid" },
  }),
);

const light = Look.merge(
  Surface.own({ name: "focus4", fill: "transparent", ink: "#171717" }),
  Look.make({
    outlineWidth: "2px",
    outlineStyle: { rest: "none", [Cond.and(Cond.not(Cond.dark), fv)]: "solid" },
  }),
);

const pointed = Look.merge(
  Surface.own({ name: "focus5", fill: "transparent", ink: "#171717" }),
  Look.make({
    outlineWidth: "2px",
    outlineStyle: { rest: "none", [Cond.and(fv, Cond.hover)]: "solid" },
  }),
);

const unfocused = Look.merge(
  Surface.own({ name: "focus6", fill: "transparent", ink: "#171717" }),
  Look.make({ outlineStyle: { rest: "none", [Cond.not(fv)]: "none" } }),
);

const row = Cond.mark("focusTypesRow");

const around = Look.merge(
  Surface.own({
    name: "focus7",
    fill: { rest: "#ffffff", [Cond.within(row, fv)]: "#e6f0fb" },
    ink: "#171717",
  }),
  Look.make({ outlineStyle: "none" }),
);

// @ts-expect-error -- a focus shown under print alone
Style.on(h, "button", printed);

// @ts-expect-error -- a focus shown outside the dark scheme alone
Style.on(h, "button", light);

// @ts-expect-error -- a focus shown while the pointer is on it alone
Style.on(h, "button", pointed);

// @ts-expect-error -- no focus: the branch is where the element is not focused
Style.on(h, "button", unfocused);

// @ts-expect-error -- the focus of another element, around this one
Style.on(h, "button", around);

// Beside forced colors, a focus shows in every state of the page.
Style.on(
  h,
  "button",
  Look.merge(
    Surface.own({ name: "focus8", fill: "transparent", ink: "#171717" }),
    Look.make({
      outlineWidth: "2px",
      outlineStyle: { rest: "none", [fv]: "solid", [Cond.and(Cond.forcedColors, fv)]: "double" },
    }),
  ),
);

// A width of 0 alone takes no ring away: the browser's draws at any width.
Style.on(
  h,
  "button",
  Look.merge(
    Surface.own({ name: "focus9", fill: "transparent", ink: "#171717" }),
    Look.make({ outlineWidth: "0px" }),
  ),
);

// Round b2 of the verification (scratchpad/verify-b2-rules, draw2): each of these removes the ring
// and shows no focus where forced colors are off, and focusing changes no pixel in Chromium,
// Firefox and WebKit in the light, dark and reduced pages.
Style.on(
  h,
  // @ts-expect-error -- a focus shown under forced colors alone
  "button",
  Look.merge(
    Surface.own({ name: "focus10", fill: "#ffffff", ink: "#171717" }),
    Look.make({
      outlineStyle: { rest: "none", [Cond.and(Cond.forcedColors, fv)]: "solid" },
      outlineWidth: "2px",
    }),
  ),
);

Style.on(
  h,
  // @ts-expect-error -- the ring taken away outside print, with no rest
  "button",
  Look.merge(
    Surface.own({ name: "focus11", fill: "#ffffff", ink: "#171717" }),
    Look.make({ outlineStyle: { [Cond.not(Cond.print)]: "none" } }),
  ),
);

Style.on(
  h,
  // @ts-expect-error -- the ring taken away where forced colors are off
  "button",
  Look.merge(
    Surface.own({ name: "focus12", fill: "#ffffff", ink: "#171717" }),
    Look.make({ outlineStyle: { rest: "solid", [Cond.not(Cond.forcedColors)]: "none" } }),
  ),
);

Style.on(
  h,
  // @ts-expect-error -- a branch of focus that is none
  "button",
  Look.merge(
    Surface.own({ name: "focus13", fill: "#ffffff", ink: "#171717" }),
    Look.make({ outlineStyle: { rest: "none", [fv]: "none" } }),
  ),
);

Style.on(
  h,
  // @ts-expect-error -- a branch of focus that is transparent
  "button",
  Look.merge(
    Surface.own({ name: "focus14", fill: "#ffffff", ink: "#171717" }),
    Look.make({ outlineColor: { rest: "transparent", [fv]: "transparent" } }),
  ),
);

Style.on(
  h,
  // @ts-expect-error -- a focus in the cursor, which draws nothing on the element
  "button",
  Look.merge(
    Surface.own({ name: "focus15", fill: "#ffffff", ink: "#171717" }),
    Look.make({ outlineStyle: "none", cursor: { rest: "default", [fv]: "pointer" } }),
  ),
);

Style.on(
  h,
  // @ts-expect-error -- a focus in the order of the layers
  "button",
  Look.merge(
    Surface.own({ name: "focus16", fill: "#ffffff", ink: "#171717" }),
    Look.make({ outlineStyle: "none", zIndex: { rest: 0, [fv]: 1 } }),
  ),
);

Style.on(
  h,
  // @ts-expect-error -- a focus that draws the fill at rest
  "button",
  Look.merge(
    Surface.own({ name: "focus17", fill: { rest: "#ffffff", [fv]: "#ffffff" }, ink: "#171717" }),
    Look.make({ outlineStyle: "none" }),
  ),
);

Style.on(
  h,
  // @ts-expect-error -- a focus of a pseudo-element that draws what it draws at rest
  "button",
  Look.merge(
    Surface.own({ name: "focus18", fill: "#ffffff", ink: "#171717" }),
    Look.make({
      outlineStyle: "none",
      "::after": { content: Css.str(""), opacity: { rest: 1, [fv]: 1 } },
    }),
  ),
);

// Chromium draws its own ring in the outline's color: one of alpha 0 takes it away.
Style.on(
  h,
  // @ts-expect-error -- a hex color of four digits and alpha 0
  "button",
  Look.merge(
    Surface.own({ name: "focus19", fill: "#ffffff", ink: "#171717" }),
    Look.make({ outlineColor: "#0000" }),
  ),
);

Style.on(
  h,
  // @ts-expect-error -- a hex color of eight digits and alpha 0
  "button",
  Look.merge(
    Surface.own({ name: "focus20", fill: "#ffffff", ink: "#171717" }),
    Look.make({ outlineColor: "#0068d600" }),
  ),
);

Style.on(
  h,
  // @ts-expect-error -- a color made with alpha 0
  "button",
  Look.merge(
    Surface.own({ name: "focus21", fill: "#ffffff", ink: "#171717" }),
    Look.make({ outlineColor: Css.alpha("#0068d6", 0) }),
  ),
);

// An opaque color keeps the ring: a hex of six digits that ends in 0 among them.
Style.on(
  h,
  "button",
  Look.merge(
    Surface.own({ name: "focus22", fill: "#ffffff", ink: "#171717" }),
    Look.make({ outlineColor: "#0068d0" }),
  ),
);

Style.on(
  h,
  "button",
  Look.merge(
    Surface.own({ name: "focus23", fill: "#ffffff", ink: "#171717" }),
    Look.make({ outlineColor: "#00000080" }),
  ),
);

// The ring taken away where the element is not focused, and drawn where it is.
Style.on(
  h,
  "button",
  Look.merge(
    Surface.own({ name: "focus24", fill: "#ffffff", ink: "#171717" }),
    Look.make({ outlineStyle: { rest: "solid", [Cond.not(fv)]: "none" }, outlineWidth: "2px" }),
  ),
);

// A focus in the fill, beside forced colors off, shows where they are off.
Style.on(
  h,
  "button",
  Look.merge(
    Surface.own({
      name: "focus25",
      fill: { rest: "#ffffff", [Cond.and(Cond.not(Cond.forcedColors), fv)]: "#e6f0fb" },
      ink: "#171717",
    }),
    Look.make({ outlineStyle: "none" }),
  ),
);

// A focus in a pseudo-element that draws something.
Style.on(
  h,
  "button",
  Look.merge(
    Surface.own({ name: "focus26", fill: "#ffffff", ink: "#171717" }),
    Look.make({
      outlineStyle: "none",
      "::after": { content: Css.str(""), opacity: { rest: 0, [fv]: 1 } },
    }),
  ),
);

// A drawing named to show the focus around the element shows it where forced colors are off too.
Style.on(h, "button", bare, {
  focus: {
    // @ts-expect-error -- a ring around it under forced colors alone
    within: Look.make({
      outlineStyle: { rest: "none", [Cond.and(Cond.forcedColors, Cond.focusWithin)]: "solid" },
      outlineWidth: "2px",
    }),
  },
});

// Round b3 of the verification (scratchpad/verify-b3-rules, draw3): each of these has a branch of
// focus that draws nothing in its cell, and focused and unfocused pixels are the same in light,
// dark and reduced pages of Chromium, Firefox and WebKit.
const shown = Surface.own({ name: "focusShown", fill: "#ffffff", ink: "#171717" });

Style.on(
  h,
  // @ts-expect-error -- an outline drawn by focus in a transparent color
  "button",
  Look.merge(
    shown,
    Look.make({
      outlineStyle: { rest: "none", [fv]: "solid" },
      outlineWidth: "2px",
      outlineColor: "transparent",
    }),
  ),
);

Style.on(
  h,
  // @ts-expect-error -- an outline drawn by focus at a width of 0
  "button",
  Look.merge(
    shown,
    Look.make({ outlineStyle: { rest: "none", [fv]: "solid" }, outlineWidth: "0px" }),
  ),
);

Style.on(
  h,
  // @ts-expect-error -- an offset by focus of an outline whose style is none
  "button",
  Look.merge(
    shown,
    Look.make({ outlineStyle: "none", outlineOffset: { rest: "0px", [fv]: "2px" } }),
  ),
);

Style.on(
  h,
  // @ts-expect-error -- a width by focus of an outline whose style is none
  "button",
  Look.merge(
    shown,
    Look.make({ outlineStyle: "none", outlineWidth: { rest: "0px", [fv]: "2px" } }),
  ),
);

Style.on(
  h,
  // @ts-expect-error -- a border's color by focus, with no border style
  "button",
  Look.merge(
    shown,
    Look.make({ outlineStyle: "none", borderColor: { rest: "#d4d4d4", [fv]: "#0068d6" } }),
  ),
);

Style.on(
  h,
  // @ts-expect-error -- a fill of ::before by focus, with no content to draw it in
  "button",
  Look.merge(
    shown,
    Look.make({
      outlineStyle: "none",
      "::before": Surface.decor({ fill: { rest: "transparent", [fv]: "#0068d6" } }),
    }),
  ),
);

// Chromium draws its ring in the outline's color: a token or a value by test that may be
// transparent takes it away as `transparent` does (scratchpad/verify-b3-rules tokenClear,
// whenClear).
const clearRing = Token.vars("focusTypesClear", { ring: "transparent" });

Style.on(
  h,
  // @ts-expect-error -- an outline color of a token whose default is transparent
  "button",
  Look.merge(shown, Look.make({ outlineColor: clearRing.ring })),
);

Style.on(
  h,
  // @ts-expect-error -- an outline color that is transparent on a wide page
  "button",
  Look.merge(
    shown,
    Look.make({ outlineColor: Css.when([[Cond.minWidth("40rem"), "transparent"]], "#0068d6") }),
  ),
);

// Each of these shows the focus: a ring whose color focus gives, a border drawn by focus, and a
// pseudo-element with content.
Style.on(
  h,
  "button",
  Look.merge(
    shown,
    Look.make({
      outlineStyle: "solid",
      outlineWidth: "2px",
      outlineColor: { rest: "transparent", [fv]: "#0068d6" },
    }),
  ),
);

Style.on(
  h,
  "button",
  Look.merge(
    shown,
    Look.make({
      outlineStyle: "none",
      borderStyle: "solid",
      borderColor: { rest: "#d4d4d4", [fv]: "#0068d6" },
    }),
  ),
);

Style.on(
  h,
  "button",
  Look.merge(
    shown,
    Look.make({
      outlineStyle: "none",
      "::before": Look.merge(
        Surface.decor({ fill: { rest: "transparent", [fv]: "#0068d6" } }),
        Look.make({ content: Css.str("") }),
      ),
    }),
  ),
);

// A recipe whose base removes the ring and whose one case alone draws the focus: drawn with the
// other case, the button shows none (scratchpad/verify-b3-author T3).
const pill = Recipe.make(Part.make(Part.noFacts), {
  base: Look.merge(shown, Look.make({ outlineStyle: "none" })),
  variants: {
    look: {
      ringed: Look.make({ outlineStyle: { rest: "none", [fv]: "solid" }, outlineWidth: "2px" }),
      quiet: Look.empty,
    },
  },
});

// @ts-expect-error -- the case that draws no focus
Style.on(h, "button", pill, { props: { look: "quiet" } });

Style.on(h, "button", pill, { props: { look: "ringed" } });

declare const either: "ringed" | "quiet";

// @ts-expect-error -- props that may choose the case that draws none
Style.on(h, "button", pill, { props: { look: either } });

// A look of an input that draws no text says so, and states no placeholder it never draws.
Style.on(
  h,
  "input",
  Look.merge(Surface.decor({ fill: "transparent" }), Look.make({ accentColor: "#0068d6" })),
);
