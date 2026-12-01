import type { ESTree } from "@oxlint/plugins";

import { type Imports, resolve } from "../rules/imports.ts";

/** The package whose modules export the drawn components, such as `@kutur-kit/effect-ui/dialog`. */
export const library = "@kutur-kit/effect-ui";

/**
 * For each component a module of the library exports from @effect/ui-kit, the parts its `view`
 * gets that the module has a drawn function for: `DialogPopup` draws `dialog.popup`. A test
 * derives the table from the library's source, so add a part in the change that adds its
 * function.
 */
export const drawnParts: ReadonlyMap<string, ReadonlyArray<string>> = new Map([
  ["Dialog", ["backdrop", "close", "description", "popup", "title", "viewport"]],
  ["Field", ["description", "error", "label", "root"]],
  [
    "Select",
    ["group", "groupLabel", "item", "label", "popup", "positioner", "separator", "trigger"],
  ],
]);

/** The function that draws a component's part: `DialogPopup` for `Dialog` and `popup`. */
export const drawnFunction = (component: string, part: string) =>
  `${component}${part.slice(0, 1).toUpperCase()}${part.slice(1)}`;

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
 * as `Button`, `DialogPopup` and the icons do. `buttonStyles` returns styles, not an element.
 */
export const drawnOf = (node: ESTree.Node, imports: Imports) => {
  const exported = libraryExportOf(node, imports);

  return exported !== undefined && /^[A-Z]\w*$/.test(exported.name) ? exported.name : undefined;
};
