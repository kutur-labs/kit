import type { Demo } from "../demo.ts";

import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Checkbox } from "@kutur-kit/effect-ui-stylex-theme/checkbox";
import {
  color,
  fontSize,
  lineHeight,
  space,
} from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

import { canvas, example, sections } from "../demo.ts";

const styles = stylex.create({
  // A row and the gap under it are 44px, so the boxes' targets under a finger do not overlap.
  list: { display: "grid", gap: space.xl },
  // The box centres itself on the label's first line, so the row aligns to the start.
  row: { display: "flex", alignItems: "flex-start", gap: space.sm },
  // A grid, so the label and description stack.
  text: { display: "grid", gap: "0.125rem" },
  description: { color: color.muted, fontSize: fontSize.sm, lineHeight: lineHeight.sm },
  // The drafts stand under the checkbox that ticks them all, a box and its gap further in.
  nested: { paddingInlineStart: `calc(1rem + ${space.sm})` },
});

const Draft = Schema.Literals(["Spring notes", "Second stanza", "Untitled"]);

type Draft = typeof Draft.Type;

const CheckboxDemoMessage = UiSchema.TaggedEnum({
  ToggledTerms: { checked: Schema.Boolean },
  ToggledDraft: { draft: Draft, checked: Schema.Boolean },
  ToggledEveryDraft: { checked: Schema.Boolean },
});

type CheckboxDemoMessage = typeof CheckboxDemoMessage.Type;

// A checkbox named by the label around it.
const labelled = (
  h: Html.H<CheckboxDemoMessage>,
  key: string,
  label: string,
  props: Readonly<{
    checked: boolean;
    indeterminate?: boolean;
    disabled?: boolean;
    readOnly?: boolean;
  }>,
  onToggle?: (checked: boolean) => CheckboxDemoMessage,
) =>
  h.label
    .key(key)
    .class(sx(styles.row))
    .children(
      Checkbox(h, {
        key,
        props,
        onEmit: { Toggled: ({ checked }) => onToggle?.(checked) },
        view: (checkbox) =>
          checkbox
            .root(h.button)
            .children(checkbox.indicator(h.span).children(Checkbox.mark(h, checkbox))),
      }),
      label,
    );

const CheckboxDemo = Html.component({
  name: "CheckboxDemo",
  model: Schema.Struct({ terms: Schema.Boolean, drafts: Schema.Array(Draft) }),
  message: CheckboxDemoMessage,
}).make({
  init: () => ({ terms: false, drafts: ["Spring notes"] }),
  update: {
    ToggledTerms: ($, { checked }) => $.evolve({ terms: checked }),
    ToggledDraft: ($, { draft, checked }) =>
      $.evolve({
        drafts: (drafts) =>
          Draft.literals.filter((name) => (name === draft ? checked : drafts.includes(name))),
      }),
    ToggledEveryDraft: ($, { checked }) => $.evolve({ drafts: checked ? Draft.literals : [] }),
  },
  view: (h, model) =>
    sections(h).children(
      canvas(h, "demo").children(
        h.div.class(sx(styles.row)).children(
          Checkbox(h, {
            key: "terms",
            props: { checked: model.terms },
            onEmit: { Toggled: ({ checked }) => CheckboxDemoMessage.ToggledTerms({ checked }) },
            view: (checkbox) =>
              checkbox
                .root(
                  h.button
                    .id("terms")
                    .attr("aria-labelledby", "terms-label")
                    .attr("aria-describedby", "terms-description"),
                )
                .children(checkbox.indicator(h.span).children(Checkbox.mark(h, checkbox))),
          }),
          h.div
            .class(sx(styles.text))
            .children(
              h.label.id("terms-label").attr("for", "terms").children("I accept the terms"),
              h.span
                .id("terms-description")
                .class(sx(styles.description))
                .children("You can read them again in your settings."),
            ),
        ),
      ),
      example(
        h,
        {
          heading: "Indeterminate",
          caption:
            "Neither ticked nor unticked: a dash stands for some of the drafts. A press ticks them all.",
          code: "Checkbox(h, { props: { checked, indeterminate: true }, onEmit, view })",
        },
        canvas(h, "indeterminate").children(
          h.div.class(sx(styles.list)).children(
            labelled(
              h,
              "every",
              "Every draft",
              {
                checked: model.drafts.length === Draft.literals.length,
                indeterminate:
                  model.drafts.length > 0 && model.drafts.length < Draft.literals.length,
              },
              (checked) => CheckboxDemoMessage.ToggledEveryDraft({ checked }),
            ),
            h.div
              .class(sx(styles.list, styles.nested))
              .children(
                Draft.literals.map((draft) =>
                  labelled(h, draft, draft, { checked: model.drafts.includes(draft) }, (checked) =>
                    CheckboxDemoMessage.ToggledDraft({ draft, checked }),
                  ),
                ),
              ),
          ),
        ),
      ),
      example(
        h,
        {
          heading: "Disabled and read-only",
          caption:
            "A disabled checkbox is dimmed and takes no press. A read-only one keeps its look and its place in the tab order.",
          code: "Checkbox(h, { props: { checked: true, disabled: true }, view })",
        },
        canvas(h, "states").children(
          h.div.class(sx(styles.list)).children(
            labelled(h, "disabled", "Keep a copy, set by your organisation", {
              checked: true,
              disabled: true,
            }),
            labelled(h, "read-only", "Share with reviewers, off for this plan", {
              checked: false,
              readOnly: true,
            }),
          ),
        ),
      ),
    ),
});

export const demo: Demo = {
  group: "Forms",
  summary: "Turns one option on or off.",
  page: (h) => CheckboxDemo(h, {}),
};
