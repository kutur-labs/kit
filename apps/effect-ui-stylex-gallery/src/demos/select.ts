import type { Demo } from "../demo.ts";

import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Select } from "@kutur-kit/effect-ui-stylex-theme/select";
import {
  color,
  fontSize,
  lineHeight,
  size,
  space,
} from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

import { canvas, example, sections } from "../demo.ts";

const styles = stylex.create({
  // A label over its select, and what the select is for under it.
  field: { display: "grid", justifyItems: "start", gap: space.xs },
  description: {
    margin: 0,
    color: color.muted,
    fontSize: fontSize.sm,
    lineHeight: lineHeight.sm,
  },
  // Tokens set on a part resize it alone: a taller trigger with larger type for this select. A
  // value set on a part replaces both of size.control's pointer branches, so it gives the coarse
  // pointer's 44px a branch of its own.
  large: {
    [size.control]: { default: "2.5rem", "@media (pointer: coarse)": "2.75rem" },
    [fontSize.md]: fontSize.lg,
    [lineHeight.md]: lineHeight.lg,
  },
});

// By region, each under its heading. No one has translated the menus to Portuguese yet, so that
// option is disabled: the arrow keys reach it, and nothing picks it.
const regions = [
  {
    name: "Europe",
    items: [
      { value: "en", label: "English" },
      { value: "de", label: "German" },
      { value: "pl", label: "Polish" },
      { value: "pt", label: "Portuguese", disabled: true },
    ],
  },
  {
    name: "Asia",
    items: [
      { value: "ja", label: "Japanese" },
      { value: "ko", label: "Korean" },
    ],
  },
];

const editions = [
  { value: "spring", label: "Spring" },
  { value: "summer", label: "Summer" },
  { value: "autumn", label: "Autumn" },
];

const Field = Schema.Literals(["language", "edition"]);

type Field = typeof Field.Type;

const SelectDemoMessage = UiSchema.TaggedEnum({
  RequestedOpen: { field: Field },
  RequestedClose: {},
  Picked: { field: Field, value: Schema.String },
});

type SelectDemoMessage = typeof SelectDemoMessage.Type;

// What a select of this page emits, as the page's messages.
const picking = (field: Field) => ({
  RequestedOpen: () => SelectDemoMessage.RequestedOpen({ field }),
  RequestedClose: () => SelectDemoMessage.RequestedClose(),
  Picked: ({ value }: Readonly<{ value: string | ReadonlyArray<string> | null }>) =>
    SelectDemoMessage.Picked({ field, value: String(value) }),
  Settled: () => undefined,
});

// The theme's Select with a layer over it, made once.
const Large = Select.restyle({ trigger: styles.large });

type Edition = Readonly<{
  /** The select's key and the prefix of its ids: unique on the page. */
  name: string;
  label: string;
  value: string | null;
  open: boolean;
  disabled?: boolean;
}>;

// A select of the editions, under its trigger. `Styled` is the theme's Select or a restyled one.
const edition = (
  h: Html.H<SelectDemoMessage>,
  Styled: typeof Large,
  { name, label, value, open, disabled = false }: Edition,
) =>
  Styled(h, {
    key: name,
    props: {
      open,
      value,
      items: editions,
      placeholder: "Pick an edition",
      alignItemWithTrigger: false,
      sideOffset: 4,
      disabled,
    },
    onEmit: picking("edition"),
    view: (select) =>
      h.div
        .class(sx(styles.field))
        .children(
          select.label(h.div).children(label),
          select
            .trigger(h.button)
            .children(select.value(h.span), select.icon(h.span).children(Select.chevron(h))),
          select
            .positioner(h.div)
            .children(
              select
                .popup(h.div)
                .children(
                  editions.map(({ label, value }) =>
                    select
                      .item({ element: h.div, value })
                      .children(
                        select.itemText(h.div).children(label),
                        select.itemIndicator({ element: h.span, value })?.children(Select.tick(h)),
                      ),
                  ),
                ),
            ),
        ),
  });

const SelectDemo = Html.component({
  name: "SelectDemo",
  model: Schema.Struct({
    // The select that is open, of the two that open.
    open: Schema.NullOr(Field),
    language: Schema.String,
    edition: Schema.NullOr(Schema.String),
  }),
  message: SelectDemoMessage,
}).make({
  init: () => ({ open: null, language: "pl", edition: null }),
  update: {
    RequestedOpen: ($, { field }) => $.evolve({ open: field }),
    RequestedClose: ($) => $.evolve({ open: null }),
    Picked: ($, { field, value }) => $.evolve({ [field]: value }),
  },
  view: (h, model) =>
    sections(h).children(
      canvas(h, "demo").children(
        Select(h, {
          key: "language",
          props: {
            open: model.open === "language",
            value: model.language,
            items: regions.flatMap(({ items }) => items),
          },
          onEmit: picking("language"),
          view: (select) =>
            h.div.class(sx(styles.field)).children(
              select.label(h.div).children("Language"),
              select
                .trigger(h.button.attr("aria-describedby", "language-description"))
                .children(select.value(h.span), select.icon(h.span).children(Select.chevron(h))),
              h.p
                .id("language-description")
                .class(sx(styles.description))
                .children("For the menus and the dates."),
              select.positioner(h.div).children(
                select.popup(h.div).children(
                  regions.flatMap(({ name, items }, index) => [
                    // A listbox holds options and groups of them alone, so the line between two
                    // groups is drawn for the eye only. The attributes are set after the part,
                    // which writes `role="separator"` and its orientation.
                    index > 0 &&
                      select
                        .separator(h.div)
                        .attrs({ role: "presentation", "aria-orientation": undefined }),
                    select.group({ element: h.div, group: name }).children(
                      select.groupLabel({ element: h.div, group: name }).children(name),
                      items.map(({ label, value }) =>
                        select
                          .item({ element: h.div, value })
                          .children(
                            select.itemText(h.div).children(label),
                            select
                              .itemIndicator({ element: h.span, value })
                              ?.children(Select.tick(h)),
                          ),
                      ),
                    ),
                  ]),
                ),
              ),
            ),
        }),
      ),
      example(
        h,
        {
          heading: "Size",
          caption:
            "Tokens set on the trigger's part resize that trigger alone. This popup opens under its trigger, where the first one lies over its own.",
          code: "Select.restyle({ trigger: styles.large })",
        },
        canvas(h, "size").children(
          edition(h, Large, {
            name: "edition",
            label: "Edition",
            value: model.edition,
            open: model.open === "edition",
          }),
        ),
      ),
      example(
        h,
        {
          heading: "Disabled",
          caption: "Dimmed, out of the tab order, and no press opens it.",
          code: "Select(h, { props: { open, value, items, disabled: true }, onEmit, view })",
        },
        canvas(h, "disabled").children(
          edition(h, Select, {
            name: "archived",
            label: "Edition, archived",
            value: "spring",
            open: false,
            disabled: true,
          }),
        ),
      ),
    ),
});

export const demo: Demo = {
  group: "Forms",
  summary: "Picks one option from a list that opens over its button.",
  page: (h) => SelectDemo(h, {}),
};
