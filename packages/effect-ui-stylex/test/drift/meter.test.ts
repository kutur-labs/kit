// What MeterStyle relies on that no type shows: that the view of @effect/ui-kit's Meter writes no
// data attribute on a part, so each has one class, and the inline declarations it writes on the
// indicator, which `Owns` keeps out of that part's styles. test/types/parts.ts checks the parts.
import { Meter } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import { expect, it } from "vitest";

import { observed } from "../scene.ts";
import { writes } from "./owns.ts";

const parts = ["root", "label", "value", "track", "indicator"] as const;

const scene = (props: Parameters<typeof Meter.init>[0]) =>
  Scene.start(Meter, props, {
    elements: Html,
    view: (meter, h) =>
      meter
        .root(h.div.attr("data-testid", "root"))
        .children(
          meter.label(h.span.attr("data-testid", "label")),
          meter.value(h.span.attr("data-testid", "value")),
          meter
            .track(h.div.attr("data-testid", "track"))
            .children(meter.indicator(h.div.attr("data-testid", "indicator"))),
        ),
  });

// Every state the view draws a part in: empty, part of the way, full, and with a range and a text
// of the app's.
const scenes = () => [
  scene({ value: 0 }),
  scene({ value: 40 }),
  scene({ value: 100 }),
  scene({ value: 12, min: 4, max: 16, valueText: "12 of 16 GB" }),
];

const seen = () => {
  const found = Object.fromEntries(parts.map((part) => [part, observed()]));

  for (const drawn of scenes()) {
    for (const part of parts) found[part]?.add(drawn.get(Locator.testId(part)));
  }

  return found;
};

it("@effect/ui-kit writes no data attribute on Meter's parts, which have no state", () => {
  const found = seen();

  expect(
    Object.fromEntries(parts.map((part) => [part, found[part]?.data()])),
    "Meter's view now writes data attributes. Give the parts that get them a State in src/meter-style.ts, read from them, and a slot in place of a staticSlot.",
  ).toEqual({ root: {}, label: {}, value: {}, track: {}, indicator: {} });
});

it("@effect/ui-kit's view writes inline what Owns says MeterStyle's parts cannot set", () => {
  const found = seen();

  expect(Object.fromEntries(parts.map((part) => [part, found[part]?.inline()]))).toEqual(
    writes<"Meter">()({
      root: [],
      label: [],
      value: [],
      track: [],
      indicator: ["height", "insetInlineStart", "width"],
    }),
  );
});

it("@effect/ui-kit sizes the indicator in every state, the empty one included", () => {
  const style = (drawn: ReturnType<typeof scene>) =>
    drawn.get(Locator.testId("indicator")).attrs?.["style"];

  expect(style(scene({ value: 0 }))).toBe("inset-inline-start:0;height:inherit;width:0%");
  expect(style(scene({ value: 7, min: 4, max: 16 }))).toBe(
    "inset-inline-start:0;height:inherit;width:25%",
  );
});
