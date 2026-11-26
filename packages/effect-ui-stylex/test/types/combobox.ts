// A Combobox with chips, as an app writes it: compiles only while `ComboboxStyle.styled` keeps
// `Combobox`'s call shape and each part's own.
import { UiSchema } from "@effect/ui";
import { Combobox } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Story } from "@effect/ui/testing";
import { ComboboxStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Predicate, Schema } from "effect";

const styles = stylex.create({
  group: { display: "flex", borderWidth: 1, borderStyle: "solid" },
  joined: { borderEndStartRadius: 0, borderEndEndRadius: 0 },
  dimmed: { opacity: 0.5 },
  input: { flexGrow: 1 },
  button: { paddingInline: 8 },
  turned: { rotate: "180deg" },
  hidden: { visibility: "hidden" },
  chip: { paddingInline: 6 },
  popup: {
    maxBlockSize: "var(--available-height)",
    minInlineSize: "var(--anchor-width)",
    transformOrigin: "var(--transform-origin)",
    transitionProperty: "opacity",
  },
  faded: { opacity: 0 },
  gone: { display: "none" },
  item: { display: "flex", paddingInline: 12 },
  highlighted: { backgroundColor: "highlight" },
  selected: { fontWeight: 700 },
  label: { fontSize: 12 },
});

const look = {
  inputGroup: (state) => [
    styles.group,
    state.popupSide === "bottom" && styles.joined,
    state.disabled && styles.dimmed,
  ],
  input: styles.input,
  trigger: (state) => [styles.button, state.placeholder && styles.dimmed],
  icon: (state) => state.popupOpen && styles.turned,
  clear: (state) => [styles.button, !state.visible && styles.hidden],
  chip: (state) => [styles.chip, state.disabled && styles.dimmed],
  positioner: (state) => state.anchorHidden && styles.hidden,
  popup: (state) => [
    styles.popup,
    state.transitionStatus !== null && styles.faded,
    state.empty && styles.gone,
  ],
  item: (state) => [
    styles.item,
    state.highlighted && styles.highlighted,
    state.selected && styles.selected,
    state.disabled && styles.dimmed,
  ],
  groupLabel: styles.label,
  empty: styles.label,
} satisfies ComboboxStyle.Styles;

const Fruit = ComboboxStyle.styled(Combobox, look);

const fruits = [
  { value: "apple", label: "Apple", group: "pome" },
  { value: "pear", label: "Pear", group: "pome" },
  { value: "lime", label: "Lime", group: "citrus" },
];

// Several cases, so a wrapper that inferred Msg from one handler would reject the other's `h`.
const PageMessage = UiSchema.TaggedEnum({
  RequestedOpen: {},
  RequestedClose: {},
  Picked: { value: Schema.Array(Schema.String) },
  Typed: { text: Schema.String },
});

export const Page = Html.component({
  name: "Page",
  model: Schema.Struct({
    open: Schema.Boolean,
    value: Schema.Array(Schema.String),
    text: Schema.String,
  }),
  message: PageMessage,
}).make({
  init: () => ({ open: false, value: [], text: "" }),
  update: {
    RequestedOpen: ($) => $.evolve({ open: true }),
    RequestedClose: ($) => $.evolve({ open: false }),
    Picked: ($, { value }) => $.evolve({ value }),
    Typed: ($, { text }) => $.evolve({ text }),
  },
  view: (h, model) =>
    Fruit(h, {
      props: {
        open: model.open,
        value: model.value,
        inputValue: model.text,
        items: fruits,
        multiple: true,
        name: "fruit",
      },
      onEmit: {
        RequestedOpen: () => PageMessage.RequestedOpen(),
        RequestedClose: () => PageMessage.RequestedClose(),
        Picked: ({ value }) =>
          PageMessage.Picked({ value: Predicate.isString(value) ? [value] : (value ?? []) }),
        RequestedInputValue: ({ inputValue }) => PageMessage.Typed({ text: inputValue }),
        Highlighted: () => undefined,
        Settled: () => undefined,
      },
      view: (combobox) =>
        h.div(
          combobox.label(h.div).children("Fruit"),
          combobox.inputGroup(h.div).children(
            combobox.chips(h.div).children(
              combobox.selectedItems.map((fruit) =>
                // The options of a part pass through, and its result still chains.
                combobox
                  .chip({ element: h.div, value: fruit.value })
                  .class("chip")
                  .children(
                    fruit.label,
                    combobox.chipRemove({ element: h.button, value: fruit.value }).children("×"),
                  ),
              ),
              combobox.input(h.input.attr("placeholder", "Pick fruit")),
            ),
            // The optional parts stay optional.
            combobox.clear({ element: h.button, keepMounted: true })?.children("Clear"),
            combobox.trigger(h.button).children(combobox.icon(h.span).children("▾")),
          ),
          combobox.backdrop(h.div),
          combobox.positioner(h.div).children(
            combobox.popup(combobox.finalFocus(h.div)).children(
              combobox.arrow(h.div),
              combobox.status(h.div).children(`${combobox.items.length} fruits`),
              combobox.empty(h.div).children("No fruit"),
              combobox.list(h.div).children(
                combobox.groups.map((group) =>
                  combobox.group({ element: h.div, group: group.key ?? "" }).children(
                    combobox
                      .groupLabel({ element: h.div, group: group.key ?? "" })
                      .children(group.key ?? ""),
                    group.items.map((fruit) =>
                      combobox
                        .item({ element: h.div, value: fruit.value })
                        .children(
                          combobox
                            .itemIndicator({ element: h.span, value: fruit.value })
                            ?.children("✓"),
                          fruit.label,
                        ),
                    ),
                    combobox.separator(h.div),
                  ),
                ),
              ),
            ),
          ),
        ),
    }),
});

// A single value shown in the trigger, with the input inside the popup, and rows of a grid.
export const Picker = Html.component({
  name: "Picker",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Fruit(h, {
      props: { open: true, inputValue: "", items: fruits, inputInPopup: true, grid: true },
      view: (combobox) =>
        h.div(
          combobox.trigger(h.button).children(combobox.value(h.span)),
          combobox
            .positioner(h.div)
            .children(
              combobox
                .popup(h.div)
                .children(
                  combobox.input(h.input),
                  combobox
                    .list(h.div)
                    .children(
                      combobox
                        .row(h.div)
                        .children(
                          combobox.item({ element: h.div, value: "apple" }).children("Apple"),
                          combobox.side,
                        ),
                    ),
                ),
            ),
        ),
    }),
});

// `Combobox` itself still names the component where a test or an `update` needs it.
export const { open } = Story.parts(Combobox, {
  model: Combobox.init({ open: true, inputValue: "", items: fruits }).model,
  props: { open: true, inputValue: "", items: fruits },
});
