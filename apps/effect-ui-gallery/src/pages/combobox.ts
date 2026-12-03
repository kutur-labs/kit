// The Combobox page: a field that filters a list as you type, picks one value or several as
// chips, its sizes, and its states inside a Field.

import type { Size } from "@kutur-kit/effect-ui-stylex/looks";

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
  type ComboboxParts,
} from "@kutur-kit/effect-ui-stylex/combobox";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldRoot,
  type FieldParts,
} from "@kutur-kit/effect-ui-stylex/field";
import { field as fieldLook, sizes as sizeLooks } from "@kutur-kit/effect-ui-stylex/looks";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema, type View } from "effect/ui";
import { Html } from "effect/ui/html";

import { pageHeader, section, stack } from "../kit.ts";

type City = Readonly<{ value: string; label: string; group: string; disabled?: boolean }>;

const cities: ReadonlyArray<City> = [
  { value: "gdansk", label: "Gdańsk", group: "North" },
  { value: "szczecin", label: "Szczecin", group: "North" },
  { value: "poznan", label: "Poznań", group: "Centre" },
  { value: "warszawa", label: "Warszawa", group: "Centre" },
  { value: "lodz", label: "Łódź", group: "Centre" },
  { value: "krakow", label: "Kraków", group: "South" },
  { value: "wroclaw", label: "Wrocław", group: "South" },
  { value: "katowice", label: "Katowice", group: "South", disabled: true },
];

const frameworks = [
  { value: "effect", label: "Effect" },
  { value: "stylex", label: "StyleX" },
  { value: "vite", label: "Vite" },
  { value: "vitest", label: "Vitest" },
  { value: "playwright", label: "Playwright" },
  { value: "oxlint", label: "Oxlint" },
];

const sizes = [
  { size: "sm", label: "Small" },
  { size: "md", label: "Medium" },
  { size: "lg", label: "Large" },
] as const satisfies ReadonlyArray<Readonly<{ size: Size; label: string }>>;

const Name = Schema.Literals(["city", "stack", "sm", "md", "lg", "office", "plan"]);

type Name = typeof Name.Type;

const s = stylex.create({
  field: { display: "grid", gap: space.gap, inlineSize: "100%", maxInlineSize: "20rem" },
  wide: { inlineSize: "100%", maxInlineSize: "24rem" },
  columns: {
    display: "grid",
    gridTemplateColumns: {
      default: "repeat(3, minmax(0, 1fr))",
      "@media (max-width: 48rem)": "minmax(0, 1fr)",
    },
    gap: space.x4,
    // Controls of three heights stand on one line, each label right over its own.
    alignItems: "end",
    inlineSize: "100%",
  },
  pair: {
    display: "grid",
    gridTemplateColumns: {
      default: "repeat(2, minmax(0, 1fr))",
      "@media (max-width: 40rem)": "minmax(0, 1fr)",
    },
    gap: space.x5,
    alignItems: "start",
    inlineSize: "100%",
    maxInlineSize: "36rem",
  },
});

const Chosen = Schema.Struct({
  open: Schema.Boolean,
  values: Schema.Array(Schema.String),
  text: Schema.String,
});

type Chosen = typeof Chosen.Type;

const Message = UiSchema.TaggedEnum({
  Opened: { name: Name },
  Closed: { name: Name },
  Picked: { name: Name, values: Schema.Array(Schema.String) },
  Typed: { name: Name, text: Schema.String },
});

type Message = typeof Message.Type;

const none: Chosen = { open: false, values: [], text: "" };

type Options = Readonly<{
  name: Name;
  items: ReadonlyArray<Readonly<{ value: string; label: string; group?: string }>>;
  chosen: Chosen;
  placeholder: string;
  multiple?: boolean;
  disabled?: boolean;
  size?: Size;
  /**
   * What is drawn around the field and its list: a label of its own, or a Field's parts. It is
   * called before the input is drawn: effect/ui/kit names the input by a label drawn before it.
   */
  frame: (
    combobox: ComboboxParts,
  ) => (...inner: ReadonlyArray<View.Content<Message, never>>) => View.Content<Message, never>;
  invalid?: boolean;
  /** The Field that holds the combobox, whose control the input is. */
  field?: Pick<FieldParts, "control">;
}>;

