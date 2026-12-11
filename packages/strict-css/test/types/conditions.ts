import * as Cond from "../../src/Cond.ts";
import * as Look from "../../src/Look.ts";
import * as Surface from "../../src/Surface.ts";
import * as Token from "../../src/Token.ts";
// Conditions: ordered widths, a dark page, @starting-style, :has() and container queries.
// Every `@ts-expect-error` is a refusal; an unused one is an error.
import { hover } from "../app/conds.css.ts";
import { ringed } from "../app/looks.css.ts";
import { color, space } from "../app/tokens.css.ts";

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

const holds = <T extends true>(): T | undefined => undefined;

// === 1. Widths are ordered ======================================================================

const sm = Cond.minWidth("40rem");

const md = Cond.minWidth("48rem");

const lg = Cond.minWidth("64rem");

const xl = Cond.minWidth("80rem");

holds<Equal<Cond.CompareWidth<"48rem", "40rem">, 1>>();

holds<Equal<Cond.CompareWidth<"9rem", "10rem">, -1>>();

holds<Equal<Cond.CompareWidth<"37.5rem", "37.25rem">, 1>>();

holds<Equal<Cond.CompareWidth<"37.5rem", "37rem">, 1>>();

holds<Equal<Cond.CompareWidth<"0.5rem", "0.75rem">, -1>>();

holds<Equal<Cond.CompareWidth<"48rem", "48rem">, 0>>();

holds<Equal<Cond.CompareWidth<"768px", "48rem">, never>>();

// Flat, any key order, one type.
const flat = Look.make({
  gap: { rest: space.x2, [sm]: space.x3, [md]: space.x4, [lg]: space.x6, [xl]: "2rem" },
});

const flatReordered = Look.make({
  gap: { [xl]: "2rem", [md]: space.x4, rest: space.x2, [lg]: space.x6, [sm]: space.x3 },
});

holds<Equal<typeof flat, typeof flatReordered>>();

holds<
  Equal<
    Look.FieldsOf<typeof flat>["gap"],
    {
      readonly rest: "0.5rem";
      readonly "@min-width:40rem": "0.75rem";
      readonly "@min-width:48rem": "1rem";
      readonly "@min-width:64rem": "1.5rem";
      readonly "@min-width:80rem": "2rem";
    }
  >
>();

// @ts-expect-error -- W1 two units are not compared
Look.make({ gap: { rest: 0, [Cond.minWidth("768px")]: "1rem", [lg]: "2rem" } });

// @ts-expect-error -- W2 a width nested in a wider one says nothing: they are one condition
Look.make({ gap: { rest: 0, [md]: { rest: "1rem", [sm]: "2rem" } } });

// @ts-expect-error -- W3 at least 64rem and under 40rem never holds
Cond.and(lg, Cond.not(sm));

// Two units are not compared either way: a range across them is no contradiction.
Cond.and(Cond.minWidth("768px"), Cond.not(lg));

holds<Equal<Cond.Unmet<"@min-width:768px", "@min-width:64rem">, "@min-width:64rem">>();

holds<Equal<Cond.Unmet<"@min-width:80rem", "@min-width:64rem" | ":hover">, ":hover">>();

// A range, and ranges that do not meet, flat.
const smOnly = Cond.and(sm, Cond.not(md));

Look.make({ gap: { rest: 0, [smOnly]: "1rem", [md]: "2rem" } });

// @ts-expect-error -- W4 a width and a state still can both hold: the branch for both is written
Look.make({ gap: { rest: 0, [sm]: "1rem", [md]: "2rem", [hover]: "3rem" } });

// @ts-expect-error -- W5 an exponent
Cond.minWidth("1e3px");

// @ts-expect-error -- W6 below zero
Cond.minWidth("-50px");

// @ts-expect-error -- W7 a leading zero: one width is one text
Cond.minWidth("048rem");

// @ts-expect-error -- W8 a trailing zero
Cond.minWidth("1.50rem");

// @ts-expect-error -- W9 no digit after the point
Cond.minWidth("1.rem");

declare const anyPx: `${number}px`;

// @ts-expect-error -- W10 a width that is no literal
Cond.minWidth(anyPx);

