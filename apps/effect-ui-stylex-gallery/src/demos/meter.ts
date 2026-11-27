import type { Demo } from "../demo.ts";

import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Button } from "@kutur-kit/effect-ui-stylex-theme/button";
import { Meter } from "@kutur-kit/effect-ui-stylex-theme/meter";
import { color, space } from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

import { canvas, example, sections } from "../demo.ts";

const styles = stylex.create({
  root: { display: "grid", gap: space.lg, inlineSize: "100%", maxInlineSize: "20rem" },
  buttons: { display: "flex", flexWrap: "wrap", gap: space.sm },
  // Under forced colors the fill keeps the accent's Highlight, which tells it from the track.
  critical: {
    backgroundColor: { default: color.danger, "@media (forced-colors: active)": "Highlight" },
  },
});

// The theme's Meter with its fill in the danger color, for a value at its worst.
const Critical = Meter.restyle({ indicator: styles.critical });

const capacity = 10;

const MeterDemoMessage = UiSchema.TaggedEnum({ PressedUse: {}, PressedFree: {} });

const MeterDemo = Html.component({
  name: "MeterDemo",
  model: Schema.Struct({ used: Schema.Int }),
  message: MeterDemoMessage,
}).make({
  init: () => ({ used: 4 }),
  update: {
    PressedUse: ($) => $.evolve({ used: (used) => Math.min(capacity, used + 2) }),
    PressedFree: ($) => $.evolve({ used: (used) => Math.max(0, used - 2) }),
  },
  view: (h, model) =>
    sections(h).children(
      canvas(h, "demo").children(
        h.div.class(sx(styles.root)).children(
          Meter(h, {
            key: "storage",
            props: {
              value: model.used,
              max: capacity,
              valueText: `${model.used} of ${capacity} GB`,
            },
            view: (meter) =>
              meter
                .root(h.div)
                .children(
                  meter.label(h.span).children("Storage"),
                  meter.value(h.span).children(meter.valueText),
                  meter.track(h.div).children(meter.indicator(h.div)),
                ),
          }),
          // Without `valueText` the value reads as a percentage of the range.
          Meter(h, {
            key: "battery",
            props: { value: 15 },
            view: (meter) =>
              meter
                .root(h.div)
                .children(
                  meter.label(h.span).children("Battery"),
                  meter.value(h.span).children(meter.valueText),
                  meter.track(h.div).children(meter.indicator(h.div)),
                ),
          }),
          h.div
            .class(sx(styles.buttons))
            .children(
              Button(h, { onPress: MeterDemoMessage.PressedUse() }).children("Use 2 GB"),
              Button(h, { onPress: MeterDemoMessage.PressedFree() }).children("Free 2 GB"),
            ),
        ),
      ),
      example(
        h,
        {
          heading: "At its worst",
          caption: "A layer on the indicator draws the fill in the danger color.",
          code: "Meter.restyle({ indicator: styles.critical })",
        },
        canvas(h, "critical").children(
          h.div.class(sx(styles.root)).children(
            Critical(h, {
              key: "backups",
              props: { value: 9.5, max: capacity, valueText: `9.5 of ${capacity} GB` },
              view: (meter) =>
                meter
                  .root(h.div)
                  .children(
                    meter.label(h.span).children("Backups"),
                    meter.value(h.span).children(meter.valueText),
                    meter.track(h.div).children(meter.indicator(h.div)),
                  ),
            }),
          ),
        ),
      ),
    ),
});

export const demo: Demo = {
  group: "Feedback",
  summary: "Shows a value within a known range, such as storage in use.",
  page: (h) => MeterDemo(h, {}),
};