const labelOf = (items: Options["items"], value: string) =>
  items.find((item) => item.value === value)?.label ?? value;

// A combobox over `items`, grouped where they have groups, with a clear button and a trigger.
const combobox = (h: Html.H<Message>, options: Options) => {
  const { name, items, chosen, multiple = false } = options;

  return Combobox(h, {
    key: name,
    props: {
      open: chosen.open,
      value: multiple ? chosen.values : (chosen.values[0] ?? null),
      inputValue: chosen.text,
      items,
      multiple,
      disabled: options.disabled,
      sideOffset: 4,
    },
    onEmit: {
      RequestedOpen: () => Message.Opened({ name }),
      RequestedClose: () => Message.Closed({ name }),
      Picked: ({ value }) => Message.Picked({ name, values: value === null ? [] : [value].flat() }),
      RequestedInputValue: ({ inputValue }) => Message.Typed({ name, text: inputValue }),
      Highlighted: () => undefined,
      Settled: () => undefined,
    },
    view: (parts) => {
      const around = options.frame(parts);
      const element = h.input.attr("placeholder", options.placeholder);

      const input = ComboboxInput(h, parts, {
        element: options.field === undefined ? element : options.field.control(element),
      });

      return around(
        ComboboxInputGroup(h, parts, { size: options.size, invalid: options.invalid }).children(
          multiple
            ? ComboboxChips(h, parts).children(
                parts.selectedItems.map((item) => ComboboxChip(h, parts, item)),
                input,
              )
            : input,
          ComboboxClear(h, parts, { label: `Clear ${name}` }),
          ComboboxTrigger(h, parts, { label: `Show ${name}` }),
        ),
        ComboboxContent(h, parts, { size: options.size }).children(
          ComboboxEmpty(h, parts).children("Nothing matches."),
          ComboboxList(h, parts).children(
            parts.groups.flatMap(({ key, items: grouped }, index) =>
              key === undefined
                ? grouped.map((item) => ComboboxItem(h, parts, item))
                : [
                    // Drawn for the eye: a listbox holds options and groups alone.
                    index > 0 &&
                      ComboboxSeparator(h, parts).attrs({
                        role: "presentation",
                        "aria-orientation": undefined,
                      }),
                    ComboboxGroup(h, parts, key).children(
                      ComboboxGroupLabel(h, parts, key).children(key),
                      grouped.map((item) => ComboboxItem(h, parts, item)),
                    ),
                  ],
            ),
          ),
        ),
      );
    },
  });
};

