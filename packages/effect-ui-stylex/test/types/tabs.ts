// The README's Tabs, as an app writes it: compiles only while `TabsStyle.styled` keeps `Tabs`'
// call shape and each part's own, options objects included.
import { UiSchema } from "@effect/ui";
import { Tabs } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { TabsStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  list: { display: "flex", gap: 4 },
  column: { flexDirection: "column" },
  tab: { paddingInline: 12, color: "gray" },
  active: { color: "black" },
  dimmed: { opacity: 0.5 },
  panel: { paddingBlock: 16, transitionProperty: "opacity" },
  hidden: { opacity: 0 },
  indicator: {
    position: "absolute",
    insetInlineStart: "var(--active-tab-left)",
    inlineSize: "var(--active-tab-width)",
    blockSize: 2,
    insetBlockEnd: 0,
  },
});

const Sections = TabsStyle.styled(Tabs, {
  list: (state) => [styles.list, state.orientation === "vertical" && styles.column],
  tab: (state) => [styles.tab, state.active && styles.active, state.disabled && styles.dimmed],
  panel: (state) => [styles.panel, state.transitionStatus !== null && styles.hidden],
  indicator: styles.indicator,
});

const SettingsMessage = UiSchema.TaggedEnum({ SelectedTab: { value: Schema.String } });

export const Settings = Html.component({
  name: "Settings",
  model: Schema.Struct({ tab: Schema.String }),
  message: SettingsMessage,
}).make({
  init: () => ({ tab: "overview" }),
  update: {
    SelectedTab: ($, { value }) => $.evolve({ tab: value }),
  },
  view: (h, model) =>
    Sections(h, {
      props: { value: model.tab, tabs: [{ value: "overview" }, { value: "account" }] },
      onEmit: { Selected: ({ value }) => SettingsMessage.SelectedTab({ value }) },
      view: (tabs) =>
        tabs.root(h.div).children(
          tabs.list(h.div).children(
            tabs.tab({ element: h.button, value: "overview" }).children("Overview"),
            // A link is a tab too, and the result still chains.
            tabs.tab({ element: h.a.attr("href", "#account"), value: "account" }).class("link"),
            tabs.indicator(h.span),
          ),
          tabs.panel({ element: h.div, value: "overview" })?.children("Workspace stats"),
          tabs.panel({ element: h.section, value: "account" })?.children(tabs.orientation),
        ),
    }),
});
