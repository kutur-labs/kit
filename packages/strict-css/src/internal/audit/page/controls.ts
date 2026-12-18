import type { RecordCheck } from "./group.ts";

import {
  Issue,
  type Command,
  type ControlGroup,
  type GeometryFinding,
  type GeometryOptions,
  type StabilityOptions,
} from "../geometry.ts";
import { located, selectorOf } from "./dom.ts";

const action = "button,[role=button],input:is([type=button],[type=submit],[type=reset])";

const field =
  "input:not([type]),input:is([type=text],[type=search],[type=email],[type=url],[type=tel],[type=password],[type=number]),select,textarea,[role=combobox]";

const control = [
  action,
  field,
  "input",
  "[role=menuitemcheckbox],[role=menuitemradio]",
  "[role=tab]",
  "[role=radio]",
  "[role=checkbox]",
  "[role=switch]",
  "[role=menuitem]",
  "[role=slider]",
  "[role=link]",
  "a[href]",
].join(",");

const composite =
  "form,fieldset,[role=toolbar],[role=group],[role=tablist],[role=radiogroup],[role=menubar],[role=menu]";

const visible = (node: Element) =>
  node.getClientRects().length > 0 &&
  node.getBoundingClientRect().width > 0 &&
  node.getBoundingClientRect().height > 0 &&
  getComputedStyle(node).visibility === "visible";

const unique = (node: Element) => {
  const selector = selectorOf(node);

  if (document.querySelectorAll(selector).length !== 1)
    throw new Error("Ambiguous control selector " + selector);

  return selector;
};

const shortcut =
  "button,a[href],[role=button],[role=menuitem],[role=menuitemcheckbox],[role=menuitemradio],kbd";

const isRow = (parent: Element, items: Element[]) => {
  const css = getComputedStyle(parent);

  return (
    items.length === 2 &&
    css.display.endsWith("flex") &&
    css.flexDirection === "row" &&
    css.flexWrap === "nowrap" &&
    items.every((node) => node.parentElement === parent) &&
    items.some((node) => node.matches(field)) &&
    items.some((node) => node.matches(action))
  );
};

const layoutParent = (scope: Element, parent: Element) => {
  const outer = parent.parentElement;

  return outer &&
    scope.contains(outer) &&
    !parent.matches(control + "," + composite) &&
    /flex|grid/.test(getComputedStyle(outer).display)
    ? outer
    : undefined;
};

const add = (map: Map<Element, Element[]>, root: Element, item: Element) => {
  const list = map.get(root) ?? [];
  list.push(item);
  map.set(root, list);
};

const includeWrapped = (scope: Element, groups: Map<Element, Element[]>) => {
  // Only a single-control wrapper is transparent. Two independent field
  // rows in a grid do not form a third group of four controls.
  for (const [parent, members] of groups) {
    const [item] = members;

    if (!item || members.length !== 1 || item.parentElement !== parent) continue;
    const outer = layoutParent(scope, parent);

    if (outer && !outer.matches(composite)) add(groups, outer, item);
  }
};

const groupsIn = (scope: Element) => {
  const groups = new Map<Element, Element[]>();
  const keys = new Map<Element, Element[]>();

  for (const item of scope.querySelectorAll("kbd")) {
    const parent = item.parentElement;

    if (parent?.closest(shortcut) && visible(item)) add(keys, parent, item);
  }

  for (const item of scope.querySelectorAll(control)) {
    const parent = item.parentElement;

    if (!parent || !visible(item)) continue;

    const owner = item.closest(composite);

    if (owner && scope.contains(owner)) add(groups, owner, item);

    if (owner !== parent) add(groups, parent, item);
  }

  includeWrapped(scope, groups);

  return { groups, keys };
};

export const discoverControls = (
  command: Extract<typeof Command.Type, { op: "controls" }>,
  select: (options: StabilityOptions) => { root: Element; items: Element[] },
) => {
  const roots = document.querySelectorAll(command.root);
  const scope = roots[0];

  if (!scope || roots.length !== 1) throw new Error("Expected one controls root " + command.root);

  const contracts = command.declared.map((group) => {
    const { root, items } = select(group);

    if (!scope.contains(root)) throw new Error(group.root + " is outside " + command.root);

    return new Set(items);
  });

  const result: ControlGroup[] = [];
  const { groups, keys } = groupsIn(scope);

  const add = (root: Element, kind: ControlGroup["kind"], items: Element[]) => {
    const [first, ...rest] = items;

    if (!first || !rest.length || contracts.some((set) => items.every((item) => set.has(item))))
      return;
    result.push({ root: unique(root), kind, members: [unique(first), ...rest.map(unique)] });
    contracts.push(new Set(items));
  };

  for (const [root, items] of keys) add(root, "keycaps", items);

  for (const [root, items] of groups) {
    if (isRow(root, items)) add(root, "row", items);
  }

  for (const [root, items] of groups) {
    if (root.matches(composite) || items.some((item) => !item.matches("a[href]")))
      add(root, "group", items);
  }

  return result;
};

const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });

export const keyLabel = (item: Element) => {
  const text = (item instanceof HTMLElement ? item.innerText : item.textContent).trim();

  return [...segmenter.segment(text)].length > 1 ? undefined : text;
};

export const checkKeycaps = (
  options: GeometryOptions,
  items: readonly Element[],
  state: GeometryFinding["state"],
  issues: GeometryFinding[],
  record: RecordCheck,
) => {
  if (!options.keycaps) return;
  const _tag = "Keycap";
  const tolerance = options.tolerance ?? 2;

  for (const item of items) {
    if (keyLabel(item) !== undefined) {
      const { width, height } = item.getBoundingClientRect();

      if (Math.abs(width - height) > tolerance)
        issues.push(
          Issue.make({
            _tag,
            at: located(item),
            state,
            property: "single key width",
            expected: height,
            actual: width,
          }),
        );
      record(item, "keycap", "checked");
    } else record(item, "keycap", "skipped", "Multi-character keys can grow");
  }
};
