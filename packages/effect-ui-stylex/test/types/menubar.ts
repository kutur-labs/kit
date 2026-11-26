// A Menubar as an app writes it: compiles only while `MenubarStyle.styled` keeps `Menubar`'s call
// shape and its part's own.
import { UiSchema } from "@effect/ui";
import { Menubar } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { MenubarStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  bar: { display: "flex", gap: 4, padding: 4 },
  column: { flexDirection: "column" },
  active: { backgroundColor: "whitesmoke" },
});

const Bar = MenubarStyle.styled(Menubar, {
  root: (state) => [
    styles.bar,
    state.orientation === "vertical" && styles.column,
    state.hasSubmenuOpen && styles.active,
  ],
});

const EditorMessage = UiSchema.TaggedEnum({ PressedDock: {}, PressedUndock: {} });

export const Editor = Html.component({
  name: "Editor",
  model: Schema.Struct({ docked: Schema.Boolean }),
  message: EditorMessage,
}).make({
  init: () => ({ docked: false }),
  update: {
    PressedDock: ($) => $.evolve({ docked: true }),
    PressedUndock: ($) => $.evolve({ docked: false }),
  },
  view: (h, model) =>
    Bar(h, {
      props: { orientation: model.docked ? "vertical" : "horizontal", loopFocus: false },
      view: (menubar) =>
        // The result still chains, and the root's children send the app's own messages. Each menu
        // of a real menubar is a Menu call among them.
        menubar
          .root(h.div.attr("aria-label", "Editor"))
          .class("bar")
          .attr("data-busy", menubar.hasSubmenuOpen ? "" : undefined)
          .children(
            h.button.on("click", EditorMessage.PressedDock()).children("Dock"),
            h.button.on("click", EditorMessage.PressedUndock()).children(menubar.orientation),
          ),
    }),
});
