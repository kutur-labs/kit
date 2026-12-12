// A style module: tabs drawn over a headless part. What the part does to its elements, one
// variant two elements share, a compound for each of its cases, and conditions that read another
// element.
import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Surface from "@kutur-kit/strict-css/Surface";

import { palette, space } from "./tokens.css.ts";

/**
 * What the part does to a tab. A state is a `data-*` attribute the part writes on the element:
 * `selected: true` is `data-selected`, there or not, and `edge: ["start", "end"]` is
 * `data-edge="start"` or `data-edge="end"`.
 */
const tabFacts = Part.facts({ states: { selected: true, edge: ["start", "end"] } });

/**
 * What it does to the indicator: `writes` are the longhands it writes in the element's inline
 * style, which no look then sets, and `vars` the custom properties it writes there, each with
 * the kind of its value. `activeWidth` is `--active-width`.
 */
const indicatorFacts = Part.facts({
  writes: ["insetInlineStart"],
  vars: { activeWidth: "length" },
});

/** The list names itself, with a container for what is inside to ask the width of. */
const list = Cond.mark("tabList");

/** A tab names itself with its facts, so another look reads its states. */
const tabMark = Cond.mark("tab", tabFacts);

export const listLook = Look.make({
  mark: list,
  containerType: "inline-size",
  position: "relative",
  display: "flex",
  // `has`: an element inside the list is a selected tab.
  borderBlockEndColor: {
    rest: "transparent",
    [Cond.has(tabMark, tabFacts.states.selected)]: palette.text,
  },
  borderBlockEndStyle: "solid",
  borderBlockEndWidth: "1px",
});

/** One variant of two elements, declared once: cases that draw nothing, and the default. */
const variant = Recipe.withDefault(Recipe.literals(["line", "pill"]), "line");

/** A caller may set anything on a tab but its color, which says which one is selected. */
export const tabPart = Part.make("app/Tabs.tab", tabFacts, { deny: ["color"], tokens: [palette] });

export const tab = Recipe.make(tabPart, {
  base: Look.merge(
    // A tab is a button, which the engine fills where no look does: its own fill, and its label's
    // color, which a state of the part, read off its facts, changes.
    Surface.own({
      label: "tab",
      fill: "transparent",
      ink: { rest: palette.accent, [tabFacts.states.selected]: palette.text },
    }),
    Look.make({
      mark: tabMark,
      // An `aria-*` attribute with a value, which the part writes too.
      fontWeight: { rest: 400, [Cond.aria("selected", "true")]: 600 },
      // The list is at least this wide: a container query of the marked element.
      paddingInline: { rest: "0.5rem", [Cond.minInlineSize(list, "30rem")]: space.pad },
      // A value of a state, and a value only some browsers draw.
      borderStartStartRadius: {
        rest: 0,
        [tabFacts.states.edge.start]: "0.5rem",
      },
      textWrapStyle: { rest: "auto", [Cond.supports("textWrapStyle", "balance")]: "balance" },
    }),
  ),
  variants: {
    // The cases and the default of `variant`, with this element's looks.
    variant: Recipe.like(variant, {
      line: Look.empty,
      pill: Look.make({ borderEndEndRadius: "9999px", borderEndStartRadius: "9999px" }),
    }),
    active: Recipe.flag(),
  },
  // While `active`, a look for each case of `variant`: `by` names the variant, and `looks` has
  // every case of it.
  compound: {
    held: {
      when: { active: true },
      by: "variant",
      looks: {
        line: Look.make({ textDecorationLine: "underline" }),
        // A held pill is a fill that holds the label: a surface of its own, whose ink is read on it.
        pill: Surface.own({
          label: "tabHeld",
          fill: palette.surface,
          ink: { rest: palette.accent, [tabFacts.states.selected]: palette.text },
        }),
      },
    },
  },
});

export const indicator = Recipe.make(Part.make("app/Tabs.indicator", indicatorFacts), {
  base: Look.merge(
    Surface.decor({ fill: palette.accent }),
    Look.make({
      position: "absolute",
      insetBlockEnd: 0,
      blockSize: "2px", // The custom property the part writes. `insetInlineStart` is the part's to write inline: a
      // look that set it would be a type error.
      inlineSize: indicatorFacts.vars.activeWidth, // `beside`: a selected tab is in the same parent as the indicator.
      opacity: { rest: 0, [Cond.beside(tabMark, tabFacts.states.selected)]: 1 },
    }),
  ),
  variants: {
    variant: Recipe.like(variant, { line: Look.empty, pill: Look.make({ display: "none" }) }),
  },
});
