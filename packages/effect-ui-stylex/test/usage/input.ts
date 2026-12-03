// Input: a field's box with an icon in its start cap and a clear button in its end cap. The
// button is always drawn, and hidden while there is nothing to clear, so the text keeps its room.

import type { Html } from "effect/ui/html";

import { Icon } from "@kutur-kit/effect-ui-stylex/icons";
import { Input, InputClear } from "@kutur-kit/effect-ui-stylex/input";

export const Search = <Msg>(
  h: Html.H<Msg>,
  query: string,
  on: Readonly<{ typed: (query: string) => Msg; cleared: Msg }>,
) =>
  Input(h, {
    props: { value: query },
    onUpdate: (event) => on.typed(event.value),
    leading: Icon(
      h,
      "M7.25 12a4.75 4.75 0 1 0 0-9.5 4.75 4.75 0 0 0 0 9.5Z",
      "m10.75 10.75 2.75 2.75",
    ),
    trailing: InputClear(h, {
      label: "Clear the search",
      hidden: query === "",
      onPress: on.cleared,
    }),
  }).attrs({ type: "search", "aria-label": "Search", placeholder: "Search projects" });
