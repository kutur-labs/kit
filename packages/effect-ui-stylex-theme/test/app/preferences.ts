// A page with the theme's Checkbox, CheckboxGroup and RadioGroup, each in a Field, which the
// browser tests mount and audit.
import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Checkbox } from "@kutur-kit/effect-ui-stylex-theme/checkbox";
import { CheckboxGroup } from "@kutur-kit/effect-ui-stylex-theme/checkbox-group";
import { Field } from "@kutur-kit/effect-ui-stylex-theme/field";
import { RadioGroup } from "@kutur-kit/effect-ui-stylex-theme/radio-group";
import {
  color,
  fontSize,
  lineHeight,
  space,
} from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  page: {
    display: "grid",
    gap: space.xl,
    padding: space.lg,
    backgroundColor: color.surface,
    color: color.text,
    fontFamily: "system-ui, sans-serif",
    fontSize: fontSize.md,
    lineHeight: lineHeight.md,
  },
  // A mark and its label. The mark centres itself on the label's first line, so the row aligns to
  // the start.
  choice: { display: "flex", alignItems: "flex-start", gap: space.sm },
});

const topics = [
  { value: "releases", label: "Releases" },
  { value: "security", label: "Security advisories" },
  { value: "offers", label: "Offers" },
];

const plans = [
  { value: "free", label: "Free" },
  { value: "team", label: "Team" },
  { value: "enterprise", label: "Enterprise, by invoice", disabled: true },
];

const PreferencesMessage = UiSchema.TaggedEnum({
  ToggledTerms: { checked: Schema.Boolean },
  UpdatedTopics: { value: Schema.Array(Schema.String) },
  PickedPlan: { value: Schema.String },
});

export const Preferences = Html.component({
  name: "Preferences",
  props: Schema.Struct({
    disabled: Schema.Boolean,
    readOnly: Schema.Boolean,
    // The terms and the plan are invalid until one is given.
    validated: Schema.Boolean,
    // Draws every radio's indicator, as a view does that hides it with a style.
    keepMounted: Schema.Boolean,
  }),
  model: Schema.Struct({
    terms: Schema.Boolean,
    topics: Schema.Array(Schema.String),
    plan: Schema.NullOr(Schema.String),
  }),
  message: PreferencesMessage,
}).make({
  init: () => ({ terms: false, topics: ["security"], plan: null }),
  update: {
    ToggledTerms: ($, { checked }) => $.evolve({ terms: checked }),
    UpdatedTopics: ($, { value }) => $.evolve({ topics: value }),
    PickedPlan: ($, { value }) => $.evolve({ plan: value }),
  },
  view: (h, model) =>
    h.main.class(sx(styles.page)).children(
      Field(h, {
        key: "terms",
        props: { disabled: h.props.disabled, invalid: h.props.validated && !model.terms },
        view: (field) =>
          Checkbox(h, {
            props: {
              checked: model.terms,
              disabled: field.disabled,
              readOnly: h.props.readOnly,
              name: "terms",
            },
            onEmit: { Toggled: ({ checked }) => PreferencesMessage.ToggledTerms({ checked }) },
            view: (checkbox) =>
              field
                .root(h.div)
                .children(
                  h.div
                    .class(sx(styles.choice))
                    .children(
                      checkbox
                        .root(field.control(h.button))
                        .children(checkbox.indicator(h.span).children(Checkbox.mark(h, checkbox))),
                      field.label(h.label).children("I accept the terms"),
                    ),
                  field.error(h.div)?.children("Accept the terms to go on."),
                ),
          }),
      }),
      Field(h, {
        key: "topics",
        props: { disabled: h.props.disabled },
        view: (field) =>
          CheckboxGroup(h, {
            props: {
              value: model.topics,
              allValues: topics.map(({ value }) => value),
              disabled: field.disabled,
              name: "topics",
            },
            onEmit: { Updated: ({ value }) => PreferencesMessage.UpdatedTopics({ value }) },
            view: (checkboxGroup) =>
              field.root(h.div).children(
                field.legend(h.div).children("Email me about"),
                checkboxGroup.root(field.group(h.div)).children(
                  h.label.class(sx(styles.choice)).children(
                    Checkbox(h, {
                      key: "all",
                      props: { parent: true },
                      view: (checkbox) =>
                        checkbox
                          .root(field.member(h.button))
                          .children(
                            checkbox.indicator(h.span).children(Checkbox.mark(h, checkbox)),
                          ),
                    }),
                    "Everything",
                  ),
                  topics.map(({ value, label }) =>
                    h.label.class(sx(styles.choice)).children(
                      Checkbox(h, {
                        key: value,
                        props: { value },
                        view: (checkbox) =>
                          checkbox
                            .root(field.member(h.button))
                            .children(
                              checkbox.indicator(h.span).children(Checkbox.mark(h, checkbox)),
                            ),
                      }),
                      label,
                    ),
                  ),
                ),
              ),
          }),
      }),
      Field(h, {
        key: "plan",
        props: { disabled: h.props.disabled, invalid: h.props.validated && model.plan === null },
        view: (field) =>
          RadioGroup(h, {
            props: {
              value: model.plan,
              items: plans,
              disabled: field.disabled,
              readOnly: h.props.readOnly,
              invalid: field.invalid,
              name: "plan",
            },
            onEmit: { Picked: ({ value }) => PreferencesMessage.PickedPlan({ value }) },
            view: (radioGroup) =>
              field.root(h.div).children(
                field.legend(h.div).children("Plan"),
                radioGroup.root(field.group(h.div)).children(
                  plans.map(({ value, label }) =>
                    h.label.class(sx(styles.choice)).children(
                      radioGroup.radio({ element: field.member(h.button), value }).children(
                        radioGroup.indicator({
                          element: h.span,
                          value,
                          keepMounted: h.props.keepMounted,
                        }),
                      ),
                      label,
                    ),
                  ),
                ),
                field.error(h.div)?.children("Pick a plan."),
              ),
          }),
      }),
    ),
});
