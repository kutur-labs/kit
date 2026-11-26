import { Dialog } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { DialogStyle, sx } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

import { row, vars } from "./markers.stylex.ts";

const theme = stylex.createTheme(vars, { ink: "red" });

const styles = stylex.create({
  a: { color: "red", opacity: { default: 1, [stylex.when.ancestor(":hover", row)]: 0.5 } },
});

export const withMarker: string = sx(styles.a, row);

export const withTheme: string = sx(styles.a, theme);

// A marker and a theme on a part, and on a part that takes no state.
export const onPart = DialogStyle.styled(Dialog, { popup: [styles.a, row], title: theme });

// `sx` on an element of the app's own, a void one included, with a condition.
export const Field = Html.component({
  name: "Field",
  props: Schema.Struct({ invalid: Schema.Boolean }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.label
      .class(sx(row))
      .children(
        h.input.class(sx(styles.a, h.props.invalid && theme)),
        h.textarea.class(sx(styles.a)),
      ),
});
