import type { Demo } from "../demo.ts";

import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Button } from "@kutur-kit/effect-ui-stylex-theme/button";
import { color, fontSize, space } from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

import { canvas, example, sections } from "../demo.ts";

const styles = stylex.create({
  row: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: space.sm },
  // Tabular digits keep the buttons still as the count grows.
  count: {
    marginInlineStart: space.xs,
    color: color.muted,
    fontSize: fontSize.md,
    fontVariantNumeric: "tabular-nums",
  },
  // A token set on a part reaches that part alone. Under forced colors the fill keeps the accent's
  // Highlight, which the value would otherwise replace.
  danger: {
    [color.accent]: { default: color.danger, "@media (forced-colors: active)": "Highlight" },
  },
});

const Primary = Button.restyle(Button.primary);

const Quiet = Button.restyle(Button.quiet);

/** The primary button in the danger color, for an action that destroys something. */
export const Danger = Button.restyle(Button.primary, { root: styles.danger });

const ButtonDemoMessage = UiSchema.TaggedEnum({ PressedAdd: {}, PressedReset: {} });

const ButtonDemo = Html.component({
  name: "ButtonDemo",
  model: Schema.Struct({ count: Schema.Int }),
  message: ButtonDemoMessage,
}).make({
  init: () => ({ count: 0 }),
  update: {
    PressedAdd: ($) => $.evolve({ count: (count) => count + 1 }),
    PressedReset: ($) => $.evolve({ count: 0 }),
  },
  view: (h, model) =>
    sections(h).children(
      canvas(h, "demo").children(
        h.div.class(sx(styles.row)).children(
          Button(h, { onPress: ButtonDemoMessage.PressedAdd() }).children("Add one"),
          // Disabled, it keeps its place in the tab order, so a keyboard finds it and hears why.
          Button(h, {
            props: { disabled: model.count === 0, focusableWhenDisabled: true },
            onPress: ButtonDemoMessage.PressedReset(),
          }).children("Reset"),
          h.output.class(sx(styles.count)).children(`Count: ${model.count}`),
        ),
      ),
      example(
        h,
        {
          heading: "Primary",
          caption: "Fills the main action with the accent.",
          code: "Button.restyle(Button.primary)",
        },
        canvas(h, "primary").children(
          Primary(h, { onPress: ButtonDemoMessage.PressedAdd() }).children("Add one"),
        ),
      ),
      example(
        h,
        {
          heading: "Quiet",
          caption: "Draws the label alone, and fills it under the pointer.",
          code: "Button.restyle(Button.quiet)",
        },
        canvas(h, "quiet").children(
          Quiet(h, { onPress: ButtonDemoMessage.PressedReset() }).children("Reset"),
        ),
      ),
      example(
        h,
        {
          heading: "Danger",
          caption: "A layer sets color.accent to color.danger on this button alone.",
          code: "Button.restyle(Button.primary, { root: styles.danger })",
        },
        canvas(h, "danger").children(
          Danger(h, { onPress: ButtonDemoMessage.PressedReset() }).children("Reset"),
        ),
      ),
      example(
        h,
        {
          heading: "Disabled",
          caption: "Out of the tab order, as the browser leaves a disabled button.",
          code: "Button(h, { props: { disabled: true } })",
        },
        canvas(h, "disabled").children(
          h.div
            .class(sx(styles.row))
            .children(
              Button(h, { props: { disabled: true } }).children("Archive"),
              Primary(h, { props: { disabled: true } }).children("Publish"),
            ),
        ),
      ),
    ),
});

export const demo: Demo = {
  group: "Forms",
  summary: "Triggers an action. Disabled, it can stay in the tab order, marked aria-disabled.",
  page: (h) => ButtonDemo(h, {}),
};
