// Combobox: a field that filters a list as you type and picks a value from it. Its input group
// is the field. Call `ComboboxLabel` before `ComboboxInput`, which it names.

import type { Html } from "effect/ui/html";

import {
  Combobox,
  ComboboxClear,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxInputGroup,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
  ComboboxTrigger,
} from "@kutur-kit/effect-ui-stylex/combobox";

const cities = [
  { value: "ber", label: "Berlin" },
  { value: "lis", label: "Lisbon" },
  { value: "waw", label: "Warsaw" },
] as const;

export const City = <Msg>(
  h: Html.H<Msg>,
  model: Readonly<{ open: boolean; cities: ReadonlyArray<string>; text: string }>,
  on: Readonly<{
    opened: Msg;
    closed: Msg;
    picked: (cities: ReadonlyArray<string>) => Msg;
    typed: (text: string) => Msg;
  }>,
) =>
  Combobox(h, {
    props: {
      open: model.open,
      value: model.cities[0] ?? null,
      inputValue: model.text,
      items: cities,
      sideOffset: 6,
    },
    onEmit: {
      RequestedOpen: () => on.opened,
      RequestedClose: () => on.closed,
      // One value, a list of them with `multiple`, or `null` once cleared.
      Picked: (event) => on.picked(event.value === null ? [] : [event.value].flat()),
      RequestedInputValue: (event) => on.typed(event.inputValue),
      Highlighted: () => undefined,
      Settled: () => undefined,
    },
    view: (combobox) =>
      h.div.children(
        ComboboxLabel(h, combobox).children("City"),
        ComboboxInputGroup(h, combobox).children(
          ComboboxInput(h, combobox).attr("placeholder", "Search cities"),
          ComboboxClear(h, combobox, { label: "Clear the city" }),
          ComboboxTrigger(h, combobox, { label: "Show the cities" }),
        ),
        ComboboxContent(h, combobox).children(
          ComboboxEmpty(h, combobox).children("No city matches."),
          ComboboxList(h, combobox).children(
            combobox.items.map((item) => ComboboxItem(h, combobox, item)),
          ),
        ),
      ),
  });
