// The Select page: the trigger and the raised list, its sizes, its placement,
// groups, a list that scrolls and a region with a theme of its own.

import type { Size } from "@kutur-kit/effect-ui-stylex/looks";

import { field as fieldLook, sizes as sizeLooks } from "@kutur-kit/effect-ui-stylex/looks";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectGroupLabel,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
} from "@kutur-kit/effect-ui-stylex/select";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { pageHeader, section, stack, type ItemGroup } from "../kit.ts";
import { region } from "../theme.ts";

const fruits = [
  { value: "apple", label: "Apple" },
  { value: "apricot", label: "Apricot" },
  { value: "cherry", label: "Cherry" },
  { value: "quince", label: "Quince", disabled: true },
  { value: "plum", label: "Plum" },
] as const;

const sizes = [
  { size: "sm", label: "Small" },
  { size: "md", label: "Medium" },
  { size: "lg", label: "Large" },
] as const satisfies ReadonlyArray<Readonly<{ size: Size; label: string }>>;

const zoneGroups: ReadonlyArray<ItemGroup> = [
  {
    name: "Europe",
    items: [
      { value: "lisbon", label: "Lisbon (UTC+0)" },
      { value: "warsaw", label: "Warsaw (UTC+1)" },
      { value: "helsinki", label: "Helsinki (UTC+2)" },
    ],
  },
  {
    name: "Asia",
    items: [
      { value: "dubai", label: "Dubai (UTC+4)" },
      { value: "singapore", label: "Singapore (UTC+8)" },
      { value: "tokyo", label: "Tokyo (UTC+9)" },
    ],
  },
];

const zones = zoneGroups.flatMap((group) => group.items);

const countries = [
  "Argentina",
  "Australia",
  "Austria",
  "Belgium",
  "Brazil",
  "Canada",
  "Chile",
  "Czechia",
  "Denmark",
  "Estonia",
  "Finland",
  "France",
  "Germany",
  "Greece",
  "Iceland",
  "India",
  "Ireland",
  "Italy",
  "Japan",
  "Kenya",
  "Mexico",
  "Netherlands",
  "New Zealand",
  "Norway",
  "Poland",
  "Portugal",
  "Spain",
  "Sweden",
  "Switzerland",
  "United Kingdom",
].map((label) => ({ value: label.toLowerCase().replaceAll(" ", "-"), label }));

const Name = Schema.Literals([
  "demo",
  "sm",
  "md",
  "lg",
  "below",
  "empty",
  "disabled",
  "zones",
  "countries",
  "region",
]);

type Name = typeof Name.Type;

const s = stylex.create({
  // The library's own stack of a label, a control and a caption, as wide as the demo wants it.
  field: { inlineSize: "100%", maxInlineSize: "14rem" },
  fields: {
    display: "flex",
    flexWrap: "wrap",
    // Triggers of three heights stand on one line, each label right over its own.
    alignItems: "end",
    justifyContent: "center",
    gap: space.x4,
    inlineSize: "100%",
  },
  wide: { inlineSize: "100%" },
  // A separator inside a listbox is drawn for the eye alone: the list holds options and groups.
  tall: { maxBlockSize: "min(18rem, var(--available-height))" },
});

const SelectPageMessage = UiSchema.TaggedEnum({
  Opened: { name: Name },
  Closed: {},
  Picked: { name: Name, value: Schema.String },
});

type Message = typeof SelectPageMessage.Type;

// One select of the page is open at a time, so the page holds which.
const events = (name: Name) => ({
  RequestedOpen: (): Message => SelectPageMessage.Opened({ name }),
  RequestedClose: (): Message => SelectPageMessage.Closed(),
  Picked: ({ value }: Readonly<{ value: string | ReadonlyArray<string> | null }>): Message =>
    SelectPageMessage.Picked({ name, value: String(value) }),
  Settled: () => undefined,
});

