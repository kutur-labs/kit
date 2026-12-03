// The Menubar page: an application's bar of menus, and a vertical one.

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import { text } from "@kutur-kit/effect-ui-stylex/looks";
import {
  Menu,
  MenuCheckboxItem,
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

import { pageHeader, section, stack } from "../kit.ts";

type Entry = Readonly<{
  value: string;
  label: string;
  shortcut?: string;
  disabled?: boolean;
  separated?: boolean;
  checkbox?: boolean;
}>;

const menus: ReadonlyArray<Readonly<{ name: string; label: string; items: ReadonlyArray<Entry> }>> =
  [
    {
      name: "file",
      label: "File",
      items: [
        { value: "new", label: "New", shortcut: "⌘N" },
        { value: "open", label: "Open…", shortcut: "⌘O" },
        { value: "save", label: "Save", shortcut: "⌘S" },
        { value: "export", label: "Export", disabled: true, separated: true },
        { value: "close", label: "Close window", shortcut: "⇧⌘W", separated: true },
      ],
    },
    {
      name: "edit",
      label: "Edit",
      items: [
        { value: "undo", label: "Undo", shortcut: "⌘Z" },
        { value: "redo", label: "Redo", shortcut: "⇧⌘Z" },
        { value: "cut", label: "Cut", shortcut: "⌘X", separated: true },
        { value: "copy", label: "Copy", shortcut: "⌘C" },
        { value: "paste", label: "Paste", shortcut: "⌘V" },
      ],
    },
    {
      name: "view",
      label: "View",
      items: [
        { value: "sidebar", label: "Sidebar", checkbox: true },
        { value: "minimap", label: "Minimap", checkbox: true },
        { value: "zoom-in", label: "Zoom in", shortcut: "⌘+", separated: true },
        { value: "zoom-out", label: "Zoom out", shortcut: "⌘−" },
      ],
    },
    {
      name: "help",
      label: "Help",
      items: [
        { value: "docs", label: "Documentation" },
        { value: "about", label: "About" },
      ],
    },
  ];

const labels = new Map(
  menus.flatMap(({ items }) => items.map(({ value, label }) => [value, label])),
);

const s = stylex.create({
  demo: { display: "grid", justifyItems: "center", gap: space.x4 },
});

const MenubarPageMessage = UiSchema.TaggedEnum({
  Opened: { name: Schema.String },
  Closed: { name: Schema.String },
  Picked: { value: Schema.String, checked: Schema.optional(Schema.Boolean) },
});

type Message = typeof MenubarPageMessage.Type;

/** Menubar's page. */
export const MenubarPage = Html.component({
  name: "MenubarPage",
  model: Schema.Struct({
    open: Schema.NullOr(Schema.String),
    checked: Schema.Array(Schema.String),
    last: Schema.NullOr(Schema.String),
  }),
  message: MenubarPageMessage,
}).make({
  init: () => ({ open: null, checked: ["sidebar"], last: null }),

  update: {
    Opened: ($, { name }) => $.evolve({ open: name }),
    Closed: ($, { name }) => $.evolve({ open: $.model.open === name ? null : $.model.open }),
    Picked: ($, { value, checked }) =>
      $.evolve({
        last: labels.get(value) ?? value,
        checked:
          checked === undefined
            ? $.model.checked
            : checked
              ? [...$.model.checked, value]
              : $.model.checked.filter((item) => item !== value),
      }),
  },

  view: (h, model) => {
    const bar = (key: string, orientation: "horizontal" | "vertical") =>
      Menubar(h, {
        key,
        props: { orientation },
        view: (menubar) =>
          MenubarRoot(h, menubar)
            .attr("aria-label", "Editor")
            .children(
              menus.map(({ name, label, items }) => {
                const id = `${key}-${name}`;

                return Menu(h, {
                  key: id,
                  props: {
                    open: model.open === id,
                    // A checkbox item reads whether it is on from here.
                    items: items.map((item) =>
                      item.checkbox === true
                        ? { ...item, checked: model.checked.includes(item.value) }
                        : item,
                    ),
                    align: "start",
                    sideOffset: 6,
                    side: orientation === "vertical" ? "inline-end" : undefined,
                  },
                  onEmit: {
                    RequestedOpen: (): Message => MenubarPageMessage.Opened({ name: id }),
                    RequestedClose: (): Message => MenubarPageMessage.Closed({ name: id }),
                    Picked: ({ value, checked }) => MenubarPageMessage.Picked({ value, checked }),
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
                        items.flatMap((item) => [
                          item.separated === true &&
                            MenuSeparator(h, menu).key(`${item.value}-line`),
                          item.checkbox === true
                            ? MenuCheckboxItem(h, menu, { value: item.value })
                                .key(item.value)
                                .children(item.label)
                            : MenuItem(h, menu, item)
                                .key(item.value)
                                .children(
                                  item.label,
                                  item.shortcut !== undefined &&
                                    MenuShortcut(h).children(item.shortcut),
                                ),
                        ]),
                      ),
                    ),
                });
              }),
            ),
      });

    return stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui-stylex/menubar",
        title: "Menubar",
        lead: "A bar of menus, as an application's. The bar is a medium control tall with the edge of a field, and its triggers are small quiet buttons concentric with it; the menus list their actions at the page's size.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "An editor's menus",
          caption:
            "Press a trigger to open its menu; once one is open, the pointer and the arrow keys move between them.",
          code: 'MenubarRoot(h, menubar).children(Menu(h, { view: (menu) => … Button(h, { variant: "ghost", active: menu.open }) … }))',
        },
        h.div
          .attrs(stylex.attrs(s.demo))
          .children(
            bar("demo", "horizontal"),
            h.output
              .attrs(stylex.attrs(text.muted))
              .children(model.last === null ? "Nothing picked yet." : `Picked ${model.last}.`),
          ),
      ),

      section(
        h,
        {
          id: "vertical",
          heading: "Vertical",
          caption:
            "A vertical bar stands its triggers under each other and opens their menus beside it.",
          code: 'Menubar(h, { props: { orientation: "vertical" }, view })',
        },
        bar("vertical", "vertical"),
      ),
    );
  },
});
