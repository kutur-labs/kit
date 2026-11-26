// The README's Progress, as an app writes it: compiles only while `ProgressStyle.styled` keeps
// `Progress`' call shape and each part's own.
import { Progress } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { ProgressStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const slide = stylex.keyframes({
  from: { translate: "-100% 0" },
  to: { translate: "250% 0" },
});

const styles = stylex.create({
  track: { height: 8, overflow: "hidden", backgroundColor: "gainsboro" },
  indicator: { backgroundColor: "royalblue", transitionProperty: "width" },
  done: { backgroundColor: "green" },
  // The size and the motion of a bar without a value are the app's.
  unknown: {
    width: "40%",
    height: "100%",
    animationName: slide,
    animationDuration: "1.5s",
    animationIterationCount: "infinite",
  },
});

const Bar = ProgressStyle.styled(Progress, {
  track: styles.track,
  indicator: (state) => [
    styles.indicator,
    state.complete && styles.done,
    state.indeterminate && styles.unknown,
  ],
});

export const Upload = Html.component({
  name: "Upload",
  model: Schema.Struct({ sent: Schema.NullOr(Schema.Finite) }),
  message: Schema.Never,
}).make({
  init: () => ({ sent: 40 }),
  update: ($) => $.model,
  view: (h, model) =>
    Bar(h, {
      props: { value: model.sent },
      view: (progress) =>
        progress.root(h.div).children(
          // The result still chains, and the plain values of the parts object stay.
          progress.label(h.span).class("label").children("Uploading"),
          progress.value(h.span).children(progress.valueText ?? progress.status),
          progress.track(h.div).children(progress.indicator(h.div)),
        ),
    }),
});
