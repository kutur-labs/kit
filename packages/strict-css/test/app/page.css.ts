// A style module: every kind of thing a compiled module holds, each drawn by view.ts.
import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Token from "@kutur-kit/strict-css/Token";

import { ink, progress, space, tone, wash } from "./tokens.css.ts";

const on = Cond.state("on");

/** An element of the page's own that says when it is on, and lets a caller set its color. */
export const toggle = Part.allow(Part.facts({ states: { on: true } }), ["color", "--tone"]);

export const card = Look.make({
  display: "block",
  color: ink.fg,
  backgroundColor: ink.bg,
  paddingInline: "32px",
  paddingBlock: space.gap,
  borderRadius: "6px",
});

/** Set after `card`, its longhand is drawn over the group. */
export const indented = Look.make({ paddingInlineStart: "16px" });

export const stepped = Look.make({
  color: ["#000001", Cond.hover("#000002"), on("#000003")],
  backgroundColor: wash(20),
  fontSize: ["14px", Cond.minWidth(1)("15px")],
});

export const brand = Token.theme(tone, { base: "#7c3aed" });

export const meter = Part.allow(Part.plain, ["backgroundColor"]);

export const bar = Look.make({
  inlineSize: progress,
  blockSize: "4px",
  backgroundColor: tone.base,
});

export const quoted = Look.pseudo("::before", { content: Css.str("a }"), color: ink.accent });

const held = Look.keyframes({ from: { opacity: 0.5 }, to: { opacity: 0.5 } });

export const dimmed = Look.make({ animationName: held, animationDuration: "100s" });

const row = Cond.mark("row");

export const rowLook = row.look;

export const cell = Look.make({ opacity: [0.75, row.within(Cond.hover)(1)] });

export const stack = Look.each([1, 2], (step) => ({ display: "grid", rowGap: `${step * 4}px` }));

/** Plain data stays as it is. */
export const columns = 3;

/** A build-time value: other style modules import it, and no compiled module has it. */
export const quiet = wash(8);
