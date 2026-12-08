// A page with a Combobox as its drawn elements compose it: a label, the field with a clear button
// and a trigger, and a list of cities under their regions' headings, separated by hairlines. With
// `multiple`, each value is a chip before the input. The render and browser tests mount it.

import type { Size } from "./kinds.ts";

import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxClear,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxGroupLabel,
  ComboboxInput,
  ComboboxInputGroup,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
  ComboboxSeparator,
  ComboboxTrigger,
} from "@kutur-kit/effect-ui/combobox";
import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { s } from "./city.css.ts";

export const cities = [
  { value: "gdansk", label: "Gdańsk", group: "North" },
  { value: "szczecin", label: "Szczecin", group: "North" },
  { value: "poznan", label: "Poznań", group: "Centre" },
  { value: "warszawa", label: "Warszawa", group: "Centre" },
  { value: "krakow", label: "Kraków", group: "South" },
  { value: "wroclaw", label: "Wrocław", group: "South", disabled: true },
];

const sizes = ["sm", "md", "lg"] as const satisfies ReadonlyArray<Size>;

const Message = UiSchema.TaggedEnum({
  Opened: {},
  Closed: {},
  Picked: { values: Schema.Array(Schema.String) },
  Typed: { text: Schema.String },
});

export const City = Html.component({
  name: "City",
  props: Schema.Struct({
    open: Schema.Boolean,
    values: Schema.Array(Schema.String),
    text: Schema.String,
    multiple: Schema.optional(Schema.Boolean),
    disabled: Schema.optional(Schema.Boolean),
    invalid: Schema.optional(Schema.Boolean),
    size: Schema.optional(Schema.Literals(sizes)),
  }),
  model: Schema.Struct({
    open: Schema.Boolean,
    values: Schema.Array(Schema.String),
    text: Schema.String,
  }),
  message: Message,
}).make({
  init: ($) => ({ open: $.props.open, values: $.props.values, text: $.props.text }),

  update: {
    Opened: ($) => $.evolve({ open: true }),
    Closed: ($) => $.evolve({ open: false }),
    Picked: ($, { values }) => $.evolve({ values }),
    Typed: ($, { text }) => $.evolve({ text }),
  },

  view: (h, model) => {
    const multiple = h.props.multiple === true;

    return Combobox(h, {
      props: {
        open: model.open,
        value: multiple ? model.values : (model.values[0] ?? null),
        inputValue: model.text,
        items: cities,
        multiple,
        disabled: h.props.disabled,
        sideOffset: 4,
      },
      onEmit: {
        RequestedOpen: () => Message.Opened(),
        RequestedClose: () => Message.Closed(),
        Picked: ({ value }) => Message.Picked({ values: value === null ? [] : [value].flat() }),
        RequestedInputValue: ({ inputValue }) => Message.Typed({ text: inputValue }),
        Highlighted: () => undefined,
        Settled: () => undefined,
      },
      view: (combobox) => {
        const input = ComboboxInput(h, combobox, {
          part: (element) =>
            element.attr("aria-invalid", h.props.invalid === true ? "true" : undefined),
        }).attr("placeholder", "Search cities");

        return Style.on(h, "main", s.page, { props: { size: h.props.size } }).children(
          ComboboxLabel(h, combobox).children("City"),
          ComboboxInputGroup(h, combobox, { invalid: h.props.invalid }).children(
            multiple
              ? ComboboxChips(h, combobox).children(
                  combobox.selectedItems.map((item) => ComboboxChip(h, combobox, item)),
                  input,
                )
              : input,
            ComboboxClear(h, combobox, { label: "Clear the city" }),
            ComboboxTrigger(h, combobox, { label: "Show the cities" }),
          ),
          ComboboxContent(h, combobox).children(
            ComboboxEmpty(h, combobox).children("No city matches."),
            ComboboxList(h, combobox).children(
              combobox.groups.flatMap(({ key, items }, index) =>
                key === undefined
                  ? items.map((item) => ComboboxItem(h, combobox, item))
                  : [
                      // Drawn for the eye: a listbox holds options and groups alone.
                      index > 0 &&
                        ComboboxSeparator(h, combobox).attrs({
                          role: "presentation",
                          "aria-orientation": undefined,
                        }),
                      ComboboxGroup(h, combobox, key).children(
                        ComboboxGroupLabel(h, combobox, key).children(key),
                        items.map((item) => ComboboxItem(h, combobox, item)),
                      ),
                    ],
              ),
            ),
          ),
        );
      },
    });
  },
});
