// A style module: a card's looks, the contract of its root, a theme and a dynamic property.
import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Token from "@kutur-kit/strict-css/Token";

import { edge, motion, palette, ring, space } from "./tokens.css.ts";

const selected = Cond.state("selected");

/**
 * The card's root. It marks a selected card with `data-selected`, so a look on it may read that
 * state. A caller may set every property but `boxShadow`, which draws the edge and the ring, and
 * may theme the palette.
 */
export const root = Part.deny(
  Part.facts({ states: { selected: true } }),
  ["boxShadow"],
  ["--palette"],
);

export const card = Look.make({
  display: "grid",
  rowGap: "0.5rem",
  // A group: one key, one class, one declaration.
  paddingBlock: space.card,
  paddingInline: space.card,
  borderRadius: "0.5rem",
  color: palette.text,
  // A cascade: the value at rest, then each condition's. A later step that applies wins.
  backgroundColor: [palette.surface, Cond.hover(Css.mix(palette.text, 4, palette.surface))],
  boxShadow: [edge, selected(Css.shadows(edge, ring))],
  transitionProperty: Css.props("backgroundColor", "boxShadow"),
  transitionDuration: Css.times("120ms", motion.scale),
});

/** A theme: other values for some of a group, on an element and what it holds. */
export const dense = Token.theme(space, { card: "0.5rem" });

export const brand = Token.theme(palette, { accent: Css.lightDark("#7c3aed", "#a78bfa") });

/** How much of a task is done: a number the view sets. */
export const done = Token.dynamic("done", "%", 0);

export const bar = Look.make({
  blockSize: "0.25rem",
  inlineSize: done,
  backgroundColor: palette.accent,
});

export const title = Look.make({ fontSize: "1rem", fontWeight: 600, marginBlock: 0 });
