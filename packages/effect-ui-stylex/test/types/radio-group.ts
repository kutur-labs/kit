// A RadioGroup as an app writes it: compiles only while `RadioGroupStyle.styled` keeps
// `RadioGroup`'s call shape and each part's own, options objects included.
import { UiSchema } from "@effect/ui";
import { RadioGroup } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { RadioGroupStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  group: { display: "grid", gap: 8 },
  radio: {
    inlineSize: 20,
    blockSize: 20,
    borderRadius: "50%",
    borderColor: { default: "gray", ":focus-visible": "royalblue" },
  },
  picked: { borderColor: "royalblue" },
  dimmed: { opacity: 0.5 },
  dot: { backgroundColor: "royalblue", transitionProperty: "scale" },
  small: { scale: "0" },
});

const Options = RadioGroupStyle.styled(RadioGroup, {
  root: (state) => [styles.group, state.disabled && styles.dimmed],
  radio: (state) => [styles.radio, state.checked && styles.picked, state.disabled && styles.dimmed],
  indicator: (state) => [styles.dot, state.transitionStatus !== null && styles.small],
});

const storage = [{ value: "ssd" }, { value: "hdd", disabled: true }];

// Two cases, so a wrapper that inferred Msg from one onEmit alone would reject the other's `h`.
const PickerMessage = UiSchema.TaggedEnum({
  PickedStorage: { value: Schema.String },
  PickedBackup: { value: Schema.String },
});

export const Picker = Html.component({
  name: "Picker",
  model: Schema.Struct({ storage: Schema.NullOr(Schema.String), backup: Schema.String }),
  message: PickerMessage,
}).make({
  init: () => ({ storage: null, backup: "ssd" }),
  update: {
    PickedStorage: ($, { value }) => $.evolve({ storage: value }),
    PickedBackup: ($, { value }) => $.evolve({ backup: value }),
  },
  view: (h, model) =>
    h.form(
      Options(h, {
        key: "storage",
        props: { value: model.storage, items: storage, name: "storage" },
        onEmit: { Picked: ({ value }) => PickerMessage.PickedStorage({ value }) },
        view: (radioGroup) =>
          radioGroup.root(h.div.attr("aria-label", "Storage")).children(
            storage.map(({ value }) =>
              h.label(
                radioGroup
                  .radio({ element: h.button, value })
                  // The optional part stays optional.
                  .children(radioGroup.indicator({ element: h.span, value })?.children("•")),
                value,
              ),
            ),
          ),
      }),
      Options(h, {
        key: "backup",
        props: { value: model.backup, items: storage, required: true },
        onEmit: { Picked: ({ value }) => PickerMessage.PickedBackup({ value }) },
        view: (radioGroup) =>
          radioGroup.root(h.div.attr("aria-label", "Backup")).children(
            // The result still chains, and the parts' plain values stay.
            radioGroup.radio({ element: h.button, value: "ssd" }).class("first").children("SSD"),
            radioGroup
              .radio({ element: h.button, value: "hdd" })
              .children(
                radioGroup.indicator({ element: h.span, value: "hdd", keepMounted: true }),
                radioGroup.value ?? "None",
              ),
          ),
      }),
    ),
});
