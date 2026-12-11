// A style module: a table's rows, the README's example of a branch by an element's place among
// its siblings. A row holds text, so each half of the table is a fill of its own, whose ink the
// check reads over each.
import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Surface from "@kutur-kit/strict-css/Surface";

export const row = Surface.own({
  label: "tableRow",
  fill: { rest: "#ffffff", [Cond.nth(2, 0)]: "#f4f4f5" },
  ink: "#171717",
});
