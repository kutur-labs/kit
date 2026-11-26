// A Menu with a submenu and a filter, a MenuTrigger beside it and a ContextMenu, as an app writes
// them: compiles only while `MenuStyle.styled` keeps `Menu`'s call shape and each part's own,
// `MenuStyle.styledTrigger` keeps `MenuTrigger`'s and `MenuStyle.styledContext` `ContextMenu`'s.
import { UiSchema } from "@effect/ui";
import { ContextMenu, Menu, MenuTrigger } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Story } from "@effect/ui/testing";
import { MenuStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  button: { paddingInline: 16 },
  pressed: { fontWeight: 700 },
  area: { minHeight: 120 },
  dimmed: { opacity: 0.5 },
  hidden: { visibility: "hidden" },
  popup: {
    paddingBlock: 4,
    maxHeight: "var(--available-height)",
    transformOrigin: "var(--transform-origin)",
    transitionProperty: "opacity, scale",
    transitionDuration: "150ms",
  },
  faded: { opacity: 0, scale: "0.95" },
  instant: { transitionDuration: "0s" },
  item: { display: "flex", paddingInline: 12 },
  highlighted: { backgroundColor: "highlight" },
  check: { inlineSize: 16 },
  line: { blockSize: 1, backgroundColor: "gray" },
  bar: { inlineSize: 1, backgroundColor: "gray" },
  label: { fontSize: 12 },
  input: { paddingInline: 12 },
});

const item = (state: MenuStyle.ItemState) => [
  styles.item,
  state.highlighted && styles.highlighted,
  state.disabled && styles.dimmed,
];

const look = {
  trigger: (state) => [styles.button, state.pressed && styles.pressed],
  contextTrigger: (state) => [styles.area, state.popupOpen && styles.pressed],
  submenuTrigger: (state) => state.popupOpen && styles.highlighted,
  positioner: (state) => state.anchorHidden && styles.hidden,
  popup: (state) => [
    styles.popup,
    state.transitionStatus !== null && styles.faded,
    state.instant !== null && styles.instant,
  ],
  item,
  linkItem: item,
  checkboxItem: item,
  radioItem: item,
  checkboxItemIndicator: styles.check,
  radioItemIndicator: (state) => [styles.check, !state.checked && styles.hidden],
  groupLabel: styles.label,
  separator: (state) => (state.orientation === "horizontal" ? styles.line : styles.bar),
  input: styles.input,
  empty: styles.label,
} satisfies MenuStyle.Styles;

const Edit = MenuStyle.styled(Menu, look);

// The detached trigger and the context menu take the same styles object: the first reads its
// `trigger`, and the second its `contextTrigger` for its own `trigger`.
const EditButton = MenuStyle.styledTrigger(MenuTrigger, look);

const Canvas = MenuStyle.styledContext(ContextMenu, look);

// What `MenuTrigger` and `ContextMenu` are assignable to, the styled ones are too.
export const sameTrigger: typeof MenuTrigger = EditButton;

export const sameCall: typeof ContextMenu = Canvas;

const actions = [
  { value: "copy", label: "Copy" },
  { value: "docs", label: "Docs" },
  { value: "wrap", label: "Wrap lines" },
  { value: "left", label: "Left" },
  { value: "share", label: "Share" },
];

const targets = [{ value: "email", label: "Email" }];

// Several cases, so a wrapper that inferred Msg from one handler would reject the other's `h`.
const PageMessage = UiSchema.TaggedEnum({
  RequestedOpen: { menu: Schema.String, triggerId: Schema.NullOr(Schema.String) },
  RequestedClose: { menu: Schema.String },
  RequestedQuery: { query: Schema.String },
  Picked: { value: Schema.String, checked: Schema.optional(Schema.Boolean) },
});

const quiet = {
  Highlighted: () => undefined,
  Settled: () => undefined,
};

