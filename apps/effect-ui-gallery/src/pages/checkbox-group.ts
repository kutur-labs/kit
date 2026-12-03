// The CheckboxGroup page: checkboxes that share one value, with a parent that ticks them all, a
// row of them and a disabled group.

import { Checkbox, CheckboxRoot } from "@kutur-kit/effect-ui-stylex/checkbox";
import { CheckboxGroup, CheckboxGroupRoot } from "@kutur-kit/effect-ui-stylex/checkbox-group";
import { choice } from "@kutur-kit/effect-ui-stylex/looks";
import { box, size, space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { captionOf, choiceRow, groupHeading } from "../choices.ts";
import { pageHeader, section, stack } from "../kit.ts";

const Group = Schema.Literals(["topics", "days", "locked"]);

type Group = typeof Group.Type;

type Option = Readonly<{ value: string; label: string; caption?: string }>;

const topics: ReadonlyArray<Option> = [
  { value: "releases", label: "Releases", caption: "A note when a version ships." },
  { value: "security", label: "Security advisories", caption: "Within a day of a fix." },
  { value: "offers", label: "Offers", caption: "A few times a year." },
];

const days: ReadonlyArray<Option> = [
  { value: "mon", label: "Monday" },
  { value: "wed", label: "Wednesday" },
  { value: "fri", label: "Friday" },
];

const s = stylex.create({
  column: {
    display: "grid",
    gap: space.gap,
    inlineSize: "100%",
    maxInlineSize: "22rem",
  },
  // The topics under the box that ticks them all: their boxes under its label.
  nested: { paddingInlineStart: `calc(${size.icon} + ${space.gap})`, lineHeight: box.line },
});

const CheckboxGroupPageMessage = UiSchema.TaggedEnum({
  Updated: { group: Group, value: Schema.Array(Schema.String) },
});

type Message = typeof CheckboxGroupPageMessage.Type;

/** CheckboxGroup's page. */
export const CheckboxGroupPage = Html.component({
  name: "CheckboxGroupPage",
  model: Schema.Struct({
    values: Schema.Struct({
      topics: Schema.Array(Schema.String),
      days: Schema.Array(Schema.String),
      locked: Schema.Array(Schema.String),
    }),
  }),
  message: CheckboxGroupPageMessage,
}).make({
  init: () => ({ values: { topics: ["security"], days: ["mon", "fri"], locked: ["security"] } }),

  update: {
    Updated: ($, { group, value }) =>
      $.evolve({ values: (values) => ({ ...values, [group]: value }) }),
  },

  view: (h, model) => {
    // A member of a group, named by the label beside it. Its id is unique on the page.
    const member = (group: Group, { value, label, caption }: Option) => {
      const id = `${group}-${value}`;

      return Checkbox(h, {
        key: id,
        props: { id, value },
        view: (checkbox) =>
          choiceRow(h, {
            id,
            mark:
              caption === undefined
                ? CheckboxRoot(h, checkbox)
                : CheckboxRoot(h, checkbox).attr("aria-describedby", captionOf(id)),
            label,
            caption,
          }),
      });
    };

    // A group named by the heading over it, with a parent box where `parent` names it.
    const group = (
      name: Group,
      heading: string,
      options: ReadonlyArray<Option>,
      look: Readonly<{ parent?: string; inline?: boolean; disabled?: boolean }> = {},
    ) =>
      CheckboxGroup(h, {
        key: name,
        props: {
          value: model.values[name],
          allValues: options.map(({ value }) => value),
          disabled: look.disabled,
        },
        onEmit: {
          Updated: ({ value }): Message => CheckboxGroupPageMessage.Updated({ group: name, value }),
        },
        view: (checkboxGroup) =>
          h.div.attrs(stylex.attrs(s.column)).children(
            groupHeading(h, `${name}-heading`, heading),
            CheckboxGroupRoot(h, checkboxGroup, {
              style: look.inline === true && choice.inline,
            })
              .attr("aria-labelledby", `${name}-heading`)
              .children(
                look.parent === undefined
                  ? options.map((option) => member(name, option))
                  : [
                      Checkbox(h, {
                        key: `${name}-all`,
                        props: { id: `${name}-all`, parent: true },
                        view: (checkbox) =>
                          choiceRow(h, {
                            id: `${name}-all`,
                            mark: CheckboxRoot(h, checkbox),
                            label: look.parent ?? "",
                          }),
                      }),
                      h.div
                        .attrs(stylex.attrs(choice.group, s.nested))
                        .children(options.map((option) => member(name, option))),
                    ],
              ),
          ),
      });

    return stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui-stylex/checkbox-group",
        title: "CheckboxGroup",
        lead: "effect/ui/kit's CheckboxGroup, drawn: checkboxes that share one list of values, one under the other at the pitch of a list's items, under a heading that starts where their boxes do.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "A group with a parent",
          caption:
            "The first box stands for the rest: a dash while some are ticked, a tick once all are, and a press ticks or unticks them all.",
          code: "CheckboxGroupRoot(h, group).children(Checkbox(h, { props: { parent: true }, view }), …)",
        },
        group("topics", "Email me about", topics, { parent: "Everything" }),
      ),

      section(
        h,
        {
          id: "inline",
          heading: "In a row",
          caption:
            "choice.inline lays the rows side by side. Each keeps its caps, so the labels stand a cap and a cap apart.",
          code: "CheckboxGroupRoot(h, group, { style: choice.inline })",
        },
        group("days", "Backups run on", days, { inline: true }),
      ),

      section(
        h,
        {
          id: "disabled",
          heading: "Disabled",
          caption:
            "A disabled group disables every box in it. The heading and labels stay as they are, so what the group is for still reads.",
          code: "CheckboxGroup(h, { props: { value, disabled: true }, view })",
        },
        group(
          "locked",
          "Set by your organisation",
          topics.map(({ value, label }) => ({ value, label })),
          { disabled: true },
        ),
      ),
    );
  },
});
