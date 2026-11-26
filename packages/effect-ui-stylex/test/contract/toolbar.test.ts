import { Toolbar } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { ToolbarStyle } from "../../src/index.ts";
import { classesOf, tokensOf } from "../scene.ts";

// Each part's, each flag's and each orientation's style sets its own property, so StyleX keeps
// the class of every flag that is on, and a part that got another part's styles shows.
const s = stylex.create({
  root: { display: "flex" },
  group: { gap: 4 },
  button: { padding: 8 },
  link: { color: "gray" },
  input: { borderWidth: 1 },
  separator: { backgroundColor: "gray" },
  horizontal: { flexDirection: "row" },
  vertical: { flexDirection: "column" },
  disabled: { opacity: 0.5 },
  focusable: { outlineWidth: 2 },
});

const look = {
  root: (state) => [s.root, s[state.orientation], state.disabled && s.disabled],
  group: (state) => [s.group, s[state.orientation], state.disabled && s.disabled],
  button: (state) => [
    s.button,
    s[state.orientation],
    state.disabled && s.disabled,
    state.focusable && s.focusable,
  ],
  link: (state) => [s.link, s[state.orientation]],
  input: (state) => [
    s.input,
    s[state.orientation],
    state.disabled && s.disabled,
    state.focusable && s.focusable,
  ],
  separator: (state) => [s.separator, s[state.orientation]],
} satisfies ToolbarStyle.Styles;

const Bar = ToolbarStyle.styled(Toolbar, look);

// A second styles object that sets, on each part, the property the first sets there.
const later = stylex.create({
  root: { display: "grid" },
  group: { gap: 8 },
  button: { padding: 12 },
  link: { color: "black" },
  input: { borderWidth: 2 },
  separator: { backgroundColor: "black" },
});

const Relooked = ToolbarStyle.styled(Toolbar, look, {
  root: later.root,
  group: later.group,
  button: later.button,
  link: later.link,
  input: later.input,
  separator: later.separator,
});

const items = [
  { value: "bold", group: "format" },
  { value: "italic", group: "format", disabled: true },
  { value: "strike", disabled: true, focusableWhenDisabled: false },
  { value: "help" },
  { value: "search" },
];

const groups = [{ value: "format" }, { value: "locked", disabled: true }];

const Props = Schema.Struct({
  disabled: Schema.optional(Schema.Boolean),
  orientation: Schema.optional(Schema.Literals(["horizontal", "vertical"])),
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
        props: { ...h.props, items, groups },
        view: (toolbar) =>
          toolbar.root(h.div.attr("data-testid", "root")).children(
            toolbar
              .group({ element: h.div.attr("data-testid", "format"), value: "format" })
              .children(
                // The app's own classes: one on the builder it passes in, replaced by one
                // chained after.
                toolbar
                  .button({
                    element: h.button.class("before").attr("data-testid", "bold"),
                    value: "bold",
                  })
                  .class("after"),
                toolbar.button({
                  element: h.button.attr("data-testid", "italic"),
                  value: "italic",
                }),
              ),
            toolbar.group({ element: h.div.attr("data-testid", "locked"), value: "locked" }),
            toolbar.button({ element: h.button.attr("data-testid", "strike"), value: "strike" }),
            toolbar.separator(h.div.attr("data-testid", "separator")),
            toolbar.link({ element: h.a.attr("data-testid", "help"), value: "help" }),
            toolbar.input({ element: h.input.attr("data-testid", "search"), value: "search" }),
          ),
      }),
  });

const Editor = editor(Bar);

// An element's classes, without the class the app chained on a part's result.
const classes = (scene: Scene.Steps.Any, id: string) =>
  classesOf(scene.get(Locator.testId(id))).filter((token) => token !== "after");

