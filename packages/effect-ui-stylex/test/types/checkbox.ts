// A Checkbox as an app writes it: compiles only while `CheckboxStyle.styled` keeps `Checkbox`'s
// call shape and each part's own.
import { UiSchema } from "@effect/ui";
import { Checkbox } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { CheckboxStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  box: {
    inlineSize: 20,
    blockSize: 20,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: { default: "gray", ":focus-visible": "royalblue" },
  },
  ticked: { backgroundColor: "royalblue", borderColor: "royalblue" },
  dimmed: { opacity: 0.5 },
  tick: { color: "white" },
  unticked: { visibility: "hidden" },
});

const Tick = CheckboxStyle.styled(Checkbox, {
  root: (state) => [
    styles.box,
    (state.checked || state.indeterminate) && styles.ticked,
    state.disabled && styles.dimmed,
    state.parent && styles.dimmed,
  ],
  indicator: (state) => [styles.tick, !state.checked && !state.indeterminate && styles.unticked],
});

// Two cases, so a wrapper that inferred Msg from one onEmit alone would reject the other's `h`.
const SignupMessage = UiSchema.TaggedEnum({
  ToggledTerms: { checked: Schema.Boolean },
  ToggledNews: { checked: Schema.Boolean },
});

export const Signup = Html.component({
  name: "Signup",
  model: Schema.Struct({ terms: Schema.Boolean, news: Schema.Boolean }),
  message: SignupMessage,
}).make({
  init: () => ({ terms: false, news: true }),
  update: {
    ToggledTerms: ($, { checked }) => $.evolve({ terms: checked }),
    ToggledNews: ($, { checked }) => $.evolve({ news: checked }),
  },
  view: (h, model) =>
    h.form(
      Tick(h, {
        key: "terms",
        props: { checked: model.terms, name: "terms", required: true },
        onEmit: { Toggled: ({ checked }) => SignupMessage.ToggledTerms({ checked }) },
        view: (checkbox) =>
          h.label(
            checkbox.root(h.button).children(checkbox.indicator(h.span).children("✓")),
            "I accept the terms",
          ),
      }),
      Tick(h, {
        key: "news",
        props: { checked: model.news },
        onEmit: { Toggled: ({ checked }) => SignupMessage.ToggledNews({ checked }) },
        view: (checkbox) =>
          // The result still chains, and the parts' plain values stay.
          checkbox
            .root(h.button)
            .attr("aria-label", "Send me news")
            .children(checkbox.checked ? checkbox.indicator(h.span) : undefined),
      }),
    ),
});
