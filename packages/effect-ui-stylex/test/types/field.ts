// A Field as an app writes it: compiles only while `FieldStyle.styled` keeps `Field`'s call shape
// and each part's own, with a control that is another styled component's part too.
import { UiSchema } from "@effect/ui";
import { Checkbox, Field } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { CheckboxStyle, FieldStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  field: { display: "grid", gap: 4 },
  label: { fontWeight: 600 },
  dimmed: { opacity: 0.5 },
  input: { minBlockSize: 44, borderColor: { default: "gray", ":focus-visible": "royalblue" } },
  wrong: { borderColor: "crimson" },
  hint: { color: "gray" },
  error: { color: "crimson" },
  box: { inlineSize: 20, blockSize: 20 },
  ticked: { backgroundColor: "royalblue" },
});

const Labelled = FieldStyle.styled(Field, {
  root: styles.field,
  label: (state) => [styles.label, state.disabled && styles.dimmed],
  control: (state) => [styles.input, state.invalid && state.touched && styles.wrong],
  member: (state) => state.invalid && styles.wrong,
  description: styles.hint,
  error: styles.error,
});

const Tick = CheckboxStyle.styled(Checkbox, {
  root: (state) => [styles.box, state.checked && styles.ticked],
});

// Two cases, so a wrapper that inferred Msg from one handler alone would reject the other's `h`.
const ProfileMessage = UiSchema.TaggedEnum({
  UpdatedName: { value: Schema.String },
  ToggledTerms: { checked: Schema.Boolean },
});

export const Profile = Html.component({
  name: "Profile",
  model: Schema.Struct({ name: Schema.String, terms: Schema.Boolean }),
  message: ProfileMessage,
}).make({
  init: () => ({ name: "", terms: false }),
  update: {
    UpdatedName: ($, { value }) => $.evolve({ name: value }),
    ToggledTerms: ($, { checked }) => $.evolve({ terms: checked }),
  },
  view: (h, model) =>
    h.form(
      Labelled(h, {
        key: "name",
        props: { invalid: model.name === "", filled: model.name !== "", described: true },
        view: (field) =>
          field.root(h.div).children(
            field.label(h.label).children("Name"),
            // The result still chains, and takes the app's own handlers.
            field
              .control(h.input)
              .attr("name", "name")
              .on("input", ({ value }) => ProfileMessage.UpdatedName({ value })),
            field.description(h.p).children("Visible on your profile"),
            // The optional part stays optional.
            field.error(h.div)?.children("Enter your name"),
          ),
      }),
      Labelled(h, {
        key: "terms",
        props: { invalid: !model.terms },
        view: (field) =>
          Tick(h, {
            props: { checked: model.terms, disabled: field.disabled },
            onEmit: { Toggled: ({ checked }) => ProfileMessage.ToggledTerms({ checked }) },
            view: (checkbox) =>
              field.root(field.focusWithin(h.div)).children(
                // One element with both parts, either way round.
                checkbox.root(field.control(h.button)),
                field.group(h.div).children(field.member(checkbox.root(h.button))),
                field.legend(h.span).children(field.touched ? "Seen" : "Terms"),
              ),
          }),
      }),
    ),
});
