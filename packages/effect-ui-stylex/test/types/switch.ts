// The README's Switch, as an app writes it: compiles only while `SwitchStyle.styled` keeps
// `Switch`'s call shape.
import { UiSchema } from "@effect/ui";
import { Switch } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { SwitchStyle, sx } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  setting: { display: "flex", alignItems: "center", gap: 8 },
  track: { inlineSize: 40, blockSize: 24, borderRadius: 12, backgroundColor: "gray" },
  on: { backgroundColor: "green" },
  thumb: { display: "block", inlineSize: 20, blockSize: 20, translate: "2px 0" },
  slid: { translate: "18px 0" },
  dimmed: { opacity: 0.5 },
});

const Notify = SwitchStyle.styled(Switch, {
  root: (state) => [styles.track, state.checked && styles.on, state.disabled && styles.dimmed],
  thumb: (state) => [styles.thumb, state.checked && styles.slid],
});

// What `Switch` is assignable to, the styled one is too.
export const sameCall: typeof Switch = Notify;

const SettingsMessage = UiSchema.TaggedEnum({ ToggledNotify: { checked: Schema.Boolean } });

export const Settings = Html.component({
  name: "Settings",
  model: Schema.Struct({ notify: Schema.Boolean }),
  message: SettingsMessage,
}).make({
  init: () => ({ notify: false }),
  update: {
    ToggledNotify: ($, { checked }) => $.evolve({ notify: checked }),
  },
  view: (h, model) =>
    Notify(h, {
      props: { checked: model.notify, name: "notify" },
      onToggle: ({ checked }) => SettingsMessage.ToggledNotify({ checked }),
      view: (parts) =>
        h.label
          .class(sx(styles.setting))
          .children(
            parts.root(h.button).children(parts.thumb(h.span)),
            parts.checked ? "On" : "Off",
          ),
    }),
});
