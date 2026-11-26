// A Select as an app writes it: compiles only while `SelectStyle.styled` keeps `Select`'s call
// shape and each part's own.
import { UiSchema } from "@effect/ui";
import { Select } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Story } from "@effect/ui/testing";
import { SelectStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  trigger: { paddingInline: 12 },
  muted: { opacity: 0.6 },
  turned: { rotate: "180deg" },
  // The gaps the popup keeps to the viewport's edges while it lies over the trigger.
  positioner: { marginBlock: 8, minBlockSize: 120 },
  popup: {
    position: "relative",
    minInlineSize: "var(--anchor-width)",
    transformOrigin: "var(--transform-origin)",
    transitionProperty: "opacity",
    transitionDuration: "150ms",
  },
  // Next to the trigger, the popup scrolls by its own styles.
  scrolls: { maxBlockSize: "var(--available-height)", overflowY: "auto" },
  faded: { opacity: 0 },
  item: { paddingInline: 12 },
  highlighted: { backgroundColor: "Highlight" },
  selected: { fontWeight: 600 },
  scrollArrow: { insetInline: 0, blockSize: 16 },
  top: { top: 0 },
  bottom: { bottom: 0 },
  shown: { opacity: 1 },
});

const Theme = SelectStyle.styled(Select, {
  trigger: (state) => [styles.trigger, state.placeholder && styles.muted],
  value: (state) => state.placeholder && styles.muted,
  icon: (state) => state.popupOpen && styles.turned,
  positioner: styles.positioner,
  popup: (state) => [
    styles.popup,
    state.side !== "none" && styles.scrolls,
    state.transitionStatus !== null && styles.faded,
  ],
  item: (state) => [
    styles.item,
    state.highlighted && styles.highlighted,
    state.selected && styles.selected,
    state.disabled && styles.muted,
  ],
  scrollUpArrow: (state) => [styles.scrollArrow, styles.top, state.visible && styles.shown],
  scrollDownArrow: (state) => [styles.scrollArrow, styles.bottom, state.visible && styles.shown],
});

const themes = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

// Several cases, so a wrapper that inferred Msg from one handler would reject the other's `h`.
const SettingsMessage = UiSchema.TaggedEnum({
  RequestedOpen: {},
  RequestedClose: {},
  Picked: { theme: Schema.String },
});

export const Settings = Html.component({
  name: "Settings",
  model: Schema.Struct({ open: Schema.Boolean, theme: Schema.String }),
  message: SettingsMessage,
}).make({
  init: () => ({ open: false, theme: "light" }),
  update: {
    RequestedOpen: ($) => $.evolve({ open: true }),
    RequestedClose: ($) => $.evolve({ open: false }),
    Picked: ($, { theme }) => $.evolve({ theme }),
  },
  view: (h, model) =>
    Theme(h, {
      props: { open: model.open, value: model.theme, items: themes, name: "theme" },
      onEmit: {
        RequestedOpen: () => SettingsMessage.RequestedOpen(),
        RequestedClose: () => SettingsMessage.RequestedClose(),
        Picked: ({ value }) => SettingsMessage.Picked({ theme: String(value) }),
        Settled: () => undefined,
      },
      view: (select) =>
        h.div(
          select.label(h.div).children("Theme"),
          // A part's result still chains, and the part this package passes through stays.
          select
            .trigger(select.finalFocus(h.button))
            .class("field")
            .children(select.value(h.span), select.icon(h.span).children("▾")),
          select.backdrop(h.div),
          select.positioner(h.div).children(
            select.popup(h.div).children(
              // The optional parts stay optional.
              select.arrow(h.div)?.children(),
              select.scrollUpArrow({ element: h.div })?.children("▴"),
              select.list(h.div).children(
                select.group({ element: h.div, group: "themes" }).children(
                  select.groupLabel({ element: h.div, group: "themes" }).children("Themes"),
                  themes.map(({ label, value }) =>
                    select
                      .item({ element: h.div, value })
                      .children(
                        select.itemText(h.div).children(label),
                        select
                          .itemIndicator({ element: h.span, value, keepMounted: true })
                          ?.children("✓"),
                      ),
                  ),
                ),
                select.separator(h.div),
              ),
              select.scrollDownArrow({ element: h.div, keepMounted: true })?.children("▾"),
              select.side,
            ),
          ),
        ),
    }),
});

// `Select` itself still names the component where a test or an `update` needs it.
export const { open } = Story.parts(Select, {
  model: Select.init({ open: true, items: themes }).model,
  props: { open: true, items: themes },
});
