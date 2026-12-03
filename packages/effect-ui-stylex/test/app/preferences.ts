// A page of choices as an app's settings draw them: a checkbox with a caption, a group of
// checkboxes under one that ticks them all, a radio group, a switch, a toggle, a toggle group and
// two sliders. Each mark is named by the label beside it, in a `choice.row`. The render and
// browser tests mount it.

import type { Size } from "@kutur-kit/effect-ui-stylex/looks";

import { Checkbox, CheckboxRoot } from "@kutur-kit/effect-ui-stylex/checkbox";
import { CheckboxGroup, CheckboxGroupRoot } from "@kutur-kit/effect-ui-stylex/checkbox-group";
import { choice, field } from "@kutur-kit/effect-ui-stylex/looks";
import {
  RadioGroup,
  RadioGroupRadio,
  RadioGroupRoot,
} from "@kutur-kit/effect-ui-stylex/radio-group";
import {
  Slider,
  SliderContent,
  SliderLabel,
  SliderRoot,
  SliderValue,
} from "@kutur-kit/effect-ui-stylex/slider";
import { Switch, SwitchRoot } from "@kutur-kit/effect-ui-stylex/switch";
import { Toggle } from "@kutur-kit/effect-ui-stylex/toggle";
import {
  ToggleGroup,
  ToggleGroupItem,
  ToggleGroupRoot,
} from "@kutur-kit/effect-ui-stylex/toggle-group";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema, type View } from "effect/ui";
import { Html } from "effect/ui/html";

const sizes = ["sm", "md", "lg"] as const satisfies ReadonlyArray<Size>;

const topics = ["releases", "security", "offers"] as const;

const topicLabels = { releases: "Releases", security: "Security advisories", offers: "Offers" };

const plans = [
  { value: "free", label: "Free" },
  { value: "pro", label: "Pro" },
  { value: "team", label: "Team" },
];

const alignments = [
  { value: "left", label: "Left" },
  { value: "centre", label: "Centre" },
  { value: "right", label: "Right" },
];

const s = stylex.create({
  page: {
    display: "grid",
    gap: space.x4,
    maxInlineSize: "24rem",
    paddingBlock: space.x6,
    paddingInline: space.x6,
  },
  row: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: space.x2 },
});

const Message = UiSchema.TaggedEnum({
  ToggledTerms: { checked: Schema.Boolean },
  UpdatedTopics: { topics: Schema.Array(Schema.String) },
  PickedPlan: { plan: Schema.String },
  ToggledNotify: { checked: Schema.Boolean },
  ToggledBold: { pressed: Schema.Boolean },
  Aligned: { value: Schema.Array(Schema.String) },
  MovedVolume: { value: Schema.Finite },
  MovedPrice: { value: Schema.Array(Schema.Finite) },
});

type Message = typeof Message.Type;

/** A mark and the label beside it, with a caption under the label when one is given. */
const row = (
  h: Html.H<Message>,
  id: string,
  mark: View.Content<Message, never>,
  label: string,
  caption?: string,
) =>
  h.div
    .key(id)
    .attrs(stylex.attrs(choice.row))
    .children(
      mark,
      h.label.attrs({ for: id, ...stylex.attrs(choice.label) }).children(label),
      caption !== undefined &&
        h.p.attrs({ id: `${id}-caption`, ...stylex.attrs(choice.caption) }).children(caption),
    );

