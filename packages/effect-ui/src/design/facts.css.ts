// A style module: what effect/ui/kit 4.2.0 does to the parts this package draws. For each part,
// the `data-*` states a look reads, the longhands it writes in the element's inline style and
// the custom properties it writes there. A component's style module makes its contracts of
// these. They are written by hand from effect/ui/kit's source, and a state is listed where a
// look reads it. test/facts.test.ts holds each state and each custom property to the JavaScript
// of the effect that is installed, and test/browser/audit.test.ts fails where a look sets a
// property a part writes inline.
import * as Part from "@kutur-kit/strict-css/Part";

// What a positioner writes for itself and for what it holds: the point its popup grows from,
// its trigger's width and the room the viewport leaves.
const placed = {
  transformOrigin: "position",
  anchorWidth: "length",
  availableHeight: "length",
} as const;

/** A positioner of Popover's, Select's or Menu's: effect/ui/kit places it. */
export const positioner = Part.facts({
  // The trigger is scrolled out of view.
  states: { "anchor-hidden": true },
  writes: [
    "position",
    "insetBlockStart",
    "insetBlockEnd",
    "insetInlineStart",
    "insetInlineEnd",
    "marginBlockStart",
    "marginBlockEnd",
    "marginInlineStart",
    "marginInlineEnd",
  ],
  vars: placed,
});

/** A popup inside a positioner: it reads what the positioner writes. */
export const popup = Part.facts({ vars: placed });

/**
 * A DatePicker's popup. Its positioner names the point it grows from once it has placed it:
 * closed, and on the first frames of its entry, it grows from its top left corner.
 */
export const datePopup = Part.facts({
  vars: {
    transformOrigin: ["position", "top left"],
    anchorWidth: "length",
    availableHeight: "length",
  },
});

/**
 * A Menu's popup. `instant` is on while a change skips the fade: a menu opened from the keyboard
 * or moved to a sibling in a menubar. It is the one state the parts object does not carry.
 */
export const menuPopup = Part.facts({
  states: { instant: true },
  vars: {
    transformOrigin: "position",
    // A context menu opens at a point, which has no width: its positioner writes none.
    anchorWidth: ["length", "0px"],
    availableHeight: "length",
  },
});

/**
 * An arrow. One element, two sets of facts: effect/ui/kit writes `left` while the popup is above
 * or below its trigger, and `top` while it is beside it.
 */
export const arrow = {
  block: Part.facts({ writes: ["position", "insetInlineStart", "insetInlineEnd"] }),
  inline: Part.facts({ writes: ["position", "insetBlockStart", "insetBlockEnd"] }),
};

/** A backdrop of Popover's or Dialog's. */
export const backdrop = Part.facts({ writes: ["userSelect", "pointerEvents"] });

export const tabs = {
  // Held for one frame while a panel enters, and while it leaves.
  panel: Part.facts({ states: { "starting-style": true, "ending-style": true } }),
  // Measured in pixels from the list's padding box, and written on the indicator.
  indicator: Part.facts({
    vars: {
      activeTabTop: "length",
      activeTabLeft: "length",
      activeTabWidth: "length",
      activeTabHeight: "length",
    },
  }),
};

/**
 * What effect/ui/kit's AccordionItem does to its panel: a Collapsible's panel, whose measured
 * height it writes under an accordion's name too.
 */
export const accordionPanel = Part.facts({
  states: { "starting-style": true },
  vars: { accordionPanelHeight: "length" },
});

/**
 * What effect/ui/kit's Collapsible does to its panel. It measures the panel's content and writes
 * the height as a custom property: pixels while the panel moves, and `auto` otherwise.
 * `starting-style` is on for a panel's first frame, and stays on a closed panel that is hidden
 * until found. While a change is instant, and on a panel open on load, effect/ui/kit also writes
 * `transition-duration`, `animation-duration` and `animation-name` inline.
 */
export const collapsiblePanel = Part.facts({
  states: { "starting-style": true },
  vars: { collapsiblePanelHeight: "length" },
});

// What effect/ui/kit writes on a drawer's elements.
export const drawer = {
  // How far a swipe has moved the drawer away, 0 to 1.
  backdrop: Part.facts({
    writes: ["userSelect", "pointerEvents"],
    vars: { drawerSwipeProgress: "number" },
  }),
  // Where the sheet's snap point rests it, how far the swipe that holds it has moved it, and
  // how fast the last swipe was, 0.1 to 1.
  popup: Part.facts({
    vars: {
      drawerSnapPointOffset: "length",
      drawerSwipeMovementX: "length",
      drawerSwipeMovementY: "length",
      drawerSwipeStrength: "number",
    },
  }),
  // Which way a finger scrolls the page through the strip.
  area: Part.facts({ writes: ["touchAction"] }),
};

