import { Progress } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { ProgressStyle } from "../../src/index.ts";
import { classesOf, tokensOf } from "../scene.ts";

// Each part's and each flag's style sets its own property, so StyleX keeps the class of every
// flag that is on, and a part that got another part's styles shows.
const s = stylex.create({
  root: { display: "grid" },
  label: { fontWeight: 700 },
  value: { textAlign: "end" },
  track: { backgroundColor: "gray" },
  indicator: { color: "green" },
  progressing: { opacity: 0.8 },
  complete: { outlineWidth: 1 },
  indeterminate: { animationDuration: "1s" },
});

const status = (state: ProgressStyle.State) => [
  state.progressing && s.progressing,
  state.complete && s.complete,
  state.indeterminate && s.indeterminate,
];

const look = {
  root: (state) => [s.root, status(state)],
  label: (state) => [s.label, status(state)],
  value: (state) => [s.value, status(state)],
  track: (state) => [s.track, status(state)],
  indicator: (state) => [s.indicator, status(state)],
} satisfies ProgressStyle.Styles;

const Bar = ProgressStyle.styled(Progress, look);

// A second styles object that sets, on each part, the property the first sets there.
const later = stylex.create({
  root: { display: "flex" },
  label: { fontWeight: 400 },
  value: { textAlign: "start" },
  track: { backgroundColor: "silver" },
  indicator: { color: "navy" },
});

const Relooked = ProgressStyle.styled(Progress, look, {
  root: later.root,
  label: later.label,
  value: later.value,
  track: later.track,
  indicator: later.indicator,
});

const parts = ["root", "label", "value", "track", "indicator"] as const;

const upload = (Styled: typeof Bar) =>
  Html.component({
    name: "Upload",
    props: Schema.Struct({ value: Schema.NullOr(Schema.Finite) }),
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) =>
      Styled(h, {
        props: h.props,
        view: (progress) =>
          progress
            .root(h.div.attr("data-testid", "root"))
            .children(
              progress.label(h.span.attr("data-testid", "label")).children("Uploading"),
              progress.value(h.span.attr("data-testid", "value")),
              progress
                .track(h.div.attr("data-testid", "track"))
                .children(
                  progress
                    .indicator(h.div.class("before").attr("data-testid", "indicator"))
                    .class("after"),
                ),
            ),
      }),
  });

const Upload = upload(Bar);

// A part's classes, without the class the app chained on the indicator's result.
const classes = (scene: Scene.Steps.Any, id: string) =>
  classesOf(scene.get(Locator.testId(id))).filter((token) => token !== "after");

describe("ProgressStyle.styled", () => {
  it.each([
    { name: "a bar part of the way", value: 40, flag: s.progressing },
    { name: "a bar at its maximum", value: 100, flag: s.complete },
    { name: "a bar whose value is unknown", value: null, flag: s.indeterminate },
  ])("styles every part of $name", ({ value, flag }) => {
    const scene = Scene.start(Upload, { value });

    expect(Object.fromEntries(parts.map((part) => [part, classes(scene, part)]))).toEqual({
      root: tokensOf(s.root, flag),
      label: tokensOf(s.label, flag),
      value: tokensOf(s.value, flag),
      track: tokensOf(s.track, flag),
      indicator: tokensOf(s.indicator, flag),
    });
  });

  it("lets a later styles object win property by property on each part", () => {
    const scene = Scene.start(upload(Relooked), { value: 40 });

    expect(Object.fromEntries(parts.map((part) => [part, classes(scene, part)]))).toEqual({
      root: tokensOf(later.root, s.progressing),
      label: tokensOf(later.label, s.progressing),
      value: tokensOf(later.value, s.progressing),
      track: tokensOf(later.track, s.progressing),
      indicator: tokensOf(later.indicator, s.progressing),
    });

    // Each later style sets only the property the first sets, so it replaces that class.
    for (const part of parts) {
      expect(tokensOf(s[part], later[part])).toEqual(tokensOf(later[part]));
      expect(tokensOf(later[part])).not.toEqual(tokensOf(s[part]));
    }
  });

  it("keeps the indicator's class beside the one the app chains on the part's result", () => {
    const scene = Scene.start(Upload, { value: 40 });

    expect(classesOf(scene.get(Locator.testId("indicator")))).toEqual(
      ["after", ...tokensOf(s.indicator, s.progressing)].sort(),
    );
  });
});
