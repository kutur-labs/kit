import type { Demo } from "../demo.ts";

import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Autocomplete } from "@kutur-kit/effect-ui-stylex-theme/autocomplete";
import { color, fontSize, space } from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

import { canvas, example, sections } from "../demo.ts";

const styles = stylex.create({
  // A label over its input, and what the input holds under it.
  field: { display: "grid", justifyItems: "start", gap: space.xs, maxInlineSize: "100%" },
  typed: { margin: 0, color: color.muted, fontSize: fontSize.sm },
});

// Tags other drafts carry. The text stays free: a tag that is not listed is as good as one that
// is. "prize" is kept for the editors, so that suggestion is disabled.
const tags = [
  { value: "poem", label: "poem" },
  { value: "prose", label: "prose" },
  { value: "prize", label: "prize", disabled: true },
  { value: "print", label: "print" },
  { value: "draft", label: "draft" },
  { value: "notes", label: "notes" },
];

const Field = Schema.Literals(["tag", "shelf"]);

type Field = typeof Field.Type;

const AutocompleteDemoMessage = UiSchema.TaggedEnum({
  RequestedOpen: { field: Field },
  RequestedClose: { field: Field },
  Updated: { field: Field, text: Schema.String },
});

type AutocompleteDemoMessage = typeof AutocompleteDemoMessage.Type;

// One autocomplete's state: whether its popup shows, and the input's text.
const Typed = Schema.Struct({ open: Schema.Boolean, text: Schema.String });

type Options = Readonly<{
  /** The autocomplete's key: unique on the page. */
  name: string;
  label: string;
  /** Draws the button that opens the whole list, after the clear button. */
  trigger?: boolean;
  disabled?: boolean;
  typed: typeof Typed.Type;
  /** The page's field the autocomplete reports to; none for one that takes no input. */
  field?: Field;
}>;

// A labelled input that suggests the tags its text matches, and says how many it found.
const autocomplete = (
  h: Html.H<AutocompleteDemoMessage>,
  { name, label, trigger = false, disabled = false, typed, field }: Options,
) =>
  Autocomplete(h, {
    key: name,
    props: { open: typed.open, value: typed.text, items: tags, disabled, sideOffset: 4 },
    onEmit: {
      RequestedOpen: () => field && AutocompleteDemoMessage.RequestedOpen({ field }),
      RequestedClose: () => field && AutocompleteDemoMessage.RequestedClose({ field }),
      Updated: ({ value }) => field && AutocompleteDemoMessage.Updated({ field, text: value }),
      Highlighted: () => undefined,
      Settled: () => undefined,
    },
    view: (parts) =>
      h.div
        .class(sx(styles.field))
        .children(
          parts.label(h.div).children(label),
          parts
            .inputGroup(h.div)
            .children(
              parts.input(h.input),
              parts
                .clear({ element: h.button })
                ?.attr("aria-label", `Clear ${label.toLowerCase()}`)
                .children(Autocomplete.cross(h)),
              trigger &&
                parts
                  .trigger(h.button.attr("aria-label", "Show tags"))
                  .children(parts.icon(h.span).children(Autocomplete.chevron(h))),
            ),
          parts
            .positioner(h.div)
            .children(
              parts
                .popup(h.div)
                .children(
                  parts.empty(h.div).children("No tag matches. Yours will be new."),
                  parts
                    .list(h.div)
                    .children(
                      parts.items.map(({ label, value }) =>
                        parts.item({ element: h.div, value }).children(label),
                      ),
                    ),
                  parts
                    .status(h.div)
                    .children(
                      parts.items.length > 0 && `${parts.items.length} of ${tags.length} tags`,
                    ),
                ),
            ),
        ),
  });

const AutocompleteDemo = Html.component({
  name: "AutocompleteDemo",
  model: Schema.Struct({ tag: Typed, shelf: Typed }),
  message: AutocompleteDemoMessage,
}).make({
  init: () => ({ tag: { open: false, text: "" }, shelf: { open: false, text: "" } }),
  update: {
    RequestedOpen: ($, { field }) => $.evolve({ [field]: { ...$.model[field], open: true } }),
    RequestedClose: ($, { field }) => $.evolve({ [field]: { ...$.model[field], open: false } }),
    Updated: ($, { field, text }) => $.evolve({ [field]: { ...$.model[field], text } }),
  },
  view: (h, model) =>
    sections(h).children(
      canvas(h, "demo").children(
        h.div
          .class(sx(styles.field))
          .children(
            autocomplete(h, { name: "tag", label: "Tag", typed: model.tag, field: "tag" }),
            h.p
              .class(sx(styles.typed))
              .children(model.tag.text === "" ? "No tag yet" : `Tagged “${model.tag.text}”`),
          ),
      ),
      example(
        h,
        {
          heading: "With a trigger",
          caption:
            "A button after the input opens the whole list, as a combobox has it, and its chevron turns over while the list shows.",
          code: "autocomplete.trigger(h.button).children(autocomplete.icon(h.span).children(Autocomplete.chevron(h)))",
        },
        canvas(h, "trigger").children(
          autocomplete(h, {
            name: "shelf",
            label: "Shelf tag",
            trigger: true,
            typed: model.shelf,
            field: "shelf",
          }),
        ),
      ),
      example(
        h,
        {
          heading: "Disabled",
          caption: "Dimmed, out of the tab order, and no key or press opens it.",
          code: "Autocomplete(h, { props: { open, value, items, disabled: true }, onEmit, view })",
        },
        canvas(h, "disabled").children(
          autocomplete(h, {
            name: "archived",
            label: "Tag, archived",
            trigger: true,
            disabled: true,
            typed: { open: false, text: "poem" },
          }),
        ),
      ),
    ),
});

export const demo: Demo = {
  group: "Forms",
  summary: "A text field that suggests ways to finish what you type, and keeps the text free.",
  page: (h) => AutocompleteDemo(h, {}),
};
