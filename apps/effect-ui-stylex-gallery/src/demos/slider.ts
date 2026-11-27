import type { Demo } from "../demo.ts";

import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Slider } from "@kutur-kit/effect-ui-stylex-theme/slider";
import {
  color,
  fontSize,
  fontWeight,
  lineHeight,
  space,
} from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Predicate, Schema } from "effect";

import { canvas, example, sections } from "../demo.ts";

const styles = stylex.create({
  // The slider fills its container, so the container sets its width.
  field: { inlineSize: "100%", maxInlineSize: "20rem" },
  // The label at the start and the value at the end, over the control.
  header: { display: "flex", justifyContent: "space-between", gap: space.sm },
  label: {
    color: color.text,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    lineHeight: lineHeight.sm,
  },
  // A vertical slider is as tall as its container.
  tall: { display: "flex", blockSize: "12rem" },
});

const Which = Schema.Literals(["volume", "brightness"]);

const SliderDemoMessage = UiSchema.TaggedEnum({
  Moved: { slider: Which, value: Schema.Finite },
  MovedPrice: { value: Schema.Array(Schema.Finite) },
});

type SliderDemoMessage = typeof SliderDemoMessage.Type;

const names = { volume: "Volume", brightness: "Brightness" } satisfies Record<
  typeof Which.Type,
  string
>;

// One thumb under its label and value. The thumb's input is named by the label.
const single = (
  h: Html.H<SliderDemoMessage>,
  name: typeof Which.Type,
  props: Readonly<{ value: number; orientation?: "horizontal" | "vertical"; disabled?: boolean }>,
) =>
  Slider(h, {
    key: name,
    props,
    onEmit: {
      // One thumb moves to a number, and a range to an array.
      Moved: ({ value }) =>
        Predicate.isNumber(value) ? SliderDemoMessage.Moved({ slider: name, value }) : undefined,
      Committed: () => undefined,
    },
    view: (slider) =>
      slider.root(h.div).children(
        h.div
          .class(sx(styles.header))
          .children(
            h.span.id(`${name}-label`).class(sx(styles.label)).children(names[name]),
            slider.value(h.output).children(`${slider.values[0] ?? 0}%`),
          ),
        slider.control(h.div).children(
          slider.track(h.div).children(slider.indicator(h.div)),
          slider.thumb({
            element: h.div,
            input: h.input.attr("aria-labelledby", `${name}-label`),
          }),
        ),
      ),
  });

const SliderDemo = Html.component({
  name: "SliderDemo",
  model: Schema.Struct({
    volume: Schema.Finite,
    brightness: Schema.Finite,
    price: Schema.Array(Schema.Finite),
  }),
  message: SliderDemoMessage,
}).make({
  init: () => ({ volume: 40, brightness: 70, price: [20, 60] }),
  update: {
    Moved: ($, { slider, value }) => $.evolve({ [slider]: value }),
    MovedPrice: ($, { value }) => $.evolve({ price: value }),
  },
  view: (h, model) =>
    sections(h).children(
      canvas(h, "demo").children(
        h.div.class(sx(styles.field)).children(single(h, "volume", { value: model.volume })),
      ),
      example(
        h,
        {
          heading: "Range",
          caption:
            "An array as the value gives a thumb for each number. A thumb dragged into the other pushes it along.",
          code: "Slider(h, { props: { value: [20, 60] }, onEmit, view })",
        },
        canvas(h, "range").children(
          h.div.class(sx(styles.field)).children(
            Slider(h, {
              key: "price",
              props: { value: model.price },
              onEmit: {
                Moved: ({ value }) =>
                  Predicate.isNumber(value) ? undefined : SliderDemoMessage.MovedPrice({ value }),
                Committed: () => undefined,
              },
              view: (slider) =>
                slider.root(h.div.attr("aria-labelledby", "price-label")).children(
                  h.div
                    .class(sx(styles.header))
                    .children(
                      h.span.id("price-label").class(sx(styles.label)).children("Price"),
                      slider
                        .value(h.output)
                        .children(`€${slider.values[0] ?? 0} to €${slider.values[1] ?? 0}`),
                    ),
                  slider.control(h.div).children(
                    slider.track(h.div).children(slider.indicator(h.div)),
                    slider.thumb({
                      element: h.div.key("least"),
                      input: h.input.attr("aria-label", "Lowest price"),
                      index: 0,
                    }),
                    slider.thumb({
                      element: h.div.key("most"),
                      input: h.input.attr("aria-label", "Highest price"),
                      index: 1,
                    }),
                  ),
                ),
            }),
          ),
        ),
      ),
      example(
        h,
        {
          heading: "Vertical",
          caption:
            "The slider is as tall as its container, with the least value at the bottom. Up and Down move the thumb.",
          code: 'Slider(h, { props: { value, orientation: "vertical" }, onEmit, view })',
        },
        canvas(h, "vertical").children(
          h.div
            .class(sx(styles.tall))
            .children(
              single(h, "brightness", { value: model.brightness, orientation: "vertical" }),
            ),
        ),
      ),
      example(
        h,
        {
          heading: "Disabled",
          caption: "A disabled slider is dimmed, and its thumb takes no drag and no key.",
          code: "Slider(h, { props: { value, disabled: true }, onEmit, view })",
        },
        canvas(h, "disabled").children(
          h.div.class(sx(styles.field)).children(
            Slider(h, {
              key: "balance",
              props: { value: 50, disabled: true },
              onEmit: { Moved: () => undefined, Committed: () => undefined },
              view: (slider) =>
                // The whole group is inactive, its value included, which the root says for the
                // output: @effect/ui-kit disables the input alone.
                slider.root(h.div.attr("aria-disabled", "true")).children(
                  h.div
                    .class(sx(styles.header))
                    .children(
                      h.span.id("balance-label").class(sx(styles.label)).children("Balance"),
                      slider.value(h.output).children(`${slider.values[0] ?? 0}%`),
                    ),
                  slider.control(h.div).children(
                    slider.track(h.div).children(slider.indicator(h.div)),
                    slider.thumb({
                      element: h.div,
                      input: h.input.attr("aria-labelledby", "balance-label"),
                    }),
                  ),
                ),
            }),
          ),
        ),
      ),
    ),
});

export const demo: Demo = {
  group: "Forms",
  summary: "Picks a number in a range by dragging or with the arrow keys.",
  page: (h) => SliderDemo(h, {}),
};