describe("ToolbarStyle.styled", () => {
  it("styles each part of a horizontal toolbar by its own state", () => {
    const scene = Scene.start(Editor, {});

    expect(classes(scene, "root")).toEqual(tokensOf(s.root, s.horizontal));
    expect(classes(scene, "format")).toEqual(tokensOf(s.group, s.horizontal));
    expect(classes(scene, "locked")).toEqual(tokensOf(s.group, s.horizontal, s.disabled));
    expect(classes(scene, "bold")).toEqual(tokensOf(s.button, s.horizontal, s.focusable));
    expect(classes(scene, "italic")).toEqual(
      tokensOf(s.button, s.horizontal, s.disabled, s.focusable),
    );
    expect(classes(scene, "strike")).toEqual(tokensOf(s.button, s.horizontal, s.disabled));
    expect(classes(scene, "help")).toEqual(tokensOf(s.link, s.horizontal));
    expect(classes(scene, "search")).toEqual(tokensOf(s.input, s.horizontal, s.focusable));
    // Across the toolbar.
    expect(classes(scene, "separator")).toEqual(tokensOf(s.separator, s.vertical));
  });

  it("styles each part by the orientation, and the separator across it", () => {
    const scene = Scene.start(Editor, { orientation: "vertical" });

    expect(classes(scene, "root")).toEqual(tokensOf(s.root, s.vertical));
    expect(classes(scene, "format")).toEqual(tokensOf(s.group, s.vertical));
    expect(classes(scene, "bold")).toEqual(tokensOf(s.button, s.vertical, s.focusable));
    expect(classes(scene, "help")).toEqual(tokensOf(s.link, s.vertical));
    expect(classes(scene, "search")).toEqual(tokensOf(s.input, s.vertical, s.focusable));
    expect(classes(scene, "separator")).toEqual(tokensOf(s.separator, s.horizontal));
  });

  it("styles the root, each group, button and input of a disabled toolbar as disabled", () => {
    const scene = Scene.start(Editor, { disabled: true });
    const off = [s.horizontal, s.disabled];

    expect(classes(scene, "root")).toEqual(tokensOf(s.root, off));
    expect(classes(scene, "format")).toEqual(tokensOf(s.group, off));
    expect(classes(scene, "bold")).toEqual(tokensOf(s.button, off, s.focusable));
    expect(classes(scene, "strike")).toEqual(tokensOf(s.button, off));
    expect(classes(scene, "search")).toEqual(tokensOf(s.input, off, s.focusable));
    // A link and the separator have no disabled state.
    expect(classes(scene, "help")).toEqual(tokensOf(s.link, s.horizontal));
    expect(classes(scene, "separator")).toEqual(tokensOf(s.separator, s.vertical));
  });

  it("keeps a button's class beside the one the app chains on the part's result", () => {
    const scene = Scene.start(Editor, {});

    expect(classesOf(scene.get(Locator.testId("bold")))).toEqual(
      ["after", ...tokensOf(s.button, s.horizontal, s.focusable)].sort(),
    );
  });

  it("lets a later styles object win property by property on each part", () => {
    const scene = Scene.start(editor(Relooked), {});

    expect(classes(scene, "root")).toEqual(tokensOf(later.root, s.horizontal));
    expect(classes(scene, "format")).toEqual(tokensOf(later.group, s.horizontal));
    expect(classes(scene, "bold")).toEqual(tokensOf(later.button, s.horizontal, s.focusable));
    expect(classes(scene, "help")).toEqual(tokensOf(later.link, s.horizontal));
    expect(classes(scene, "search")).toEqual(tokensOf(later.input, s.horizontal, s.focusable));
    expect(classes(scene, "separator")).toEqual(tokensOf(later.separator, s.vertical));

    // Each later style sets only the property the first sets, so it replaces that class.
    for (const part of ["root", "group", "button", "link", "input", "separator"] as const) {
      expect(tokensOf(s[part], later[part])).toEqual(tokensOf(later[part]));
      expect(tokensOf(later[part])).not.toEqual(tokensOf(s[part]));
    }
  });
});