// === 2. The other conditions ==================================================================

// A dark page, for what is no colour.
holds<Equal<Cond.Page<typeof Cond.dark>, true>>();

export const edges = Token.vars("edges", { width: { rest: "1px", [Cond.dark]: "0px" } });

Look.make({ fontWeight: { rest: 400, [Cond.dark]: 500 } });

// @ts-expect-error -- S1 dark and not dark never hold together
Cond.and(Cond.dark, Cond.not(Cond.dark));

// @starting-style.
Look.make({ opacity: { rest: 1, [Cond.starting]: 0 } });

holds<Equal<Cond.Page<typeof Cond.starting>, false>>();

// @ts-expect-error -- S2 a token's default is not under @starting-style
Token.vars("x", { a: { rest: "#fff", [Cond.starting]: "#000" } });

// @ts-expect-error -- S3 starting and hover can both hold
Look.make({ opacity: { rest: 1, [Cond.starting]: 0, [hover]: 0.5 } });

// :has().
const input = Cond.mark("input");

const invalid = Cond.has(input, Cond.aria("invalid", "true"));

holds<Equal<typeof invalid, "~has(input[aria-invalid=true])">>();

Look.make({ columnRuleColor: { rest: "transparent", [invalid]: "#c00" } });

// A container query: widths of one mark are ordered, of two marks are not.
const card = Cond.mark("card");

const aside = Cond.mark("aside");

const cardMd = Cond.minInlineSize(card, "24rem");

const cardLg = Cond.minInlineSize(card, "36rem");

holds<Equal<typeof cardMd, "~min-inline-size(card):24rem">>();

Look.make({ gap: { rest: 0, [cardMd]: "1rem", [cardLg]: "2rem" } });

// @ts-expect-error -- S4 two containers
Look.make({ gap: { rest: 0, [cardMd]: "1rem", [Cond.minInlineSize(aside, "36rem")]: "2rem" } });

// @ts-expect-error -- S5 a container's width and the viewport's
Look.make({ gap: { rest: 0, [cardMd]: "1rem", [md]: "2rem" } });

holds<Equal<Cond.Page<typeof cardMd>, false>>();

// --- Position: what TypeScript itself refuses of a record, and the one thing it does not -------

const again = Cond.hover;

const fields = { color: "#000", opacity: 1 } as const;

Look.make({
  // @ts-expect-error -- P1 one condition as two keys of one branch: TypeScript reports the second (TS1117)
  color: { rest: "#000", [Cond.hover]: "#111", [Cond.hover]: "#222" },
});

Look.make({
  // @ts-expect-error -- P2 and under another name: a computed key is known by its literal type
  color: { rest: "#000", [Cond.hover]: "#111", [again]: "#222" },
});

Look.make({
  // @ts-expect-error -- P3 a key written before a spread that sets it too (TS2783)
  color: "#111",
  ...fields,
});

// P4 A key written after a spread that sets it too is no error of TypeScript's, and the later
// one is drawn. `kit/strict-css-no-spread` of @kutur-kit/oxc reports the spread.
export const later = Look.make({ ...fields, color: "#111" });

export { color, ringed };

// A focus ring says more than the focus, and the focus more than the focus within: the three
// are branches of one property with no nesting, and the one that says most is drawn.
export const focusLadder = Look.make({
  columnRuleStyle: {
    rest: "none",
    [Cond.focusWithin]: "dotted",
    [Cond.focus]: "dashed",
    [Cond.focusVisible]: "solid",
  },
});

// The two halves of a list never hold together, and a ring is never drawn without the focus.
export const halves = Look.merge(
  Surface.decor({ fill: { [Cond.odd]: "#000", [Cond.even]: "#111" } }),
  Look.make({
    textDecorationColor: { [Cond.focusVisible]: "#000", [Cond.not(Cond.focus)]: "#111" },
    display: { rest: "block", [Cond.print]: "none" },
    borderColor: { rest: "#000", [Cond.invalid]: "#111" },
  }),
);

// --- :visited draws the text's color, and every other element any property ----------------------