export const Page = Html.component({
  name: "Page",
  model: Schema.Struct({
    open: Schema.NullOr(Schema.String),
    share: Schema.Boolean,
    triggerId: Schema.NullOr(Schema.String),
    query: Schema.String,
    wrap: Schema.Boolean,
    align: Schema.NullOr(Schema.String),
  }),
  message: PageMessage,
}).make({
  init: () => ({ open: null, share: false, triggerId: null, query: "", wrap: true, align: null }),
  update: {
    RequestedOpen: ($, { menu, triggerId }) =>
      menu === "share" ? $.evolve({ share: true }) : $.evolve({ open: menu, triggerId }),
    RequestedClose: ($, { menu }) =>
      menu === "share" ? $.evolve({ share: false }) : $.evolve({ open: null }),
    RequestedQuery: ($, { query }) => $.evolve({ query }),
    Picked: ($, { value, checked }) =>
      value === "wrap" ? $.evolve({ wrap: checked === true }) : $.evolve({ align: value }),
  },
  view: (h, model) => {
    const events = (menu: string) => ({
      ...quiet,
      Picked: ({
        value,
        checked,
      }: {
        readonly value: string;
        readonly checked?: boolean | undefined;
      }) => PageMessage.Picked({ value, checked }),
      RequestedQuery: ({ query }: { readonly query: string }) =>
        PageMessage.RequestedQuery({ query }),
      RequestedOpen: ({ triggerId }: { readonly triggerId: string | null }) =>
        PageMessage.RequestedOpen({ menu, triggerId }),
      RequestedClose: () => PageMessage.RequestedClose({ menu }),
    });

    return h.div(
      h.header(
        EditButton(h, {
          props: { open: model.open === "edit" && model.triggerId === "edit", popupId: "edit" },
          element: h.button.attr("id", "edit"),
          onPress: ({ triggerId }) => PageMessage.RequestedOpen({ menu: "edit", triggerId }),
        })
          .class("edit")
          .children("Edit"),
      ),
      Edit(h, {
        props: {
          open: model.open === "edit",
          triggerId: model.triggerId,
          items: actions,
          id: "edit",
          query: model.query,
        },
        onEmit: events("edit"),
        view: (menu) =>
          h.div(
            // The trigger's options pass through, and its result still chains.
            menu
              .trigger({ element: h.button, openOnHover: true, delay: 200 })
              .class("inline")
              .children("Edit"),
            menu.backdrop(h.div),
            menu.positioner(h.div).children(
              menu.popup(h.div).children(
                menu.arrow(h.div),
                menu.input(h.input),
                // The optional parts stay optional.
                menu.clear(h.button)?.children("Clear"),
                menu.viewport(h.div).children(
                  menu.list(h.div).children(
                    menu.item({ element: h.div, value: "copy" }).children("Copy"),
                    menu
                      .linkItem({ element: h.a.attr("href", "/docs"), value: "docs" })
                      .children("Docs"),
                    menu.separator(h.div),
                    menu.group({ element: h.div, group: "view" }).children(
                      menu.groupLabel({ element: h.div, group: "view" }).children("View"),
                      menu
                        .checkboxItem({
                          element: h.div,
                          value: "wrap",
                          checked: model.wrap,
                          closeOnClick: true,
                        })
                        .children(
                          menu
                            .checkboxItemIndicator({ element: h.span, value: "wrap" })
                            ?.children("✓"),
                          "Wrap lines",
                        ),
                      menu.radioGroup({ element: h.div, value: model.align }).children(
                        menu.radioItem({ element: h.div, value: "left" }).children(
                          menu
                            .radioItemIndicator({
                              element: h.span,
                              value: "left",
                              keepMounted: true,
                            })
                            ?.children("•"),
                          "Left",
                        ),
                      ),
                    ),
                    menu.empty(h.div)?.children("No match"),
                    // A submenu is the same styled menu, and its trigger is the parent's item.
                    Edit(h, {
                      key: "share",
                      props: { open: model.share, items: targets, parentItem: "share" },
                      onEmit: events("share"),
                      view: (submenu) =>
                        h.div(
                          menu
                            .item({ element: submenu.submenuTrigger(h.div), value: "share" })
                            .children("Share"),
                          submenu
                            .positioner(h.div)
                            .children(
                              submenu
                                .popup(submenu.finalFocus(h.div))
                                .children(
                                  submenu
                                    .item({ element: h.div, value: "email" })
                                    .children("Email"),
                                  submenu.nested ? "nested" : "root",
                                ),
                            ),
                        ),
                    }),
                  ),
                ),
              ),
            ),
          ),
      }),
      Canvas(h, {
        props: { open: model.open === "canvas", items: actions },
        onEmit: {
          ...quiet,
          Picked: ({ value, checked }) => PageMessage.Picked({ value, checked }),
          RequestedOpen: ({ triggerId }) =>
            PageMessage.RequestedOpen({ menu: "canvas", triggerId }),
          RequestedClose: () => PageMessage.RequestedClose({ menu: "canvas" }),
        },
        view: (menu) =>
          h.div(
            // A context menu's `trigger` is the area, a `<div>`, and takes the builder itself.
            menu.trigger(h.div).class("canvas").children("Right click here"),
            menu.backdrop(h.div),
            menu
              .positioner(h.div)
              .children(
                menu
                  .popup(h.div)
                  .children(
                    menu.item({ element: h.div, value: "copy" }).children("Copy"),
                    menu.separator(h.div),
                    menu
                      .checkboxItem({ element: h.div, value: "wrap", checked: model.wrap })
                      .children(
                        menu
                          .checkboxItemIndicator({ element: h.span, value: "wrap" })
                          ?.children("✓"),
                        "Wrap lines",
                        menu.side,
                      ),
                  ),
              ),
          ),
      }),
    );
  },
});

// `Menu` itself still names the component where a test or an `update` needs it.
export const { open } = Story.parts(Menu, {
  model: Menu.init({ open: true, items: actions }).model,
  props: { open: true, items: actions },
});
