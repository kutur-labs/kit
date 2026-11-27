// A page with the theme's Combobox, single and with chips, which the browser tests mount and
// audit.
import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Combobox } from "@kutur-kit/effect-ui-stylex-theme/combobox";
import {
  color,
  fontSize,
  lineHeight,
  space,
} from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  page: {
    padding: space.lg,
    backgroundColor: color.surface,
    color: color.text,
    fontFamily: "system-ui, sans-serif",
    fontSize: fontSize.md,
    lineHeight: lineHeight.md,
  },
  field: { display: "grid", justifyItems: "start", gap: space.xs },
  // Chips need room beside the input.
  roomy: { inlineSize: "min(20rem, 100%)" },
  // A cell too narrow for a long label, as a button that shows the value may be.
  chosen: { display: "flex", maxInlineSize: "5rem" },
});

const food = [
  { value: "apple", label: "Apple", group: "Fruit" },
  { value: "banana", label: "Banana", group: "Fruit" },
  { value: "cherry", label: "Cherry", group: "Fruit", disabled: true },
  { value: "grape", label: "Grape", group: "Fruit" },
  { value: "carrot", label: "Carrot", group: "Vegetables" },
  { value: "leek", label: "Leek", group: "Vegetables" },
];

const PantryMessage = UiSchema.TaggedEnum({
  RequestedOpen: {},
  RequestedClose: {},
  Picked: { food: Schema.Array(Schema.String) },
  Typed: { text: Schema.String },
});

// The theme's Combobox with a layer over it, made once: wide enough for chips.
const Roomy = Combobox.restyle({ inputGroup: styles.roomy });

export const Pantry = Html.component({
  name: "Pantry",
  props: Schema.Struct({
    // Several values, shown as chips before the input.
    multiple: Schema.Boolean,
    disabled: Schema.Boolean,
    readOnly: Schema.Boolean,
    // What is selected at first.
    initialFood: Schema.Array(Schema.String),
  }),
  model: Schema.Struct({
    open: Schema.Boolean,
    food: Schema.Array(Schema.String),
    text: Schema.String,
  }),
  message: PantryMessage,
}).make({
  init: ($) => ({ open: false, food: $.props.initialFood, text: "" }),
  update: {
    RequestedOpen: ($) => $.evolve({ open: true }),
    RequestedClose: ($) => $.evolve({ open: false }),
    Picked: ($, { food }) => $.evolve({ food }),
    Typed: ($, { text }) => $.evolve({ text }),
  },
  view: (h, model) =>
    (h.props.multiple ? Roomy : Combobox)(h, {
      props: {
        open: model.open,
        value: h.props.multiple ? model.food : (model.food[0] ?? null),
        inputValue: model.text,
        items: food,
        multiple: h.props.multiple,
        disabled: h.props.disabled,
        readOnly: h.props.readOnly,
        placeholder: "Nothing chosen",
        sideOffset: 4,
      },
      onEmit: {
        RequestedOpen: () => PantryMessage.RequestedOpen(),
        RequestedClose: () => PantryMessage.RequestedClose(),
        Picked: ({ value }) => PantryMessage.Picked({ food: value === null ? [] : [value].flat() }),
        RequestedInputValue: ({ inputValue }) => PantryMessage.Typed({ text: inputValue }),
        Highlighted: () => undefined,
        Settled: () => undefined,
      },
      view: (combobox) => {
        // Keyed, as the chips before it are: the input then stays the same element, and keeps its
        // focus, as chips come and go.
        const input = combobox.input(h.input.key("input").attr("placeholder", "Search food"));

        return h.main.class(sx(styles.page)).children(
          h.div.class(sx(styles.field)).children(
            combobox.label(h.div).children("Food"),
            combobox.inputGroup(h.div).children(
              h.props.multiple
                ? combobox.chips(h.div).children(
                    combobox.selectedItems.map(({ label, value }) =>
                      combobox
                        .chip({ element: h.div.key(value), value })
                        .children(
                          label,
                          combobox
                            .chipRemove({ element: h.button, value })
                            .attr("aria-label", `Remove ${label}`)
                            .children(Combobox.cross(h)),
                        ),
                    ),
                    input,
                  )
                : input,
              combobox
                .clear({ element: h.button })
                ?.attr("aria-label", "Clear")
                .children(Combobox.cross(h)),
              combobox
                .trigger(h.button.attr("aria-label", "Show food"))
                .children(combobox.icon(h.span).children(Combobox.chevron(h))),
            ),
            h.div
              .class(sx(styles.chosen))
              .children(combobox.value(h.span.attr("data-testid", "chosen"))),
          ),
          combobox.positioner(h.div).children(
            combobox.popup(h.div).children(
              combobox.empty(h.div).children("Nothing matches."),
              combobox.list(h.div).children(
                combobox.groups.flatMap(({ key = "", items }, index) => [
                  index > 0 && combobox.separator(h.div),
                  combobox.group({ element: h.div, group: key }).children(
                    combobox.groupLabel({ element: h.div, group: key }).children(key),
                    items.map(({ label, value }) =>
                      combobox
                        .item({ element: h.div, value })
                        .children(
                          label,
                          combobox
                            .itemIndicator({ element: h.span, value })
                            ?.children(Combobox.tick(h)),
                        ),
                    ),
                  ),
                ]),
              ),
            ),
          ),
        );
      },
    }),
});
