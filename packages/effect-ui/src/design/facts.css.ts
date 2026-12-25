// A style module: what effect/ui/kit 4.2.2 does to the parts this package draws. For each part,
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
  availableWidth: "length",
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
  // Until a menu has started, and on a tooltip no pointer may enter.
  sometimes: ["pointer-events"],
  vars: placed,
});

/** A popup inside a positioner: it reads what the positioner writes. */
export const popup = Part.facts({ vars: placed });

/** A Popover's popup: a popup in a positioner that is a Dialog's popup too. */
export const popoverPopup = Part.facts({
  vars: {
    transformOrigin: "position",
    anchorWidth: "length",
    availableWidth: "length",
    availableHeight: "length",
    nestedDialogs: "number",
  },
});

/**
 * A DatePicker's popup. Its positioner names the point it grows from once it has placed it:
 * closed, and on the first frames of its entry, it grows from its top left corner.
 */
export const datePopup = Part.facts({
  vars: {
    transformOrigin: ["position", "top left"],
    anchorWidth: "length",
    availableWidth: "length",
    availableHeight: "length",
    // A Dialog's popup: how many dialogs are open over it.
    nestedDialogs: "number",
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
    availableWidth: "length",
    availableHeight: "length",
  },
});

/**
 * The area a ContextMenu opens over, which is an app's own element: effect/ui/kit keeps a long
 * press there from opening the browser's callout.
 */
export const contextArea = Part.facts({ focusable: true, sometimes: ["-webkit-touch-callout"] });

/**
 * An item of a Menu: one a filter leaves out is hidden inline too. It takes the focus while it
 * is highlighted.
 */
export const menuItem = Part.facts({ focusable: true, sometimes: ["display"] });

/**
 * An arrow. One element, two sets of facts: effect/ui/kit writes `left` while the popup is above
 * or below its trigger, and `top` while it is beside it.
 */
export const arrow = {
  block: Part.facts({ writes: ["position", "insetInlineStart", "insetInlineEnd"] }),
  inline: Part.facts({ writes: ["position", "insetBlockStart", "insetBlockEnd"] }),
};

/**
 * What effect/ui/kit's Dialog writes on its popup: how many dialogs are open over it. A popup
 * of a Popover or a DatePicker is one too.
 */
export const dialog = {
  popup: Part.facts({ vars: { nestedDialogs: "number" } }),
  // Closed, it takes no press.
  viewport: Part.facts({ sometimes: ["pointer-events"] }),
};

/** A backdrop of Popover's or Dialog's. */
export const backdrop = Part.facts({ writes: ["userSelect", "pointerEvents"] });

/**
 * A backdrop of Menu's: a layer over the whole page, which effect/ui/kit lays out inline. It
 * takes the pointer while the menu is open and the pointer did not open it.
 */
export const menuBackdrop = Part.facts({
  writes: [
    "position",
    "insetBlockStart",
    "insetBlockEnd",
    "insetInlineStart",
    "insetInlineEnd",
    "inlineSize",
    "blockSize",
    "maxInlineSize",
    "maxBlockSize",
    "marginBlockStart",
    "marginBlockEnd",
    "marginInlineStart",
    "marginInlineEnd",
    "userSelect",
  ],
  sometimes: ["pointer-events"],
});

export const tabs = {
  // Held for one frame while a panel enters, and while it leaves.
  // The open panel is a stop of the keyboard.
  panel: Part.facts({
    focusable: true,
    states: { "starting-style": true, "ending-style": true },
  }),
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
  sometimes: ["animation-name", "animation-duration", "transition-duration"],
  vars: {
    accordionPanelHeight: "length",
    accordionPanelWidth: "length",
    collapsiblePanelHeight: "length",
    collapsiblePanelWidth: "length",
  },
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
  sometimes: ["animation-name", "animation-duration", "transition-duration"],
  vars: { collapsiblePanelHeight: "length", collapsiblePanelWidth: "length" },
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
  // It is a Dialog's popup, and counts the dialogs and the drawers open over it. Its own height
  // and the front drawer's are written once they are measured.
  popup: Part.facts({
    vars: {
      drawerSnapPointOffset: "length",
      drawerSwipeMovementX: "length",
      drawerSwipeMovementY: "length",
      drawerSwipeStrength: "number",
      drawerHeight: "length",
      drawerFrontmostHeight: "length",
      nestedDrawers: "number",
      nestedDialogs: "number",
    },
  }),
  // Which way a finger scrolls the page through the strip, which takes no press while the
  // drawer is open and at rest.
  area: Part.facts({ writes: ["touchAction"], sometimes: ["pointer-events"] }),
};

