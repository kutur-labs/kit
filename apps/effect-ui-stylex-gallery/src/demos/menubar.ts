import type { Demo } from "../demo.ts";

import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Menu } from "@kutur-kit/effect-ui-stylex-theme/menu";
import { Menubar } from "@kutur-kit/effect-ui-stylex-theme/menubar";
import {
  color,
  fontSize,
  lineHeight,
  space,
} from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

import { canvas, example, sections } from "../demo.ts";

const styles = stylex.create({
  column: { display: "grid", justifyItems: "start", gap: space.md },
  status: { color: color.muted, fontSize: fontSize.sm, lineHeight: lineHeight.sm },
});

type Entry = Readonly<{ value: string; label: string; disabled?: boolean }>;

// Each menu's items in two runs, with a hairline between them.
const menus: ReadonlyArray<
  Readonly<{ name: string; first: ReadonlyArray<Entry>; second: ReadonlyArray<Entry> }>
> = [
  {
    name: "File",
    first: [
      { value: "new", label: "New poem" },
      { value: "save", label: "Save" },
    ],
    // Nothing is archived, so there is nothing to restore: the item is disabled.
    second: [
      { value: "archive", label: "Archive" },
      { value: "restore", label: "Restore", disabled: true },
    ],
  },
  {
    name: "Edit",
    first: [
      { value: "undo", label: "Undo" },
      { value: "redo", label: "Redo" },
    ],
    second: [{ value: "find", label: "Find" }],
  },
  {
    name: "View",
    first: [
      { value: "zoom-in", label: "Zoom in" },
      { value: "zoom-out", label: "Zoom out" },
    ],
    second: [{ value: "full-screen", label: "Full screen" }],
  },
];

const Bar = Schema.Literals(["horizontal", "vertical"]);

type Bar = typeof Bar.Type;

const MenubarDemoMessage = UiSchema.TaggedEnum({
  RequestedOpen: { bar: Bar, menu: Schema.String },
  RequestedClose: { bar: Bar, menu: Schema.String },
  PickedAction: { action: Schema.String },
});

type MenubarDemoMessage = typeof MenubarDemoMessage.Type;

type Model = Readonly<{
  // The menu that is open, by its bar and its name.
  open: Readonly<{ bar: Bar; menu: string }> | null;
  picked: string | null;
}>;

// One bar of the three menus, with what was last picked from any of them under it.
const bar = (h: Html.H<MenubarDemoMessage>, orientation: Bar, model: Model) =>
  h.div.class(sx(styles.column)).children(
    Menubar(h, {
      key: orientation,
      props: { orientation },
      view: (menubar) =>
        menubar.root(h.div.attr("aria-label", "Editor")).children(
          menus.map(({ name, first, second }) =>
            Menu(h, {
              key: name,
              props: {
                open: model.open?.bar === orientation && model.open.menu === name,
                items: [...first, ...second],
                sideOffset: 4,
              },
              onEmit: {
                RequestedOpen: () =>
                  MenubarDemoMessage.RequestedOpen({ bar: orientation, menu: name }),
                RequestedClose: () =>
                  MenubarDemoMessage.RequestedClose({ bar: orientation, menu: name }),
                Picked: ({ value }) =>
                  MenubarDemoMessage.PickedAction({
                    action:
                      [...first, ...second].find((entry) => entry.value === value)?.label ?? value,
                  }),
                Highlighted: () => undefined,
                RequestedQuery: () => undefined,
                Settled: () => undefined,
              },
              view: (menu) =>
                h.div(
                  menu.trigger({ element: h.button }).children(name),
                  menu.positioner(h.div).children(
                    menu.popup(h.div).children(
                      first.map(({ label, value }) =>
                        menu.item({ element: h.div.key(value), value }).children(label),
                      ),
                      menu.separator(h.div),
                      second.map(({ label, value }) =>
                        menu.item({ element: h.div.key(value), value }).children(label),
                      ),
                    ),
                  ),
                ),
            }),
          ),
        ),
    }),
    h.output
      .class(sx(styles.status))
      .children(model.picked === null ? "Nothing picked yet" : `Picked ${model.picked}`),
  );

const MenubarDemo = Html.component({
  name: "MenubarDemo",
  model: Schema.Struct({
    open: Schema.NullOr(Schema.Struct({ bar: Bar, menu: Schema.String })),
    picked: Schema.NullOr(Schema.String),
  }),
  message: MenubarDemoMessage,
}).make({
  init: () => ({ open: null, picked: null }),
  update: {
    RequestedOpen: ($, { bar, menu }) => $.evolve({ open: { bar, menu } }),
    // A menu that closes because another opened may say so after the other's request.
    RequestedClose: ($, { bar, menu }) =>
      $.model.open?.bar === bar && $.model.open.menu === menu ? $.evolve({ open: null }) : $.model,
    PickedAction: ($, { action }) => $.evolve({ picked: action }),
  },
  view: (h, model) =>
    sections(h).children(
      canvas(h, "demo").children(bar(h, "horizontal", model)),
      example(
        h,
        {
          heading: "Vertical",
          caption:
            "The menus stand under each other and open beside the bar. Up and Down move between them, and Right opens one.",
          code: 'Menubar(h, { props: { orientation: "vertical" }, view })',
        },
        canvas(h, "vertical").children(bar(h, "vertical", model)),
      ),
    ),
});

export const demo: Demo = {
  group: "Lists and menus",
  summary: "A row of menus that the arrow keys move through as one control.",
  page: (h) => MenubarDemo(h, {}),
};
