import { field, sizes, themes } from "@kutur-kit/effect-ui/looks";
import { space } from "@kutur-kit/effect-ui/tokens";
// A style module: what the pages of Calendar, RangeCalendar, DateField, TimeField and DatePicker
// lay their demos out with.
import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

const narrow = Look.make({ inlineSize: "100%", maxInlineSize: "18rem" });

export const dates = {
  // A calendar over what it picked, both in the middle.
  calendar: Look.make({ display: "grid", gap: space.x3, justifyItems: "center" }),
  calendars: Look.make({
    display: "flex",
    flexWrap: "wrap",
    gap: space.x8,
    justifyContent: "center",
    alignItems: "start",
  }),
  // Fields one under the other, as wide as a short form.
  column: Look.merge(narrow, Look.make({ display: "grid", gap: space.x4 })),
  columns: Look.make({
    display: "grid",
    gridTemplateColumns: {
      rest: Css.tracks([Css.minmax(0, "1fr")]),
      [Cond.minWidth("48rem")]: Css.tracks([Css.minmax(0, "1fr")], 3),
    },
    gap: space.x4,
    alignItems: "start",
    inlineSize: "100%",
  }),
  // A picker over what it picked.
  picked: Look.merge(narrow, Look.make({ display: "grid", gap: space.x3 })),
  // A picker beside a button, the two one height.
  bar: Look.make({
    display: "grid",
    gridTemplateColumns: Css.tracks([Css.minmax(0, "1fr"), "auto"]),
    gap: space.x2,
    alignItems: "end",
    inlineSize: "100%",
    maxInlineSize: "24rem",
  }),
};

/**
 * The package's own stack of a label and a control around a date picker, at a size or at the one
 * around it.
 */
export const pickerField = Recipe.make(
  Part.make("gallery/pickerField", Part.noFacts, { tokens: themes }),
  {
    base: field.root,
    variants: { size: Recipe.optional(sizes) },
  },
);
