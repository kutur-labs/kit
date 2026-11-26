// What SliderStyle relies on that no type shows: the data attributes the view of @effect/ui-kit's
// Slider writes on each part, which the State types are read from, that it writes only custom
// properties inline on them, and that it hides each thumb's input inline, which is why the input
// takes no styles. test/types/parts.ts checks the parts.
import { Slider } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import { expect, it } from "vitest";

import { initialModel, observed } from "../scene.ts";
import { writes } from "./owns.ts";

const parts = ["root", "value", "control", "track", "indicator", "thumb"] as const;

type Props = Parameters<typeof Slider.init>[0];

const scene = (props: Props) =>
  Scene.start(Slider, props, {
    elements: Html,
    view: (slider, h) =>
      slider.root(h.div.attr("data-testid", "root")).children(
        slider.value(h.output.attr("data-testid", "value")),
        slider.control(h.div.attr("data-testid", "control")).children(
          slider
            .track(h.div.attr("data-testid", "track"))
            .children(slider.indicator(h.div.attr("data-testid", "indicator"))),
          slider.values.map((_, index) =>
            slider.thumb({
              element: h.div.attr("data-testid", "thumb"),
              input: h.input.attr("data-testid", "input"),
              index,
            }),
          ),
        ),
      ),
  });

const released = initialModel(Slider, { value: 40 });

// Every state the view draws a part in: one thumb and three, both orientations, a thumb being
// dragged, and disabled.
const scenes = () => [
  scene({ value: 40 }),
  scene({ value: [20, 60, 80], orientation: "vertical" }),
  scene({ value: [20, 60] }).given({ ...released, pressed: 0 }),
  scene({ value: 40, disabled: true }),
];

const seen = () => {
  const found = Object.fromEntries([...parts, "input"].map((part) => [part, observed()]));

  for (const drawn of scenes()) {
    for (const part of [...parts, "input"]) {
      for (const element of drawn.all(Locator.testId(part))) found[part]?.add(element);
    }
  }

  return found;
};

it("@effect/ui-kit writes the data attributes SliderStyle's states are read from", () => {
  const state = {
    "data-orientation": ["horizontal", "vertical"],
    "data-dragging": [""],
    "data-disabled": [""],
  };

  const found = seen();

  expect(
    Object.fromEntries([...parts, "input"].map((part) => [part, found[part]?.data()])),
    "The data attributes Slider's view writes changed. Read each State in src/slider-style.ts from the new ones, with every value an enumerated one takes, and document a new one as a State field.",
  ).toEqual({
    root: state,
    value: state,
    control: state,
    track: state,
    indicator: state,
    thumb: { ...state, "data-index": ["0", "1", "2"] },
    // The input has no state of its own, and no class.
    input: {},
  });
});

it("@effect/ui-kit's view writes no inline declaration on Slider's parts but custom properties", () => {
  const found = seen();

  expect(Object.fromEntries(parts.map((part) => [part, found[part]?.inline()]))).toEqual(
    writes<"Slider">()({ root: [], value: [], control: [], track: [], indicator: [], thumb: [] }),
  );

  expect(Object.fromEntries(parts.map((part) => [part, found[part]?.custom()]))).toEqual({
    root: [],
    value: [],
    control: [],
    track: [],
    indicator: ["--slider-indicator-size", "--slider-indicator-start"],
    thumb: ["--slider-thumb-position"],
  });
});

it("@effect/ui-kit hides each thumb's input inline, so SliderStyle gives it no styles", () => {
  const hidden =
    "position:absolute;width:100%;height:100%;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0";

  const style = (props: Props) => scene(props).get(Locator.testId("input")).attrs?.["style"];

  expect(style({ value: 40 })).toBe(hidden);
  expect(style({ value: 40, orientation: "vertical" })).toBe(`${hidden};writing-mode:vertical-lr`);
});
