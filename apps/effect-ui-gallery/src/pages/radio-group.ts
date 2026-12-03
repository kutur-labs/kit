// The RadioGroup page: one of a few options, all in view, in a column or a row, with its disabled,
// read-only and invalid states.
import type { RadioGroupItem } from "@kutur-kit/effect-ui-stylex/radio-group";

import { choice } from "@kutur-kit/effect-ui-stylex/looks";
import {
  RadioGroup,
  RadioGroupRadio,
  RadioGroupRoot,
} from "@kutur-kit/effect-ui-stylex/radio-group";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { captionOf, choiceRow, groupHeading } from "../choices.ts";
import { pageHeader, section, stack } from "../kit.ts";

const Group = Schema.Literals(["plan", "paper", "billing", "seats", "region"]);

type Group = typeof Group.Type;

type Option = RadioGroupItem & Readonly<{ label: string; caption?: string }>;

const plans: ReadonlyArray<Option> = [
  { value: "Free", label: "Free", caption: "One project, public only." },
  { value: "Pro", label: "Pro", caption: "Unlimited projects and drafts." },
  { value: "Team", label: "Team", caption: "Shared drafts for a whole team." },
];

const papers: ReadonlyArray<Option> = ["A4", "A5", "Letter"].map((value) => ({
  value,
  label: value,
}));

// Invoices are for another plan, so that radio is disabled: the arrow keys skip it.
const billing: ReadonlyArray<Option> = [
  { value: "Monthly", label: "Monthly" },
  { value: "Yearly", label: "Yearly" },
  { value: "By invoice", label: "By invoice", disabled: true },
];

const seats: ReadonlyArray<Option> = ["One seat", "Five seats"].map((value) => ({
  value,
  label: value,
}));

const regions: ReadonlyArray<Option> = ["Europe", "Americas"].map((value) => ({
  value,
  label: value,
}));

const s = stylex.create({
  column: { display: "grid", gap: space.gap, inlineSize: "100%", maxInlineSize: "22rem" },
  // Groups side by side, each as tall as its own radios, and under each other on a narrow page.
  groups: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "flex-start",
    gap: space.x8,
    inlineSize: "100%",
    maxInlineSize: "40rem",
  },
  group: { display: "grid", gap: space.gap, flexGrow: 1, flexBasis: "12rem" },
});

const RadioGroupPageMessage = UiSchema.TaggedEnum({
  Picked: { group: Group, value: Schema.String },
});

type Message = typeof RadioGroupPageMessage.Type;

/** RadioGroup's page. */
export const RadioGroupPage = Html.component({
  name: "RadioGroupPage",
  model: Schema.Struct({ values: Schema.Record(Schema.String, Schema.NullOr(Schema.String)) }),
  message: RadioGroupPageMessage,
}).make({
  init: () => ({
    values: { plan: "Free", paper: "A4", billing: "Monthly", seats: "One seat", region: null },
  }),

  update: {
    Picked: ($, { group, value }) =>
      $.evolve({ values: (values) => ({ ...values, [group]: value }) }),
  },

  view: (h, model) => {
    // A group named by the heading over it, each radio by the label beside it.
    const group = (
      name: Group,
      heading: string,
      options: ReadonlyArray<Option>,
      look: Readonly<{ inline?: boolean; readOnly?: boolean; invalid?: boolean }> = {},
    ) =>
      RadioGroup(h, {
        key: name,
        props: {
          value: model.values[name] ?? null,
          items: options.map(({ value, disabled, readOnly }) => ({ value, disabled, readOnly })),
          readOnly: look.readOnly,
          invalid: look.invalid,
          name,
        },
        onEmit: {
          Picked: ({ value }): Message | undefined =>
            look.readOnly === true
              ? undefined
              : RadioGroupPageMessage.Picked({ group: name, value }),
        },
        view: (radioGroup) =>
          h.div.attrs(stylex.attrs(s.group)).children(
            groupHeading(h, `${name}-heading`, heading),
            RadioGroupRoot(h, radioGroup, { style: look.inline === true && choice.inline })
              .attr("aria-labelledby", `${name}-heading`)
              .children(
                options.map((option) => {
                  const id = `${name}-${option.value.replaceAll(" ", "-")}`;
                  const radio = RadioGroupRadio(h, radioGroup, option).attr("id", id);

                  return choiceRow(h, {
                    id,
                    mark:
                      option.caption === undefined
                        ? radio
                        : radio.attr("aria-describedby", captionOf(id)),
                    label: option.label,
                    caption: option.caption,
                  });
                }),
              ),
          ),
      });

    return stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui-stylex/radio-group",
        title: "RadioGroup",
        lead: "effect/ui/kit's RadioGroup, drawn: rings the size of the line, filled with the accent around a dot once picked, at the pitch of a list's items under a heading that starts where they do.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "A group",
          caption:
            "One radio is picked at a time, with a click on it or on its label, or with the arrow keys, which move and pick. The dot grows in and fades out.",
          code: "RadioGroupRoot(h, radioGroup).children(items.map((item) => RadioGroupRadio(h, radioGroup, item)))",
        },
        h.div.attrs(stylex.attrs(s.column)).children(group("plan", "Plan", plans)),
      ),

      section(
        h,
        {
          id: "row",
          heading: "In a row",
          caption:
            "choice.inline lays the radios side by side. Every arrow key still moves between them, and wraps around the ends.",
          code: "RadioGroupRoot(h, radioGroup, { style: choice.inline })",
        },
        h.div
          .attrs(stylex.attrs(s.column))
          .children(group("paper", "Paper", papers, { inline: true })),
      ),

      section(
        h,
        {
          id: "states",
          heading: "Disabled, read-only and invalid",
          caption:
            "A disabled radio is dimmed, and the arrow keys skip it. A read-only group keeps its look and takes focus, and no key or press changes it. An invalid one takes the danger color on its edges and its focus ring.",
          code: "RadioGroup(h, { props: { value, items, readOnly: true }, view })",
        },
        h.div.attrs(stylex.attrs(s.groups)).children(
          group("billing", "Billing", billing),
          group("seats", "Seats, set by your plan", seats, { readOnly: true }),
          group("region", "Region, required", regions, {
            invalid: model.values["region"] === null,
          }),
        ),
      ),
    );
  },
});
