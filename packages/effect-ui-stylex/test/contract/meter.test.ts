import { Meter } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { MeterStyle } from "../../src/index.ts";
import { classesOf, tokensOf } from "../scene.ts";

// Each part's style sets its own property, so a part that got another part's styles shows.
const s = stylex.create({
  root: { display: "grid" },
  label: { fontWeight: 700 },
  value: { textAlign: "end" },
  track: { backgroundColor: "gray" },
  indicator: { color: "green" },
});

const look = {
  root: s.root,
  label: s.label,
  value: s.value,
  track: s.track,
  indicator: s.indicator,
} satisfies MeterStyle.Styles;

const Gauge = MeterStyle.styled(Meter, look);

// A second styles object that sets, on each part, the property the first sets there.
const later = stylex.create({
  root: { display: "flex" },
  label: { fontWeight: 400 },
  value: { textAlign: "start" },
  track: { backgroundColor: "silver" },
  indicator: { color: "navy" },
});

const Relooked = MeterStyle.styled(Meter, look, {
  root: later.root,
  label: later.label,
  value: later.value,
  track: later.track,
  indicator: later.indicator,
});

const parts = ["root", "label", "value", "track", "indicator"] as const;

const storage = (Styled: typeof Gauge) =>
  Html.component({
    name: "Storage",
    props: Schema.Struct({ value: Schema.Finite }),
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) =>
      Styled(h, {
        props: h.props,
        view: (meter) =>
          meter
            .root(h.div.attr("data-testid", "root"))
            .children(
              meter.label(h.span.attr("data-testid", "label")).children("Storage"),
              meter.value(h.span.attr("data-testid", "value")),
              meter
                .track(h.div.attr("data-testid", "track"))
                .children(
                  meter
                    .indicator(h.div.class("before").attr("data-testid", "indicator"))
                    .class("after"),
                ),
            ),
      }),
  });

const Storage = storage(Gauge);

// A part's classes, without the class the app chained on the indicator's result.
const classes = (scene: Scene.Steps.Any, id: string) =>
  classesOf(scene.get(Locator.testId(id))).filter((token) => token !== "after");

describe("MeterStyle.styled", () => {
  it.each([{ value: 0 }, { value: 40 }, { value: 100 }])(
    "gives each part its own styles at $value",
    (props) => {
      const scene = Scene.start(Storage, props);

      expect(Object.fromEntries(parts.map((part) => [part, classes(scene, part)]))).toEqual({
        root: tokensOf(s.root),
        label: tokensOf(s.label),
        value: tokensOf(s.value),
        track: tokensOf(s.track),
        indicator: tokensOf(s.indicator),
      });
    },
  );

  it("lets a later styles object win property by property on each part", () => {
    const scene = Scene.start(storage(Relooked), { value: 40 });

    expect(Object.fromEntries(parts.map((part) => [part, classes(scene, part)]))).toEqual({
      root: tokensOf(later.root),
      label: tokensOf(later.label),
      value: tokensOf(later.value),
      track: tokensOf(later.track),
      indicator: tokensOf(later.indicator),
    });

    // Each later style sets only the property the first sets, so it replaces that class.
    for (const part of parts) {
      expect(tokensOf(s[part], later[part])).toEqual(tokensOf(later[part]));
      expect(tokensOf(later[part])).not.toEqual(tokensOf(s[part]));
    }
  });

  it("keeps the indicator's class beside the one the app chains on the part's result", () => {
    const scene = Scene.start(Storage, { value: 40 });

    expect(classesOf(scene.get(Locator.testId("indicator")))).toEqual(
      ["after", ...tokensOf(s.indicator)].sort(),
    );
  });
});
