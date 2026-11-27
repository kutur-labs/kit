// Pages with the theme's Menu, MenuTrigger and ContextMenu, which the browser tests mount and
// audit: a menu with every kind of item and a submenu, a menu with a filter, and a context menu.
import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { ContextMenu, Menu, MenuTrigger } from "@kutur-kit/effect-ui-stylex-theme/menu";
import {
  color,
  fontSize,
  lineHeight,
  radius,
  space,
} from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  page: {
    padding: space.lg,
    backgroundColor: color.surface,
    color: color.text,
    fontFamily: "system-ui, sans-serif",
    fontSize: fontSize.md,
    lineHeight: lineHeight.md,
  },
  actions: { display: "flex", flexWrap: "wrap", gap: space.sm },
  // The area a context menu opens over.
  row: {
    padding: space.md,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: color.control,
    borderRadius: radius.control,
  },
});

const actions = [
  { value: "copy", label: "Copy" },
  { value: "paste", label: "Paste", disabled: true },
  { value: "wrap", label: "Wrap lines" },
  { value: "left", label: "Align left" },
  { value: "right", label: "Align right" },
  { value: "help", label: "Help" },
  { value: "share", label: "Share" },
];

const targets = [
  { value: "email", label: "Email" },
  { value: "link", label: "Copy link" },
];

const ActionsMessage = UiSchema.TaggedEnum({
  RequestedOpen: {},
  RequestedClose: {},
  RequestedOpenShare: {},
  RequestedCloseShare: {},
  Picked: { value: Schema.String, checked: Schema.optional(Schema.Boolean) },
});

