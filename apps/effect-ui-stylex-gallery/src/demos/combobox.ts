import type { Demo } from "../demo.ts";

import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Combobox } from "@kutur-kit/effect-ui-stylex-theme/combobox";
import { color, fontSize, space } from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

import { canvas, example, sections } from "../demo.ts";

const styles = stylex.create({
  // A label over its combobox, and what is chosen under it.
  field: { display: "grid", justifyItems: "start", gap: space.xs, maxInlineSize: "100%" },
  chosen: { margin: 0, color: color.muted, fontSize: fontSize.sm },
  // Chips need room beside the input.
  roomy: { inlineSize: "min(20rem, 100%)" },
});

// Listed by region, so each region's cities stand together under one heading.
const cities = [
  { value: "gdansk", label: "Gdańsk", group: "North" },
  { value: "szczecin", label: "Szczecin", group: "North" },
  { value: "poznan", label: "Poznań", group: "Centre" },
  { value: "warszawa", label: "Warszawa", group: "Centre" },
  { value: "krakow", label: "Kraków", group: "South" },
  { value: "wroclaw", label: "Wrocław", group: "South" },
];

// No fair of zines is planned, so that option is disabled.
const fairs = [
  { value: "comics", label: "Comics" },
  { value: "poetry", label: "Poetry" },
  { value: "prints", label: "Prints" },
  { value: "zines", label: "Zines", disabled: true },
];

const Field = Schema.Literals(["city", "fairs"]);

type Field = typeof Field.Type;

const ComboboxDemoMessage = UiSchema.TaggedEnum({
  RequestedOpen: { field: Field },
  RequestedClose: { field: Field },
  Picked: { field: Field, values: Schema.Array(Schema.String) },
  Typed: { field: Field, text: Schema.String },
});

type ComboboxDemoMessage = typeof ComboboxDemoMessage.Type;

// One combobox's state: whether its popup shows, what is selected and the input's text.
const Chosen = Schema.Struct({
  open: Schema.Boolean,
  values: Schema.Array(Schema.String),
  text: Schema.String,
});

// The theme's Combobox with a layer over it, made once: wide enough for chips.
const Roomy = Combobox.restyle({ inputGroup: styles.roomy });

type Options = Readonly<{
  /** The combobox's key: unique on the page. */
  name: string;
  label: string;
  placeholder: string;
  items: ReadonlyArray<Readonly<{ value: string; label: string; group?: string }>>;
  /** Several values, shown as chips before the input. */
  multiple?: boolean;
  disabled?: boolean;
  chosen: typeof Chosen.Type;
  /** The page's field the combobox reports to; none for one that takes no input. */
  field?: Field;
}>;

// A labelled combobox with a clear button and a trigger, its options under their groups'
// headings when they have groups.
const combobox = (
  h: Html.H<ComboboxDemoMessage>,
  { name, label, placeholder, items, multiple = false, disabled = false, chosen, field }: Options,
) =>
  (multiple ? Roomy : Combobox)(h, {
    key: name,
    props: {
      open: chosen.open,
      value: multiple ? chosen.values : (chosen.values[0] ?? null),
      inputValue: chosen.text,
      items,
      multiple,
      disabled,
      sideOffset: 4,
    },
    onEmit: {
      RequestedOpen: () => field && ComboboxDemoMessage.RequestedOpen({ field }),
      RequestedClose: () => field && ComboboxDemoMessage.RequestedClose({ field }),
      Picked: ({ value }) =>
        field &&
        ComboboxDemoMessage.Picked({ field, values: value === null ? [] : [value].flat() }),
      RequestedInputValue: ({ inputValue }) =>
        field && ComboboxDemoMessage.Typed({ field, text: inputValue }),
      Highlighted: () => undefined,
      Settled: () => undefined,
    },
    view: (parts) => {
      // Keyed, as the chips before it are: the input then stays the same element, and keeps its
      // focus, as chips come and go.
      const input = parts.input(h.input.key("input").attr("placeholder", placeholder));

      const option = ({ label, value }: Readonly<{ value: string; label: string }>) =>
        parts
          .item({ element: h.div, value })
          .children(
            label,
            parts.itemIndicator({ element: h.span, value })?.children(Combobox.tick(h)),
          );

      return h.div.class(sx(styles.field)).children(
        parts.label(h.div).children(label),
        parts.inputGroup(h.div).children(
          multiple
            ? parts.chips(h.div).children(
                parts.selectedItems.map(({ label, value }) =>
                  parts
                    .chip({ element: h.div.key(value), value })
                    .children(
                      label,
                      parts
                        .chipRemove({ element: h.button, value })
                        .attr("aria-label", `Remove ${label}`)
                        .children(Combobox.cross(h)),
                    ),
                ),
                input,
              )
            : input,
          parts
            .clear({ element: h.button })
            ?.attr("aria-label", `Clear ${label.toLowerCase()}`)
            .children(Combobox.cross(h)),
          parts
            .trigger(h.button.attr("aria-label", `Show ${label.toLowerCase()}`))
            .children(parts.icon(h.span).children(Combobox.chevron(h))),
        ),
        parts.positioner(h.div).children(
          parts.popup(h.div).children(
            parts.empty(h.div).children("Nothing matches."),
            parts.list(h.div).children(
              parts.groups.flatMap(({ key, items }, index) =>
                key === undefined
                  ? items.map(option)
                  : [
                      // A listbox holds options and groups of them alone, so the line between two
                      // groups is drawn for the eye only. The attributes are set after the part,
                      // which writes `role="separator"` and its orientation.
                      index > 0 &&
                        parts
                          .separator(h.div)
                          .attrs({ role: "presentation", "aria-orientation": undefined }),
                      parts
                        .group({ element: h.div, group: key })
                        .children(
                          parts.groupLabel({ element: h.div, group: key }).children(key),
                          items.map(option),
                        ),
                    ],
              ),
            ),
          ),
        ),
      );
    },
  });

