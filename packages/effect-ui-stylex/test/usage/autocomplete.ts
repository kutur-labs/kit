// Autocomplete: free text, with a list that suggests ways to finish it. Nothing is selected: the
// value is the text.

import type { Html } from "effect/ui/html";

import {
  Autocomplete,
  AutocompleteContent,
  AutocompleteInput,
  AutocompleteInputGroup,
  AutocompleteItem,
  AutocompleteLabel,
  AutocompleteList,
} from "@kutur-kit/effect-ui-stylex/autocomplete";

const tags = [
  { value: "bug", label: "bug" },
  { value: "docs", label: "docs" },
  { value: "feature", label: "feature" },
] as const;

export const Tag = <Msg>(
  h: Html.H<Msg>,
  model: Readonly<{ open: boolean; text: string }>,
  on: Readonly<{ opened: Msg; closed: Msg; updated: (text: string) => Msg }>,
) =>
  Autocomplete(h, {
    props: { open: model.open, value: model.text, items: tags, sideOffset: 6 },
    onEmit: {
      RequestedOpen: () => on.opened,
      RequestedClose: () => on.closed,
      Updated: (event) => on.updated(event.value),
      Highlighted: () => undefined,
      Settled: () => undefined,
    },
    view: (autocomplete) =>
      h.div.children(
        AutocompleteLabel(h, autocomplete).children("Tag"),
        AutocompleteInputGroup(h, autocomplete).children(AutocompleteInput(h, autocomplete)),
        AutocompleteContent(h, autocomplete).children(
          AutocompleteList(h, autocomplete).children(
            autocomplete.items.map((item) => AutocompleteItem(h, autocomplete, item)),
          ),
        ),
      ),
  });
