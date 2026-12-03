// The Toolbar page: a formatting toolbar of a Toggle, a ToggleGroup, a button, a link and an
// input, a vertical one, and a disabled one.

import { Icon } from "@kutur-kit/effect-ui-stylex/icons";
import { control, surface } from "@kutur-kit/effect-ui-stylex/looks";
import { Toggle } from "@kutur-kit/effect-ui-stylex/toggle";
import {
  ToggleGroup,
  ToggleGroupItem,
  ToggleGroupRoot,
} from "@kutur-kit/effect-ui-stylex/toggle-group";
import { color, font, space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import {
  Toolbar,
  ToolbarButton,
  ToolbarGroup,
  ToolbarInput,
  ToolbarLink,
  ToolbarRoot,
  ToolbarSeparator,
} from "@kutur-kit/effect-ui-stylex/toolbar";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { Search, pageHeader, section, stack } from "../kit.ts";

const Alignment = Schema.Literals(["left", "centre", "right"]);

type Alignment = typeof Alignment.Type;

const Bold = <Msg>(h: Html.H<Msg>) =>
  Icon(h, "M5 3h4a2.5 2.5 0 0 1 0 5H5z", "M5 8h4.5a2.5 2.5 0 0 1 0 5H5z");

const lines = {
  left: ["M3 4h10", "M3 8h6", "M3 12h8"],
  centre: ["M3 4h10", "M5 8h6", "M4 12h8"],
  right: ["M3 4h10", "M7 8h6", "M5 12h8"],
} satisfies Record<Alignment, ReadonlyArray<string>>;

const alignments = [
  { value: "left", label: "Align left" },
  { value: "centre", label: "Align centre" },
  { value: "right", label: "Align right" },
] satisfies ReadonlyArray<Readonly<{ value: Alignment; label: string }>>;

const clipboard = [
  { value: "cut", label: "Cut", d: ["m4 4 8 8", "M12 4 4 12"] },
  { value: "copy", label: "Copy", d: ["M5.5 5.5h7v7h-7z", "M3.5 10.5v-7h7"] },
  { value: "paste", label: "Paste", d: ["M4 3.5h8v10H4z", "M6 2.5h4v2H6z"] },
];

const s = stylex.create({
  editor: { display: "grid", gap: space.x4, inlineSize: "100%", maxInlineSize: "40rem" },
  // The toolbar floats on the page as a card does, its controls 4px inside it.
  bar: { paddingBlock: space.x1, paddingInline: space.x1 },
  sample: { margin: 0, fontSize: font.lg, lineHeight: font.lineLg, textWrap: "pretty" },
  bold: { fontWeight: font.semibold },
  left: { textAlign: "start" },
  centre: { textAlign: "center" },
  right: { textAlign: "end" },
  note: {
    margin: 0,
    color: color.fgMuted,
    fontSize: font.md,
    fontWeight: font.quiet,
    lineHeight: font.lineMd,
  },
  column: { display: "grid", justifyItems: "start", gap: space.x3 },
  find: { maxInlineSize: "12rem" },
});

const ToolbarPageMessage = UiSchema.TaggedEnum({
  ToggledBold: { pressed: Schema.Boolean },
  ToggledAlign: { value: Schema.Array(Schema.String) },
  PressedReset: {},
  UpdatedFind: { value: Schema.String },
  PressedClipboard: { action: Schema.String },
});

/** Toolbar's page. */
export const ToolbarPage = Html.component({
  name: "ToolbarPage",
  model: Schema.Struct({
    bold: Schema.Boolean,
    align: Alignment,
    find: Schema.String,
    clipboard: Schema.NullOr(Schema.String),
  }),
  message: ToolbarPageMessage,
}).make({
  init: () => ({ bold: false, align: "left" as const, find: "", clipboard: null }),

  update: {
    ToggledBold: ($, { pressed }) => $.evolve({ bold: pressed }),
    // One alignment always holds: a press on the pressed one asks for none, and changes nothing.
    ToggledAlign: ($, { value }) =>
      $.evolve({ align: Alignment.literals.find((name) => value.includes(name)) ?? $.model.align }),
    PressedReset: ($) => $.evolve({ bold: false, align: "left" as const }),
    UpdatedFind: ($, { value }) => $.evolve({ find: value }),
    PressedClipboard: ($, { action }) => $.evolve({ clipboard: action }),
  },

  view: (h, model) =>
    stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui-stylex/toolbar",
        title: "Toolbar",
        lead: "The elements of effect/ui/kit's Toolbar, drawn. It takes one stop in the tab order, and the arrow keys move between its buttons, links and inputs, each as tall as a button beside it.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "Formatting",
          caption:
            "A Toggle and a ToggleGroup stand inside the toolbar's items and keep their looks. Reset is disabled while there is nothing to reset, and keeps its place in the arrow keys' order.",
          code: 'toolbar.button({ element: Toggle(h, { props, onToggle }), value: "bold" })',
        },
        h.div.attrs(stylex.attrs(s.editor)).children(
          Toolbar(h, {
            key: "formatting",
            props: {
              items: [
                { value: "bold" },
                ...alignments.map(({ value }) => ({ value, group: "align" })),
                {
                  value: "reset",
                  disabled: !model.bold && model.align === "left",
                  focusableWhenDisabled: true,
                },
                { value: "shortcuts" },
                { value: "find" },
              ],
              groups: [{ value: "align" }],
            },
            view: (toolbar) =>
              ToolbarRoot(h, toolbar, { style: [surface.card, s.bar] })
                .attr("aria-label", "Formatting")
                .children(
                  toolbar
                    .button({
                      element: Toggle(h, {
                        variant: "ghost",
                        icon: "only",
                        props: { pressed: model.bold },
                        onToggle: ({ pressed }) => ToolbarPageMessage.ToggledBold({ pressed }),
                      }).attr("aria-label", "Bold"),
                      value: "bold",
                    })
                    .children(Bold(h)),
                  ToolbarSeparator(h, toolbar),
                  ToolbarGroup(h, toolbar, "align").children(
                    ToggleGroup(h, {
                      props: {
                        value: [model.align],
                        items: alignments.map(({ value }) => ({ value })),
                      },
                      onEmit: ({ value }) => ToolbarPageMessage.ToggledAlign({ value }),
                      view: (group) =>
                        ToggleGroupRoot(h, group)
                          .attr("aria-label", "Alignment")
                          .children(
                            alignments.map((item) =>
                              toolbar
                                .button({
                                  element: ToggleGroupItem(h, group, item, { icon: "only" }).attr(
                                    "aria-label",
                                    item.label,
                                  ),
                                  value: item.value,
                                })
                                .children(Icon(h, ...lines[item.value])),
                            ),
                          ),
                    }),
                  ),
                  ToolbarSeparator(h, toolbar),
                  ToolbarButton(h, toolbar, "reset", {
                    onPress: ToolbarPageMessage.PressedReset(),
                  }).children("Reset"),
                  ToolbarLink(h, toolbar, "shortcuts")
                    .attr("href", "#shortcuts")
                    .children("Shortcuts"),
                  // The one text input, and the last item: Left and Right move its caret.
                  ToolbarInput(h, toolbar, "find", {
                    props: { value: model.find },
                    onUpdate: ({ value }) => ToolbarPageMessage.UpdatedFind({ value }),
                    leading: Search(h),
                    style: s.find,
                  }).attrs({ "aria-label": "Find", placeholder: "Find" }),
                ),
          }),
          h.p
            .attrs(stylex.attrs(s.sample, model.bold && s.bold, s[model.align]))
            .children("Deploy previews for every pull request, on a URL of their own."),
          h.p
            .id("shortcuts")
            .attrs(stylex.attrs(s.note))
            .children(
              "Tab reaches the toolbar once. The arrow keys move between its items, and Home and End reach the first and the last.",
            ),
        ),
      ),

      section(
        h,
        {
          id: "vertical",
          heading: "Vertical",
          caption: "The items stand in a column, and Up and Down move between them.",
          code: 'Toolbar(h, { props: { orientation: "vertical", items }, view })',
        },
        h.div.attrs(stylex.attrs(s.column)).children(
          Toolbar(h, {
            key: "clipboard",
            props: {
              orientation: "vertical",
              items: clipboard.map(({ value }) => ({ value })),
            },
            view: (toolbar) =>
              ToolbarRoot(h, toolbar, { style: [surface.card, s.bar] })
                .attr("aria-label", "Clipboard")
                .children(
                  clipboard.map(({ value, label, d }) =>
                    ToolbarButton(h, toolbar, value, {
                      icon: "start",
                      onPress: ToolbarPageMessage.PressedClipboard({ action: label }),
                    }).children(Icon(h, ...d), label),
                  ),
                ),
          }),
          h.output
            .attrs(stylex.attrs(s.note))
            .children(model.clipboard === null ? "Nothing yet" : `Last: ${model.clipboard}`),
        ),
      ),

      section(
        h,
        {
          id: "disabled",
          heading: "Disabled",
          caption:
            "Every button and input is dimmed and takes no press. Each keeps its place in the arrow keys' order.",
          code: "Toolbar(h, { props: { disabled: true, items }, view })",
        },
        Toolbar(h, {
          key: "locked",
          props: {
            disabled: true,
            items: [{ value: "bold" }, { value: "undo" }, { value: "find" }],
          },
          view: (toolbar) =>
            ToolbarRoot(h, toolbar, { style: [surface.card, s.bar] })
              .attr("aria-label", "Formatting, locked")
              .children(
                toolbar
                  .button({
                    // The toolbar disables it, and keeps it in the arrow keys' order: a disabled
                    // Toggle would leave it. It dims as the toolbar's own buttons do.
                    element: Toggle(h, {
                      variant: "ghost",
                      icon: "only",
                      props: { pressed: true },
                      style: control.disabled,
                    }).attr("aria-label", "Bold"),
                    value: "bold",
                  })
                  .children(Bold(h)),
                ToolbarButton(h, toolbar, "undo").children("Undo"),
                ToolbarInput(h, toolbar, "find", {
                  props: { value: "preview" },
                  style: s.find,
                }).attr("aria-label", "Find, locked"),
              ),
        }),
      ),
    ),
});
