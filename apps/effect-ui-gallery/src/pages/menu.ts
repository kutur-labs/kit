// The Menu page: a list of actions with icons, shortcuts, a group, a submenu and a destructive
// action; checkbox and radio items; a filter; and a context menu.

import { Button } from "@kutur-kit/effect-ui/button";
import { Icon, type Draws } from "@kutur-kit/effect-ui/icons";
import { text } from "@kutur-kit/effect-ui/looks";
import {
  ContextMenu,
  Menu,
  MenuCheckboxItem,
  MenuCheckboxItemIndicator,
  MenuChevron,
  MenuClear,
  MenuContent,
  MenuEmpty,
  MenuGroup,
  MenuGroupLabel,
  MenuInput,
  MenuItem,
  MenuList,
  MenuRadioGroup,
  MenuRadioItem,
  MenuRadioItemIndicator,
  MenuSeparator,
  MenuShortcut,
  MenuSubmenuChevron,
  MenuSubmenuTrigger,
} from "@kutur-kit/effect-ui/menu";
import * as Style from "@kutur-kit/strict-css/Style";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { pageHeader, Plus, row, section, stack, Trash } from "../kit.ts";
import { file } from "./pages.css.ts";

import { holdsClear } from "@kutur-kit/effect-ui/menu.css";

const Copy = <Msg>(h: Draws<Msg>) =>
  Icon(
    h,
    "M5.5 5.5V3.75a1.25 1.25 0 0 1 1.25-1.25h5.5a1.25 1.25 0 0 1 1.25 1.25v5.5a1.25 1.25 0 0 1-1.25 1.25H10.5",
    "M3.75 5.5h5.5a1.25 1.25 0 0 1 1.25 1.25v5.5a1.25 1.25 0 0 1-1.25 1.25h-5.5a1.25 1.25 0 0 1-1.25-1.25v-5.5A1.25 1.25 0 0 1 3.75 5.5Z",
  );

const Pencil = <Msg>(h: Draws<Msg>) =>
  Icon(h, "M10.5 3.5 12.5 5.5", "M3 13l.5-2.5 7.5-7.5 2 2-7.5 7.5Z");

const Share = <Msg>(h: Draws<Msg>) => Icon(h, "M8 2.5v7.5", "M5 5.5l3-3 3 3", "M3.5 8.5v4h9v-4");

const actions = [
  { value: "new", label: "New file" },
  { value: "rename", label: "Rename" },
  { value: "duplicate", label: "Duplicate" },
  { value: "print", label: "Print", disabled: true },
  { value: "share", label: "Share" },
  { value: "delete", label: "Delete" },
];

const targets = [
  { value: "email", label: "Email" },
  { value: "link", label: "Copy link" },
  { value: "embed", label: "Embed" },
];

const view = [
  { value: "word-count", label: "Word count" },
  { value: "outline", label: "Outline" },
  { value: "by-name", label: "Name" },
  { value: "by-date", label: "Date edited" },
  { value: "by-size", label: "Size" },
];

const commands = [
  { value: "open", label: "Open file…" },
  { value: "save", label: "Save" },
  { value: "save-as", label: "Save as…" },
  { value: "format", label: "Format document" },
  { value: "close", label: "Close tab" },
  { value: "reload", label: "Reload window" },
];

const files = [
  { value: "open-file", label: "Open" },
  { value: "rename-file", label: "Rename" },
  { value: "delete-file", label: "Move to trash" },
];

const labels = new Map(
  [...actions, ...targets, ...view, ...commands, ...files].map(({ value, label }) => [
    value,
    label,
  ]),
);

const Opened = Schema.Literals(["actions", "share", "view", "commands", "file"]);

type Opened = typeof Opened.Type;

const MenuPageMessage = UiSchema.TaggedEnum({
  Opened: { menu: Opened },
  Closed: { menu: Opened },
  Picked: { value: Schema.String, checked: Schema.optional(Schema.Boolean) },
  Queried: { query: Schema.String },
});

type Message = typeof MenuPageMessage.Type;

const events = (menu: Opened) => ({
  RequestedOpen: (): Message => MenuPageMessage.Opened({ menu }),
  RequestedClose: (): Message => MenuPageMessage.Closed({ menu }),
  Picked: ({ value, checked }: Readonly<{ value: string; checked?: boolean | undefined }>) =>
    MenuPageMessage.Picked({ value, checked }),
  Highlighted: () => undefined,
  Settled: () => undefined,
  RequestedQuery: () => undefined,
});

