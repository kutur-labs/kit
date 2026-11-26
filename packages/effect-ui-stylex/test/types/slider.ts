// The README's Slider, as an app writes it: compiles only while `SliderStyle.styled` keeps
// `Slider`'s call shape and each part's own, the thumb's two builders included.
import { UiSchema } from "@effect/ui";
import { Slider } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { SliderStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Predicate, Schema } from "effect";

const styles = stylex.create({
  control: { position: "relative", display: "flex", alignItems: "center", height: 20 },
  column: { flexDirection: "column", width: 20, height: 160 },
  track: { position: "relative", flexGrow: 1, height: 4, backgroundColor: "gainsboro" },
  indicator: {
    position: "absolute",
    left: "var(--slider-indicator-start)",
    width: "var(--slider-indicator-size)",
    height: "100%",
    backgroundColor: "royalblue",
  },
  thumb: {
    position: "absolute",
    left: "var(--slider-thumb-position)",
    translate: "-50% 0",
    width: 16,
    height: 16,
    outlineStyle: { default: "none", ":has(:focus-visible)": "solid" },
  },
  grabbed: { cursor: "grabbing" },
  dimmed: { opacity: 0.5 },
});

const Range = SliderStyle.styled(Slider, {
  root: (state) => state.disabled && styles.dimmed,
  control: (state) => [styles.control, state.orientation === "vertical" && styles.column],
  track: styles.track,
  indicator: styles.indicator,
  thumb: (state) => [styles.thumb, state.dragging && styles.grabbed],
});

const PlayerMessage = UiSchema.TaggedEnum({ MovedVolume: { value: Schema.Finite } });

export const Player = Html.component({
  name: "Player",
  model: Schema.Struct({ volume: Schema.Finite }),
  message: PlayerMessage,
}).make({
  init: () => ({ volume: 40 }),
  update: {
    MovedVolume: ($, { value }) => $.evolve({ volume: value }),
  },
  view: (h, model) =>
    Range(h, {
      props: { value: model.volume },
      onEmit: {
        Moved: ({ value }) =>
          Predicate.isNumber(value) ? PlayerMessage.MovedVolume({ value }) : undefined,
        Committed: () => undefined,
      },
      view: (slider) =>
        slider.root(h.div).children(
          // The plain values of the parts object stay.
          slider.value(h.output).children(String(slider.values[0])),
          slider.control(h.div).children(
            slider.track(h.div).children(slider.indicator(h.div)),
            // The thumb takes the input's builder as the app made it, the index stays optional
            // for a single value, and the result still chains.
            slider
              .thumb({ element: h.div, input: h.input.attr("aria-label", "Volume") })
              .class("thumb"),
          ),
        ),
    }),
});
