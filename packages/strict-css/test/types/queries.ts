// Queries of the page, of a container and of the browser, and a scope: what the types take and
// refuse, and the literal each constructor gives. Every `@ts-expect-error` is a refusal; an
// unused one is an error. test/cond.test.ts holds the run to the same programs, and
// test/seam/cases.ts holds the two to each other.
import * as Cond from "../../src/Cond.ts";
import * as Look from "../../src/Look.ts";
import * as Token from "../../src/Token.ts";

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

const holds = <T extends true>(): T | undefined => undefined;

const card = Cond.mark("queriesCard");

const slot = Cond.mark("queriesSlot");

const tone = Token.vars("queriesTone", { ink: "#000000", gap: "1rem" });

// === 1. The literals ============================================================================

holds<Equal<ReturnType<typeof Cond.minAspectRatio<16, 9>>, "@min-aspect-ratio:16:9">>();

holds<Equal<typeof Cond.grid, "@grid">>();

holds<Equal<ReturnType<typeof Cond.overflowBlock<"paged">>, "@overflow-block=paged">>();

holds<
  Equal<ReturnType<typeof Cond.viewportSegments<"vertical", 2>>, "@vertical-viewport-segments=2">
>();

holds<
  Equal<ReturnType<typeof Cond.supportsSelector<":target-current">>, "@selector(:target-current)">
>();

holds<Equal<ReturnType<typeof Cond.supportsFontTech<"color-COLRv1">>, "@font-tech:color-COLRv1">>();

const stuckTop = Cond.stuck(card, "block-start");

holds<Equal<typeof stuckTop, "~stuck(queriesCard):block-start">>();

const inScope = Cond.scope(card, slot);

holds<Equal<typeof inScope, "~scope(queriesCard to queriesSlot)">>();

const inked = Cond.token(card, tone.ink, "#0068d6");

holds<Equal<typeof inked, "~style(queriesCard:--queriesTone.ink=#0068d6)">>();

// === 2. What says more, and what never holds at once ===========================================

Look.make({
  opacity: {
    rest: 1,
    [Cond.scrollable(card)]: 0.8,
    [Cond.scrollable(card, "block")]: 0.6,
    [Cond.scrollable(card, "block-end")]: 0.4,
  },
  zIndex: { rest: 0, [Cond.stuck(card)]: { rest: 1, [Cond.stuck(card, "block-start")]: 2 } },
  color: {
    rest: "#000000",
    [Cond.within(card)]: "#000001",
    [Cond.scope(card, slot)]: "#000002",
  },
  paddingBlockStart: {
    rest: "1rem",
    [Cond.minBlockSize(card, "10rem")]: "2rem",
    [Cond.minBlockSize(card, "20rem")]: "3rem",
  },
  paddingBlockEnd: {
    rest: "1rem",
    [Cond.overflowBlock("paged")]: "2rem",
    [Cond.overflowBlock("scroll")]: "3rem",
  },
});

Look.make({
  columnGap: {
    rest: "1rem",
    [Cond.token(card, tone.ink, "#000001")]: "2rem",
    [Cond.token(card, tone.ink, "#000002")]: "3rem",
  },
});

Look.make({
  opacity: { rest: 1, [Cond.minAspectRatio(16, 9)]: 0, [Cond.minAspectRatio(4, 3)]: 0.5 },
});

Look.make({
  // @ts-expect-error -- a scope and a hover can both hold
  opacity: { rest: 1, [Cond.scope(card, slot)]: 0, [Cond.hover]: 0.5 },
});

// === 3. Refused ================================================================================

// @ts-expect-error -- a ratio's sides are whole numbers above 0
Cond.minAspectRatio(16, 0);

// @ts-expect-error -- a number of bits is a whole number above 0
Cond.minColor(1.5);

// @ts-expect-error -- `overflow-inline` is none or scroll
Cond.overflowInline("paged");

// @ts-expect-error -- an engine is asked of a pseudo-class, not of a mark
Cond.supportsSelector(Cond.within(card));

// @ts-expect-error -- no engine reads incremental fonts
Cond.supportsFontTech("incremental");

// @ts-expect-error -- a size is above 0
Cond.minBlockSize(card, "0rem");

// @ts-expect-error -- the physical edges are refused: block-start is the flow's
Cond.stuck(card, "top");

// @ts-expect-error -- `both` is snapped along each axis: join the two
Cond.snapped(card, "both");

// @ts-expect-error -- a scope's limit is another mark
Cond.scope(card, card);

// @ts-expect-error -- a scope has no negation
Cond.not(Cond.scope(card, slot));

// @ts-expect-error -- a branch is in one scope
Cond.and(Cond.scope(card, slot), Cond.scope(slot, card));

// @ts-expect-error -- the token is a color
Cond.token(card, tone.ink, "1rem");

// @ts-expect-error -- equivalent ratios cannot be true and false at once
Cond.and(Cond.minAspectRatio(8, 6), Cond.not(Cond.minAspectRatio(4, 3)));
