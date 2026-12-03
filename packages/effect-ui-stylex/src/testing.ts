// What an app's browser tests take from the package: the mechanism's checks, and what they need
// to know of the components' looks.

// Playwright sends `audit`, `recordMotion` and `inlineOverrides` to the page as source. Each is
// whole in its own body in mechanism/audit.ts, so it serialises the same from here.
export * from "./mechanism/audit.ts";

/**
 * The text fields this package draws, for the `hairline` option of `audit`: each rests at a
 * hairline of shadow on a fill of its own, turns the hairline to 3:1 under the pointer and shows a
 * ring under focus. The input group of a Combobox or an Autocomplete is such a field around an
 * input that draws nothing of its own.
 */
export const hairline = "input, textarea, [data-combobox-group]";
