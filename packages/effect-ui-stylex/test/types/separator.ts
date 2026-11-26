// A Separator as an app writes it: compiles only while `SeparatorStyle.styled` keeps
// `Separator`'s call shape.
import { Separator } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { SeparatorStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  rule: { backgroundColor: "gainsboro", flexShrink: 0 },
  horizontal: { blockSize: 1, inlineSize: "100%" },
  vertical: { inlineSize: 1, alignSelf: "stretch" },
});

const Rule = SeparatorStyle.styled(Separator, {
  root: (state) => [styles.rule, styles[state.orientation]],
});

// What `Separator` is assignable to, the styled one is too.
export const sameCall: typeof Separator = Rule;

export const Nav = Html.component({
  name: "Nav",
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) =>
    h.nav(
      h.a.attr("href", "/docs").children("Docs"),
      Rule(h, { props: { orientation: "vertical" } }).class("rule"),
      h.a.attr("href", "/blog").children("Blog"),
      // No options at all, and the app's own builder for a decorative rule.
      Rule(h),
      Rule(h, { element: h.div.attr("role", "presentation") }),
    ),
});