/** Combobox's page. */
export const ComboboxPage = Html.component({
  name: "ComboboxPage",
  model: Schema.Record(Name, Chosen),
  message: Message,
}).make({
  init: () => ({
    city: none,
    stack: { open: false, values: ["effect", "stylex"], text: "" },
    sm: { open: false, values: ["poznan"], text: "Poznań" },
    md: { open: false, values: ["poznan"], text: "Poznań" },
    lg: { open: false, values: ["poznan"], text: "Poznań" },
    office: none,
    plan: { open: false, values: ["krakow"], text: "Kraków" },
  }),

  update: {
    Opened: ($, { name }) => $.evolve({ [name]: { ...$.model[name], open: true } }),
    Closed: ($, { name }) => $.evolve({ [name]: { ...$.model[name], open: false } }),
    Picked: ($, { name, values }) => $.evolve({ [name]: { ...$.model[name], values } }),
    Typed: ($, { name, text }) => $.evolve({ [name]: { ...$.model[name], text } }),
  },

  view: (h, model) => {
    // A label of the combobox's own over the field.
    const labelled = (label: string, size?: Size, caption?: string) => (parts: ComboboxParts) => {
      const named = ComboboxLabel(h, parts).children(label);

      return (...inner: ReadonlyArray<View.Content<Message, never>>) =>
        h.div
          .attrs(stylex.attrs(s.field, size !== undefined && sizeLooks[size]))
          .children(
            named,
            inner,
            caption !== undefined && h.p.attrs(stylex.attrs(fieldLook.caption)).children(caption),
          );
    };

    return stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui-stylex/combobox",
        title: "Combobox",
        lead: "The elements of effect/ui/kit's Combobox, drawn: a field that filters a list as you type and picks one value, or several as chips. The clear button and the trigger lie in the field's end cap, and the list hangs out of its sides, so each item's text lies under the input's.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "Filter and pick",
          caption:
            "Type to filter the cities, under their regions' headings. The arrow keys move the highlight and Enter picks; the clear button shows once there is something to clear, in room the field always keeps.",
          code: "ComboboxInputGroup(h, combobox).children(ComboboxInput(h, combobox), ComboboxClear(h, combobox), ComboboxTrigger(h, combobox))",
        },
        combobox(h, {
          name: "city",
          items: cities,
          chosen: model.city,
          placeholder: "Search cities",
          frame: labelled(
            "City",
            undefined,
            model.city.values[0] === undefined
              ? "No city chosen."
              : `Chosen: ${labelOf(cities, model.city.values[0])}.`,
          ),
        }),
      ),

      section(
        h,
        {
          id: "several",
          heading: "Several values",
          caption:
            "With multiple, each value is a chip before the input, 4px off the field's edge and concentric with its corner. The field grows a line as the chips wrap. Backspace removes the last one, and the arrow keys move between them.",
          code: "ComboboxChips(h, combobox).children(combobox.selectedItems.map((item) => ComboboxChip(h, combobox, item)), ComboboxInput(h, combobox))",
        },
        h.div.attrs(stylex.attrs(s.wide)).children(
          combobox(h, {
            name: "stack",
            items: frameworks,
            chosen: model.stack,
            placeholder: "Add a tool",
            multiple: true,
            frame: labelled("Stack"),
          }),
        ),
      ),

      section(
        h,
        {
          id: "sizes",
          heading: "Sizes",
          caption:
            "The field, its buttons and the list's items follow the size around them: the label's indent, the cap and the chevron's place with them.",
          code: 'ComboboxInputGroup(h, combobox, { size: "lg" })',
        },
        h.div.attrs(stylex.attrs(s.columns)).children(
          sizes.map(({ size, label }) =>
            combobox(h, {
              name: size,
              items: cities,
              chosen: model[size],
              placeholder: "Search cities",
              size,
              frame: labelled(label, size),
            }),
          ),
        ),
      ),

      section(
        h,
        {
          id: "states",
          heading: "In a Field",
          caption:
            "A Field names the input with its label, and describes it. Invalid, the field's edge and ring take the danger color; disabled, the field dims and opens nothing.",
          code: "ComboboxInput(h, combobox, { element: field.control(h.input) })",
        },
        h.div.attrs(stylex.attrs(s.pair)).children(
          Field(h, {
            key: "office",
            props: { invalid: model.office.values.length === 0, described: true },
            view: (field) =>
              combobox(h, {
                name: "office",
                items: cities,
                chosen: model.office,
                placeholder: "Search cities",
                invalid: field.invalid,
                field,
                frame:
                  () =>
                  (...inner) =>
                    FieldRoot(h, field).children(
                      FieldLabel(h, field).children("Office"),
                      inner,
                      FieldError(h, field)?.children("Pick the office you work from."),
                    ),
              }),
          }),
          Field(h, {
            key: "plan",
            props: { disabled: true, described: true },
            view: (field) =>
              combobox(h, {
                name: "plan",
                items: cities,
                chosen: model.plan,
                placeholder: "Search cities",
                disabled: field.disabled,
                field,
                frame:
                  () =>
                  (...inner) =>
                    FieldRoot(h, field).children(
                      FieldLabel(h, field).children("Region"),
                      inner,
                      FieldDescription(h, field).children("Set by your organisation."),
                    ),
              }),
          }),
        ),
      ),
    );
  },
});