export const Actions = Html.component({
  name: "Actions",
  props: Schema.Struct({
    disabled: Schema.Boolean,
    // A detached trigger beside the menu, drawn as open or closed.
    detachedOpen: Schema.Boolean,
  }),
  model: Schema.Struct({
    open: Schema.Boolean,
    share: Schema.Boolean,
    wrap: Schema.Boolean,
    align: Schema.String,
  }),
  message: ActionsMessage,
}).make({
  init: () => ({ open: false, share: false, wrap: true, align: "left" }),
  update: {
    RequestedOpen: ($) => $.evolve({ open: true }),
    RequestedClose: ($) => $.evolve({ open: false, share: false }),
    RequestedOpenShare: ($) => $.evolve({ share: true }),
    RequestedCloseShare: ($) => $.evolve({ share: false }),
    Picked: ($, { checked, value }) =>
      value === "wrap"
        ? $.evolve({ wrap: checked === true })
        : value === "left" || value === "right"
          ? $.evolve({ align: value })
          : $.model,
  },
  view: (h, model) => {
    const events = {
      Picked: ({ checked, value }: Readonly<{ value: string; checked?: boolean | undefined }>) =>
        ActionsMessage.Picked({ value, checked }),
      Highlighted: () => undefined,
      RequestedQuery: () => undefined,
      Settled: () => undefined,
    };

    return Menu(h, {
      props: {
        open: model.open,
        items: actions,
        disabled: h.props.disabled,
        align: "start",
        sideOffset: 4,
      },
      onEmit: {
        ...events,
        RequestedOpen: () => ActionsMessage.RequestedOpen(),
        RequestedClose: () => ActionsMessage.RequestedClose(),
      },
      view: (menu) =>
        h.main.class(sx(styles.page)).children(
          h.div.class(sx(styles.actions)).children(
            menu.trigger({ element: h.button }).children("Edit", Menu.chevron(h)),
            MenuTrigger(h, {
              props: { open: h.props.detachedOpen, popupId: "more-actions" },
            }).children("More", Menu.chevron(h)),
          ),
          menu.positioner(h.div).children(
            menu.popup(h.div).children(
              menu
                .group({ element: h.div, group: "clipboard" })
                .children(
                  menu.groupLabel({ element: h.div, group: "clipboard" }).children("Clipboard"),
                  menu.item({ element: h.div, value: "copy" }).children("Copy"),
                  menu.item({ element: h.div, value: "paste" }).children("Paste"),
                ),
              menu.separator(h.div),
              menu
                .checkboxItem({ element: h.div, value: "wrap", checked: model.wrap })
                .children(
                  "Wrap lines",
                  menu
                    .checkboxItemIndicator({ element: h.span, value: "wrap" })
                    ?.children(Menu.tick(h)),
                ),
              menu.radioGroup({ element: h.div, value: model.align }).children(
                ["left", "right"].map((value) =>
                  menu.radioItem({ element: h.div, value }).children(
                    `Align ${value}`,
                    // Kept in the page, so the test reads an unchecked indicator too.
                    menu.radioItemIndicator({ element: h.span, value, keepMounted: true }),
                  ),
                ),
              ),
              menu.separator(h.div),
              menu.linkItem({ element: h.a.attr("href", "#help"), value: "help" }).children("Help"),
              Menu(h, {
                props: { open: model.share, items: targets, parentItem: "share" },
                onEmit: {
                  ...events,
                  RequestedOpen: () => ActionsMessage.RequestedOpenShare(),
                  RequestedClose: () => ActionsMessage.RequestedCloseShare(),
                },
                view: (share) =>
                  h.div(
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
            ),
          ),
        ),
    });
  },
});

const commands = [
  { value: "open", label: "Open file" },
  { value: "save", label: "Save" },
  { value: "close", label: "Close tab" },
];

const CommandsMessage = UiSchema.TaggedEnum({
  RequestedOpen: {},
  RequestedClose: {},
  RequestedQuery: { query: Schema.String },
});

// A menu with a filter: the input and its clear button, the list and the message for no match.
export const Commands = Html.component({
  name: "Commands",
  props: Schema.Struct({
    disabled: Schema.Boolean,
    // Whether the menu is open at first, and the text in its filter.
    initialOpen: Schema.Boolean,
    initialQuery: Schema.String,
  }),
  model: Schema.Struct({ open: Schema.Boolean, query: Schema.String }),
  message: CommandsMessage,
}).make({
  init: ($) => ({ open: $.props.initialOpen, query: $.props.initialQuery }),
  update: {
    RequestedOpen: ($) => $.evolve({ open: true }),
    RequestedClose: ($) => $.evolve({ open: false }),
    RequestedQuery: ($, { query }) => $.evolve({ query }),
  },
  view: (h, model) =>
    Menu(h, {
      props: {
        open: model.open,
        items: commands,
        query: model.query,
        filter: "contains",
        disabled: h.props.disabled,
        align: "start",
        sideOffset: 4,
      },
      onEmit: {
        RequestedOpen: () => CommandsMessage.RequestedOpen(),
        RequestedClose: () => CommandsMessage.RequestedClose(),
        RequestedQuery: ({ query }) => CommandsMessage.RequestedQuery({ query }),
        Picked: () => undefined,
        Highlighted: () => undefined,
        Settled: () => undefined,
      },
      view: (menu) =>
        h.main
          .class(sx(styles.page))
          .children(
            menu.trigger({ element: h.button }).children("Commands", Menu.chevron(h)),
            menu
              .positioner(h.div)
              .children(
                menu
                  .popup(h.div)
                  .children(
                    menu.input(h.input.attr("aria-label", "Filter commands")),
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
});

const fileActions = [
  { value: "rename", label: "Rename" },
  { value: "delete", label: "Delete" },
];

const FileMessage = UiSchema.TaggedEnum({ RequestedOpen: {}, RequestedClose: {} });

// A context menu over a row.
export const FileRow = Html.component({
  name: "FileRow",
  model: Schema.Struct({ open: Schema.Boolean }),
  message: FileMessage,
}).make({
  init: () => ({ open: false }),
  update: {
    RequestedOpen: ($) => $.evolve({ open: true }),
    RequestedClose: ($) => $.evolve({ open: false }),
  },
  view: (h, model) =>
    ContextMenu(h, {
      props: { open: model.open, items: fileActions },
      onEmit: {
        RequestedOpen: () => FileMessage.RequestedOpen(),
        RequestedClose: () => FileMessage.RequestedClose(),
        Picked: () => undefined,
        Highlighted: () => undefined,
        Settled: () => undefined,
      },
      view: (menu) =>
        h.main
          .class(sx(styles.page))
          .children(
            menu
              .trigger(h.div.class(sx(styles.row)).attr("aria-label", "report.pdf"))
              .children("report.pdf"),
            menu
              .positioner(h.div)
              .children(
                menu
                  .popup(h.div)
                  .children(
                    fileActions.map(({ label, value }) =>
                      menu.item({ element: h.div, value }).children(label),
                    ),
                  ),
              ),
          ),
    }),
});
