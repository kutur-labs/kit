// One element with the classes of several sources: two styled parts stacked on it, as
// @effect/ui-kit documents for a Button that is a Dialog's trigger, and the app's own `sx(...)`.
// Each property must end up with one class, or the stylesheet's order picks between them.
import { Button, Dialog, Switch, Tooltip } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { ButtonStyle, DialogStyle, SwitchStyle, sx } from "../../src/index.ts";
import { classesOf, tokensOf } from "../scene.ts";

const s = stylex.create({
  button: { color: "red", paddingInline: 16 },
  trigger: { color: "blue", fontSize: 14 },
  pressed: { fontWeight: 700 },
  track: { color: "gray" },
  on: { opacity: 1 },
  mine: { color: "green", margin: 4 },
  more: { margin: 8 },
});

const Save = ButtonStyle.styled(Button, { root: s.button });

const Confirm = DialogStyle.styled(Dialog, {
  trigger: (state) => [s.trigger, state.popupOpen && s.pressed],
});

const Notify = SwitchStyle.styled(Switch, {
  root: (state) => [s.track, state.checked && s.on],
});

const onEmit = {
  RequestedOpen: () => undefined,
  RequestedClose: () => undefined,
  Settled: () => undefined,
};

const Props = Schema.Struct({ open: Schema.Boolean, hint: Schema.Boolean });

const Page = Html.component({
  name: "Page",
  props: Props,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Tooltip(h, {
      props: { open: h.props.hint },
      onEmit,
      view: (tooltip) =>
        Confirm(h, {
          props: { open: h.props.open },
          onEmit,
          view: (dialog) =>
            h.div(
              dialog.trigger(Save(h)).attr("data-testid", "trigger-last"),
              Save(h, { element: dialog.trigger(h.button) }).attr("data-testid", "button-last"),
              tooltip.trigger(dialog.trigger(h.button)).attr("data-testid", "tooltip-last"),
              dialog.trigger(tooltip.trigger(h.button)).attr("data-testid", "tooltip-first"),
              Notify(h, {
                props: { checked: true },
                view: (parts) => parts.root(parts.root(h.button)).attr("data-testid", "twice"),
              }),
              Save(h, { element: h.button.class("card", sx(s.mine)) }).attr("data-testid", "mine"),
              Save(h)
                .class(sx(s.mine), "card", sx(s.more), "wide")
                .attr("data-testid", "mine-after"),
            ),
        }),
    }),
});

const classes = (scene: Scene.Steps.Any, id: string) => classesOf(scene.get(Locator.testId(id)));

describe("styled parts stacked on one element", () => {
  it("resolves both parts' styles as one list, in which the part applied last wins", () => {
    const scene = Scene.start(Page, { open: false, hint: false });

    expect(classes(scene, "trigger-last")).toEqual(tokensOf(s.button, s.trigger));
    expect(classes(scene, "button-last")).toEqual(tokensOf(s.trigger, s.button));
    // The two differ in the one class of the property both parts set.
    expect(tokensOf(s.button, s.trigger)).not.toEqual(tokensOf(s.trigger, s.button));
    expect(tokensOf(s.button, s.trigger)).toHaveLength(3);
  });

  it("adds a part's class once when the part is applied twice", () => {
    const scene = Scene.start(Page, { open: false, hint: false });

    expect(scene.get(Locator.testId("twice")).attrs?.["class"]?.split(" ").sort()).toEqual(
      tokensOf(s.track, s.on),
    );
  });

  it.each([
    { open: false, hint: true, pressed: [] },
    { open: true, hint: false, pressed: [s.pressed] },
  ])(
    "reads a Dialog trigger's popupOpen as $open from the dialog with a Tooltip trigger on the same button showing $hint",
    ({ open, hint, pressed }) => {
      const scene = Scene.start(Page, { open, hint });

      expect(classes(scene, "tooltip-last")).toEqual(tokensOf(s.trigger, pressed));
      expect(classes(scene, "tooltip-first")).toEqual(tokensOf(s.trigger, pressed));
    },
  );
});

describe("a styled part on an element with the app's own sx classes", () => {
  it("resolves them with the part's styles, the app's winning, and keeps its other classes", () => {
    const scene = Scene.start(Page, { open: false, hint: false });

    expect(classes(scene, "mine")).toEqual(["card", ...tokensOf(s.button, s.mine)].sort());
    expect(tokensOf(s.button, s.mine)).toHaveLength(3);
  });

  it("finds each sx list among the app's other classes", () => {
    const scene = Scene.start(Page, { open: false, hint: false });

    expect(classes(scene, "mine-after")).toEqual(
      ["card", "wide", ...tokensOf(s.button, s.mine, s.more)].sort(),
    );
    expect(tokensOf(s.button, s.mine, s.more)).toHaveLength(3);
  });
});