// S14: a browser draws only an opaque color on a visited link; a fill there lies over a fill the
// check did not read.
export const visited = Look.make({
  color: { rest: "#00e", [Cond.visited]: "#551a8b" },
  // Not a visited link: every other element, with every property.
  opacity: { rest: 1, [Cond.not(Cond.visited)]: 0.9 },
});

// @ts-expect-error -- a border's color under :visited
Look.make({ borderColor: { rest: "#00e", [Cond.visited]: "#551a8b" } });

// @ts-expect-error -- a caret's color under :visited
Look.make({ caretColor: { rest: "#00e", [Cond.visited]: "#551a8b" } });

// @ts-expect-error -- a fill under :visited and the pointer
Surface.decor({ fill: { rest: "transparent", [Cond.and(Cond.visited, Cond.hover)]: "#eee" } });

// @ts-expect-error -- an edge's color under :visited
Look.make({ borderBlockEndColor: { rest: "#00e", [Cond.visited]: "#551a8b" } });

// === Conjunctions that never hold, from the table the run reads ===============================

// @ts-expect-error -- X1 the first child is an odd one
Cond.and(Cond.first, Cond.even);

// @ts-expect-error -- X2 an only child is the first
Cond.and(Cond.onlyChild, Cond.even);

// @ts-expect-error -- X3 a page is printed or on a screen
Cond.and(Cond.print, Cond.screen);

// @ts-expect-error -- X4 a control out of its range is invalid
Cond.and(Cond.outOfRange, Cond.valid);

// @ts-expect-error -- X5 a control out of its range is invalid, and one the user left valid is valid
Cond.and(Cond.userValid, Cond.outOfRange);

// @ts-expect-error -- X6 every place of 2n+1 is odd
Cond.and(Cond.nth(2, 1), Cond.even);

// @ts-expect-error -- X7 the first is not the second
Cond.and(Cond.first, Cond.nth(0, 2));

// @ts-expect-error -- X8 at least 600px tall and under 400px
Cond.and(Cond.minHeight("600px"), Cond.not(Cond.minHeight("400px")));

// @ts-expect-error -- X9 two places counted from the last
Cond.and(Cond.last, Cond.nthLast(0, 2));

// Places that meet, and sizes of two things, are taken.
Cond.and(Cond.nth(2, 1), Cond.odd);

Cond.and(Cond.first, Cond.last);

Cond.and(Cond.nth(3, 0), Cond.even);

Cond.and(Cond.minHeight("600px"), Cond.not(Cond.minWidth("400px")));

Cond.and(Cond.minHeight("400px"), Cond.not(Cond.minHeight("600px")));

// Branches of conditions that exclude each other are no two answers for one element.
Look.make({ opacity: { rest: 1, [Cond.first]: 0, [Cond.even]: 0.5 } });

Look.make({ opacity: { rest: 1, [Cond.print]: 0, [Cond.screen]: 0.5 } });

Look.make({ opacity: { rest: 1, [Cond.outOfRange]: 0, [Cond.valid]: 0.5 } });

Look.make({ opacity: { rest: 1, [Cond.nth(0, 2)]: 0, [Cond.nth(0, 3)]: 0.5 } });

// @ts-expect-error -- X10 the last child may be an even one: neither says more
Look.make({ opacity: { rest: 1, [Cond.last]: 0, [Cond.even]: 0.5 } });

holds<Cond.Excludes<":first-child", ":nth-child(even)">>();

holds<Equal<Cond.Excludes<":first-child", ":nth-child(odd)">, false>>();

holds<Equal<Cond.Excludes<":nth-child(3n+0)", ":nth-child(even)">, false>>();

// --- Language and direction -----------------------------------------------------------------------

Look.make({ color: { rest: "#000000", [Cond.lang("zh-Hant-TW")]: "#222222" } });

Look.make({ quotes: { rest: "auto", [Cond.lang("en")]: "none" } });

Look.make({ marginInlineStart: { rest: "1px", [Cond.ltr]: "2px", [Cond.rtl]: "3px" } });

// A private tag, a grandfathered one and one in an underscore: every engine reads them.
Look.make({ color: { rest: "#000000", [Cond.lang("x")]: "#111111" } });

Look.make({ color: { rest: "#000000", [Cond.lang("i-klingon")]: "#222222" } });

