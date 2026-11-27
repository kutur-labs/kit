// A page with the theme's Select, which the browser tests mount and audit.
import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Select } from "@kutur-kit/effect-ui-stylex-theme/select";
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
  field: { display: "grid", justifyItems: "start", gap: space.xs },
});

// More than a popup shows at once, so the list scrolls.
const groups = [
  {
    name: "Europe",
    items: [
      { value: "cs", label: "Czech" },
      { value: "da", label: "Danish" },
      { value: "nl", label: "Dutch" },
      { value: "en", label: "English" },
      { value: "fi", label: "Finnish" },
      { value: "fr", label: "French" },
      { value: "de", label: "German" },
      { value: "el", label: "Greek" },
      { value: "it", label: "Italian" },
      { value: "pl", label: "Polish" },
      { value: "pt", label: "Portuguese", disabled: true },
      { value: "es", label: "Spanish" },
      { value: "sv", label: "Swedish" },
    ],
  },
  {
    name: "Asia",
    items: [
      { value: "bn", label: "Bengali" },
      { value: "hi", label: "Hindi" },
      { value: "id", label: "Indonesian" },
      { value: "ja", label: "Japanese" },
      { value: "ko", label: "Korean" },
      { value: "ms", label: "Malay" },
      { value: "ta", label: "Tamil" },
      { value: "th", label: "Thai" },
      { value: "vi", label: "Vietnamese" },
    ],
  },
];

const LanguageMessage = UiSchema.TaggedEnum({
  RequestedOpen: {},
  RequestedClose: {},
  Picked: { language: Schema.String },
});

export const Language = Html.component({
  name: "Language",
  props: Schema.Struct({
    // Over the trigger, as @effect/ui-kit lays a select out by default, or under it.
    aligned: Schema.Boolean,
    disabled: Schema.Boolean,
    // The last group alone: a list that fits its popup without scrolling, under a finger too.
    short: Schema.Boolean,
    // The value selected at first, or "" for none.
    initialLanguage: Schema.String,
  }),
  model: Schema.Struct({ open: Schema.Boolean, language: Schema.String }),
  message: LanguageMessage,
}).make({
  init: ($) => ({ open: false, language: $.props.initialLanguage }),
  update: {
    RequestedOpen: ($) => $.evolve({ open: true }),
    RequestedClose: ($) => $.evolve({ open: false }),
    Picked: ($, { language }) => $.evolve({ language }),
  },
  view: (h, model) => {
    const shown = h.props.short ? groups.slice(1) : groups;

    return Select(h, {
      props: {
        open: model.open,
        value: model.language,
        items: shown.flatMap(({ items }) => items),
        placeholder: "Pick a language",
        alignItemWithTrigger: h.props.aligned,
        sideOffset: 4,
        disabled: h.props.disabled,
      },
      onEmit: {
        RequestedOpen: () => LanguageMessage.RequestedOpen(),
        RequestedClose: () => LanguageMessage.RequestedClose(),
        Picked: ({ value }) => LanguageMessage.Picked({ language: String(value) }),
        Settled: () => undefined,
      },
      view: (select) =>
        h.main.class(sx(styles.page)).children(
          h.div
            .class(sx(styles.field))
            .children(
              select.label(h.div).children("Language"),
              select
                .trigger(h.button)
                .children(select.value(h.span), select.icon(h.span).children(Select.chevron(h))),
            ),
          select.positioner(h.div).children(
            select.popup(h.div).children(
              // Kept in the page, so the popup's children stay the same as the list scrolls: the
              // theme hides the arrow of a side the list cannot scroll to.
              select
                .scrollUpArrow({ element: h.div, keepMounted: true })
                ?.children(Select.chevron(h)),
              select.list(h.div).children(
                shown.flatMap(({ name, items }, index) => [
                  index > 0 && select.separator(h.div),
                  select.group({ element: h.div, group: name }).children(
                    select.groupLabel({ element: h.div, group: name }).children(name),
                    items.map(({ label, value }) =>
                      select
                        .item({ element: h.div, value })
                        .children(
                          select.itemText(h.div).children(label),
                          select
                            .itemIndicator({ element: h.span, value })
                            ?.children(Select.tick(h)),
                        ),
                    ),
                  ),
                ]),
              ),
              select
                .scrollDownArrow({ element: h.div, keepMounted: true })
                ?.children(Select.chevron(h)),
            ),
          ),
        ),
    });
  },
});
