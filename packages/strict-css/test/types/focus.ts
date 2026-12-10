// What `Style.on` takes of an element that takes focus (WCAG 2.2 2.4.7): a look that removes
// the browser's focus ring at rest draws a focus of its own, or the drawing that shows it around
// the element is named. Each refused program is under a `@ts-expect-error`, beside the one that
// answers it, which must compile.
import type * as Html from "effect/ui/html/Html";

import * as Cond from "../../src/Cond.ts";
import * as Style from "../../src/effect-ui/Style.ts";
import * as Look from "../../src/Look.ts";
import * as Part from "../../src/Part.ts";
import * as Recipe from "../../src/Recipe.ts";

declare const h: Html.H<never>;

const bare = Look.make({ outlineStyle: "none", color: "#171717" });

const ringed = Look.make({
  outlineStyle: { rest: "none", [Cond.focusVisible]: "solid" },
  outlineWidth: "2px",
});

// An element of a control's tag takes focus.

// @ts-expect-error -- a button whose look removes the ring and draws no focus
Style.on(h, "button", bare);

// @ts-expect-error -- the same by an outline of no width, and of a transparent color
Style.on(h, "a", Look.make({ outlineWidth: 0, outlineColor: "transparent" }));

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
