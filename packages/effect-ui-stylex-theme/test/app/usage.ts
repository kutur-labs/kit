// A page with the theme's Meter, Progress, Slider and Avatar, which the browser tests mount and
// audit.
import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Avatar } from "@kutur-kit/effect-ui-stylex-theme/avatar";
import { Meter } from "@kutur-kit/effect-ui-stylex-theme/meter";
import { Progress } from "@kutur-kit/effect-ui-stylex-theme/progress";
import { Slider } from "@kutur-kit/effect-ui-stylex-theme/slider";
import {
  color,
  fontSize,
  lineHeight,
  space,
} from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Predicate, Schema } from "effect";

const styles = stylex.create({
  page: {
    display: "grid",
    gap: space.xl,
    maxInlineSize: "20rem",
    padding: space.lg,
    backgroundColor: color.surface,
    color: color.text,
    fontFamily: "system-ui, sans-serif",
    fontSize: fontSize.md,
    lineHeight: lineHeight.md,
  },
  people: { display: "flex", alignItems: "center", gap: space.sm },
  // A vertical slider is as tall as its container.
  tall: { display: "flex", gap: space.xl, blockSize: "12rem" },
});

// A picture that needs no network, wider than it is tall, as a photo may be: the browser loads
// it as any other.
const picture =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='96' height='48'%3E%3Crect width='96' height='48' fill='%23246'/%3E%3C/svg%3E";

const UsageMessage = UiSchema.TaggedEnum({
  MovedVolume: { value: Schema.Finite },
  MovedRange: { value: Schema.Array(Schema.Finite) },
});

export const Usage = Html.component({
  name: "Usage",
  props: Schema.Struct({
    orientation: Schema.Literals(["horizontal", "vertical"]),
    // `null` while the upload's size is unknown.
    uploaded: Schema.NullOr(Schema.Finite),
  }),
  model: Schema.Struct({ volume: Schema.Finite, range: Schema.Array(Schema.Finite) }),
  message: UsageMessage,
}).make({
  init: () => ({ volume: 40, range: [20, 60] }),
  update: {
    MovedVolume: ($, { value }) => $.evolve({ volume: value }),
    MovedRange: ($, { value }) => $.evolve({ range: value }),
  },
  view: (h, model) =>
    h.main.class(sx(styles.page)).children(
      Meter(h, {
        props: { value: 12, max: 50, valueText: "12 of 50 GB" },
        view: (meter) =>
          meter
            .root(h.div)
            .children(
              meter.label(h.span).children("Storage"),
              meter.value(h.span).children(meter.valueText),
              meter.track(h.div).children(meter.indicator(h.div)),
            ),
      }),
      Progress(h, {
        props: { value: h.props.uploaded },
        view: (progress) =>
          progress
            .root(h.div)
            .children(
              progress.label(h.span).children("Uploading"),
              progress.value(h.span).children(progress.valueText),
              progress.track(h.div).children(progress.indicator(h.div)),
            ),
      }),
      h.div.class(sx(h.props.orientation === "vertical" && styles.tall)).children(
        Slider(h, {
          key: "volume",
          props: { value: model.volume, orientation: h.props.orientation },
          onEmit: {
            Moved: ({ value }) =>
              Predicate.isNumber(value) ? UsageMessage.MovedVolume({ value }) : undefined,
            Committed: () => undefined,
          },
          view: (slider) =>
            slider
              .root(h.div)
              .children(
                slider.value(h.output).children(String(slider.values[0])),
                slider
                  .control(h.div)
                  .children(
                    slider.track(h.div).children(slider.indicator(h.div)),
                    slider.thumb({ element: h.div, input: h.input.attr("aria-label", "Volume") }),
                  ),
              ),
        }),
        Slider(h, {
          key: "range",
          props: { value: model.range, orientation: h.props.orientation, disabled: true },
          onEmit: {
            Moved: ({ value }) =>
              Predicate.isNumber(value) ? undefined : UsageMessage.MovedRange({ value }),
            Committed: () => undefined,
          },
          view: (slider) =>
            slider.root(h.div.attr("aria-label", "Price")).children(
              slider.control(h.div).children(
                slider.track(h.div).children(slider.indicator(h.div)),
                slider.thumb({
                  element: h.div.key("least"),
                  input: h.input.attr("aria-label", "Least"),
                  index: 0,
                }),
                slider.thumb({
                  element: h.div.key("most"),
                  input: h.input.attr("aria-label", "Most"),
                  index: 1,
                }),
              ),
            ),
        }),
      ),
      h.div.class(sx(styles.people)).children(
        Avatar(h, {
          key: "ada",
          props: { src: picture },
          view: (avatar) =>
            avatar
              .root(h.span)
              .children(
                avatar.image(h.img.attr("alt", "Ada Lovelace")),
                avatar.fallback(h.span)?.children("AL"),
              ),
        }),
        // No source, so the fallback shows at once.
        Avatar(h, {
          key: "grace",
          props: {},
          view: (avatar) =>
            avatar
              .root(h.span.attr("title", "Grace Hopper"))
              .children(avatar.fallback(h.span)?.children("GH")),
        }),
      ),
    ),
});
