// The marks the helpers draw, read from a Scene's view.
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { Dialog } from "../src/dialog.ts";
import { chevron, labelled, tick } from "../src/internal/marks.ts";
import { classesOf } from "./scene.ts";

const Marks = Html.component({
  name: "Marks",
  props: Schema.Struct({ on: Schema.Boolean }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div(
      h.span.attr("data-testid", "chevron").children(chevron(h, h.props.on)),
      h.span.attr("data-testid", "tick").children(tick(h, h.props.on)),
      h.span.attr("data-testid", "labelled").children(labelled(h, "Language", chevron(h, false))),
      Dialog.closeButton(h).attr("data-testid", "close"),
    ),
});

const markIn = (scene: Scene.Steps.Any, id: string) =>
  scene.get(Locator.testId(id)).children?.find((child) => child.tag === "svg");

describe("marks", () => {
  it("draws each mark as an SVG that screen readers skip", () => {
    const scene = Scene.start(Marks, { on: false });

    for (const id of ["chevron", "tick", "close"]) {
      expect(markIn(scene, id)?.attrs, id).toMatchObject({
        "aria-hidden": "true",
        stroke: "currentColor",
      });
    }
  });

  it("turns the chevron and draws the tick by their flag", () => {
    const off = Scene.start(Marks, { on: false });
    const on = Scene.start(Marks, { on: true });

    for (const id of ["chevron", "tick"]) {
      const resting = classesOf(markIn(off, id) ?? {});
      const flagged = classesOf(markIn(on, id) ?? {});

      expect(resting, id).not.toEqual([]);
      expect(flagged.length, id).toBeGreaterThan(resting.length);
    }
  });

  it("puts a label before its mark in one element", () => {
    const [content] =
      Scene.start(Marks, { on: false }).get(Locator.testId("labelled")).children ?? [];

    expect(content?.children?.map((child) => child.tag)).toEqual(["span", "svg"]);
  });
});
