import type { RecordCheck } from "./group.ts";

import {
  Issue,
  type Command,
  type ControlGroup,
  type GeometryFinding,
  type GeometryOptions,
  type StabilityOptions,
} from "../geometry.ts";
import { located, selectorOf, sharesId } from "./dom.ts";
import { helper } from "./text-contract.ts";

export const inputAction = "input:is([type=button],[type=submit],[type=reset])";

const action = "button,[role=button]," + inputAction;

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
  getComputedStyle(node).visibility === "visible" &&
  !helper(node);

const unique = (node: Element) => {
  if (sharesId(node)) throw new Error("Ambiguous control selector #" + CSS.escape(node.id));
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

const add = (map: Map<Element, Element[]>, root: Element, item: Element) => {
  const list = map.get(root) ?? [];
  list.push(item);
  map.set(root, list);
};

// A wrapper may contain other wrappers. Stop at a semantic boundary or
// a second control so that a grid of independent rows stays independent.
const includeWrapped = (scope: Element, groups: Map<Element, Element[]>, controls: Element[]) => {
  const single = new Map<Element, Element | null>();

  for (const item of controls) {
    for (let node = item.parentElement; node && node !== scope; node = node.parentElement) {
      if (node.matches(control + "," + composite)) break;
      single.set(node, single.has(node) ? null : item);
    }
  }

  for (const [wrapper, item] of single) {
    const outer = wrapper.parentElement;

    if (!item || !outer || outer.matches(composite)) continue;

    if (/flex|grid/.test(getComputedStyle(outer).display)) add(groups, outer, item);
  }
};

const groupsIn = (scope: Element) => {
  const groups = new Map<Element, Element[]>();
  const keys = new Map<Element, Element[]>();

  for (const item of scope.querySelectorAll("kbd")) {
    const parent = item.parentElement;

    if (parent?.closest(shortcut) && visible(item)) add(keys, parent, item);
  }

  const controls = [...scope.querySelectorAll(control)].filter(visible);

  for (const item of controls) {
    const parent = item.parentElement;

    if (!parent) continue;

    const owner = item.closest(composite);

    if (owner && scope.contains(owner)) add(groups, owner, item);

    if (owner !== parent) add(groups, parent, item);
  }

  includeWrapped(scope, groups, controls);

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

    // An exclusion accounts for only the members selected by this contract.
    // The group itself still validates and measures the remaining members.
    return new Set(group.exclude ? root.querySelectorAll(group.items) : items);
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
  const walker = document.createTreeWalker(item, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let label = "";

  for (let part = walker.nextNode(); part; part = walker.nextNode()) {
    const parent = part.parentElement;

    if (
      !parent ||
      parent.closest("svg") ||
      helper(parent) ||
      getComputedStyle(parent).visibility !== "visible"
    )
      continue;
    range.selectNodeContents(part);

    if (range.getClientRects().length) label += part.textContent;
  }

  const text = label.trim();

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
