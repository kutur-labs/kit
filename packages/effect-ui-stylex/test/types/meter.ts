// The README's Meter, as an app writes it: compiles only while `MeterStyle.styled` keeps `Meter`'s
// call shape and each part's own.
import { Meter } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { MeterStyle, sx } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  root: { display: "grid", gap: 4 },
  track: { height: 8, backgroundColor: "gainsboro" },
  indicator: { backgroundColor: "green" },
  low: { color: "crimson" },
});

const Gauge = MeterStyle.styled(Meter, {
  root: styles.root,
  track: styles.track,
  indicator: styles.indicator,
});

export const Storage = Html.component({
  name: "Storage",
  model: Schema.Struct({ used: Schema.Finite, quota: Schema.Finite }),
  message: Schema.Never,
}).make({
  init: () => ({ used: 12, quota: 16 }),
  update: ($) => $.model,
  view: (h, model) =>
    Gauge(h, {
      props: { value: model.used, max: model.quota },
      view: (meter) =>
        meter.root(h.div).children(
          // The result still chains, and the plain values of the parts object stay: a meter has
          // no state, so a look that follows the value is the app's own class.
          meter
            .label(h.span)
            .class(sx(meter.percentage > 90 && styles.low))
            .children("Storage"),
          meter.value(h.span).children(meter.valueText),
          meter.track(h.div).children(meter.indicator(h.div)),
        ),
    }),
});
