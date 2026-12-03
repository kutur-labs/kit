// A page with an Autocomplete as its drawn elements compose it: a label, the field with a search
// icon, a clear button and a trigger, and a list of suggestions with a count under it. The text is
// free: a tag that is not listed is as good as one that is. The render and browser tests mount it.

import {
  Autocomplete,
  AutocompleteClear,
  AutocompleteContent,
  AutocompleteEmpty,
  AutocompleteInput,
  AutocompleteInputGroup,
  AutocompleteItem,
  AutocompleteLabel,
  AutocompleteList,
  AutocompleteStatus,
  AutocompleteTrigger,
} from "@kutur-kit/effect-ui-stylex/autocomplete";
import { Icon } from "@kutur-kit/effect-ui-stylex/icons";
import { frame } from "@kutur-kit/effect-ui-stylex/looks";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

// "prize" is kept for the editors, so that suggestion is disabled.
export const tags = [
  { value: "poem", label: "poem" },
  { value: "prose", label: "prose" },
  { value: "prize", label: "prize", disabled: true },
  { value: "print", label: "print" },
  { value: "draft", label: "draft" },
  { value: "notes", label: "notes" },
];

const s = stylex.create({
  page: {
    display: "grid",
    gap: space.gap,
    maxInlineSize: "20rem",
    paddingBlock: `${space.x6} 18rem`,
    paddingInline: space.x6,
  },
});

const Message = UiSchema.TaggedEnum({
  Opened: {},
  Closed: {},
  Updated: { text: Schema.String },
});

export const Tags = Html.component({
  name: "Tags",
  props: Schema.Struct({
    open: Schema.Boolean,
    text: Schema.String,
    disabled: Schema.optional(Schema.Boolean),
  }),
  model: Schema.Struct({ open: Schema.Boolean, text: Schema.String }),
  message: Message,
}).make({
  init: ($) => ({ open: $.props.open, text: $.props.text }),

  update: {
    Opened: ($) => $.evolve({ open: true }),
    Closed: ($) => $.evolve({ open: false }),
    Updated: ($, { text }) => $.evolve({ text }),
  },

  view: (h, model) =>
    Autocomplete(h, {
      props: {
        open: model.open,
        value: model.text,
        items: tags,
        disabled: h.props.disabled,
        sideOffset: 4,
      },
      onEmit: {
        RequestedOpen: () => Message.Opened(),
        RequestedClose: () => Message.Closed(),
        Updated: ({ value }) => Message.Updated({ text: value }),
        Highlighted: () => undefined,
        Settled: () => undefined,
      },
      view: (autocomplete) =>
        h.main.attrs(stylex.attrs(s.page)).children(
          AutocompleteLabel(h, autocomplete).children("Tag"),
          AutocompleteInputGroup(h, autocomplete).children(
            // An icon of the app's in the start cap, drawn as the library draws its own.
            h.span
              .attrs(stylex.attrs(frame.icon))
              .children(
                Icon(
                  h,
                  "M7.25 12a4.75 4.75 0 1 0 0-9.5 4.75 4.75 0 0 0 0 9.5Z",
                  "m10.75 10.75 2.75 2.75",
                ),
              ),
            AutocompleteInput(h, autocomplete),
            AutocompleteClear(h, autocomplete, { label: "Clear the tag" }),
            AutocompleteTrigger(h, autocomplete, { label: "Show the tags" }),
          ),
          AutocompleteContent(h, autocomplete).children(
            AutocompleteEmpty(h, autocomplete).children("No tag matches. Yours will be new."),
            AutocompleteList(h, autocomplete).children(
              autocomplete.items.map((item) => AutocompleteItem(h, autocomplete, item)),
            ),
            AutocompleteStatus(h, autocomplete).children(
              autocomplete.items.length > 0 &&
                `${autocomplete.items.length} of ${tags.length} tags`,
            ),
          ),
        ),
    }),
});
