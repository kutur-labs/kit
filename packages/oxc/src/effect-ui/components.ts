import type { ESTree } from "@oxlint/plugins";

import { type Imports, resolve } from "../rules/imports.ts";

/** The package of the drawn components, imported by module, as `@kutur-kit/effect-ui/dialog`. */
export const library = "@kutur-kit/effect-ui";

/**
 * For each component a module of the library exports from effect/ui/kit, the parts its `view`
 * gets that the module has a drawn function for: `DialogPopup` draws `dialog.popup`. A test
 * derives the table from the library's source, so add a part in the change that adds its
 * function.
 */
export const drawnParts: ReadonlyMap<string, ReadonlyArray<string>> = new Map([
  ["Accordion", ["root"]],
  ["AccordionItem", ["header", "panel", "root", "trigger"]],
  ["AlertDialog", ["backdrop", "description", "popup", "title", "viewport"]],
  [
    "Autocomplete",
    [
      "clear",
      "empty",
      "group",
      "groupLabel",
      "input",
      "inputGroup",
      "item",
      "label",
      "list",
      "popup",
      "positioner",
      "row",
      "separator",
      "status",
      "trigger",
    ],
  ],
  ["Avatar", ["fallback", "image", "root"]],
  ["Calendar", ["cell", "day", "grid", "heading", "next", "previous", "root", "weekday"]],
  ["Checkbox", ["indicator", "root"]],
  ["CheckboxGroup", ["root"]],
  ["Collapsible", ["panel", "root", "trigger"]],
  [
    "Combobox",
    [
      "chip",
      "chipRemove",
      "chips",
      "clear",
      "empty",
      "group",
      "groupLabel",
      "input",
      "inputGroup",
      "item",
      "label",
      "list",
      "popup",
      "positioner",
      "row",
      "separator",
      "status",
      "trigger",
    ],
  ],
  [
    "ContextMenu",
    [
      "backdrop",
      "checkboxItem",
      "checkboxItemIndicator",
      "clear",
      "empty",
      "group",
      "groupLabel",
      "input",
      "item",
      "linkItem",
      "list",
      "popup",
      "positioner",
      "radioGroup",
      "radioItem",
      "radioItemIndicator",
      "separator",
      "submenuTrigger",
    ],
  ],
  ["DateField", ["input"]],
  ["DatePicker", ["input", "popup", "positioner", "trigger"]],
  ["Dialog", ["backdrop", "close", "description", "popup", "title", "viewport"]],
  [
    "Drawer",
    ["backdrop", "close", "content", "description", "popup", "swipeArea", "title", "viewport"],
  ],
  ["DrawerProvider", ["indent", "indentBackground"]],
  ["Field", ["description", "error", "label", "root"]],
  ["Fieldset", ["legend", "root"]],
  ["FileDrop", ["root"]],
  ["Form", ["root"]],
  [
    "Menu",
    [
      "backdrop",
      "checkboxItem",
      "checkboxItemIndicator",
      "clear",
      "empty",
      "group",
      "groupLabel",
      "input",
      "item",
      "linkItem",
      "list",
      "popup",
      "positioner",
      "radioGroup",
      "radioItem",
      "radioItemIndicator",
      "separator",
      "submenuTrigger",
    ],
  ],
  ["Menubar", ["root"]],
  ["Meter", ["indicator", "label", "root", "track", "value"]],
  ["NavigationMenu", ["item", "link", "list", "root"]],
  [
    "NumberField",
    ["decrement", "group", "increment", "input", "root", "scrubArea", "scrubAreaCursor"],
  ],
  ["OTPField", ["input", "root"]],
  ["Popover", ["arrow", "backdrop", "description", "popup", "positioner", "title"]],
  ["PreviewCard", ["arrow", "popup", "positioner"]],
  ["Progress", ["indicator", "label", "root", "track", "value"]],
  ["RadioGroup", ["indicator", "radio", "root"]],
  ["RangeCalendar", ["day"]],
  ["ScrollArea", ["content", "corner", "root", "scrollbar", "viewport"]],
  [
    "Select",
    ["group", "groupLabel", "item", "label", "popup", "positioner", "separator", "trigger"],
  ],
  ["Slider", ["control", "indicator", "root", "thumb", "track", "value"]],
  ["Switch", ["root", "thumb"]],
  ["Tabs", ["indicator", "list", "panel", "root", "tab"]],
  ["TimeField", ["input"]],
  ["ToastProvider", ["action", "close", "content", "description", "root", "title", "viewport"]],
  ["ToggleGroup", ["item", "root"]],
  ["Toolbar", ["button", "group", "input", "link", "root", "separator"]],
  ["Tooltip", ["arrow", "popup", "positioner"]],
  ["VirtualList", ["item", "list", "table", "viewport"]],
]);

/**
 * The components whose elements one function draws, bound to what they share: `TabsElements(h,
 * tabs)` gives a function for each part of `Tabs`, as `.tab(item)`.
 */
export const boundBy: ReadonlyMap<string, string> = new Map([["Tabs", "TabsElements"]]);

/**
 * The components whose parts another component's functions draw: a `ContextMenu` is a menu at the
 * pointer, drawn with `Menu`'s, and a `ToastProvider`'s parts are the toasts', named `Toast`.
 */
export const drawnAs: ReadonlyMap<string, string> = new Map([
  ["ContextMenu", "Menu"],
  ["ToastProvider", "Toast"],
]);

/** The function that draws a component's part: `DialogPopup` for `Dialog` and `popup`. */
export const drawnFunction = (component: string, part: string) =>
  `${drawnAs.get(component) ?? component}${part.slice(0, 1).toUpperCase()}${part.slice(1)}`;

/**
 * The export of the library `node` names, with its module: `Button` and
 * `@kutur-kit/effect-ui/button` for the callee of `Button(h)`.
 */
export const libraryExportOf = (node: ESTree.Node, imports: Imports) => {
  const resolved = resolve(node, imports);

  return resolved?.source.startsWith(`${library}/`) === true
    ? { name: resolved.path, module: resolved.source }
    : undefined;
};

/**
 * The drawn function a call's callee names: an export of the library that starts with a capital,
 * as `Button`, `DialogPopup` and the icons do.
 */
export const drawnOf = (node: ESTree.Node, imports: Imports) => {
  const exported = libraryExportOf(node, imports);

  return exported !== undefined && /^[A-Z]\w*$/.test(exported.name) ? exported.name : undefined;
};
