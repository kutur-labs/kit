import type { Demo } from "../demo.ts";

import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { RadioGroup } from "@kutur-kit/effect-ui-stylex-theme/radio-group";
import {
  color,
  fontSize,
  fontWeight,
  lineHeight,
  space,
} from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

import { canvas, example, sections } from "../demo.ts";

const styles = stylex.create({
  // A group under the text that names it.
  group: { display: "grid", gap: space.sm },
  legend: { fontSize: fontSize.sm, fontWeight: fontWeight.medium, lineHeight: lineHeight.sm },
  // The ring centres itself on the label's first line, so the row aligns to the start.
  row: { display: "flex", alignItems: "flex-start", gap: space.sm },
  // A grid, so the label and description stack.
  text: { display: "grid", gap: "0.125rem" },
  description: { color: color.muted, fontSize: fontSize.sm, lineHeight: lineHeight.sm },
  // The radios beside each other, 44px between two rows once they wrap.
  inRow: { flexDirection: "row", flexWrap: "wrap", gap: space.xl },
  // Two groups beside each other, each as tall as its own radios, and under each other on a
  // narrow page.
  groups: { display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: "2.5rem" },
});

const Choice = Schema.Literals(["plan", "paper", "billing"]);

type Choice = typeof Choice.Type;

const plans = [
  { value: "Free", description: "One project, public only." },
  { value: "Pro", description: "Unlimited projects and drafts." },
  { value: "Team", description: "Shared drafts for a whole team." },
];

const papers = ["A4", "A5", "Letter"];

// Invoices are for another plan, so that radio is disabled: the arrow keys skip it.
const billing = [
  { value: "Monthly" },
  { value: "Yearly" },
  { value: "By invoice", disabled: true },
];

const seats = ["One seat", "Five seats"];

const RadioGroupDemoMessage = UiSchema.TaggedEnum({
  Picked: { choice: Choice, value: Schema.String },
});

type RadioGroupDemoMessage = typeof RadioGroupDemoMessage.Type;

// The theme's RadioGroup with a layer over it, made once: its radios in a row.
const InRow = RadioGroup.restyle({ root: styles.inRow });

type Group = Readonly<{
  /** The prefix of the group's ids, unique on the page. */
  name: string;
  legend: string;
  items: ReadonlyArray<Readonly<{ value: string; disabled?: boolean }>>;
  value: string;
  readOnly?: boolean;
}>;

// A group named by the text over it, each radio by the label around it. `Styled` is the theme's
// RadioGroup or a restyled one.
const choices = (
  h: Html.H<RadioGroupDemoMessage>,
  Styled: typeof InRow,
  { name, legend, items, value, readOnly = false }: Group,
  onPick: (value: string) => RadioGroupDemoMessage | undefined,
) =>
  Styled(h, {
    key: name,
    props: { value, items, readOnly },
    onEmit: { Picked: ({ value }) => onPick(value) },
    view: (radioGroup) =>
      h.div.class(sx(styles.group)).children(
        h.span.id(`${name}-legend`).class(sx(styles.legend)).children(legend),
        radioGroup.root(h.div.attr("aria-labelledby", `${name}-legend`)).children(
          items.map(({ value }) =>
            h.label
              .key(value)
              .class(sx(styles.row))
              .children(
                radioGroup
                  .radio({ element: h.button, value })
                  .children(radioGroup.indicator({ element: h.span, value })),
                value,
              ),
          ),
        ),
      ),
  });

const RadioGroupDemo = Html.component({
  name: "RadioGroupDemo",
  model: Schema.Struct({ plan: Schema.String, paper: Schema.String, billing: Schema.String }),
  message: RadioGroupDemoMessage,
}).make({
  init: () => ({ plan: "Free", paper: "A4", billing: "Monthly" }),
  update: {
    Picked: ($, { choice, value }) => $.evolve({ [choice]: value }),
  },
  view: (h, model) =>
    sections(h).children(
      canvas(h, "demo").children(
        RadioGroup(h, {
          key: "plan",
          props: { value: model.plan, items: plans.map(({ value }) => ({ value })) },
          onEmit: {
            Picked: ({ value }) => RadioGroupDemoMessage.Picked({ choice: "plan", value }),
          },
          view: (radioGroup) =>
            h.div.class(sx(styles.group)).children(
              h.span.id("plan-legend").class(sx(styles.legend)).children("Plan"),
              radioGroup.root(h.div.attr("aria-labelledby", "plan-legend")).children(
                plans.map(({ value, description }) =>
                  h.div
                    .key(value)
                    .class(sx(styles.row))
                    .children(
                      radioGroup
                        .radio({
                          element: h.button
                            .id(`plan-${value}`)
                            .attr("aria-labelledby", `plan-${value}-label`)
                            .attr("aria-describedby", `plan-${value}-description`),
                          value,
                        })
                        .children(radioGroup.indicator({ element: h.span, value })),
                      h.div
                        .class(sx(styles.text))
                        .children(
                          h.label
                            .id(`plan-${value}-label`)
                            .attr("for", `plan-${value}`)
                            .children(value),
                          h.span
                            .id(`plan-${value}-description`)
                            .class(sx(styles.description))
                            .children(description),
                        ),
                    ),
                ),
              ),
            ),
        }),
      ),
      example(
        h,
        {
          heading: "In a row",
          caption:
            "A layer on the root lays the radios out beside each other. Every arrow key still moves between them.",
          code: "RadioGroup.restyle({ root: styles.inRow })",
        },
        canvas(h, "row").children(
          choices(
            h,
            InRow,
            {
              name: "paper",
              legend: "Paper",
              items: papers.map((value) => ({ value })),
              value: model.paper,
            },
            (value) => RadioGroupDemoMessage.Picked({ choice: "paper", value }),
          ),
        ),
      ),
      example(
        h,
        {
          heading: "Disabled and read-only",
          caption:
            "A disabled radio is dimmed, and the arrow keys skip it. A read-only group keeps its look and takes focus, and no key or press changes it.",
          code: "RadioGroup(h, { props: { value, items, readOnly: true }, view })",
        },
        canvas(h, "states").children(
          h.div.class(sx(styles.groups)).children(
            choices(
              h,
              RadioGroup,
              { name: "billing", legend: "Billing", items: billing, value: model.billing },
              (value) => RadioGroupDemoMessage.Picked({ choice: "billing", value }),
            ),
            choices(
              h,
              RadioGroup,
              {
                name: "seats",
                legend: "Seats, set by your plan",
                items: seats.map((value) => ({ value })),
                value: "One seat",
                readOnly: true,
              },
              () => undefined,
            ),
          ),
        ),
      ),
    ),
});

export const demo: Demo = {
  group: "Forms",
  summary: "Picks one of a few options, all in view.",
  page: (h) => RadioGroupDemo(h, {}),
};
