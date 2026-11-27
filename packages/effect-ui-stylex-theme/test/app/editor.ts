// A page with the theme's Toolbar around a Toggle, a ToggleGroup, Buttons, an Input and a link,
// and a Separator, which the browser tests mount and audit.
import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Button } from "@kutur-kit/effect-ui-stylex-theme/button";
import { Input } from "@kutur-kit/effect-ui-stylex-theme/input";
import { Separator } from "@kutur-kit/effect-ui-stylex-theme/separator";
import { Toggle } from "@kutur-kit/effect-ui-stylex-theme/toggle";
import { ToggleGroup } from "@kutur-kit/effect-ui-stylex-theme/toggle-group";
import {
  color,
  fontSize,
  lineHeight,
  space,
} from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import { Toolbar } from "@kutur-kit/effect-ui-stylex-theme/toolbar";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  page: {
    display: "grid",
    justifyItems: "start",
    gap: space.lg,
    padding: space.lg,
    backgroundColor: color.surface,
    color: color.text,
    fontFamily: "system-ui, sans-serif",
    fontSize: fontSize.md,
    lineHeight: lineHeight.md,
  },
  // The page's own row, which a vertical Separator stands in. It wraps on a narrow page.
  row: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: space.md },
  // A flex container, so the input's line adds no room under it.
  find: { display: "flex", inlineSize: "8rem" },
  text: { margin: 0 },
});

const alignments = [
  { value: "left", label: "Left" },
  { value: "centre", label: "Centre" },
  { value: "right", label: "Right" },
];

const EditorMessage = UiSchema.TaggedEnum({
  ToggledBold: { pressed: Schema.Boolean },
  ToggledAlign: { value: Schema.Array(Schema.String) },
  ToggledView: { value: Schema.Array(Schema.String) },
  PressedUndo: {},
  UpdatedFind: { value: Schema.String },
});

export const Editor = Html.component({
  name: "Editor",
  props: Schema.Struct({
    orientation: Schema.Literals(["horizontal", "vertical"]),
    disabled: Schema.Boolean,
  }),
  model: Schema.Struct({
    bold: Schema.Boolean,
    align: Schema.Array(Schema.String),
    view: Schema.Array(Schema.String),
    find: Schema.String,
  }),
  message: EditorMessage,
}).make({
  init: () => ({ bold: false, align: ["left"], view: ["write"], find: "" }),
  update: {
    ToggledBold: ($, { pressed }) => $.evolve({ bold: pressed }),
    ToggledAlign: ($, { value }) => $.evolve({ align: value }),
    ToggledView: ($, { value }) => $.evolve({ view: value }),
    PressedUndo: ($) => $.model,
    UpdatedFind: ($, { value }) => $.evolve({ find: value }),
  },
  view: (h, model) =>
    h.main.class(sx(styles.page)).children(
      Toolbar(h, {
        props: {
          orientation: h.props.orientation,
          disabled: h.props.disabled,
          items: [
            { value: "bold" },
            ...alignments.map(({ value }) => ({ value, group: "align" })),
            { value: "undo", group: "history" },
            { value: "redo", group: "history", disabled: true },
            { value: "find" },
            { value: "help" },
          ],
          groups: [{ value: "align" }, { value: "history" }],
        },
        view: (toolbar) =>
          toolbar.root(h.div.attr("aria-label", "Formatting")).children(
            // A Toggle outside the toolbar's part, which gives the item its look.
            Toggle(h, {
              element: toolbar.button({ element: h.button, value: "bold" }),
              props: { pressed: model.bold },
              onToggle: ({ pressed }) => EditorMessage.ToggledBold({ pressed }),
            }).children("Bold"),
            toolbar.separator(h.div),
            toolbar.group({ element: h.div, value: "align" }).children(
              ToggleGroup(h, {
                props: { value: model.align, items: alignments.map(({ value }) => ({ value })) },
                onEmit: ({ value }) => EditorMessage.ToggledAlign({ value }),
                view: (group) =>
                  group.root(h.div.attr("aria-label", "Alignment")).children(
                    alignments.map(({ value, label }) =>
                      // A ToggleGroup's item inside the toolbar's part.
                      toolbar
                        .button({
                          element: group.item({ element: h.button.key(value), value }),
                          value,
                        })
                        .children(label),
                    ),
                  ),
              }),
            ),
            toolbar.separator(h.div),
            // A group of the toolbar's own items, which it lays out as the toolbar does.
            toolbar.group({ element: h.div, value: "history" }).children(
              Button(h, {
                element: toolbar.button({ element: h.button, value: "undo" }),
                onPress: EditorMessage.PressedUndo(),
              }).children("Undo"),
              Button(h, {
                element: toolbar.button({ element: h.button, value: "redo" }),
              }).children("Redo"),
            ),
            // An Input fills its container, so the page gives this one a width.
            h.div.class(sx(styles.find)).children(
              Input(h, {
                element: toolbar.input({
                  element: h.input.attr("aria-label", "Find"),
                  value: "find",
                }),
                props: { value: model.find },
                onUpdate: ({ value }) => EditorMessage.UpdatedFind({ value }),
              }),
            ),
            toolbar.link({ element: h.a.attr("href", "#saved"), value: "help" }).children("Help"),
          ),
      }),
      Separator(h),
      h.div.class(sx(styles.row)).children(
        ToggleGroup(h, {
          props: {
            value: model.view,
            orientation: h.props.orientation,
            items: [{ value: "write" }, { value: "preview" }, { value: "split", disabled: true }],
          },
          onEmit: ({ value }) => EditorMessage.ToggledView({ value }),
          view: (group) =>
            group
              .root(h.div.attr("aria-label", "View"))
              .children(
                group.item({ element: h.button, value: "write" }).children("Write"),
                group.item({ element: h.button, value: "preview" }).children("Preview"),
                group.item({ element: h.button, value: "split" }).children("Split"),
              ),
        }),
        Toggle(h, { props: { pressed: false, disabled: true } }).children("Wrap lines"),
        Separator(h, { props: { orientation: "vertical" } }),
        h.p.attr("id", "saved").class(sx(styles.text)).children("Saved a minute ago"),
      ),
    ),
});
