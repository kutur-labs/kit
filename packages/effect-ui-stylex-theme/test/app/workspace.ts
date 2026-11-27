// A page with the theme's Menubar around two themed Menus, which the browser tests mount and
// audit.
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

const styles = stylex.create({
  page: {
    padding: space.lg,
    backgroundColor: color.surface,
    color: color.text,
    fontFamily: "system-ui, sans-serif",
    fontSize: fontSize.md,
    lineHeight: lineHeight.md,
  },
});

const menus = [
  {
    name: "File",
    items: [
      { value: "new", label: "New" },
      { value: "save", label: "Save" },
    ],
  },
  {
    name: "Edit",
    items: [
      { value: "undo", label: "Undo" },
      { value: "redo", label: "Redo" },
    ],
  },
];

const WorkspaceMessage = UiSchema.TaggedEnum({
  RequestedOpen: { menu: Schema.String },
  RequestedClose: { menu: Schema.String },
});

export const Workspace = Html.component({
  name: "Workspace",
  props: Schema.Struct({ orientation: Schema.Literals(["horizontal", "vertical"]) }),
  // The menu that is open, by its name.
  model: Schema.Struct({ open: Schema.NullOr(Schema.String) }),
  message: WorkspaceMessage,
}).make({
  init: () => ({ open: null }),
  update: {
    RequestedOpen: ($, { menu }) => $.evolve({ open: menu }),
    // A menu that closes because another opened may say so after the other's request.
    RequestedClose: ($, { menu }) => ($.model.open === menu ? $.evolve({ open: null }) : $.model),
  },
  view: (h, model) =>
    Menubar(h, {
      props: { orientation: h.props.orientation },
      view: (menubar) =>
        h.main.class(sx(styles.page)).children(
          menubar.root(h.div.attr("aria-label", "Workspace")).children(
            menus.map(({ items, name }) =>
              Menu(h, {
                key: name,
                props: { open: model.open === name, items, sideOffset: 4 },
                onEmit: {
                  RequestedOpen: () => WorkspaceMessage.RequestedOpen({ menu: name }),
                  RequestedClose: () => WorkspaceMessage.RequestedClose({ menu: name }),
                  Picked: () => undefined,
                  Highlighted: () => undefined,
                  RequestedQuery: () => undefined,
                  Settled: () => undefined,
                },
                view: (menu) =>
                  h.div(
                    menu.trigger({ element: h.button }).children(name),
                    menu
                      .positioner(h.div)
                      .children(
                        menu
                          .popup(h.div)
                          .children(
                            items.map(({ label, value }) =>
                              menu.item({ element: h.div, value }).children(label),
                            ),
                          ),
                      ),
                  ),
              }),
            ),
          ),
        ),
    }),
});
