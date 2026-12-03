// A page with a Menubar of three menus, as `MenubarRoot` and the drawn Menu elements draw them.
// The render and browser tests mount it.

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuShortcut,
} from "@kutur-kit/effect-ui-stylex/menu";
import { Menubar, MenubarRoot } from "@kutur-kit/effect-ui-stylex/menubar";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

const Name = Schema.Literals(["file", "edit", "view"]);

type Name = typeof Name.Type;

const menus = [
  {
    name: "file",
    label: "File",
    items: [
      { value: "new", label: "New", shortcut: "⌘N" },
      { value: "open", label: "Open…", shortcut: "⌘O" },
      { value: "export", label: "Export", disabled: true },
    ],
  },
  {
    name: "edit",
    label: "Edit",
    items: [
      { value: "undo", label: "Undo", shortcut: "⌘Z" },
      { value: "redo", label: "Redo", shortcut: "⇧⌘Z" },
    ],
  },
  {
    name: "view",
    label: "View",
    items: [
      { value: "zoom-in", label: "Zoom in" },
      { value: "zoom-out", label: "Zoom out" },
    ],
  },
] as const satisfies ReadonlyArray<
  Readonly<{
    name: Name;
    label: string;
    items: ReadonlyArray<
      Readonly<{ value: string; label: string; shortcut?: string; disabled?: boolean }>
    >;
  }>
>;

const s = stylex.create({
  page: { display: "grid", gap: space.x4, paddingBlock: "4rem", paddingInline: space.x6 },
});

const Message = UiSchema.TaggedEnum({
  Opened: { name: Name },
  Closed: { name: Name },
  Picked: { value: Schema.String },
});

export const EditorBar = Html.component({
  name: "EditorBar",
  props: Schema.Struct({
    open: Schema.NullOr(Name),
    orientation: Schema.optional(Schema.Literals(["horizontal", "vertical"])),
  }),
  model: Schema.Struct({ open: Schema.NullOr(Name), last: Schema.NullOr(Schema.String) }),
  message: Message,
}).make({
  init: ($) => ({ open: $.props.open, last: null }),

  update: {
    Opened: ($, { name }) => $.evolve({ open: name }),
    Closed: ($, { name }) => $.evolve({ open: $.model.open === name ? null : $.model.open }),
    Picked: ($, { value }) => $.evolve({ last: value }),
  },

  view: (h, model) =>
    h.main.attrs(stylex.attrs(s.page)).children(
      Menubar(h, {
        props: { orientation: h.props.orientation },
        view: (menubar) =>
          MenubarRoot(h, menubar)
            .attr("aria-label", "Editor")
            .children(
              menus.map(({ name, label, items }) =>
                Menu(h, {
                  key: name,
                  props: {
                    open: model.open === name,
                    items,
                    align: "start",
                    sideOffset: 6,
                    side: h.props.orientation === "vertical" ? "inline-end" : undefined,
                  },
                  onEmit: {
                    RequestedOpen: () => Message.Opened({ name }),
                    RequestedClose: () => Message.Closed({ name }),
                    Picked: ({ value }) => Message.Picked({ value }),
                    Highlighted: () => undefined,
                    Settled: () => undefined,
                    RequestedQuery: () => undefined,
                  },
                  view: (menu) =>
                    h.div.children(
                      menu
                        .trigger({ element: Button(h, { variant: "ghost", active: menu.open }) })
                        .children(label),
                      MenuContent(h, menu).children(
                        items.flatMap((item, index) => [
                          name === "file" && index === 2 && MenuSeparator(h, menu),
                          MenuItem(h, menu, item)
                            .key(item.value)
                            .children(
                              item.label,
                              "shortcut" in item && MenuShortcut(h).children(item.shortcut),
                            ),
                        ]),
                      ),
                    ),
                }),
              ),
            ),
      }),
      h.output.children(model.last === null ? "Nothing picked." : `Picked ${model.last}.`),
    ),
});
