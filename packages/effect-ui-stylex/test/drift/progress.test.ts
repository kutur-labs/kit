// What ProgressStyle relies on that no type shows: the data attributes the view of
// @effect/ui-kit's Progress writes on each part, which State is read from, and the inline
// declarations it writes on the indicator while the value is known, which `Leaves` names.
// test/types/parts.ts checks the parts.
import { Progress } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import { expect, it } from "vitest";

import { observed } from "../scene.ts";
import { writes } from "./owns.ts";

const parts = ["root", "label", "value", "track", "indicator"] as const;

const scene = (props: Parameters<typeof Progress.init>[0]) =>
  Scene.start(Progress, props, {
    elements: Html,
    view: (progress, h) =>
      progress
        .root(h.div.attr("data-testid", "root"))
        .children(
          progress.label(h.span.attr("data-testid", "label")),
          progress.value(h.span.attr("data-testid", "value")),
          progress
            .track(h.div.attr("data-testid", "track"))
            .children(progress.indicator(h.div.attr("data-testid", "indicator"))),
        ),
  });

// Every state the view draws a part in: at the start, part of the way, at the maximum of the
// default range and of the app's, and without a value.
const scenes = () => [
  scene({ value: 0 }),
  scene({ value: 40 }),
  scene({ value: 100 }),
  scene({ value: 16, min: 4, max: 16, valueText: "Done" }),
  scene({ value: null }),
];

const seen = () => {
  const found = Object.fromEntries(parts.map((part) => [part, observed()]));

  for (const drawn of scenes()) {
    for (const part of parts) found[part]?.add(drawn.get(Locator.testId(part)));
  }

  return found;
};

it("@effect/ui-kit writes the data attributes ProgressStyle's State is read from", () => {
  const state = { "data-progressing": [""], "data-complete": [""], "data-indeterminate": [""] };

  const found = seen();

  expect(
    Object.fromEntries(parts.map((part) => [part, found[part]?.data()])),
    "The data attributes Progress' view writes changed. Read State in src/progress-style.ts from the new ones, and document a new one as a State field.",
  ).toEqual({ root: state, label: state, value: state, track: state, indicator: state });
});

it("@effect/ui-kit writes exactly one of the three attributes in each state", () => {
  const flags = (drawn: ReturnType<typeof scene>) =>
    Object.keys(drawn.get(Locator.testId("indicator")).attrs ?? {}).filter(
      (name) => name.startsWith("data-") && name !== "data-testid",
    );

  expect(flags(scene({ value: 40 }))).toEqual(["data-progressing"]);
  expect(flags(scene({ value: 100 }))).toEqual(["data-complete"]);
  expect(flags(scene({ value: null }))).toEqual(["data-indeterminate"]);
});

it("@effect/ui-kit's view writes inline on the indicator only what Leaves says it writes", () => {
  const found = seen();

  expect(Object.fromEntries(parts.map((part) => [part, found[part]?.inline()]))).toEqual(
    writes<"Progress">()({
      root: [],
      label: [],
      value: [],
      track: [],
      indicator: ["height", "insetInlineStart", "width"],
    }),
  );
});

it("@effect/ui-kit sizes the indicator while the value is known and leaves it alone otherwise", () => {
  const style = (drawn: ReturnType<typeof scene>) =>
    drawn.get(Locator.testId("indicator")).attrs?.["style"];

  expect(style(scene({ value: 0 }))).toBe("inset-inline-start:0;height:inherit;width:0%");
  expect(style(scene({ value: 7, min: 4, max: 16 }))).toBe(
    "inset-inline-start:0;height:inherit;width:25%",
  );
  expect(style(scene({ value: null }))).toBeUndefined();
});