// What effect/ui/kit writes on the indent: how far a swipe has moved the drawer away, 0 to 1.
export const drawerIndent = Part.facts({ vars: { drawerSwipeProgress: "number" } });

/**
 * What effect/ui/kit writes on a day. It computes each state per day and hands the view no value
 * for it, so a day's look reads them where every other look takes a prop.
 */
export const day = Part.facts({
  states: { selected: true, today: true, "outside-month": true, unavailable: true },
});

/**
 * What effect/ui/kit writes on a day of a range: a calendar day's states, and where the day is
 * in the range that shows. That range is the one being picked from its first press on, and the
 * value otherwise; `selected` is a day of the value.
 */
export const rangeDay = Part.facts({
  states: {
    selected: true,
    today: true,
    "outside-month": true,
    unavailable: true,
    "in-range": true,
    "range-start": true,
    "range-end": true,
  },
});

/**
 * What effect/ui/kit does to the clear button of a Combobox or an Autocomplete. The one state
 * its parts object does not carry: the button is marked while there is something to clear.
 */
export const clear = Part.facts({ states: { visible: true } });

/**
 * What effect/ui/kit's Meter writes in its indicator's inline style: its start, the track's
 * height and the value's share of the range as its width.
 */
export const meterIndicator = Part.facts({
  writes: ["insetInlineStart", "blockSize", "inlineSize"],
});

// What effect/ui/kit does to a NumberField's parts.
export const numberField = {
  // The one state the parts object does not carry for a button: effect/ui/kit marks the one
  // whose bound the value is at with this attribute alone. It also keeps a held press from
  // selecting text.
  stepper: Part.facts({ states: { disabled: true }, writes: ["userSelect"] }),
  // A drag starts here: effect/ui/kit takes the touch and the selection, inline.
  scrubArea: Part.facts({ writes: ["touchAction", "userSelect"] }),
  // The pointer lock hides the pointer, and effect/ui/kit moves this element in its place,
  // with a `transform` it writes while the drag is under way. No look sets `transform`, so
  // `writes` has no name for it: it moves the element beside what `translate` would.
  scrubAreaCursor: Part.facts({
    writes: [
      "position",
      "insetBlockStart",
      "insetBlockEnd",
      "insetInlineStart",
      "insetInlineEnd",
      "marginBlockStart",
      "marginBlockEnd",
      "marginInlineStart",
      "marginInlineEnd",
      "pointerEvents",
    ],
  }),
};

/**
 * What effect/ui/kit's Slider writes on its parts: where a thumb is along the control, and where
 * the filled range starts and how long it is, each as a share of the control's content box.
 */
export const slider = {
  thumb: Part.facts({ vars: { sliderThumbPosition: "length" } }),
  indicator: Part.facts({
    vars: { sliderIndicatorStart: "length", sliderIndicatorSize: "length" },
  }),
};

// What effect/ui/kit does to a radio's indicator: it draws it for a first frame as starting and
// keeps it while it ends, until its transition does, and hands the view no value for either.
export const radio = {
  indicator: Part.facts({ states: { "starting-style": true, "ending-style": true } }),
};

/** What effect/ui/kit's ScrollArea writes in the inline style of each of its parts. */
export const scrollArea = {
  // It holds the scrollbars, which are placed against it.
  root: Part.facts({ writes: ["position"] }),
  // It scrolls both ways, without the browser's scrollbars.
  viewport: Part.facts({ writes: ["overflowX", "overflowY", "scrollbarWidth"] }),
  // As wide as its content at least: `min-width`, the physical name.
  content: Part.facts({ writes: ["minInlineSize"] }),
  // Placed along an edge of the root, by other insets across than down.
  scrollbar: Part.facts({ writes: ["position", "touchAction", "userSelect"] }),
  // Its length along the scrollbar, as `height` or `width` by the orientation, and where it is,
  // as a `transform`: neither holds in every state, so `writes` lists none.
  thumb: Part.facts({ states: { orientation: ["vertical", "horizontal"], scrolling: true } }),
  corner: Part.facts({ writes: ["position", "inlineSize", "blockSize"] }),
};

// What effect/ui/kit writes on a toast's elements.
export const toast = {
  // The front toast's height, once it is measured.
  viewport: Part.facts({ vars: { toastFrontmostHeight: ["length", "0px"] } }),
  // The toast's place from the front, the height of the toasts in front of it, and the front
  // toast's height, which it inherits from the viewport. That one has no value to read
  // otherwise: until the viewport writes it, a size that reads it is the property's own `auto`.
  root: Part.facts({
    vars: {
      toastIndex: ["number", 0],
      toastOffsetY: ["length", "0px"],
      toastFrontmostHeight: "length",
    },
  }),
  // On the content of a toast behind the front one. The one state the parts object does not
  // carry per toast.
  content: Part.facts({ states: { behind: true } }),
};
