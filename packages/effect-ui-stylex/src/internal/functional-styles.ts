// Every StyleX definition of the core but the guard's probe. Each rule says why the component needs
// it. Rules passed before a part's styles yield to the app's value for the same property; rules
// passed after them win. The two rules every component can get come first, then each component's
// own, by component. test/budget.test.ts caps what they compile to.
import * as stylex from "@stylexjs/stylex";

// On any part while @effect/ui-kit's view hides it with the `hidden` attribute, such as an inactive
// tab panel that is kept mounted. The user agent hides it with a rule that any author `display`
// beats. Important, because being last in the part's class list replaces only the `display` of
// that list: a `display` under a condition key of its own, such as a media query's, is another
// key that StyleX ranks higher, and a class the app made without `sx` is in no list.
export const hidden = stylex.create({ element: { display: "none !important" } });

// On a part @effect/ui-kit draws as a manual popover, which puts it in the top layer without a
// portal: the positioner of Tooltip, Select, Menu, Combobox, Autocomplete and DatePicker, the
// backdrop of Select, Menu, Combobox and Autocomplete, NumberField's scrub cursor and a toast
// viewport. @effect/ui-kit writes the part's position inline, but for the toast viewport, which
// the app places, and leaves the rest of the box the user agent gives `[popover]` to the app.
// Applied before the app's styles.
export const popoverBox = stylex.create({
  reset: {
    // The user agent's `border: solid`, `padding: 0.25em`, `overflow: auto`, `Canvas` and
    // `CanvasText`, back to what any other element starts from.
    borderStyle: "none",
    padding: 0,
    overflow: "visible",
    backgroundColor: "transparent",
    color: "inherit",
    // The user agent hides a closed popover with a rule that any author `display` beats, as it
    // does for `hidden`. A condition key of its own, so that the app's `display` does not replace
    // it, and important for the same reason as `hidden.element`.
    ":is([popover]:not(:popover-open))": { display: "none !important" },
  },
});

// @effect/ui-kit resets the <dialog> inline to an empty box at the viewport's corner and leaves
// the layers inside it to the app. Applied before the app's styles: a dialog drawn in place, with
// `topLayer: false`, positions them against an ancestor with `position: absolute` instead.
export const dialog = stylex.create({
  // Covers the page; unpositioned, it is an empty box in the corner.
  backdrop: { position: "fixed", inset: 0 },
  // Spans the page, so the app's layout on it places the popup against the page.
  viewport: { position: "fixed", inset: 0 },
});

// A popover's <dialog> is the same empty box, and @effect/ui-kit places the positioner in it
// inline, so only the backdrop needs a box. Applied before the app's styles, as Dialog's is.
export const popover = stylex.create({
  // Covers the page; unpositioned, it is an empty box in the corner.
  backdrop: { position: "fixed", inset: 0 },
});

// A preview card's portal is a <div> popover that @effect/ui-kit resets inline to the same empty
// box as a popover's <dialog>, with the positioner placed in it inline. Applied before the app's
// styles, as Popover's is.
export const previewCard = stylex.create({
  // Covers the page; unpositioned, it is an empty box in the corner.
  backdrop: { position: "fixed", inset: 0 },
});

export const scrollArea = stylex.create({
  // @effect/ui-kit hides the browser's own scrollbars with `scrollbar-width: none` inline, which
  // WebKit before Safari 18.2 does not know: there the viewport would show them beside the
  // scrollbar parts. Applied before the app's styles.
  viewport: { "::-webkit-scrollbar": { display: "none" } },
});

// @effect/ui-kit's Slider sets no layout. Both rules are applied before the app's styles.
export const slider = stylex.create({
  // @effect/ui-kit follows a drag with pointer events on the control. Without this a browser
  // takes a touch drag for a scroll and cancels them, so the thumb stops after a few pixels. The
  // app may allow the scroll across the slider, `pan-y` on a horizontal one.
  control: { touchAction: "none" },
  // @effect/ui-kit stretches the hidden <input> over the thumb with `position: absolute`, so that
  // a screen reader's focus ring and touch exploration find it there. The thumb is then what the
  // input is placed against. The app usually replaces it with `position: absolute`, which is one
  // as well.
  thumb: { position: "relative" },
});

export const tabs = stylex.create({
  // @effect/ui-kit measures the indicator's --active-tab-* from the list's padding box, so the
  // list is the containing block of an absolutely positioned indicator. Applied before the app's
  // styles, which may make it one another way, such as `position: sticky`.
  list: { position: "relative" },
});

export const virtualList = stylex.create({
  // @effect/ui-kit follows the scroll of the viewport part and renders the items near what it
  // shows. A viewport that does not scroll grows to the list's whole height, the page scrolls in
  // its place, and no further item is ever rendered. The shorthand, so that the app's `overflow`
  // replaces it. Applied before the app's styles, which also give the viewport its height.
  viewport: { overflow: "auto" },
});