Look.make({ color: { rest: "#000000", [Cond.lang("en_US")]: "#333333" } });

// @ts-expect-error -- G1 a language is one letter or more
Cond.lang("");

// @ts-expect-error -- G2 a language tag is ASCII letters and digits
Cond.lang("fr-çà");

// @ts-expect-error -- G3 a language starts with a letter
Cond.lang("12");

// @ts-expect-error -- G4 written out
Cond.lang(String("en"));

// @ts-expect-error -- G5 an element's text runs one way
Look.make({ color: { rest: "#000000", [Cond.and(Cond.ltr, Cond.rtl)]: "#111111" } });

// Round 2: a media element is playing or paused, and a caption read aloud is before or after.
// @ts-expect-error -- never both
Look.make({ opacity: { rest: 1, [Cond.and(Cond.playing, Cond.paused)]: 0 } });

// @ts-expect-error -- never both
Look.make({ opacity: { rest: 1, [Cond.and(Cond.future, Cond.past)]: 0 } });

Look.make({ opacity: { rest: 1, [Cond.and(Cond.paused, Cond.muted)]: 0 } });

// Round 3: a link is visited or not, and either is a link.
// @ts-expect-error -- never both
Look.make({ color: { rest: "#000000", [Cond.and(Cond.unvisited, Cond.visited)]: "#111111" } });

Look.make({
  color: { rest: "#000000", [Cond.unvisited]: "#0000ee", [Cond.visited]: "#551a8b" },
});

// Stage 36: a heading by its levels, and the caption read now.
holds<Equal<ReturnType<typeof Cond.headingLevel<readonly [1, 3]>>, ":heading(1,3)">>();

// @ts-expect-error -- levels out of order
Cond.headingLevel(3, 1);

// @ts-expect-error -- a level given twice
Cond.headingLevel(2, 2);

// @ts-expect-error -- a level beyond 6
Cond.headingLevel(7);

// @ts-expect-error -- a heading has a level
Cond.headingLevel();

const h1 = Cond.headingLevel(1);

const h12 = Cond.headingLevel(1, 2);

// @ts-expect-error -- two levels never hold at once
Look.make({ opacity: { rest: 1, [Cond.and(h1, Cond.headingLevel(2))]: 0 } });

// @ts-expect-error -- outside levels and one of them
Look.make({ opacity: { rest: 1, [Cond.and(Cond.not(h12), h1)]: 0 } });

// @ts-expect-error -- no heading and a level of one
Look.make({ opacity: { rest: 1, [Cond.and(Cond.not(Cond.heading), h1)]: 0 } });

Look.make({ opacity: { rest: 1, [Cond.and(Cond.not(h1), h12)]: 0 } });

Look.make({
  opacity: { rest: 1, [Cond.heading]: 0.1, [h12]: 0.2, [h1]: 0.3, [Cond.headingLevel(3)]: 0.4 },
});

// @ts-expect-error -- both can hold and neither says more
Look.make({ opacity: { rest: 1, [h12]: 0, [Cond.headingLevel(2, 3)]: 0.5 } });

// @ts-expect-error -- levels typed by hand out of order
Look.make({ opacity: { rest: 1, ":heading(2,1)": 0 } });

// @ts-expect-error -- the caption read now is not one read after it
Look.make({ opacity: { rest: 1, [Cond.and(Cond.current, Cond.future)]: 0 } });

Look.make({
  "::cue": { opacity: { rest: 1, [Cond.past]: 0.2, [Cond.current]: 1, [Cond.future]: 0.6 } },
});

// @ts-expect-error -- no element outside ::cue is in a state of a cue
Look.make({ opacity: { rest: 1, [Cond.past]: 0.5 } });

// @ts-expect-error -- nor one under another pseudo-element
Look.make({ "::before": { opacity: { rest: 1, [Cond.current]: 0.5 } } });

// @ts-expect-error -- and a negated one holds for every element
Look.make({ opacity: { rest: 1, [Cond.not(Cond.future)]: 0.5 } });

Look.make({ opacity: { rest: 1, [Cond.and(Cond.interestSource, Cond.navigationSource)]: 0.5 } });