/** Menu's page. */
export const MenuPage = Html.component({
  name: "MenuPage",
  model: Schema.Struct({
    open: Schema.NullOr(Opened),
    share: Schema.Boolean,
    wordCount: Schema.Boolean,
    outline: Schema.Boolean,
    sort: Schema.String,
    query: Schema.String,
    last: Schema.NullOr(Schema.String),
  }),
  message: MenuPageMessage,
}).make({
  init: () => ({
    open: null,
    share: false,
    wordCount: true,
    outline: false,
    sort: "by-date",
    query: "",
    last: null,
  }),

  update: {
    Opened: ($, { menu }) =>
      menu === "share" ? $.evolve({ share: true }) : $.evolve({ open: menu }),
    Closed: ($, { menu }) =>
      menu === "share"
        ? $.evolve({ share: false })
        : $.evolve({ open: $.model.open === menu ? null : $.model.open, share: false }),
    Picked: ($, { value, checked }) =>
      $.evolve({
        last: labels.get(value) ?? value,
        wordCount: value === "word-count" ? checked === true : $.model.wordCount,
        outline: value === "outline" ? checked === true : $.model.outline,
        sort: value.startsWith("by-") ? value : $.model.sort,
      }),
    Queried: ($, { query }) => $.evolve({ query }),
  },

  view: (h, model) => {
    const chosen = Style.on(h, "output", text.muted).children(
      model.last === null ? "Nothing chosen yet." : `Chose ${model.last}.`,
    );

    return stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui/menu",
        title: "Menu",
        lead: "A raised list of actions beside its trigger. Its items are a Select's: the same height, highlight and marks, so a menu and a select read as one family. ContextMenu hands its view the same parts.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "Actions",
          caption:
            "An icon at an item's start and a shortcut at its end keep a control's gap. A submenu opens beside its item, which stays held; a destructive action takes the danger tone.",
          code: 'MenuItem(h, menu, { value: "rename" }).children(Pencil(h), "Rename", MenuShortcut(h).children("F2"))',
        },
        row(h).children(
          Menu(h, {
            key: "actions",
            props: {
              open: model.open === "actions",
              items: actions,
              align: "start",
              sideOffset: 6,
            },
            onEmit: events("actions"),
            view: (menu) =>
              h.div.children(
                menu
                  .trigger({ element: Button(h, { icon: "end", active: menu.open }) })
                  .children("Actions", MenuChevron(h, menu)),
                MenuContent(h, menu).children(
                  MenuGroup(h, menu, "file").children(
                    MenuGroupLabel(h, menu, "file").children("File"),
                    MenuItem(h, menu, { value: "new" }).children(
                      Plus(h),
                      "New file",
                      MenuShortcut(h).children("⌘N"),
                    ),
                    MenuItem(h, menu, { value: "rename" }).children(
                      Pencil(h),
                      "Rename",
                      MenuShortcut(h).children("F2"),
                    ),
                    MenuItem(h, menu, { value: "duplicate" }).children(
                      Copy(h),
                      "Duplicate",
                      MenuShortcut(h).children("⌘D"),
                    ),
                    MenuItem(h, menu, { value: "print", disabled: true }).children(
                      Icon(h, "M4.5 6V2.5h7V6", "M4.5 11h-2V6h11v5h-2", "M4.5 9h7v4.5h-7Z"),
                      "Print",
                    ),
                  ),
                  MenuSeparator(h, menu),
                  Menu(h, {
                    key: "share",
                    props: { open: model.share, items: targets, parentItem: "share" },
                    onEmit: events("share"),
                    view: (share) =>
                      h.div.children(
                        MenuSubmenuTrigger(h, menu, share, { value: "share" }).children(
                          Share(h),
                          "Share",
                          MenuSubmenuChevron(h, menu, share, "share"),
                        ),
                        MenuContent(h, share).children(
                          targets.map((target) =>
                            MenuItem(h, share, target).key(target.value).children(target.label),
                          ),
                        ),
                      ),
                  }),
                  MenuSeparator(h, menu),
                  MenuItem(h, menu, { value: "delete" }, { danger: true }).children(
                    Trash(h),
                    "Delete",
                    MenuShortcut(h).children("⌫"),
                  ),
                ),
              ),
          }),
          chosen,
        ),
      ),

      section(
        h,
        {
          id: "settings",
          heading: "Settings",
          caption:
            "A checkbox item ends in a tick while it is on, and a radio item in a dot while it is picked. Both leave the menu open.",
          code: "Menu(h, { props: { open, items: [{ value, label, checked }, …] }, … }), MenuCheckboxItem(h, menu, { value }), MenuRadioGroup(h, menu).children(MenuRadioItem(…))",
        },
        Menu(h, {
          key: "view",
          props: {
            open: model.open === "view",
            // The checkbox and radio items read whether they are on from here.
            items: view.map((item) => ({
              ...item,
              checked:
                new Map([
                  ["word-count", model.wordCount],
                  ["outline", model.outline],
                ]).get(item.value) ?? model.sort === item.value,
            })),
            align: "start",
            sideOffset: 6,
          },
          onEmit: events("view"),
          view: (menu) =>
            h.div.children(
              menu
                .trigger({ element: Button(h, { icon: "end", active: menu.open }) })
                .children("View", MenuChevron(h, menu)),
              MenuContent(h, menu).children(
                MenuCheckboxItem(h, menu, { value: "word-count" }).children(
                  "Word count",
                  MenuCheckboxItemIndicator(h, menu, "word-count"),
                ),
                MenuCheckboxItem(h, menu, { value: "outline" }).children(
                  "Outline",
                  MenuCheckboxItemIndicator(h, menu, "outline"),
                ),
                MenuSeparator(h, menu),
                MenuGroup(h, menu, "sort").children(
                  MenuGroupLabel(h, menu, "sort").children("Sort by"),
                  MenuRadioGroup(h, menu)
                    .attr("aria-label", "Sort by")
                    .children(
                      view.flatMap((item) =>
                        item.value.startsWith("by-")
                          ? [
                              MenuRadioItem(h, menu, item)
                                .key(item.value)
                                .children(item.label, MenuRadioItemIndicator(h, menu, item.value)),
                            ]
                          : [],
                      ),
                    ),
                ),
              ),
            ),
        }),
      ),

      section(
        h,
        {
          id: "filter",
          heading: "With a filter",
          caption:
            "Given a query, the menu shows the items that match. The filter is a field, its clear button lies over its end cap, and the arrow keys still move through the list.",
          code: 'Menu(h, { props: { open, items, query, filter: "contains" }, … })',
        },
        Menu(h, {
          key: "commands",
          props: {
            open: model.open === "commands",
            items: commands,
            query: model.query,
            filter: "contains",
            align: "start",
            sideOffset: 6,
          },
          onEmit: {
            ...events("commands"),
            RequestedQuery: ({ query }) => MenuPageMessage.Queried({ query }),
          },
          view: (menu) =>
            h.div.children(
              menu
                .trigger({ element: Button(h, { icon: "end", active: menu.open }) })
                .children("Commands", MenuChevron(h, menu)),
              MenuContent(h, menu, { style: holdsClear }).children(
                MenuInput(h, menu).attrs({
                  "aria-label": "Filter commands",
                  placeholder: "Type a command",
                }),
                MenuClear(h, menu),
                MenuList(h, menu).children(
                  commands.map((command) =>
                    MenuItem(h, menu, command).key(command.value).children(command.label),
                  ),
                ),
                MenuEmpty(h, menu)?.children("No command matches."),
              ),
            ),
        }),
      ),

      section(
        h,
        {
          id: "context",
          heading: "Context menu",
          caption:
            "Opens where the pointer is, with a right click or a long press on the area, and with the context menu key while the area has focus.",
          code: "ContextMenu(h, { props: { open, items }, onEmit, view: (menu) => … MenuContent(h, menu) … })",
        },
        ContextMenu(h, {
          key: "file",
          props: { open: model.open === "file", items: files },
          onEmit: events("file"),
          view: (menu) =>
            h.div.children(
              // The trigger writes an inline style, so it is given as the element's part.
              Style.on(h, "div", file, { part: menu.trigger })
                .attr("aria-label", "spring-notes.md")
                .children("spring-notes.md"),
              MenuContent(h, menu).children(
                MenuItem(h, menu, { value: "open-file" }).children("Open"),
                MenuItem(h, menu, { value: "rename-file" }).children(
                  "Rename",
                  MenuShortcut(h).children("F2"),
                ),
                MenuSeparator(h, menu),
                MenuItem(h, menu, { value: "delete-file" }, { danger: true }).children(
                  "Move to trash",
                ),
              ),
            ),
        }),
      ),
    );
  },
});
