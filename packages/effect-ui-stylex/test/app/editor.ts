// The head of an editor: a NavigationMenu of its pages, a Separator, and a Toolbar of buttons, a
// link and an input beside a plain Button. The render and browser tests mount it.

import type { Size } from "@kutur-kit/effect-ui-stylex/looks";

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import { Check, Chevron } from "@kutur-kit/effect-ui-stylex/icons";
import {
  NavigationMenu,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuRoot,
} from "@kutur-kit/effect-ui-stylex/navigation-menu";
import { Separator } from "@kutur-kit/effect-ui-stylex/separator";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import {
  Toolbar,
  ToolbarButton,
  ToolbarInput,
  ToolbarLink,
  ToolbarRoot,
  ToolbarSeparator,
} from "@kutur-kit/effect-ui-stylex/toolbar";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

export const pages = [
  { href: "#drafts", label: "Drafts" },
  { href: "#published", label: "Published" },
  { href: "#archive", label: "Archive" },
] as const;

const sizes = ["sm", "md", "lg"] as const satisfies ReadonlyArray<Size>;

const s = stylex.create({
  page: { display: "grid", gap: space.x4, maxInlineSize: "40rem", paddingInline: space.x4 },
  row: { display: "flex", alignItems: "center", gap: space.x2 },
  toolbar: { flexGrow: 1 },
});

const Message = UiSchema.TaggedEnum({
  Pressed: { action: Schema.String },
  Typed: { value: Schema.String },
});

export const Editor = Html.component({
  name: "Editor",
  props: Schema.Struct({
    /** The page being shown, by its href. */
    current: Schema.String,
    orientation: Schema.optional(Schema.Literals(["horizontal", "vertical"])),
    size: Schema.optional(Schema.Literals(sizes)),
    /** Whether the whole toolbar is disabled. */
    disabled: Schema.optional(Schema.Boolean),
  }),
  model: Schema.Struct({ last: Schema.NullOr(Schema.String), find: Schema.String }),
  message: Message,
}).make({
  init: () => ({ last: null, find: "" }),

  update: {
    Pressed: ($, { action }) => $.evolve({ last: action }),
    Typed: ($, { value }) => $.evolve({ find: value }),
  },

  view: (h, model) => {
    const { orientation, size } = h.props;

    return h.main.attrs(stylex.attrs(s.page)).children(
      NavigationMenu(h, {
        props: { value: null, orientation },
        view: (navigation) =>
          NavigationMenuRoot(h, navigation)
            .attr("aria-label", "Pages")
            .children(
              NavigationMenuList(h, navigation, { orientation, size }).children(
                pages.map(({ href, label }) =>
                  NavigationMenuItem(h, navigation).children(
                    NavigationMenuLink(h, navigation, { active: href === h.props.current })
                      .attr("href", href)
                      .children(label),
                  ),
                ),
              ),
            ),
      }),
      Separator(h),
      h.div.attrs(stylex.attrs(s.row)).children(
        Toolbar(h, {
          props: {
            orientation,
            disabled: h.props.disabled,
            items: [
              { value: "bold" },
              { value: "undo", disabled: true, focusableWhenDisabled: true },
              { value: "more" },
              { value: "help" },
              { value: "find" },
            ],
          },
          view: (toolbar) =>
            ToolbarRoot(h, toolbar, { size, style: s.toolbar })
              .attr("aria-label", "Formatting")
              .children(
                ToolbarButton(h, toolbar, "bold", {
                  icon: "start",
                  onPress: Message.Pressed({ action: "Bold" }),
                }).children(Check(h), "Bold"),
                ToolbarButton(h, toolbar, "undo", {
                  onPress: Message.Pressed({ action: "Undo" }),
                }).children("Undo"),
                ToolbarSeparator(h, toolbar),
                ToolbarButton(h, toolbar, "more", {
                  icon: "only",
                  onPress: Message.Pressed({ action: "More" }),
                })
                  .attr("aria-label", "More")
                  .children(Chevron(h)),
                ToolbarLink(h, toolbar, "help").attr("href", "#help").children("Help"),
                ToolbarInput(h, toolbar, "find", {
                  props: { value: model.find },
                  onUpdate: ({ value }) => Message.Typed({ value }),
                }).attrs({ "aria-label": "Find", placeholder: "Find" }),
              ),
        }),
        Button(h, { size }).attr("data-beside", "").children("Share"),
      ),
      h.output.children(model.last === null ? "Nothing yet" : `Last: ${model.last}`),
    );
  },
});
