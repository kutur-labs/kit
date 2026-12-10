// Pseudo-elements and conditions of selectors: what the types take and refuse. Every
// `@ts-expect-error` is a refusal; an unused one is an error. test/selectors.test.ts holds the
// run to the same programs.
import * as Cond from "../../src/Cond.ts";
import * as Highlight from "../../src/Highlight.ts";
import * as Look from "../../src/Look.ts";
import * as Part from "../../src/Part.ts";
import * as ShadowPart from "../../src/ShadowPart.ts";
import * as Surface from "../../src/Surface.ts";
import * as ViewTransition from "../../src/ViewTransition.ts";

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

const holds = <T extends true>(): T | undefined => undefined;

// === 1. Pseudo-elements of one engine or two, and those written under each engine's name =======

Look.make({
  "::scroll-marker": { color: "#102030" },
  "::scroll-marker-group": { display: "flex" },
  "::scroll-button(inline-start)": { opacity: 0.5 },
  "::column": { scrollSnapAlign: "center" },
  "::picker(select)": { appearance: "base-select" },
  "::slider-thumb": { inlineSize: "1rem" },
  "::slider-track": { blockSize: "4px" },
  "::scrollbar": { inlineSize: "8px" },
  "::scrollbar-thumb": Surface.decor({ fill: "#102030" }),
  "::view-transition": { position: "fixed" },
});

// @ts-expect-error -- "::-webkit-slider-thumb": write ::slider-thumb: the stylesheet writes each engine's name of it
Look.make({ "::-webkit-slider-thumb": { inlineSize: "1rem" } });

// @ts-expect-error -- "::scroll-button(up)": a physical side
Look.make({ "::scroll-button(up)": { opacity: 0.5 } });

// @ts-expect-error -- "::scroll-button(*)": every button at once
Look.make({ "::scroll-button(*)": { opacity: 0.5 } });

// @ts-expect-error -- no browser applies "paddingBlock" to ::search-text
Look.make({ "::search-text": { paddingBlock: "1px" } });

// @ts-expect-error -- "::slider-thumbs" is no pseudo-element a look draws
Look.make({ "::slider-thumbs": { color: "#102030" } });

// === 2. A highlight and a part of a shadow tree ================================================

const hit = Highlight.make("hit");

holds<Equal<typeof hit, Highlight.Name<"hit">>>();

holds<Equal<ReturnType<typeof Highlight.pseudoElement<"hit">>, "::highlight(hit)">>();

Look.make({ [Highlight.pseudoElement(hit)]: Surface.decor({ fill: "#fde047" }) });

// @ts-expect-error -- a name has no digit first
Highlight.make("1hit");

// @ts-expect-error -- a keyword of CSS is no name
Highlight.make("none");

// @ts-expect-error -- a name a script registers is one `make` gave
Highlight.pseudoElement("hit");

// @ts-expect-error -- "a b" is no name
Look.make({ "::highlight(a b)": { color: "#000" } });

// @ts-expect-error -- no browser applies "fontWeight" to a highlight
Look.make({ [Highlight.pseudoElement(hit)]: { fontWeight: 700 } });

const label = ShadowPart.make("label");

Look.make({
  [ShadowPart.pseudoElement(label)]: {
    paddingBlock: "1px",
    color: { rest: "#000", [Cond.hover]: "#fff" },
  },
});

// @ts-expect-error -- a part's name is one `make` gave
ShadowPart.pseudoElement("label");

// @ts-expect-error -- a contract leaves no pseudo-element with an argument to a caller
Part.make(Part.noFacts, { allow: [], pseudos: ["::highlight(hit)"] });

Part.make(Part.noFacts, { allow: [], pseudos: ["::scrollbar-thumb", "::slider-thumb"] });

// === 3. A view transition's pseudo-elements ====================================================

const hero = ViewTransition.make("hero", {
  group: { animationName: { [Cond.reducedMotion]: "none" } },
});

const slow = ViewTransition.makeClass("slow", { group: { animationDuration: "1s" } });

const oldOfHero = ViewTransition.pseudoElement(hero, "old");

const newOfSlow = ViewTransition.pseudoElement(slow, "new");

