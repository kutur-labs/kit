import type { Demo } from "../demo.ts";

import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { ContextMenu, Menu } from "@kutur-kit/effect-ui-stylex-theme/menu";
import { color, fontSize, radius, space } from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

import { canvas, example, sections } from "../demo.ts";

const styles = stylex.create({
  // The status sits beside the button, where the popup opening below never covers it.
  demo: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: space.md },
  status: { margin: 0, color: color.muted, fontSize: fontSize.sm },
  // The one action that destroys something takes the danger color, so it stands out from the
  // rest. Under forced colors it keeps the item's, HighlightText while highlighted, which
  // danger's CanvasText would hide on Highlight.
  danger: { color: { default: null, "@media (forced-colors: none)": color.danger } },
  // The area a context menu opens over.
  file: {
    padding: space.md,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: color.control,
    borderRadius: radius.control,
    fontSize: fontSize.md,
  },
});

// Every item in the order drawn, the submenu's trigger among them: navigation and typeahead read
// the list. Nothing is set up to print, so that item is disabled.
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

const fileActions = [
  { value: "rename-file", label: "Rename" },
  { value: "move", label: "Move to" },
  { value: "delete-file", label: "Delete" },
];

const labels = new Map(
  [...actions, ...targets, ...commands, ...fileActions].map(({ value, label }) => [value, label]),
);

const Opened = Schema.Literals(["actions", "share", "commands", "file"]);

type Opened = typeof Opened.Type;

const MenuDemoMessage = UiSchema.TaggedEnum({
  RequestedOpen: { menu: Opened },
  RequestedClose: { menu: Opened },
  Picked: { value: Schema.String, checked: Schema.optional(Schema.Boolean) },
  RequestedQuery: { query: Schema.String },
});

type MenuDemoMessage = typeof MenuDemoMessage.Type;

// What every menu of this page emits, as the page's messages.
const opening = (menu: Opened) => ({
  RequestedOpen: () => MenuDemoMessage.RequestedOpen({ menu }),
  RequestedClose: () => MenuDemoMessage.RequestedClose({ menu }),
  Picked: ({ checked, value }: Readonly<{ value: string; checked?: boolean | undefined }>) =>
    MenuDemoMessage.Picked({ value, checked }),
  Highlighted: () => undefined,
  Settled: () => undefined,
});

