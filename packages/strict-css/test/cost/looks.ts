// Looks as an app writes them: a wide one, one with nested branches, and looks put together
// with a call inside a call. Each of these once cost many times what it does:
// - a field of `Look.make` was checked once for each time its look was inferred;
// - a key was asked whether it overlaps every other key of its look;
// - `Look.replace` read the slots of the look replaced through a record made for each key;
// - a `Look.merge` or `Look.replace` written as an argument had its result inferred from the
//   parameter it was given to, and so had its piped form, given to a function that takes a look;
// - every look given to a combinator was held to `Look.Any`, its keys and facts worked out;
// - each look of `Look.merge` was held to the keys of every other.
// test/cost.test.ts counts what the checker instantiates for this file.
import { pipe } from "effect/Function";

import * as Cond from "../../src/Cond.ts";
import * as Css from "../../src/Css.ts";
import * as Look from "../../src/Look.ts";
import * as Part from "../../src/Part.ts";
import * as Token from "../../src/Token.ts";
import * as TypeScale from "../../src/TypeScale.ts";

const text = TypeScale.make({ md: "0.875rem" });

const tone = Token.vars("tone", { base: "#111111", on: "#ffffff", edge: "#cccccc" });

const focused = Cond.focusVisible;

const hovered = Cond.and(Cond.hover, Cond.hoverable);

const wide = Look.make({
  boxSizing: "border-box",
  display: "inline-flex",
  position: "relative",
  flexShrink: 0,
  flexGrow: 0,
  alignItems: "center",
  justifyContent: "center",
  columnGap: "0.375rem",
  rowGap: "0.25rem",
  minInlineSize: "2rem",
  minBlockSize: "2rem",
  maxInlineSize: "100%",
  marginBlock: 0,
  marginInline: 0,
  paddingBlock: "0.25rem",
  paddingInline: "0.75rem",
  borderStyle: "none",
  borderRadius: "0.5rem",
  accentColor: tone.base,
  color: tone.on,
  fontSize: text.md,
  fontWeight: 500,
  lineHeight: "1.25rem",
  cursor: "pointer",
  userSelect: "none",
  opacity: 1,
  textDecorationLine: "none",
  textWrapMode: "nowrap",
});

const nested = Look.make({
  columnRuleStyle: {
    rest: "none",
    [Cond.forcedColors]: { rest: "solid", [focused]: "dashed" },
  },
  textUnderlineOffset: { rest: "2px", [Cond.forcedColors]: { rest: "-1px", [focused]: "2px" } },
  textDecorationStyle: { rest: "solid", [focused]: "dashed", [Cond.forcedColors]: "dashed" },
  columnRuleWidth: {
    rest: "2px",
    [Cond.forcedColors]: { rest: "1px", [focused]: { rest: "2px", [Cond.active]: "3px" } },
  },
  scale: { [Cond.active]: { rest: 0.98, [focused]: "none" } },
});

const before = Look.make({
  "::before": {
    content: Css.str(""),
    position: "absolute",
    insetBlockStart: "50%",
    insetInlineStart: { rest: "50%", [Cond.rtl]: "auto" },
    inlineSize: "2.75rem",
    blockSize: "2.75rem",
  },
});

export const control = Look.merge(wide, nested, before, Token.theme(tone, { edge: "#999999" }));

export const field = Look.merge(
  Look.replace(
    Look.merge(wide, nested),
    Look.merge(
      Look.make({ paddingInline: "0.5rem", fontWeight: 400 }),
      Look.make({ textUnderlineOffset: "-2px" }),
    ),
  ),
  Look.make({ caretColor: tone.base }),
);

export const quiet = Look.replace(
  control,
  Look.merge(
    Look.make({ accentColor: { rest: "transparent", [hovered]: tone.edge } }),
    Look.make({ borderStartStartRadius: 0, "::before": { position: "fixed" } }),
  ),
);

export const mark = Look.merge(
  Look.replace(nested, Look.make({ textDecorationStyle: "solid" })),
  Look.replace(wide, Look.make({ display: "inline-grid", marginInlineStart: "0.25rem" })),
  before,
);

const plain = Part.make("plain", Part.noFacts, { deny: ["boxShadow"] });

export const corner = Part.override(plain, Look.replace(wide, Look.make({ position: "absolute" })));

// The piped forms, alone and as the argument of a function that takes any look.
const drawn = (look: Look.Any): Look.Any => look;

export const piped = [
  drawn(pipe(wide, Look.replace(Look.make({ display: "inline-grid" })))),
  pipe(Look.replace(wide, Look.make({ position: "absolute" })), Part.override(plain)),
];