holds<Equal<typeof oldOfHero, "::view-transition-old(hero)">>();

holds<Equal<typeof newOfSlow, "::view-transition-new(*.slow)">>();

holds<Equal<typeof hero, ViewTransition.ViewTransition<"hero">>>();

export const root = Look.make({
  [ViewTransition.pseudoElement(hero, "imagePair")]: { isolation: "auto" },
  [ViewTransition.pseudoElement(slow, "new")]: {
    animationDuration: { rest: "300ms", [Cond.activeViewTransitionType("slide")]: "1s" },
  },
});

const dotted = ViewTransition.make("a.b", { group: { animationName: "none" } });

// @ts-expect-error -- a key of a look names a transition of letters, digits, `-` and `_`
ViewTransition.pseudoElement(dotted, "old");

// @ts-expect-error -- every transition at once
Look.make({ "::view-transition-old(*)": { zIndex: 1 } });

// @ts-expect-error -- a part is group, imagePair, old or new
ViewTransition.pseudoElement(hero, "image-pair");

// === 4. Conditions ===========================================================================

const row = Cond.mark("row");

const cell = Cond.mark("cell");

holds<Equal<typeof Cond.activeViewTransition, ":active-view-transition">>();

holds<Equal<ReturnType<typeof Cond.state<"busy">>, ":state(busy)">>();

holds<Equal<ReturnType<typeof Cond.nth<2, 1, "row", never>>, ":nth-child(2n+1 of ~row)">>();

Look.make({
  opacity: { rest: 1, [Cond.state("busy")]: 0.5 },
  // A marker is before the current one, the current one or after it.
  scale: {
    rest: 1,
    [Cond.targetCurrent]: 1.25,
    [Cond.targetBefore]: 0.75,
    [Cond.targetAfter]: 0.75,
  },
  // Two places of two marks are counted apart, and may both hold: one is nested in the other.
  zIndex: { rest: 0, [Cond.nth(2, 1, row)]: { rest: 1, [Cond.nth(2, 1, cell)]: 2 } },
  // Two languages: an element is in one.
  quotes: { rest: "auto", [Cond.lang("en")]: "none", [Cond.lang("fr")]: "auto" },
});

// @ts-expect-error -- a name has no digit first
Cond.state("1busy");

// @ts-expect-error -- a keyword of CSS is no name
Cond.activeViewTransitionType("none");

// @ts-expect-error -- two places of one mark that no child is at both of
Cond.and(Cond.nth(2, 1, row), Cond.nth(2, 0, row));

Cond.and(Cond.nth(2, 1, row), Cond.nth(2, 0, cell));

// @ts-expect-error -- in two languages
Cond.and(Cond.lang("en"), Cond.lang("fr"));

// @ts-expect-error -- in two languages, in any case
Cond.and(Cond.lang("EN"), Cond.lang("de-DE"));

Cond.and(Cond.lang("de-DE"), Cond.lang("de-Latn"));

Cond.and(Cond.lang("en"), Cond.lang("en_US"));

// @ts-expect-error -- a scroll marker is before the current one or is it
Cond.and(Cond.targetBefore, Cond.targetCurrent);

// @ts-expect-error -- a transition of a type is a transition
Cond.and(Cond.activeViewTransitionType("slide"), Cond.not(Cond.activeViewTransition));

// @ts-expect-error -- `en` and `en-GB` can both hold, and neither says more
Look.make({ quotes: { rest: "auto", [Cond.lang("en")]: "none", [Cond.lang("en-GB")]: "auto" } });

// @ts-expect-error -- a view transition is the page's, and no state of the marked element
Cond.within(row, Cond.activeViewTransition);

// @ts-expect-error -- a count among marked elements is no state of the marked element
Cond.within(row, Cond.nth(2, 1, cell));

// @ts-expect-error -- a keyword of CSS typed by hand
Look.make({ opacity: { rest: 1, ":state(none)": 0 } });

// @ts-expect-error -- a mark's name typed by hand is held to the names of marks
Look.make({ opacity: { rest: 1, ":nth-child(2n+1 of ~Row!)": 0 } });
