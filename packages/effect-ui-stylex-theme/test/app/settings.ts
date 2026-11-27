// A page with the theme's Tabs, Switch and Button, which the browser tests mount and audit.
import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Button } from "@kutur-kit/effect-ui-stylex-theme/button";
import { Switch } from "@kutur-kit/effect-ui-stylex-theme/switch";
import { Tabs } from "@kutur-kit/effect-ui-stylex-theme/tabs";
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
    padding: space.lg,
    backgroundColor: color.surface,
    color: color.text,
    fontFamily: "system-ui, sans-serif",
    fontSize: fontSize.md,
    lineHeight: lineHeight.md,
  },
  // A row and the gap under it are 44px, so the switches' targets under a finger do not overlap.
  rows: { display: "grid", justifyItems: "start", gap: space.xl },
  // The track centres itself on the label's first line, so the row aligns to the start.
  setting: { display: "flex", alignItems: "flex-start", gap: space.sm },
  actions: { display: "flex", flexWrap: "wrap", gap: space.sm },
  text: { margin: 0 },
});

const Primary = Button.restyle(Button.primary);

const Quiet = Button.restyle(Button.quiet);

const SettingsMessage = UiSchema.TaggedEnum({
  SelectedTab: { value: Schema.String },
  ToggledNotify: { checked: Schema.Boolean },
  PressedSave: {},
});

export const Settings = Html.component({
  name: "Settings",
  props: Schema.Struct({
    orientation: Schema.Literals(["horizontal", "vertical"]),
    indicator: Schema.Boolean,
  }),
  model: Schema.Struct({ tab: Schema.String, notify: Schema.Boolean }),
  message: SettingsMessage,
}).make({
  init: () => ({ tab: "general", notify: false }),
  update: {
    SelectedTab: ($, { value }) => $.evolve({ tab: value }),
    ToggledNotify: ($, { checked }) => $.evolve({ notify: checked }),
    PressedSave: ($) => $.model,
  },
  view: (h, model) =>
    Tabs(h, {
      props: {
        value: model.tab,
        orientation: h.props.orientation,
        tabs: [{ value: "general" }, { value: "members" }, { value: "billing", disabled: true }],
      },
      onEmit: { Selected: ({ value }) => SettingsMessage.SelectedTab({ value }) },
      view: (tabs) =>
        h.main.class(sx(styles.page)).children(
          tabs.root(h.div).children(
            tabs
              .list(h.div.attr("aria-label", "Settings"))
              .children(
                tabs.tab({ element: h.button, value: "general" }).children("General"),
                tabs.tab({ element: h.button, value: "members" }).children("Members"),
                tabs.tab({ element: h.button, value: "billing" }).children("Billing"),
                h.props.indicator && tabs.indicator(h.span),
              ),
            tabs.panel({ element: h.div, value: "general" })?.children(
              h.div.class(sx(styles.rows)).children(
                h.label.class(sx(styles.setting)).children(
                  Switch(h, {
                    props: { checked: model.notify },
                    onToggle: ({ checked }) => SettingsMessage.ToggledNotify({ checked }),
                    view: (parts) => parts.root(h.button).children(parts.thumb(h.span)),
                  }),
                  "Email me about new members",
                ),
                h.label.class(sx(styles.setting)).children(
                  Switch(h, {
                    props: { checked: true, disabled: true },
                    view: (parts) => parts.root(h.button).children(parts.thumb(h.span)),
                  }),
                  "Two-factor sign-in, set by your organisation",
                ),
                h.div
                  .class(sx(styles.actions))
                  .children(
                    Primary(h, { onPress: SettingsMessage.PressedSave() }).children("Save"),
                    Button(h).children("Discard"),
                    Quiet(h).children("Help"),
                    Button(h, { props: { disabled: true } }).children("Archive"),
                  ),
              ),
            ),
            tabs
              .panel({ element: h.div, value: "members" })
              ?.children(h.p.class(sx(styles.text)).children("Nobody else is here yet.")),
            tabs
              .panel({ element: h.div, value: "billing" })
              ?.children(h.p.class(sx(styles.text)).children("Billing is off.")),
          ),
        ),
    }),
});