const MenuDemo = Html.component({
  name: "MenuDemo",
  model: Schema.Struct({
    actions: Schema.Boolean,
    share: Schema.Boolean,
    commands: Schema.Boolean,
    file: Schema.Boolean,
    wordCount: Schema.Boolean,
    sort: Schema.String,
    query: Schema.String,
    // The label of the last item picked, in any of the menus.
    last: Schema.NullOr(Schema.String),
  }),
  message: MenuDemoMessage,
}).make({
  init: () => ({
    actions: false,
    share: false,
    commands: false,
    file: false,
    wordCount: true,
    sort: "by-name",
    query: "",
    last: null,
  }),
  update: {
    RequestedOpen: ($, { menu }) => $.evolve({ [menu]: true }),
    // A menu takes its submenu with it.
    RequestedClose: ($, { menu }) =>
      menu === "actions" ? $.evolve({ actions: false, share: false }) : $.evolve({ [menu]: false }),
    Picked: ($, { value, checked }) =>
      $.evolve({
        last: labels.get(value) ?? value,
        wordCount: value === "word-count" ? checked === true : $.model.wordCount,
        sort: value === "by-name" || value === "by-date" ? value : $.model.sort,
      }),
    RequestedQuery: ($, { query }) => $.evolve({ query }),
  },
  view: (h, model) =>
    sections(h).children(
      canvas(h, "demo").children(
        h.div.class(sx(styles.demo)).children(
          Menu(h, {
            key: "actions",
            props: { open: model.actions, items: actions, align: "start", sideOffset: 4 },
            onEmit: { ...opening("actions"), RequestedQuery: () => undefined },
            view: (menu) =>
              h.div.children(
                menu.trigger({ element: h.button }).children("Actions", Menu.chevron(h)),
                menu.positioner(h.div).children(
                  menu.popup(h.div).children(
                    menu
                      .group({ element: h.div, group: "document" })
                      .children(
                        menu.groupLabel({ element: h.div, group: "document" }).children("Document"),
                        menu.item({ element: h.div, value: "rename" }).children("Rename"),
                        menu.item({ element: h.div, value: "duplicate" }).children("Duplicate"),
                        menu.item({ element: h.div, value: "print" }).children("Print"),
                      ),
                    menu.separator(h.div),
                    menu
                      .checkboxItem({
                        element: h.div,
                        value: "word-count",
                        checked: model.wordCount,
                      })
                      .children(
                        "Show word count",
                        menu
                          .checkboxItemIndicator({ element: h.span, value: "word-count" })
                          ?.children(Menu.tick(h)),
                      ),
                    menu.separator(h.div),
                    menu
                      .radioGroup({ element: h.div.attr("aria-label", "Sort"), value: model.sort })
                      .children(
                        menu
                          .radioItem({ element: h.div, value: "by-name" })
                          .children(
                            "Sort by name",
                            menu.radioItemIndicator({ element: h.span, value: "by-name" }),
                          ),
                        menu
                          .radioItem({ element: h.div, value: "by-date" })
                          .children(
                            "Sort by date",
                            menu.radioItemIndicator({ element: h.span, value: "by-date" }),
                          ),
                      ),
                    menu.separator(h.div),
                    Menu(h, {
                      key: "share",
                      props: { open: model.share, items: targets, parentItem: "share" },
                      onEmit: { ...opening("share"), RequestedQuery: () => undefined },
                      view: (share) =>
                        h.div.children(
                          menu
                            .item({ element: share.submenuTrigger(h.div), value: "share" })
                            .children("Share", Menu.submenuArrow(h)),
                          share
                            .positioner(h.div)
                            .children(
                              share
                                .popup(h.div)
                                .children(
                                  targets.map(({ label, value }) =>
                                    share.item({ element: h.div, value }).children(label),
                                  ),
                                ),
                            ),
                        ),
                    }),
                    menu
                      .item({ element: h.div.class(sx(styles.danger)), value: "delete" })
                      .children("Delete"),
                  ),
                ),
              ),
          }),
          h.p
            .class(sx(styles.status))
            .children(model.last === null ? "No action chosen yet." : `Chose ${model.last}.`),
        ),
      ),
      example(
        h,
        {
          heading: "With a filter",
          caption:
            "Given a query, the menu shows only the items that match it. Focus stays in the input, and the arrow keys still move through the list.",
          code: 'Menu(h, { props: { open, items, query, filter: "contains" }, onEmit, view })',
        },
        canvas(h, "filter").children(
          Menu(h, {
            key: "commands",
            props: {
              open: model.commands,
              items: commands,
              query: model.query,
              filter: "contains",
              align: "start",
              sideOffset: 4,
            },
            onEmit: {
              ...opening("commands"),
              RequestedQuery: ({ query }) => MenuDemoMessage.RequestedQuery({ query }),
            },
            view: (menu) =>
              h.div.children(
                menu.trigger({ element: h.button }).children("Commands", Menu.chevron(h)),
                menu.positioner(h.div).children(
                  menu.popup(h.div).children(
                    menu.input(h.input.attr("aria-label", "Filter commands")),
                    // For a pointer alone, so it needs no name: @effect/ui-kit hides it from
                    // assistive technology, which empties the input itself.
                    menu.clear(h.button)?.children(Menu.cross(h)),
                    menu
                      .list(h.div)
                      .children(
                        commands.map(({ label, value }) =>
                          menu.item({ element: h.div, value }).children(label),
                        ),
                      ),
                    menu.empty(h.div)?.children("No command matches."),
                  ),
                ),
              ),
          }),
        ),
      ),
      example(
        h,
        {
          heading: "Context menu",
          caption:
            "Opens where the pointer is, with a right click or a long press on the area, and with the context menu key while the area has focus.",
          code: "ContextMenu(h, { props: { open, items }, onEmit, view })",
        },
        canvas(h, "context").children(
          ContextMenu(h, {
            key: "file",
            props: { open: model.file, items: fileActions },
            onEmit: opening("file"),
            view: (menu) =>
              h.div.children(
                menu
                  .trigger(h.div.class(sx(styles.file)).attr("aria-label", "report.pdf"))
                  .children("report.pdf"),
                menu.positioner(h.div).children(
                  menu.popup(h.div).children(
                    fileActions.map(({ label, value }) =>
                      menu
                        .item({
                          element: h.div.class(sx(value === "delete-file" && styles.danger)),
                          value,
                        })
                        .children(label),
                    ),
                  ),
                ),
              ),
          }),
        ),
      ),
    ),
});

export const demo: Demo = {
  group: "Lists and menus",
  summary: "A button that opens a list of actions.",
  page: (h) => MenuDemo(h, {}),
};
