// A CheckboxGroup as an app writes it: compiles only while `CheckboxGroupStyle.styled` keeps
// `CheckboxGroup`'s call shape and its part's own.
import { UiSchema } from "@effect/ui";
import { Checkbox, CheckboxGroup } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { CheckboxGroupStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  group: { display: "grid", gap: 8 },
  dimmed: { opacity: 0.5 },
});

const Choices = CheckboxGroupStyle.styled(CheckboxGroup, {
  root: (state) => [styles.group, state.disabled && styles.dimmed],
});

const fruits = ["apple", "pear", "plum"];

const BasketMessage = UiSchema.TaggedEnum({
  UpdatedFruits: { value: Schema.Array(Schema.String) },
  PressedClear: {},
});

export const Basket = Html.component({
  name: "Basket",
  model: Schema.Struct({ fruits: Schema.Array(Schema.String) }),
  message: BasketMessage,
}).make({
  init: () => ({ fruits: ["apple"] }),
  update: {
    UpdatedFruits: ($, { value }) => $.evolve({ fruits: value }),
    PressedClear: ($) => $.evolve({ fruits: [] }),
  },
  view: (h, model) =>
    Choices(h, {
      props: { value: model.fruits, allValues: fruits },
      onEmit: { Updated: ({ value }) => BasketMessage.UpdatedFruits({ value }) },
      view: (checkboxGroup) =>
        // The result still chains, and the group's children are the app's own components.
        checkboxGroup
          .root(h.div.attr("aria-label", "Fruit"))
          .class("fruit")
          .children(
            fruits.map((value) =>
              Checkbox(h, {
                key: value,
                props: { value },
                view: (checkbox) =>
                  checkbox.root(h.button).children(checkbox.indicator(h.span), value),
              }),
            ),
            h.button
              .attr("type", "button")
              .on("click", BasketMessage.PressedClear())
              .children(String(checkboxGroup.value.length)),
          ),
    }),
});
