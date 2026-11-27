import type { ESTree, SourceCode } from "@oxlint/plugins";

import { keyOf } from "../rules/imports.ts";
import { variableOf } from "../rules/scope.ts";

/**
 * The call that hands `fn` a component's parts: `fn` is the `view` of the options the component
 * takes second, as in `Dialog(h, { view: (dialog) => … })`. A component's own
 * `view: (h, model) => …` is in the one argument of `make`, so it is not one.
 */
const partsCallOf = (fn: ESTree.Node): ESTree.CallExpression | undefined => {
  const property = fn.parent;

  if (property?.type !== "Property" || property.value !== fn || keyOf(property) !== "view") {
    return undefined;
  }

  const options = property.parent;
  const call = options.parent;

  return options.type === "ObjectExpression" &&
    call?.type === "CallExpression" &&
    call.arguments[1] === options
    ? call
    : undefined;
};

/**
 * The component call whose `view` gets `node` as its parts object: `Dialog(h, { … })` for `dialog`
 * in `view: (dialog) => dialog.trigger(h.button)`. `undefined` for anything else, a parts object
 * that reached a helper function as its parameter included.
 */
const ownerOf = (sourceCode: SourceCode, node: ESTree.Node): ESTree.CallExpression | undefined => {
  if (node.type !== "Identifier") return undefined;

  for (const { type, node: fn } of variableOf(sourceCode, node)?.defs ?? []) {
    if (type === "Parameter") return partsCallOf(fn);
  }

  return undefined;
};

/**
 * The part a call applies, with the call that draws the part's component: `trigger` and
 * `Dialog(h, { … })` for `dialog.trigger(h.button)` in that call's `view`.
 */
export const partOf = (
  sourceCode: SourceCode,
  call: ESTree.CallExpression,
): Readonly<{ name: string; owner: ESTree.CallExpression }> | undefined => {
  const { callee } = call;

  if (callee.type !== "MemberExpression" || callee.computed) return undefined;

  const owner = ownerOf(sourceCode, callee.object);

  return owner === undefined || callee.property.type !== "Identifier"
    ? undefined
    : { name: callee.property.name, owner };
};

/** The `element` an options object names, as in `tabs.tab({ element: h.button, value })`. */
const elementIn = (options: ESTree.ObjectExpression) =>
  options.properties.find(
    (property) => property.type === "Property" && keyOf(property) === "element",
  );

/**
 * The builder a call draws its element on, when the call is a part or a view function: the
 * argument of `dialog.trigger(h.button)`, or the `element` of `tabs.tab({ element: h.button })`
 * and of `Save(h, { element: h.button })`. A part's result is that builder again, so what is
 * chained on the two reaches one element.
 */
export const elementOf = (
  sourceCode: SourceCode,
  call: ESTree.CallExpression,
): ESTree.Node | undefined => {
  const [first, second] = call.arguments;
  const part = partOf(sourceCode, call);
  const options = part === undefined ? second : first;

  if (options?.type === "ObjectExpression") {
    const element = elementIn(options);

    return element?.type === "Property" ? element.value : undefined;
  }

  return part === undefined || first?.type === "SpreadElement" ? undefined : first;
};

/**
 * The call that takes `node` as the builder of its element, the reverse of `elementOf`:
 * `dialog.trigger(…)` for its argument, and `Save(h, { element: … })` for its `element`.
 */
export const takerOf = (
  sourceCode: SourceCode,
  node: ESTree.Node,
): ESTree.CallExpression | undefined => {
  const { parent } = node;

  const call =
    parent?.type === "Property" && parent.parent.type === "ObjectExpression"
      ? parent.parent.parent
      : parent;

  return call?.type === "CallExpression" && elementOf(sourceCode, call) === node ? call : undefined;
};