const labelOf = (items: ReadonlyArray<Readonly<{ value: string; label: string }>>, value: string) =>
  items.find((item) => item.value === value)?.label ?? value;

const ComboboxDemo = Html.component({
  name: "ComboboxDemo",
  model: Schema.Struct({ city: Chosen, fairs: Chosen }),
  message: ComboboxDemoMessage,
}).make({
  init: () => ({
    city: { open: false, values: [], text: "" },
    fairs: { open: false, values: ["poetry"], text: "" },
  }),
  update: {
    RequestedOpen: ($, { field }) => $.evolve({ [field]: { ...$.model[field], open: true } }),
    RequestedClose: ($, { field }) => $.evolve({ [field]: { ...$.model[field], open: false } }),
    Picked: ($, { field, values }) => $.evolve({ [field]: { ...$.model[field], values } }),
    Typed: ($, { field, text }) => $.evolve({ [field]: { ...$.model[field], text } }),
  },
  view: (h, model) =>
    sections(h).children(
      canvas(h, "demo").children(
        h.div.class(sx(styles.field)).children(
          combobox(h, {
            name: "city",
            label: "City",
            placeholder: "Search cities",
            items: cities,
            chosen: model.city,
            field: "city",
          }),
          h.p
            .class(sx(styles.chosen))
            .children(
              model.city.values[0] === undefined
                ? "No city chosen"
                : `Chosen: ${labelOf(cities, model.city.values[0])}`,
            ),
        ),
      ),
      example(
        h,
        {
          heading: "Several values",
          caption:
            "With multiple, each value is a chip before the input, which Backspace removes from the end. A layer on the input group gives the chips room.",
          code: "Combobox.restyle({ inputGroup: styles.roomy })",
        },
        canvas(h, "several").children(
          combobox(h, {
            name: "fairs",
            label: "Fairs",
            placeholder: "Search fairs",
            items: fairs,
            multiple: true,
            chosen: model.fairs,
            field: "fairs",
          }),
        ),
      ),
      example(
        h,
        {
          heading: "Disabled",
          caption: "Dimmed, out of the tab order, and neither a press nor a key opens it.",
          code: "Combobox(h, { props: { open, value, inputValue, items, disabled: true }, onEmit, view })",
        },
        canvas(h, "disabled").children(
          combobox(h, {
            name: "closed",
            label: "City, set by your plan",
            placeholder: "Search cities",
            items: cities,
            disabled: true,
            chosen: { open: false, values: ["poznan"], text: "Poznań" },
          }),
        ),
      ),
    ),
});

export const demo: Demo = {
  group: "Forms",
  summary: "A text field that filters a list of choices as you type.",
  page: (h) => ComboboxDemo(h, {}),
};
