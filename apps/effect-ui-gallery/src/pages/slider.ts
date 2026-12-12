// The Slider page: a value on a track, a range between two thumbs, a vertical slider, a disabled
// one and every size.

import {
  Slider,
  SliderContent,
  SliderLabel,
  SliderRoot,
  SliderValue,
} from "@kutur-kit/effect-ui/slider";
import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { pageHeader, section, stack } from "../kit.ts";
import { sliders } from "./rest.css.ts";

const Name = Schema.Literals(["volume", "price", "brightness", "balance", "sm", "md", "lg"]);

type Name = typeof Name.Type;

const sizes = [
  { size: "sm", label: "Small" },
  { size: "md", label: "Medium" },
  { size: "lg", label: "Large" },
] as const;

type Size = (typeof sizes)[number]["size"];

const SliderPageMessage = UiSchema.TaggedEnum({
  Moved: { name: Name, value: Schema.Array(Schema.Finite) },
});

type Message = typeof SliderPageMessage.Type;

const listOf = (value: number | ReadonlyArray<number>) => [value].flat();

/** Slider's page. */
export const SliderPage = Html.component({
  name: "SliderPage",
  model: Schema.Struct({ values: Schema.Record(Schema.String, Schema.Array(Schema.Finite)) }),
  message: SliderPageMessage,
}).make({
  init: () => ({
    values: {
      volume: [40],
      price: [20, 60],
      brightness: [70],
      balance: [50],
      sm: [30],
      md: [50],
      lg: [70],
    },
  }),

  update: {
    Moved: ($, { name, value }) => $.evolve({ values: (values) => ({ ...values, [name]: value }) }),
  },

  view: (h, model) => {
    const valuesOf = (name: Name) => model.values[name] ?? [0];

    // A slider named by the label over it: one thumb, or one for each of `names` for a range.
    const slider = (
      name: Name,
      label: string,
      shown: (values: ReadonlyArray<number>) => string,
      look: Readonly<{
        names?: ReadonlyArray<string>;
        max?: number;
        orientation?: "horizontal" | "vertical";
        disabled?: boolean;
        size?: Size;
      }> = {},
    ) => {
      const values = valuesOf(name);
      const id = `${name}-label`;

      return Slider(h, {
        key: name,
        props: {
          value: look.names === undefined ? (values[0] ?? 0) : values,
          max: look.max,
          orientation: look.orientation,
          disabled: look.disabled,
          minStepsBetweenValues: look.names === undefined ? undefined : 0,
        },
        onEmit: {
          Moved: ({ value }): Message => SliderPageMessage.Moved({ name, value: listOf(value) }),
          Committed: () => undefined,
        },
        view: (parts) =>
          SliderRoot(h, parts, {
            size: look.size,
            style: look.orientation === "vertical" ? sliders.tall : undefined,
          })
            .attr("aria-labelledby", id)
            .children(
              SliderLabel(h).attr("id", id).children(label),
              SliderValue(h, parts).children(shown(values)),
              SliderContent(
                h,
                parts,
                (look.names ?? [undefined]).map((thumb) =>
                  thumb === undefined
                    ? h.input.attr("aria-labelledby", id)
                    : h.input.attr("aria-label", thumb),
                ),
              ),
            ),
      });
    };

    const percent = (values: ReadonlyArray<number>) => `${values[0] ?? 0}%`;

    return stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui/slider",
        title: "Slider",
        lead: "effect/ui/kit's Slider, drawn: a track in a control's height, a thumb the size of the line that lies in the cap at either end, and the label and value over it.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "A value",
          caption:
            "Drag the thumb or press the track. An arrow moves a step, Page Up and Page Down ten, Home and End to the ends. The label starts where the thumb does at the least value.",
          code: "SliderRoot(h, slider).children(SliderLabel(h), SliderValue(h, slider), SliderContent(h, slider, [h.input]))",
        },
        Style.on(h, "div", sliders.column).children(slider("volume", "Volume", percent)),
      ),

      section(
        h,
        {
          id: "range",
          heading: "A range",
          caption:
            "One thumb for each value. Each moves on its own, and no further than the other.",
          code: 'SliderContent(h, slider, [h.input.attr("aria-label", "Lowest price"), h.input.attr("aria-label", "Highest price")])',
        },
        Style.on(h, "div", sliders.column).children(
          slider("price", "Price", (values) => `€${values[0] ?? 0} to €${values[1] ?? 0}`, {
            names: ["Lowest price", "Highest price"],
          }),
        ),
      ),

      section(
        h,
        {
          id: "vertical",
          heading: "Vertical",
          caption: "As tall as what holds it. Up raises the thumb.",
          code: 'Slider(h, { props: { value, orientation: "vertical" }, view })',
        },
        slider("brightness", "Brightness", percent, { orientation: "vertical" }),
      ),

      section(
        h,
        {
          id: "disabled",
          heading: "Disabled",
          caption: "Dimmed as a whole, and its thumb takes no focus.",
          code: "Slider(h, { props: { value, disabled: true }, view })",
        },
        Style.on(h, "div", sliders.column).children(
          slider("balance", "Balance", percent, { disabled: true }),
        ),
      ),

      section(
        h,
        {
          id: "sizes",
          heading: "Sizes",
          caption:
            "The control is as tall as a control of its size and the thumb is its line, so a slider stands in a row of fields at their height.",
          code: 'SliderRoot(h, slider, { size: "lg" })',
        },
        Style.on(h, "div", sliders.column).children(
          sizes.map(({ size, label }) => slider(size, label, percent, { size })),
        ),
      ),
    );
  },
});
