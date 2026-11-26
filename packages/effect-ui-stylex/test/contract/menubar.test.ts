import { Menubar } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { MenubarStyle } from "../../src/index.ts";
import { classesOf, initialModel, tokensOf } from "../scene.ts";

// Each flag's and each orientation's style sets its own property, so StyleX keeps the class of
// every flag that is on, and a value read wrongly shows.
const s = stylex.create({
  root: { display: "flex", gap: 4 },
  horizontal: { flexDirection: "row" },
  vertical: { flexDirection: "column" },
  modal: { zIndex: 1 },
  hasSubmenuOpen: { backgroundColor: "whitesmoke" },
});

const look = {
  root: (state) => [
    s.root,
    s[state.orientation],
    state.modal && s.modal,
    state.hasSubmenuOpen && s.hasSubmenuOpen,
  ],
} satisfies MenubarStyle.Styles;

const Bar = MenubarStyle.styled(Menubar, look);

// A second styles object that sets a property the first sets on the root.
const later = stylex.create({ root: { gap: 8 } });

const Relooked = MenubarStyle.styled(Menubar, look, { root: later.root });

const Props = Schema.Struct({
  orientation: Schema.optional(Schema.Literals(["horizontal", "vertical"])),
  modal: Schema.optional(Schema.Boolean),
});

const editor = (Styled: typeof Bar) =>
  Html.component({
    name: "Editor",
    props: Props,
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) =>
      Styled(h, {
        props: h.props,
        view: (menubar) =>
          // The app's own classes: one on the builder it passes in, replaced by one chained after.
          menubar.root(h.div.class("before").attr("data-testid", "root")).class("after"),
      }),
  });

const Editor = editor(Bar);

// The Model once a menu inside the menubar reported that it is open for its trigger.
const withOpenMenu = { ...initialModel(Menubar, {}), menus: [{ open: true, trigger: "file" }] };

// The root's classes, without the class the app chained on the part's result.
const classes = (scene: Scene.Steps.Any) =>
  classesOf(scene.get(Locator.testId("root"))).filter((token) => token !== "after");

describe("MenubarStyle.styled", () => {
  it.each([
    { props: {}, on: [s.horizontal, s.modal] },
    { props: { orientation: "vertical" }, on: [s.vertical, s.modal] },
    { props: { orientation: "horizontal", modal: false }, on: [s.horizontal] },
  ] as const)("styles the root for $props", ({ props, on }) => {
    const scene = Scene.start(Editor, props);

    expect(classes(scene)).toEqual(tokensOf(s.root, on));
  });

  it("styles the root while one of its menus is open", () => {
    const scene = Scene.start(Editor, { modal: false }).givenChild(Menubar, withOpenMenu);

    expect(classes(scene)).toEqual(tokensOf(s.root, s.horizontal, s.hasSubmenuOpen));
  });

  it("keeps its class beside the one the app chains on the part's result", () => {
    const scene = Scene.start(Editor, { modal: false });

    expect(classesOf(scene.get(Locator.testId("root")))).toEqual(
      ["after", ...tokensOf(s.root, s.horizontal)].sort(),
    );
  });

  it("lets a later styles object win property by property", () => {
    const scene = Scene.start(editor(Relooked), { modal: false });

    // One gap class, the later layer's, with the earlier layer's other properties.
    expect(classes(scene)).toEqual(tokensOf(s.root, s.horizontal, later.root));
    expect(tokensOf(s.root, later.root)).not.toEqual(tokensOf(s.root));
    expect(tokensOf(s.root, later.root)).toHaveLength(tokensOf(s.root).length);
  });
});
