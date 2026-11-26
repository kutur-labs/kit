import { Separator } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { SeparatorStyle } from "../../src/index.ts";
import { classesOf, tokensOf } from "../scene.ts";

// A style for each orientation, each with its own property, so a value read wrongly shows.
const s = stylex.create({
  base: { backgroundColor: "gray", margin: 4 },
  horizontal: { blockSize: 1 },
  vertical: { inlineSize: 1 },
  wide: { margin: 8 },
});

const look = {
  root: (state) => [s.base, s[state.orientation]],
} satisfies SeparatorStyle.Styles;

const Rule = SeparatorStyle.styled(Separator, look);

const WideRule = SeparatorStyle.styled(Separator, look, { root: s.wide });

const Props = Schema.Struct({
  orientation: Schema.optional(Schema.Literals(["horizontal", "vertical"])),
});

const Nav = Html.component({
  name: "Nav",
  props: Props,
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div(
      Rule(h, { props: h.props }).attr("data-testid", "rule"),
      // The app's own builder, found by what it holds, and its own classes: one on that builder,
      // replaced by one chained after.
      Rule(h, {
        props: h.props,
        element: h.div.class("before").attrs({ "data-testid": "chained", role: "none" }),
      }).class("after"),
      Rule(h).attr("data-testid", "bare"),
      WideRule(h, { props: h.props }).attr("data-testid", "wide"),
    ),
});

const classes = (scene: Scene.Steps.Any, id: string) => classesOf(scene.get(Locator.testId(id)));

describe("SeparatorStyle.styled", () => {
  it("styles the separator by its orientation, horizontal unless set", () => {
    const scene = Scene.start(Nav, {});

    expect(classes(scene, "rule")).toEqual(tokensOf(s.base, s.horizontal));

    scene.props({ orientation: "vertical" });
    expect(classes(scene, "rule")).toEqual(tokensOf(s.base, s.vertical));

    scene.props({ orientation: "horizontal" });
    expect(classes(scene, "rule")).toEqual(tokensOf(s.base, s.horizontal));
  });

  it("styles the builder the app passes as element, with what that builder holds", () => {
    const scene = Scene.start(Nav, { orientation: "vertical" });

    // A decorative separator keeps the role the app gave its builder.
    expect(scene.get(Locator.testId("chained")).attrs).toMatchObject({ role: "none" });
    expect(scene.get(Locator.testId("rule")).attrs).toMatchObject({ role: "separator" });
  });

  it("keeps its class beside the one the app chains after the call", () => {
    const scene = Scene.start(Nav, { orientation: "vertical" });

    expect(classes(scene, "chained")).toEqual(["after", ...tokensOf(s.base, s.vertical)].sort());
  });

  it("styles a separator called with no options as a horizontal one", () => {
    const scene = Scene.start(Nav, { orientation: "vertical" });

    expect(classes(scene, "bare")).toEqual(tokensOf(s.base, s.horizontal));
  });

  it("lets a later styles object win property by property", () => {
    const scene = Scene.start(Nav, { orientation: "vertical" });

    // One margin class, the later layer's, with the earlier layer's other properties.
    expect(classes(scene, "wide")).toEqual(tokensOf(s.base, s.vertical, s.wide));
    expect(tokensOf(s.base, s.wide)).not.toEqual(tokensOf(s.base));
    expect(tokensOf(s.base, s.wide)).toHaveLength(tokensOf(s.base).length);
  });
});
