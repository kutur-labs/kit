// An Autocomplete as an app writes it: compiles only while `AutocompleteStyle.styled` keeps
// `Autocomplete`'s call shape and each part's own.
import { UiSchema } from "@effect/ui";
import { Autocomplete } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Story } from "@effect/ui/testing";
import { AutocompleteStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  group: { display: "flex", borderWidth: 1, borderStyle: "solid" },
  joined: { borderEndStartRadius: 0, borderEndEndRadius: 0 },
  dimmed: { opacity: 0.5 },
  input: { flexGrow: 1 },
  button: { paddingInline: 8 },
  turned: { rotate: "180deg" },
  hidden: { visibility: "hidden" },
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
  label: { fontSize: 12 },
});

const look = {
  inputGroup: (state) => [
    styles.group,
    state.popupSide === "bottom" && styles.joined,
    state.disabled && styles.dimmed,
  ],
  input: (state) => [styles.input, state.readOnly && styles.dimmed],
  trigger: styles.button,
  icon: (state) => state.popupOpen && styles.turned,
  clear: (state) => [styles.button, !state.visible && styles.hidden],
  positioner: (state) => state.anchorHidden && styles.hidden,
  popup: (state) => [
    styles.popup,
    state.transitionStatus !== null && styles.faded,
    state.empty && styles.gone,
  ],
  item: (state) => [
    styles.item,
    state.highlighted && styles.highlighted,
    state.disabled && styles.dimmed,
  ],
  groupLabel: styles.label,
  empty: styles.label,
} satisfies AutocompleteStyle.Styles;

const Search = AutocompleteStyle.styled(Autocomplete, look);

const fruits = [
  { value: "apple", label: "Apple", group: "pome" },
  { value: "pear", label: "Pear", group: "pome" },
  { value: "lime", label: "Lime", group: "citrus" },
];

// Several cases, so a wrapper that inferred Msg from one handler would reject the other's `h`.
const PageMessage = UiSchema.TaggedEnum({
  RequestedOpen: {},
  RequestedClose: {},
  Updated: { text: Schema.String },
});

export const Page = Html.component({
  name: "Page",
  model: Schema.Struct({ open: Schema.Boolean, text: Schema.String }),
  message: PageMessage,
}).make({
  init: () => ({ open: false, text: "" }),
  update: {
    RequestedOpen: ($) => $.evolve({ open: true }),
    RequestedClose: ($) => $.evolve({ open: false }),
    Updated: ($, { text }) => $.evolve({ text }),
  },
  view: (h, model) =>
    Search(h, {
      props: { open: model.open, value: model.text, items: fruits, mode: "both", name: "fruit" },
      onEmit: {
        RequestedOpen: () => PageMessage.RequestedOpen(),
        RequestedClose: () => PageMessage.RequestedClose(),
        Updated: ({ value }) => PageMessage.Updated({ text: value }),
        Highlighted: () => undefined,
        Settled: () => undefined,
      },
      view: (autocomplete) =>
        h.div(
          autocomplete.label(h.div).children("Fruit"),
          autocomplete.inputGroup(h.div).children(
            // A part's result still chains.
            autocomplete.input(h.input.attr("placeholder", "Search fruit")).class("search"),
            // The optional parts stay optional, and their options pass through.
            autocomplete.clear({ element: h.button, keepMounted: true })?.children("Clear"),
            autocomplete
              .trigger(h.button)
              .children(autocomplete.value(h.span), autocomplete.icon(h.span).children("▾")),
          ),
          autocomplete.backdrop(h.div),
          autocomplete.positioner(h.div).children(
            autocomplete.popup(h.div).children(
              autocomplete.arrow(h.div),
              autocomplete.status(h.div).children(`${autocomplete.items.length} fruits`),
              autocomplete.empty(h.div).children("No fruit"),
              autocomplete.list(h.div).children(
                autocomplete.groups.map((group) =>
                  autocomplete.group({ element: h.div, group: group.key ?? "" }).children(
                    autocomplete
                      .groupLabel({ element: h.div, group: group.key ?? "" })
                      .children(group.key ?? ""),
                    group.rows.map((row) =>
                      autocomplete
                        .row(h.div)
                        .children(
                          row.map((fruit) =>
                            autocomplete
                              .item({ element: h.div, value: fruit.value })
                              .children(fruit.label),
                          ),
                        ),
                    ),
                    autocomplete.separator(h.div),
                    autocomplete.side,
                  ),
                ),
              ),
            ),
          ),
        ),
    }),
});

// `Autocomplete` itself still names the component where a test or an `update` needs it.
export const { open } = Story.parts(Autocomplete, {
  model: Autocomplete.init({ open: true, value: "", items: fruits }).model,
  props: { open: true, value: "", items: fruits },
});
