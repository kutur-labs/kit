// A page with the theme's Autocomplete, which the browser tests mount and audit.
import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Autocomplete } from "@kutur-kit/effect-ui-stylex-theme/autocomplete";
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

const tags = [
  { value: "effect", label: "effect" },
  { value: "schema", label: "schema" },
  { value: "scope", label: "scope", disabled: true },
  { value: "stream", label: "stream" },
];

const TagsMessage = UiSchema.TaggedEnum({
  RequestedOpen: {},
  RequestedClose: {},
  Updated: { query: Schema.String },
});

export const Tags = Html.component({
  name: "Tags",
  // The trigger after the clear button, as a combobox has it.
  props: Schema.Struct({ trigger: Schema.Boolean }),
  model: Schema.Struct({ open: Schema.Boolean, query: Schema.String }),
  message: TagsMessage,
}).make({
  init: () => ({ open: false, query: "" }),
  update: {
    RequestedOpen: ($) => $.evolve({ open: true }),
    RequestedClose: ($) => $.evolve({ open: false }),
    Updated: ($, { query }) => $.evolve({ query }),
  },
  view: (h, model) =>
    Autocomplete(h, {
      props: { open: model.open, value: model.query, items: tags, sideOffset: 4 },
      onEmit: {
        RequestedOpen: () => TagsMessage.RequestedOpen(),
        RequestedClose: () => TagsMessage.RequestedClose(),
        Updated: ({ value }) => TagsMessage.Updated({ query: value }),
        Highlighted: () => undefined,
        Settled: () => undefined,
      },
      view: (autocomplete) =>
        h.main
          .class(sx(styles.page))
          .children(
            h.div
              .class(sx(styles.field))
              .children(
                autocomplete.label(h.div).children("Tag"),
                autocomplete
                  .inputGroup(h.div)
                  .children(
                    autocomplete.input(h.input),
                    autocomplete
                      .clear({ element: h.button })
                      ?.attr("aria-label", "Clear")
                      .children(Autocomplete.cross(h)),
                    h.props.trigger &&
                      autocomplete
                        .trigger(h.button.attr("aria-label", "Show tags"))
                        .children(autocomplete.icon(h.span).children(Autocomplete.chevron(h))),
                  ),
              ),
            autocomplete
              .positioner(h.div)
              .children(
                autocomplete
                  .popup(h.div)
                  .children(
                    autocomplete.empty(h.div).children("No tag matches."),
                    autocomplete
                      .list(h.div)
                      .children(
                        autocomplete.items.map(({ label, value }) =>
                          autocomplete.item({ element: h.div, value }).children(label),
                        ),
                      ),
                    autocomplete
                      .status(h.div)
                      .children(
                        autocomplete.items.length > 0 &&
                          `${autocomplete.items.length} of ${tags.length} tags`,
                      ),
                  ),
              ),
          ),
    }),
});
