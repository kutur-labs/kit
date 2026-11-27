// First, so the compile guard runs before the marker is defined.
import "./compiled.ts";
import * as stylex from "@stylexjs/stylex";

/** On a calendar's grid, so its cursor cell can show the grid's keyboard focus. */
export const calendarGrid = stylex.defineMarker();

/**
 * On a Tabs indicator, so the active tab can leave its line to the indicator once that shows.
 */
export const tabsIndicator = stylex.defineMarker();

/**
 * On a Combobox's or an Autocomplete's input group, so the input can leave room for the buttons
 * that lie over its end.
 */
export const comboboxGroup = stylex.defineMarker();

/** On a Combobox's or an Autocomplete's trigger, so the clear button can stand before it. */
export const comboboxTrigger = stylex.defineMarker();

/** On a Menu's trigger while its menu is open for it, so the chevron inside can turn over. */
export const menuTriggerOpen = stylex.defineMarker();
