import type { Demo } from "../demo.ts";

import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Switch } from "@kutur-kit/effect-ui-stylex-theme/switch";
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
  // A row and the gap under it are 44px, so the switches' targets under a finger do not overlap.
  list: { display: "grid", gap: space.xl },
  // The track centres itself on the label's first line, so the row aligns to the start.
  row: { display: "flex", alignItems: "flex-start", gap: space.md },
  // A grid, so the label and description stack.
  text: { display: "grid", gap: "0.125rem" },
  description: { color: color.muted, fontSize: fontSize.sm, lineHeight: lineHeight.sm },
});

const Setting = Schema.Literals(["notifications", "cleanup"]);

type Setting = typeof Setting.Type;

const labels = {
  notifications: {
    label: "Notifications",
    description: "Email me when someone replies.",
  },
  cleanup: {
    label: "Delete old drafts",
    description: "Drafts untouched for 30 days are deleted for good.",
  },
} satisfies Record<Setting, Readonly<{ label: string; description: string }>>;

const SwitchDemoMessage = UiSchema.TaggedEnum({
  ToggledSetting: { setting: Setting, checked: Schema.Boolean },
});

type SwitchDemoMessage = typeof SwitchDemoMessage.Type;

// A switch named by the label beside it and described by the line under that.
const setting = (
  h: Html.H<SwitchDemoMessage>,
  name: Setting,
  props: Readonly<{ checked: boolean; disabled?: boolean; readOnly?: boolean }>,
) =>
  h.div
    .key(name)
    .class(sx(styles.row))
    .children(
      Switch(h, {
        props,
        onToggle: ({ checked }) => SwitchDemoMessage.ToggledSetting({ setting: name, checked }),
        view: (parts) =>
          parts
            .root(
              h.button
                .id(name)
                .attr("aria-labelledby", `${name}-label`)
                .attr("aria-describedby", `${name}-description`),
            )
            .children(parts.thumb(h.span)),
      }),
      h.div
        .class(sx(styles.text))
        .children(
          h.label.id(`${name}-label`).attr("for", name).children(labels[name].label),
          h.span
            .id(`${name}-description`)
            .class(sx(styles.description))
            .children(labels[name].description),
        ),
    );

const SwitchDemo = Html.component({
  name: "SwitchDemo",
  model: Schema.Struct({ notifications: Schema.Boolean, cleanup: Schema.Boolean }),
  message: SwitchDemoMessage,
}).make({
  init: () => ({ notifications: true, cleanup: false }),
  update: {
    ToggledSetting: ($, { setting, checked }) => $.evolve({ [setting]: checked }),
  },
  view: (h, model) =>
    sections(h).children(
      canvas(h, "demo").children(
        h.div
          .class(sx(styles.list))
          .children(Setting.literals.map((name) => setting(h, name, { checked: model[name] }))),
      ),
      example(
        h,
        {
          heading: "Disabled and read-only",
          caption:
            "A disabled switch is dimmed and takes no press. A read-only one keeps its look and its place in the tab order.",
          code: "Switch(h, { props: { checked: true, disabled: true }, view })",
        },
        canvas(h, "states").children(
          h.div.class(sx(styles.list)).children(
            h.label.class(sx(styles.row)).children(
              Switch(h, {
                props: { checked: true, disabled: true },
                view: (parts) => parts.root(h.button).children(parts.thumb(h.span)),
              }),
              "Two-factor sign-in, set by your organisation",
            ),
            h.label.class(sx(styles.row)).children(
              Switch(h, {
                props: { checked: false, readOnly: true },
                view: (parts) => parts.root(h.button).children(parts.thumb(h.span)),
              }),
              "Beta features, off for this plan",
            ),
          ),
        ),
      ),
    ),
});

export const demo: Demo = {
  group: "Forms",
  summary: "Turns a setting on or off at once.",
  page: (h) => SwitchDemo(h, {}),
};
