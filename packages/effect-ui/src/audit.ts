import type * as Audit from "@kutur-kit/strict-css/Audit";

// What the audit of @kutur-kit/strict-css needs to know of this package's pages: its fields,
// the attributes effect/ui/kit marks an entry, a state and a disabled part with, and the inline
// styles it writes in some states only. Data for `Audit.Options`: the checks are strict-css's.
import * as Geometry from "@kutur-kit/strict-css/Geometry";

import { segmentLayout } from "./segment-layout.ts";

/**
 * The text fields this package draws, for the audit's `hairline` option: each rests at a
 * hairline of shadow on a fill of its own, turns the hairline to 3:1 under the pointer and shows
 * a ring under focus. The input group of a Combobox or an Autocomplete is such a field around an
 * input that draws nothing of its own.
 */
export const hairline = "input, textarea, [data-combobox-group]";

/**
 * The options of `@kutur-kit/strict-css/Audit` for a page this package draws. Give a host them
 * with your own after them: `Audit.layerVitest(page, { defaults: [preset, own] })`.
 *
 * - `hairline`: the package's fields.
 * - `settling`: effect/ui/kit marks a popup or a panel with `data-starting-style` for its first
 *   frame and with `data-ending-style` while it leaves. A run waits until neither is on the page.
 * - `states`: the states effect/ui/kit writes beside ARIA's: a pressed control, a focused field's
 *   parts and today's date. Under forced colors each needs a look of its own.
 * - `disabled`: a part effect/ui/kit marks disabled, which no rule checks.
 * - `inline.sometimes`: what effect/ui/kit writes inline in some states only and the look sets
 *   for the others. A part's facts list every other property it writes inline, which no look
 *   then sets, so a release of effect that writes one more is an `Inline` finding.
 */
export const preset: Audit.Options = {
  hairline,
  settling: ["data-starting-style", "data-ending-style"],
  states: ["data-active", "data-focused", "data-today"],
  disabled: "[data-disabled]",
  inline: {
    sometimes: {
      // A list laid over its trigger is sized inline.
      "[role=listbox]": ["max-block-size", "overflow-block"],
      // A tooltip's positioner has padding only on the side that faces its trigger, which
      // effect/ui/kit writes inline from the side it ends up on. It marks the positioner with no
      // attribute of a tooltip's own, and a popup that describes no trigger has no role, so this
      // names every positioner: a tooltip's is the one effect/ui/kit writes padding on.
      "[role=presentation][data-side]": [
        "padding-block-start",
        "padding-inline-end",
        "padding-block-end",
        "padding-inline-start",
      ],
      // A menu hides the items its filter leaves out inline.
      "[role=menuitem]": ["display"],
    },
  },
};

/** Override root when the page contains more than one segmented control of this kind. */
export const toggleGroup = {
  root: "[role=group]:has(> button[aria-pressed])",
  items: "button[aria-pressed]",
  ...Geometry.contract(segmentLayout),
  name: "ToggleGroup",
  selection: "optional",
  keyboard: "toggle",
  scroll: true,
  textCollision: true,
  transientOverlap: true,
  distinct: "aria-pressed",
  clickOutcome: "toggle",
  states: "all",
  paint: "pixels",
} as const satisfies Audit.GroupOptions;

/** For segmented tabs. Line tabs have no surrounding well. */
export const segmentedTabs = {
  ...toggleGroup,
  name: "Tabs",
  selection: "single",
  keyboard: "manual",
  disabledFocus: "include",
  distinct: "aria-selected",
  clickOutcome: "select",
  indicator: ":scope > span",
  root: "[role=tablist]",
  items: "[role=tab]",
} as const satisfies Audit.GroupOptions;