/** Select's page. */
export const SelectPage = Html.component({
  name: "SelectPage",
  model: Schema.Struct({
    open: Schema.NullOr(Name),
    values: Schema.Record(Schema.String, Schema.String),
  }),
  message: SelectPageMessage,
}).make({
  init: () => ({
    open: null,
    values: {
      demo: "apricot",
      sm: "apple",
      md: "apple",
      lg: "apple",
      below: "cherry",
      disabled: "plum",
      zones: "warsaw",
      countries: "poland",
      region: "apple",
    },
  }),

  update: {
    Opened: ($, { name }) => $.evolve({ open: name }),
    Closed: ($) => $.evolve({ open: null }),
    Picked: ($, { name, value }) =>
      $.evolve({ values: (values) => ({ ...values, [name]: value }) }),
  },

  view: (h, model) => {
    // What every select of the page passes: whether it is the open one, and its value.
    const held = (name: Name) => ({
      open: model.open === name,
      value: model.values[name] ?? null,
    });

    return stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui-stylex/select",
        title: "Select",
        lead: "The elements of effect/ui/kit's Select, drawn: a trigger that is a field, and a raised list that lies under it item for item, whose highlighted item follows the pointer and the arrow keys.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "A field",
          caption:
            "By default the list opens over the trigger, with the selected item on the trigger's text. A disabled item is dimmed and cannot be picked.",
          code: "SelectContent(h, select).children(items.map((item) => SelectItem(h, select, item)))",
        },
        Select(h, {
          key: "demo",
          props: { ...held("demo"), items: fruits, name: "fruit" },
          onEmit: events("demo"),
          view: (select) =>
            h.div
              .attrs(stylex.attrs(fieldLook.root, s.field))
              .children(
                SelectLabel(h, select).children("Fruit"),
                SelectTrigger(h, select, { style: s.wide }),
                SelectContent(h, select).children(
                  fruits.map((item) => SelectItem(h, select, item)),
                ),
              ),
        }),
      ),

      section(
        h,
        {
          id: "sizes",
          heading: "Sizes",
          caption:
            "The three sizes every control comes in, so a trigger lines up with a button. Put the size on what holds the label, the trigger and the list, and the label's indent and the items follow.",
          code: "h.div.attrs(stylex.attrs(field.root, sizes.lg)).children(SelectLabel(h, select), …)",
        },
        h.div.attrs(stylex.attrs(s.fields)).children(
          sizes.map(({ size, label }) =>
            Select(h, {
              key: size,
              props: { ...held(size), items: fruits },
              onEmit: events(size),
              view: (select) =>
                // The size is on what holds the three, so the label's indent and the items follow.
                h.div
                  .attrs(stylex.attrs(fieldLook.root, sizeLooks[size], s.field))
                  .children(
                    SelectLabel(h, select).children(label),
                    SelectTrigger(h, select, { style: s.wide }),
                    SelectContent(h, select).children(
                      fruits.map((item) => SelectItem(h, select, item)),
                    ),
                  ),
            }),
          ),
        ),
      ),

      section(
        h,
        {
          id: "placement",
          heading: "Below the trigger",
          caption:
            "With alignItemWithTrigger off, effect/ui/kit places the list beside the trigger, and it grows from the edge it opens at.",
          code: "Select(h, { props: { alignItemWithTrigger: false, sideOffset: 4, … }, … })",
        },
        h.div.attrs(stylex.attrs(s.fields)).children(
          Select(h, {
            key: "below",
            props: { ...held("below"), items: fruits, alignItemWithTrigger: false, sideOffset: 4 },
            onEmit: events("below"),
            view: (select) =>
              h.div
                .attrs(stylex.attrs(fieldLook.root, s.field))
                .children(
                  SelectLabel(h, select).children("Fruit"),
                  SelectTrigger(h, select, { style: s.wide }),
                  SelectContent(h, select).children(
                    fruits.map((item) => SelectItem(h, select, item)),
                  ),
                ),
          }),
          Select(h, {
            key: "empty",
            props: {
              ...held("empty"),
              items: fruits,
              placeholder: "Pick a fruit",
              alignItemWithTrigger: false,
              sideOffset: 4,
            },
            onEmit: events("empty"),
            view: (select) =>
              h.div
                .attrs(stylex.attrs(fieldLook.root, s.field))
                .children(
                  SelectLabel(h, select).children("With a placeholder"),
                  SelectTrigger(h, select, { style: s.wide }),
                  SelectContent(h, select).children(
                    fruits.map((item) => SelectItem(h, select, item)),
                  ),
                ),
          }),
          Select(h, {
            key: "disabled",
            props: { ...held("disabled"), items: fruits, disabled: true },
            onEmit: events("disabled"),
            view: (select) =>
              h.div
                .attrs(stylex.attrs(fieldLook.root, s.field))
                .children(
                  SelectLabel(h, select).children("Disabled"),
                  SelectTrigger(h, select, { style: s.wide }),
                  SelectContent(h, select).children(
                    fruits.map((item) => SelectItem(h, select, item)),
                  ),
                ),
          }),
        ),
      ),

      section(
        h,
        {
          id: "groups",
          heading: "Groups, and a list that scrolls",
          caption:
            "A group takes a heading, and a hairline parts two of them. A list taller than the room it has scrolls inside the popup.",
          code: "SelectGroup(h, select, name).children(SelectGroupLabel(h, select, name).children(name), …)",
        },
        h.div.attrs(stylex.attrs(s.fields)).children(
          Select(h, {
            key: "zones",
            props: { ...held("zones"), items: zones, alignItemWithTrigger: false, sideOffset: 4 },
            onEmit: events("zones"),
            view: (select) =>
              h.div.attrs(stylex.attrs(fieldLook.root, s.field)).children(
                SelectLabel(h, select).children("Time zone"),
                SelectTrigger(h, select, { style: s.wide }),
                SelectContent(h, select).children(
                  zoneGroups.flatMap(({ name, items }, index) => [
                    // Drawn for the eye: a listbox holds options and groups alone.
                    ...(index === 0
                      ? []
                      : [
                          SelectSeparator(h, select)
                            .key(`${name}-separator`)
                            .attrs({ role: "presentation", "aria-orientation": undefined }),
                        ]),
                    SelectGroup(h, select, name)
                      .key(name)
                      .children(
                        SelectGroupLabel(h, select, name).children(name),
                        items.map((item) => SelectItem(h, select, item)),
                      ),
                  ]),
                ),
              ),
          }),
          Select(h, {
            key: "countries",
            props: {
              ...held("countries"),
              items: countries,
              alignItemWithTrigger: false,
              sideOffset: 4,
            },
            onEmit: events("countries"),
            view: (select) =>
              h.div
                .attrs(stylex.attrs(fieldLook.root, s.field))
                .children(
                  SelectLabel(h, select).children("Country"),
                  SelectTrigger(h, select, { style: s.wide }),
                  SelectContent(h, select, { style: s.tall }).children(
                    countries.map((item) => SelectItem(h, select, item)),
                  ),
                ),
          }),
        ),
      ),

      section(
        h,
        {
          id: "themed",
          heading: "In a themed region",
          caption:
            "The list is in the top layer and still inherits from where the view wrote it, so a theme on a region reaches it.",
          code: "h.div.attrs(stylex.attrs(round, roomy, violet)).children(Select(h, …))",
        },
        h.div.attrs(stylex.attrs(region.round, region.roomy, region.violet, s.fields)).children(
          Select(h, {
            key: "region",
            props: { ...held("region"), items: fruits, alignItemWithTrigger: false, sideOffset: 4 },
            onEmit: events("region"),
            view: (select) =>
              h.div
                .attrs(stylex.attrs(fieldLook.root, s.field))
                .children(
                  SelectLabel(h, select).children("Fruit"),
                  SelectTrigger(h, select, { style: s.wide }),
                  SelectContent(h, select).children(
                    fruits.map((item) => SelectItem(h, select, item)),
                  ),
                ),
          }),
        ),
      ),
    );
  },
});
