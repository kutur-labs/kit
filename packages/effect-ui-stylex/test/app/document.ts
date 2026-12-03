// A page with three menus the drawn elements draw: one of actions with a group, a shortcut, a
// disabled item, a checkbox item, a radio group, a submenu and a destructive item; one with a
// filter; and a context menu. The render and browser tests mount it.

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import { field, focus } from "@kutur-kit/effect-ui-stylex/looks";
import {
  ContextMenu,
  Menu,
  MenuCheckboxItem,
  MenuChevron,
  MenuClear,
  MenuContent,
  MenuEmpty,
  MenuGroup,
  MenuGroupLabel,
  MenuInput,
  menuHoldsClear,
  MenuItem,
  MenuList,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuShortcut,
  MenuSubmenuTrigger,
} from "@kutur-kit/effect-ui-stylex/menu";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

const actions = [
  { value: "rename", label: "Rename" },
  { value: "duplicate", label: "Duplicate" },
  { value: "print", label: "Print", disabled: true },
  { value: "word-count", label: "Show word count" },
  { value: "by-name", label: "Sort by name" },
  { value: "by-date", label: "Sort by date" },
  { value: "share", label: "Share" },
  { value: "delete", label: "Delete" },
];

// The checkbox and radio items read whether they are on from the menu's items.
const checkedActions = (model: Readonly<{ wordCount: boolean; sort: string }>) =>
  actions.map((item) =>
    item.value === "word-count"
      ? { ...item, checked: model.wordCount }
      : item.value === "by-name" || item.value === "by-date"
        ? { ...item, checked: model.sort === item.value }
        : item,
  );

const targets = [
  { value: "email", label: "Email" },
  { value: "link", label: "Copy link" },
];

const commands = [
  { value: "open", label: "Open file" },
  { value: "save", label: "Save" },
  { value: "save-as", label: "Save as" },
  { value: "close", label: "Close tab" },
];

const files = [
  { value: "rename-file", label: "Rename" },
  { value: "delete-file", label: "Delete" },
];

const labels = new Map(
  [...actions, ...targets, ...commands, ...files].map(({ value, label }) => [value, label]),
);

const Opened = Schema.Literals(["actions", "share", "commands", "file"]);

type Opened = typeof Opened.Type;

const s = stylex.create({
  page: {
    display: "grid",
    justifyItems: "start",
    gap: space.x4,
    paddingBlock: "4rem",
    paddingInline: space.x6,
  },
  // The area a context menu opens on: a file in a list, which the keyboard reaches.
  file: {
    paddingBlock: space.x6,
    paddingInline: space.x8,
  },
});

const Message = UiSchema.TaggedEnum({
  Opened: { menu: Opened },
  Closed: { menu: Opened },
  Picked: { value: Schema.String, checked: Schema.optional(Schema.Boolean) },
  Queried: { query: Schema.String },
});

type Message = typeof Message.Type;

const events = (menu: Opened) => ({
  RequestedOpen: () => Message.Opened({ menu }),
  RequestedClose: () => Message.Closed({ menu }),
  Picked: ({ value, checked }: Readonly<{ value: string; checked?: boolean | undefined }>) =>
    Message.Picked({ value, checked }),
  Highlighted: () => undefined,
  Settled: () => undefined,
  RequestedQuery: () => undefined,
});

export const Document = Html.component({
  name: "Document",
  props: Schema.Struct({
    /** The menu that shows as the page starts. */
    open: Schema.NullOr(Opened),
    /** The filter's query as the page starts. */
    query: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({
    open: Schema.NullOr(Opened),
    share: Schema.Boolean,
    wordCount: Schema.Boolean,
    sort: Schema.String,
    query: Schema.String,
    last: Schema.NullOr(Schema.String),
  }),
  message: Message,
}).make({
  init: ($) => ({
    open: $.props.open === "share" ? "actions" : $.props.open,
    share: $.props.open === "share",
    wordCount: true,
    sort: "by-name",
    query: $.props.query ?? "",
    last: null,
  }),

  update: {
    Opened: ($, { menu }) =>
      menu === "share" ? $.evolve({ share: true }) : $.evolve({ open: menu }),
    // A menu takes its submenu with it.
    Closed: ($, { menu }) =>
      menu === "share"
        ? $.evolve({ share: false })
        : $.evolve({ open: $.model.open === menu ? null : $.model.open, share: false }),
    Picked: ($, { value, checked }) =>
      $.evolve({
        last: labels.get(value) ?? value,
        wordCount: value === "word-count" ? checked === true : $.model.wordCount,
        sort: value === "by-name" || value === "by-date" ? value : $.model.sort,
      }),
    Queried: ($, { query }) => $.evolve({ query }),
  },

  view: (h, model) =>
    h.main.attrs(stylex.attrs(s.page)).children(
      Menu(h, {
        key: "actions",
        props: {
          open: model.open === "actions",
          items: checkedActions(model),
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
              MenuGroup(h, menu, "document").children(
                MenuGroupLabel(h, menu, "document").children("Document"),
                MenuItem(h, menu, { value: "rename" }).children(
                  "Rename",
                  MenuShortcut(h).children("F2"),
                ),
                MenuItem(h, menu, { value: "duplicate" }).children(
                  "Duplicate",
                  MenuShortcut(h).children("⌘D"),
                ),
                MenuItem(h, menu, { value: "print", disabled: true }).children("Print"),
              ),
              MenuSeparator(h, menu),
              MenuCheckboxItem(h, menu, { value: "word-count" }).children("Show word count"),
              MenuSeparator(h, menu),
              MenuRadioGroup(h, menu)
                .attr("aria-label", "Sort")
                .children(
                  MenuRadioItem(h, menu, { value: "by-name" }).children("Sort by name"),
                  MenuRadioItem(h, menu, { value: "by-date" }).children("Sort by date"),
                ),
              MenuSeparator(h, menu),
              Menu(h, {
                key: "share",
                props: { open: model.share, items: targets, parentItem: "share" },
                onEmit: events("share"),
                view: (share) =>
                  h.div.children(
                    MenuSubmenuTrigger(h, menu, share, { value: "share" }).children("Share"),
                    MenuContent(h, share).children(
                      targets.map((target) =>
                        MenuItem(h, share, target).key(target.value).children(target.label),
                      ),
                    ),
                  ),
              }),
              MenuItem(h, menu, { value: "delete" }, { danger: true }).children("Delete"),
            ),
          ),
      }),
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
          RequestedQuery: ({ query }) => Message.Queried({ query }),
        },
        view: (menu) =>
          h.div.children(
            menu
              .trigger({ element: Button(h, { icon: "end", active: menu.open }) })
              .children("Commands", MenuChevron(h, menu)),
            MenuContent(h, menu, { style: menuHoldsClear }).children(
              MenuInput(h, menu).attr("aria-label", "Filter commands"),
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
      ContextMenu(h, {
        key: "file",
        props: { open: model.open === "file", items: files },
        onEmit: events("file"),
        view: (menu) =>
          h.div.children(
            menu
              .trigger(
                h.div
                  .attrs(stylex.attrs(focus.ring, field.box, s.file))
                  .attr("aria-label", "report.pdf"),
              )
              .children("report.pdf"),
            MenuContent(h, menu).children(
              MenuItem(h, menu, { value: "rename-file" }).children("Rename"),
              MenuItem(h, menu, { value: "delete-file" }, { danger: true }).children("Delete"),
            ),
          ),
      }),
      h.output.children(model.last === null ? "Nothing chosen." : `Chose ${model.last}.`),
    ),
});
