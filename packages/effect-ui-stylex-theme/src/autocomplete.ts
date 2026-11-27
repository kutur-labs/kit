// @effect/ui-kit's Autocomplete, styled by the theme, with `restyle`, `chevron` and `cross`.
import { Autocomplete as UiAutocomplete } from "@effect/ui-kit/Autocomplete";
import { AutocompleteStyle } from "@kutur-kit/effect-ui-stylex";

import { comboboxLook, styles } from "./internal/combobox-look.ts";
import { chevron, close, type Draws } from "./internal/marks.ts";
import { themed } from "./internal/themed.ts";

// The Combobox's look, without the parts that show a selection: an autocomplete selects nothing.
const look = { ...comboboxLook, value: styles.value } satisfies AutocompleteStyle.Styles;

// `Autocomplete`'s call signature, as @effect/ui-kit types a function that wraps a component.
// Named, so that this package's declarations follow the installed @effect/ui-kit and do not spell
// out the props and events of the one it was built with.
type Call = <Msg, RV = never, RF = never>(
  h: Parameters<typeof UiAutocomplete<Msg, RV, RF>>[0],
  options: Parameters<typeof UiAutocomplete<Msg, RV, RF>>[1],
) => ReturnType<typeof UiAutocomplete<Msg, RV, RF>>;

const restyle = <const List extends ReadonlyArray<AutocompleteStyle.Styles>>(
  ...layers: AutocompleteStyle.Layers<List, [typeof look]>
): Call => AutocompleteStyle.styled(UiAutocomplete, look, ...layers);

/**
 * @effect/ui-kit's `Autocomplete`, styled by the theme: call it in a view as you would
 * `Autocomplete`, and keep `Autocomplete` from `@effect/ui-kit` for what names the component.
 * Draw the input inside `autocomplete.inputGroup(h.div)`, followed by the clear button, the
 * trigger or both: they lie over the input's end, which leaves room for them. The popup fades in
 * and out, and @effect/ui-kit closes the autocomplete when its transition ends.
 */
export const Autocomplete = themed(restyle, {
  /**
   * A chevron that points down, for `autocomplete.icon` inside the trigger, which turns it over
   * while the popup shows: `autocomplete.icon(h.span).children(Autocomplete.chevron(h))`.
   */
  chevron: <Msg>(h: Draws<Msg>) => chevron(h, false),
  /**
   * An X, for the clear button:
   * `autocomplete.clear({ element: h.button })?.children(Autocomplete.cross(h))`.
   */
  cross: <Msg>(h: Draws<Msg>) => close(h),
});
