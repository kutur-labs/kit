// Every StyleX definition of the core but the guard's probe. Each rule says why the component needs
// it. Rules passed before a part's styles yield to the app's value for the same property; rules
// passed after them win.
import * as stylex from "@stylexjs/stylex";

// On any part while @effect/ui-kit's view hides it with the `hidden` attribute, such as an inactive
// tab panel that is kept mounted. The user agent hides it with a rule that any author `display`
// beats. Important, because being last in the part's class list replaces only the `display` of
// that list: a `display` under a condition key of its own, such as a media query's, is another
// key that StyleX ranks higher, and a class the app made without `sx` is in no list.
export const hidden = stylex.create({ element: { display: "none !important" } });

// @effect/ui-kit resets the <dialog> inline to an empty box at the viewport's corner and leaves
// the layers inside it to the app. Applied before the app's styles: a dialog drawn in place, with
// `topLayer: false`, positions them against an ancestor with `position: absolute` instead.
export const dialog = stylex.create({
  // Covers the page; unpositioned, it is an empty box in the corner.
  backdrop: { position: "fixed", inset: 0 },
  // Spans the page, so the app's layout on it places the popup against the page.
  viewport: { position: "fixed", inset: 0 },
});

export const tabs = stylex.create({
  // @effect/ui-kit measures the indicator's --active-tab-* from the list's padding box, so the
  // list is the containing block of an absolutely positioned indicator. Applied before the app's
  // styles, which may make it one another way, such as `position: sticky`.
  list: { position: "relative" },
});
