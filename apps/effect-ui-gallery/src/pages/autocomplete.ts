// The Autocomplete page: a field whose text stays free while a list suggests ways to finish it,
// with an icon in its start cap, a count under the list, a trigger, and its disabled state.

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
import { field as fieldLook, frame } from "@kutur-kit/effect-ui-stylex/looks";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { Search, pageHeader, section, stack } from "../kit.ts";

// Tags other posts carry. A tag that is not listed is as good as one that is. "release" is kept
// for the maintainers, so that suggestion is disabled.
const tags = [
  { value: "announcement", label: "announcement" },
  { value: "design", label: "design" },
  { value: "deploy", label: "deploy" },
  { value: "docs", label: "docs" },
  { value: "release", label: "release", disabled: true },
  { value: "research", label: "research" },
  { value: "retro", label: "retro" },
];

const Name = Schema.Literals(["tag", "label", "archived"]);

type Name = typeof Name.Type;

const s = stylex.create({
  field: { display: "grid", gap: space.gap, inlineSize: "100%", maxInlineSize: "20rem" },
});

const Typed = Schema.Struct({ open: Schema.Boolean, text: Schema.String });

type Typed = typeof Typed.Type;

const Message = UiSchema.TaggedEnum({
  Opened: { name: Name },
  Closed: { name: Name },
  Updated: { name: Name, text: Schema.String },
});

type Options = Readonly<{
  name: Name;
  label: string;
  typed: Typed;
  /** An icon in the start cap. */
  icon?: boolean;
  /** A button after the input that opens the whole list. */
  trigger?: boolean;
  disabled?: boolean;
  caption?: string;
}>;

const autocomplete = (h: Html.H<typeof Message.Type>, options: Options) => {
  const { name, typed } = options;

  return Autocomplete(h, {
    key: name,
    props: {
      open: typed.open,
      value: typed.text,
      items: tags,
      disabled: options.disabled,
      sideOffset: 4,
    },
    onEmit: {
      RequestedOpen: () => Message.Opened({ name }),
      RequestedClose: () => Message.Closed({ name }),
      Updated: ({ value }) => Message.Updated({ name, text: value }),
      Highlighted: () => undefined,
      Settled: () => undefined,
    },
    view: (parts) =>
      h.div.attrs(stylex.attrs(s.field)).children(
        AutocompleteLabel(h, parts).children(options.label),
        AutocompleteInputGroup(h, parts).children(
          options.icon === true && h.span.attrs(stylex.attrs(frame.icon)).children(Search(h)),
          AutocompleteInput(h, parts, {
            element: h.input.attr("placeholder", "Type a tag"),
          }),
          AutocompleteClear(h, parts, { label: `Clear the ${options.label.toLowerCase()}` }),
          options.trigger === true && AutocompleteTrigger(h, parts, { label: "Show the tags" }),
        ),
        options.caption !== undefined &&
          h.p.attrs(stylex.attrs(fieldLook.caption)).children(options.caption),
        AutocompleteContent(h, parts).children(
          AutocompleteEmpty(h, parts).children("No tag matches. Yours will be new."),
          AutocompleteList(h, parts).children(
            parts.items.map((item) => AutocompleteItem(h, parts, item)),
          ),
          AutocompleteStatus(h, parts).children(
            parts.items.length > 0 && `${parts.items.length} of ${tags.length} tags`,
          ),
        ),
      ),
  });
};

/** Autocomplete's page. */
export const AutocompletePage = Html.component({
  name: "AutocompletePage",
  model: Schema.Record(Name, Typed),
  message: Message,
}).make({
  init: () => ({
    tag: { open: false, text: "" },
    label: { open: false, text: "" },
    archived: { open: false, text: "retro" },
  }),

  update: {
    Opened: ($, { name }) => $.evolve({ [name]: { ...$.model[name], open: true } }),
    Closed: ($, { name }) => $.evolve({ [name]: { ...$.model[name], open: false } }),
    Updated: ($, { name, text }) => $.evolve({ [name]: { ...$.model[name], text } }),
  },

  view: (h, model) =>
    stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui-stylex/autocomplete",
        title: "Autocomplete",
        lead: "The elements of effect/ui/kit's Autocomplete, drawn as Combobox's are: the text stays free, and the list only suggests ways to finish it. An icon of yours sits in the start cap, and the text starts a gap behind it.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "Suggestions",
          caption:
            "Type to see the tags that match, and a count under them. A press alone opens nothing: the list waits for text. Enter fills in the highlighted tag; any other text is kept as it is.",
          code: "AutocompleteInputGroup(h, autocomplete).children(h.span.attrs(stylex.attrs(frame.icon)).children(Search(h)), AutocompleteInput(h, autocomplete), AutocompleteClear(h, autocomplete))",
        },
        autocomplete(h, {
          name: "tag",
          label: "Tag",
          typed: model.tag,
          icon: true,
          caption: model.tag.text === "" ? "No tag yet." : `Tagged “${model.tag.text}”.`,
        }),
      ),

      section(
        h,
        {
          id: "trigger",
          heading: "With a trigger",
          caption:
            "A button in the end cap opens the whole list, as a combobox's does, and its chevron turns over while the list shows. The clear button keeps its place before it.",
          code: 'AutocompleteTrigger(h, autocomplete, { label: "Show the tags" })',
        },
        autocomplete(h, { name: "label", label: "Label", typed: model.label, trigger: true }),
      ),

      section(
        h,
        {
          id: "disabled",
          heading: "Disabled",
          caption: "Dimmed, out of the tab order, and no key or press opens it.",
          code: "Autocomplete(h, { props: { open, value, items, disabled: true }, onEmit, view })",
        },
        autocomplete(h, {
          name: "archived",
          label: "Archived tag",
          typed: model.archived,
          trigger: true,
          disabled: true,
        }),
      ),
    ),
});