// What effect/ui/kit writes on the indent: how far a swipe has moved the drawer away, 0 to 1.
export const drawerIndent = Part.facts({ vars: { drawerSwipeProgress: "number" } });

/**
 * What effect/ui/kit writes on a day. It computes each state per day and hands the view no value
 * for it, so a day's look reads them where every other look takes a prop.
 */
export const day = Part.facts({
  states: {
    selected: true,
    today: true,
    "outside-month": true,
    unavailable: true,
    // The day the keyboard is at, however it got there: a pointer that opens a DatePicker puts
    // the focus on one and shows no ring.
    focused: true,
  },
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
    focused: true,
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

/** What effect/ui/kit's Progress writes on its indicator: a Meter's, and nothing while the value is unknown. */
export const progressIndicator = Part.facts({
  sometimes: ["inset-inline-start", "height", "width"],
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
  // The size of the corner between them is zero until they are measured.
  root: Part.facts({
    writes: ["position"],
    vars: { scrollAreaCornerWidth: "length", scrollAreaCornerHeight: "length" },
  }),
  // It scrolls both ways, without the browser's scrollbars, and is a stop of the keyboard while
  // its content overflows.
  viewport: Part.facts({
    focusable: true,
    writes: ["overflowInline", "overflowBlock", "scrollbarWidth"],
  }),
  // As wide as its content at least: `min-width`, the physical name.
  content: Part.facts({ writes: ["minInlineSize"] }),
  // Placed along an edge of the root, by other insets across than down.
  scrollbar: Part.facts({
    writes: ["position", "touchAction", "userSelect"],
    sometimes: ["top", "bottom", "inset-inline-start", "inset-inline-end"],
  }),
  // Its length along the scrollbar, as `height` or `width` by the orientation, and hidden
  // until it is measured: neither holds in every state. Where it is, is a `transform` written
  // to the element in the page.
  thumb: Part.facts({
    states: { orientation: ["vertical", "horizontal"], scrolling: true },
    sometimes: ["height", "width", "visibility"],
  }),
  corner: Part.facts({
    writes: ["position", "insetBlockEnd", "insetInlineEnd", "inlineSize", "blockSize"],
  }),
};

// What effect/ui/kit writes on a toast's elements.
export const toast = {
  // The front toast's height, once it is measured.
  viewport: Part.facts({ vars: { toastFrontmostHeight: ["length", "0px"] } }),
  // The toast's place from the front, the height of the toasts in front of it, and the front
  // toast's height, which it inherits from the viewport. That one has no value to read
  // otherwise: until the viewport writes it, a size that reads it is the property's own `auto`.
  root: Part.facts({
    focusable: true,
    // Which way a finger scrolls the page over a toast a swipe dismisses.
    sometimes: ["touch-action"],
    vars: {
      toastIndex: ["number", 0],
      toastOffsetY: ["length", "0px"],
      toastFrontmostHeight: "length",
      toastHeight: "length",
    },
  }),
  // On the content of a toast behind the front one. The one state the parts object does not
  // carry per toast.
  content: Part.facts({ states: { behind: true } }),
};

/**
 * What effect/ui/kit's Select writes on its popup and on its list while the popup lies over the
 * trigger: the one that holds the items scrolls them.
 */
const aligned = ["position", "max-height", "overflow-x", "overflow-y", "scrollbar-width"] as const;

export const select = {
  popup: Part.facts({ vars: placed, sometimes: aligned }),
  list: Part.facts({ sometimes: aligned }),
};

/**
 * What effect/ui/kit's VirtualList writes on its list and on a row. By the layout: the list's
 * padding stands in for the rows it does not render, and a row is placed and, with
 * `measure: false`, sized.
 */
export const virtualList = {
  // The browser's scroll anchoring would move the list as rows are measured. A stop of the
  // keyboard while its content overflows.
  viewport: Part.facts({ focusable: true, sometimes: ["overflow-anchor"] }),
  list: Part.facts({
    sometimes: [
      "position",
      "padding-block-start",
      "padding-block-end",
      "padding-inline-start",
      "padding-inline-end",
      "overflow-anchor",
    ],
  }),
  item: Part.facts({
    sometimes: [
      "box-sizing",
      "block-size",
      "inline-size",
      "position",
      "inset-inline",
      "top",
      "transform",
      "margin-block-start",
      "margin-inline-start",
    ],
  }),
};
