import { Slider } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { SliderStyle } from "../../src/index.ts";
import { slider as rules } from "../../src/internal/functional-styles.ts";
import { classesOf, initialModel, tokensOf } from "../scene.ts";

// Each part's and each flag's style sets its own property, so StyleX keeps the class of every
// flag that is on, and a part that got another part's styles shows.
const s = stylex.create({
  root: { color: "black" },
  value: { fontSize: 12 },
  control: { cursor: "pointer" },
  track: { backgroundColor: "gray" },
  indicator: { borderRadius: 2 },
  thumb: { padding: 8 },
  horizontal: { flexDirection: "row" },
  vertical: { flexDirection: "column" },
  dragging: { fontWeight: 700 },
  disabled: { opacity: 0.5 },
  first: { borderTopWidth: 1 },
  second: { borderBottomWidth: 1 },
});

// A style for each value the orientation takes, so a value read wrongly shows.
const common = (state: SliderStyle.State) => [
  s[state.orientation],
  state.dragging && s.dragging,
  state.disabled && s.disabled,
];

const look = {
  root: (state) => [s.root, common(state)],
  value: (state) => [s.value, common(state)],
  control: (state) => [s.control, common(state)],
  track: (state) => [s.track, common(state)],
  indicator: (state) => [s.indicator, common(state)],
  thumb: (state) => [
    s.thumb,
    common(state),
    state.index === 0 && s.first,
    state.index === 1 && s.second,
  ],
} satisfies SliderStyle.Styles;

const Range = SliderStyle.styled(Slider, look);

// A second styles object that sets, on each part, the property the first sets there.
const later = stylex.create({
  root: { color: "navy" },
  value: { fontSize: 14 },
  // Also the property this package's rule sets there: the rule's class shows beside the first
  // styles object's, and this one replaces it, as a rule applied before the app's styles must.
  control: { cursor: "grab", touchAction: "pan-y" },
  track: { backgroundColor: "silver" },
  indicator: { borderRadius: 4 },
  thumb: { padding: 12, position: "absolute" },
});

const Relooked = SliderStyle.styled(Slider, look, {
  root: later.root,
  value: later.value,
  control: later.control,
  track: later.track,
  indicator: later.indicator,
  thumb: later.thumb,
});

const Props = Schema.Struct({
  value: Schema.Array(Schema.Finite),
  orientation: Schema.optional(Schema.Literals(["horizontal", "vertical"])),
  disabled: Schema.optional(Schema.Boolean),
});

// One thumb for each value, each with an input that has an attribute of the app's.
const price = (Styled: typeof Range) =>
  Html.component({
    name: "Price",
    props: Props,
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) =>
      Styled(h, {
        props: h.props,
        onEmit: { Moved: () => undefined, Committed: () => undefined },
        view: (slider) =>
          slider.root(h.div.attr("data-testid", "root")).children(
            slider
              .value(h.output.attr("data-testid", "value"))
              .children(slider.values.join(" to ")),
            slider.control(h.div.attr("data-testid", "control")).children(
              slider
                .track(h.div.attr("data-testid", "track"))
                .children(slider.indicator(h.div.attr("data-testid", "indicator"))),
              slider.values.map((_, index) =>
                slider
                  .thumb({
                    element: h.div.class("before").attr("data-testid", `thumb-${index}`),
                    input: h.input.attr("data-testid", "input").attr("name", `price-${index}`),
                    index,
                  })
                  .class("after"),
              ),
            ),
          ),
      }),
  });

const Price = price(Range);

const released = initialModel(Slider, { value: [20, 60] });

const classes = (scene: Scene.Steps.Any, id: string) => classesOf(scene.get(Locator.testId(id)));

// A thumb's classes, without the class the app chained on the part's result.
const thumbClasses = (scene: Scene.Steps.Any, index: number) =>
  classes(scene, `thumb-${index}`).filter((token) => token !== "after");

describe("SliderStyle.styled", () => {
  it.each([
    {
      name: "a horizontal slider at rest",
      props: { value: [20, 60] },
      model: released,
      flags: [s.horizontal],
    },
    {
      name: "a vertical slider",
      props: { value: [20, 60], orientation: "vertical" },
      model: released,
      flags: [s.vertical],
    },
    {
      name: "a slider whose second thumb is dragged",
      props: { value: [20, 60] },
      model: { ...released, pressed: 1 },
      flags: [s.horizontal, s.dragging],
    },
    {
      name: "a disabled slider, which no press drags",
      props: { value: [20, 60], disabled: true },
      model: { ...released, pressed: 1 },
      flags: [s.horizontal, s.disabled],
    },
  ] as const)("styles every part of $name", ({ props, model, flags }) => {
    const scene = Scene.start(Price, props).givenChild(Slider, model);

    expect(classes(scene, "root")).toEqual(tokensOf(s.root, flags));
    expect(classes(scene, "value")).toEqual(tokensOf(s.value, flags));
    expect(classes(scene, "control")).toEqual(tokensOf(rules.control, s.control, flags));
    expect(classes(scene, "track")).toEqual(tokensOf(s.track, flags));
    expect(classes(scene, "indicator")).toEqual(tokensOf(s.indicator, flags));
    expect(thumbClasses(scene, 0)).toEqual(tokensOf(rules.thumb, s.thumb, flags, s.first));
    expect(thumbClasses(scene, 1)).toEqual(tokensOf(rules.thumb, s.thumb, flags, s.second));
  });

  it("styles a third thumb by its own index", () => {
    const scene = Scene.start(Price, { value: [20, 60, 80] });

    expect(thumbClasses(scene, 2)).toEqual(tokensOf(rules.thumb, s.thumb, s.horizontal));
  });

  it("hands each thumb's input to the slider as the app built it, without a class", () => {
    const scene = Scene.start(Price, { value: [20, 60] });

    const inputs = scene.all(Locator.testId("input"));

    expect(inputs.map((input) => input.attrs?.["name"])).toEqual(["price-0", "price-1"]);
    expect(inputs.map((input) => input.attrs?.["aria-valuenow"])).toEqual(["20", "60"]);
    expect(inputs.map((input) => input.attrs?.["class"])).toEqual([undefined, undefined]);
  });

  it("lets a later styles object win property by property on each part", () => {
    const scene = Scene.start(price(Relooked), { value: [20, 60] });

    expect(classes(scene, "root")).toEqual(tokensOf(later.root, s.horizontal));
    expect(classes(scene, "value")).toEqual(tokensOf(later.value, s.horizontal));
    expect(classes(scene, "control")).toEqual(tokensOf(rules.control, later.control, s.horizontal));
    expect(classes(scene, "track")).toEqual(tokensOf(later.track, s.horizontal));
    expect(classes(scene, "indicator")).toEqual(tokensOf(later.indicator, s.horizontal));
    expect(thumbClasses(scene, 0)).toEqual(
      tokensOf(rules.thumb, later.thumb, s.horizontal, s.first),
    );

    // Each later style sets only the property the first sets, so it replaces that class.
    for (const part of ["root", "value", "control", "track", "indicator", "thumb"] as const) {
      expect(tokensOf(s[part], later[part])).toEqual(tokensOf(later[part]));
      expect(tokensOf(later[part])).not.toEqual(tokensOf(s[part]));
    }
  });

  it("keeps a thumb's class beside the one the app chains on the part's result", () => {
    const scene = Scene.start(Price, { value: [20, 60] });

    expect(classes(scene, "thumb-0")).toEqual(
      ["after", ...tokensOf(rules.thumb, s.thumb, s.horizontal, s.first)].sort(),
    );
  });
});
