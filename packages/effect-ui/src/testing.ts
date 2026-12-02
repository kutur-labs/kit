// What an app's tests need to know of this package's looks.

/**
 * The text fields this package draws, for the `hairline` option of `audit` in
 * `@kutur-kit/effect-ui-stylex/testing`: each rests at a hairline of shadow on a fill of its own,
 * turns the hairline to 3:1 under the pointer and shows a ring under focus. The input group of a
 * Combobox or an Autocomplete is such a field around an input that draws nothing of its own.
 */
export const hairline = "input, textarea, [data-combobox-group]";