export const Preferences = Html.component({
  name: "Preferences",
  props: Schema.Struct({
    disabled: Schema.optional(Schema.Boolean),
    readOnly: Schema.optional(Schema.Boolean),
    /** Whether the plan was sent without one, which marks the group invalid. */
    invalid: Schema.optional(Schema.Boolean),
    size: Schema.optional(Schema.Literals(sizes)),
    /** Whether the terms are accepted and the switch on as the page starts. */
    checked: Schema.optional(Schema.Boolean),
    /** Whether Bold is pressed as the page starts. It is unless this is `false`. */
    bold: Schema.optional(Schema.Boolean),
  }),
  model: Schema.Struct({
    terms: Schema.Boolean,
    topics: Schema.Array(Schema.String),
    plan: Schema.NullOr(Schema.String),
    notify: Schema.Boolean,
    bold: Schema.Boolean,
    align: Schema.Array(Schema.String),
    volume: Schema.Finite,
    price: Schema.Array(Schema.Finite),
  }),
  message: Message,
}).make({
  init: ($) => ({
    terms: $.props.checked ?? false,
    topics: ["security"],
    plan: $.props.invalid === true ? null : "free",
    notify: $.props.checked ?? false,
    bold: $.props.bold ?? true,
    align: ["left"],
    volume: 40,
    price: [20, 60],
  }),

  update: {
    ToggledTerms: ($, { checked }) => $.evolve({ terms: checked }),
    UpdatedTopics: ($, { topics }) => $.evolve({ topics }),
    PickedPlan: ($, { plan }) => $.evolve({ plan }),
    ToggledNotify: ($, { checked }) => $.evolve({ notify: checked }),
    ToggledBold: ($, { pressed }) => $.evolve({ bold: pressed }),
    Aligned: ($, { value }) => $.evolve({ align: value }),
    MovedVolume: ($, { value }) => $.evolve({ volume: value }),
    MovedPrice: ($, { value }) => $.evolve({ price: value }),
  },

  view: (h, model) => {
    const { disabled, readOnly, size } = h.props;

    return h.main.attrs(stylex.attrs(s.page)).children(
      Checkbox(h, {
        key: "terms",
        props: { id: "terms", checked: model.terms, disabled, readOnly },
        onEmit: { Toggled: ({ checked }) => Message.ToggledTerms({ checked }) },
        view: (checkbox) =>
          row(
            h,
            "terms",
            CheckboxRoot(h, checkbox).attr("aria-describedby", "terms-caption"),
            "I accept the terms",
            "You can read them again in your settings.",
          ),
      }),

      CheckboxGroup(h, {
        key: "topics",
        props: { value: model.topics, allValues: topics, disabled },
        onEmit: { Updated: ({ value }) => Message.UpdatedTopics({ topics: value }) },
        view: (group) =>
          h.div.children(
            h.div
              .attrs({ id: "topics-label", ...stylex.attrs(field.label) })
              .children("Email me about"),
            CheckboxGroupRoot(h, group, { size })
              .attr("aria-labelledby", "topics-label")
              .children(
                Checkbox(h, {
                  key: "everything",
                  props: { id: "everything", parent: true },
                  view: (checkbox) => row(h, "everything", CheckboxRoot(h, checkbox), "Everything"),
                }),
                topics.map((topic) =>
                  Checkbox(h, {
                    key: topic,
                    props: { id: topic, value: topic },
                    view: (checkbox) =>
                      row(h, topic, CheckboxRoot(h, checkbox), topicLabels[topic]),
                  }),
                ),
              ),
          ),
      }),

      RadioGroup(h, {
        key: "plan",
        props: {
          value: model.plan,
          items: plans,
          disabled,
          readOnly,
          invalid: h.props.invalid,
          name: "plan",
        },
        onEmit: { Picked: ({ value }) => Message.PickedPlan({ plan: value }) },
        view: (radioGroup) =>
          h.div.children(
            h.div.attrs({ id: "plan-label", ...stylex.attrs(field.label) }).children("Plan"),
            RadioGroupRoot(h, radioGroup, { size })
              .attr("aria-labelledby", "plan-label")
              .children(
                plans.map((plan) =>
                  row(
                    h,
                    `plan-${plan.value}`,
                    RadioGroupRadio(h, radioGroup, plan).attr("id", `plan-${plan.value}`),
                    plan.label,
                  ),
                ),
              ),
          ),
      }),

      Switch(h, {
        props: { checked: model.notify, disabled, readOnly },
        onToggle: ({ checked }) => Message.ToggledNotify({ checked }),
        view: (parts) =>
          row(h, "notify", SwitchRoot(h, parts).attr("id", "notify"), "Notifications"),
      }),

      h.div.attrs(stylex.attrs(s.row)).children(
        Toggle(h, {
          size,
          props: { pressed: model.bold, disabled },
          onToggle: ({ pressed }) => Message.ToggledBold({ pressed }),
        }).children("Bold"),
        ToggleGroup(h, {
          key: "align",
          props: { value: model.align, items: alignments, disabled },
          onEmit: { Toggled: ({ value }) => Message.Aligned({ value }) },
          view: (toggleGroup) =>
            ToggleGroupRoot(h, toggleGroup, { size })
              .attr("aria-label", "Alignment")
              .children(
                alignments.map((item) =>
                  ToggleGroupItem(h, toggleGroup, item).children(item.label),
                ),
              ),
        }),
      ),

      Slider(h, {
        key: "volume",
        props: { value: model.volume, disabled },
        onEmit: {
          Moved: ({ value }) => Message.MovedVolume({ value: Number(value) }),
          Committed: () => undefined,
        },
        view: (slider) =>
          SliderRoot(h, slider, { size })
            .attr("aria-labelledby", "volume-label")
            .children(
              SliderLabel(h).attr("id", "volume-label").children("Volume"),
              SliderValue(h, slider).children(`${model.volume}%`),
              SliderContent(h, slider, [h.input.attr("aria-labelledby", "volume-label")]),
            ),
      }),

      Slider(h, {
        key: "price",
        props: { value: model.price, disabled },
        onEmit: {
          Moved: ({ value }) => Message.MovedPrice({ value: [value].flat() }),
          Committed: () => undefined,
        },
        view: (slider) =>
          SliderRoot(h, slider, { size }).children(
            SliderLabel(h).children("Price"),
            SliderValue(h, slider).children(`€${model.price[0]} to €${model.price[1]}`),
            SliderContent(h, slider, [
              h.input.attr("aria-label", "Lowest price"),
              h.input.attr("aria-label", "Highest price"),
            ]),
          ),
      }),
    );
  },
});
