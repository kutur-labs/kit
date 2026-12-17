import type { GeometryFinding, GeometryOptions } from "../geometry.ts";

import { ancestry, located } from "./dom.ts";
import { labels } from "./labels.ts";
import { cornersOf, isInsideRounded } from "./pixels.ts";

export type Report = (
  tag: GeometryFinding["_tag"],
  at: string,
  property: string,
  expected: number,
  actual: number,
) => void;

// A group must fit its containing box and its members must fit the group, even
// when overflow is visible. Inline ancestors may span multiple unrelated boxes.
export const containment = (root: Element, node: Element, report: Report) => {
  const box = node.getBoundingClientRect();
  const at = located(node);

  const compare = (edge: string, distance: number) => {
    if (distance > 0) report("Containment", at, edge, 0, distance);
  };

  compare("viewport left", -box.left);
  compare("viewport right", box.right - document.documentElement.clientWidth);
  compare("viewport top", -box.top);
  compare("viewport bottom", box.bottom - document.documentElement.clientHeight);

  const parents = ancestry(node).slice(1);

  const boundary =
    node === root
      ? parents.find((parent) => !["contents", "inline"].includes(getComputedStyle(parent).display))
      : root;

  for (const parent of parents) {
    checkAncestor(parent, boundary, box, compare);
  }
};

const checkAncestor = (
  parent: Element,
  root: Element | undefined,
  box: DOMRect,
  compare: (edge: string, distance: number) => void,
) => {
  const css = getComputedStyle(parent);
  const own = parent === root;

  if (!own && css.overflowX === "visible" && css.overflowY === "visible") return;

  if (!parent.getClientRects().length) return;
  const bounds = parent.getBoundingClientRect();
  const label = located(parent);
  const left = bounds.left + parent.clientLeft;
  const top = bounds.top + parent.clientTop;

  if (own || css.overflowX !== "visible") {
    compare(label + " left", (css.overflowX === "visible" ? bounds.left : left) - box.left);
    compare(
      label + " right",
      box.right - (css.overflowX === "visible" ? bounds.right : left + parent.clientWidth),
    );
  }

  if (own || css.overflowY !== "visible") {
    compare(label + " top", (css.overflowY === "visible" ? bounds.top : top) - box.top);
    compare(
      label + " bottom",
      box.bottom - (css.overflowY === "visible" ? bounds.bottom : top + parent.clientHeight),
    );
  }
};

export const disabled = ":disabled,[aria-disabled=true],[inert]";

// A fractional query can hit the next CSS pixel in Chromium and WebKit. Confirm
// at the integer coordinate before blaming a neighbour that only touches the edge.
const stolen = (node: Element) => {
  const box = node.getBoundingClientRect();
  const corners = cornersOf(node, box.width, box.height);

  for (
    let y = Math.max(0, Math.ceil(box.top));
    y < Math.min(innerHeight, Math.floor(box.bottom));
    y++
  ) {
    for (
      let x = Math.max(0, Math.ceil(box.left));
      x < Math.min(innerWidth, Math.floor(box.right));
      x++
    ) {
      if (!isInsideRounded(box, corners, x + 0.5, y + 0.5)) continue;
      const owner = document.elementFromPoint(x + 0.5, y + 0.5);

      if (
        owner &&
        !node.contains(owner) &&
        !node.contains(document.elementFromPoint(x, y)) &&
        [x + 0.01, x + 0.99].every((px) =>
          [y + 0.01, y + 0.99].every((py) => isInsideRounded(box, corners, px, py)),
        )
      )
        return { owner, x, y };
    }
  }

  return undefined;
};

const paintKey = (node: Element) => {
  const key = (style: CSSStyleDeclaration) =>
    [
      style.backgroundColor,
      style.backgroundImage,
      style.color,
      style.boxShadow,
      style.fontWeight,
      style.textDecoration,
      style.opacity,
      style.outlineStyle === "none" ? "" : style.outline,
      ...["top", "right", "bottom", "left"].map((edge) => style.getPropertyValue("border-" + edge)),
    ].join("|");

  const parts = [node, ...node.querySelectorAll("*")].filter((part) =>
    part.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
  );

  return parts
    .map((part) =>
      [
        key(getComputedStyle(part)),
        ...["::before", "::after"].map((pseudo) => {
          const style = getComputedStyle(part, pseudo);

          return ["none", "normal"].includes(style.content) ||
            style.display === "none" ||
            style.visibility === "hidden" ||
            style.opacity === "0"
            ? ""
            : style.content + key(style);
        }),
      ].join("/"),
    )
    .join(";");
};

const checkOrder = (
  root: Element,
  items: readonly Element[],
  visual: readonly Element[],
  options: GeometryOptions,
  report: Report,
) => {
  const order =
    options.axis === "row" && getComputedStyle(root).direction === "rtl"
      ? [...visual].reverse()
      : visual;

  const stops = items.filter(
    (node): node is HTMLElement =>
      node instanceof HTMLElement && node.tabIndex >= 0 && !node.closest(disabled),
  );

  const focus = [...stops].sort((a, b) => (a.tabIndex || Infinity) - (b.tabIndex || Infinity));

  for (const [index, node] of items.entries()) {
    report("VisualOrder", located(node), "visual index", index, order.indexOf(node));

    if (node instanceof HTMLElement && stops.includes(node))
      report("VisualOrder", located(node), "focus index", stops.indexOf(node), focus.indexOf(node));
  }
};

export const indicators = (root: Element, node: Element, marker: string) =>
  [...root.querySelectorAll(marker)].filter((part) => {
    const box = part.getBoundingClientRect();
    const target = node.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;

    return (
      box.width > 0 &&
      box.height > 0 &&
      part.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
      x >= target.left &&
      x <= target.right &&
      y >= target.top &&
      y <= target.bottom
    );
  });

const selectionIntegrity = (
  root: Element,
  items: readonly Element[],
  options: GeometryOptions,
  attribute: string,
  report: Report,
) => {
  if (options.selection) {
    const selected = items.filter((node) => node.getAttribute(attribute) === "true").length;

    for (const node of items) {
      if (!["true", "false"].includes(node.getAttribute(attribute) ?? ""))
        report("SelectionIntegrity", located(node), attribute + " boolean", 1, 0);
    }

    if (options.selection === "single" || (options.selection === "optional" && selected > 1))
      report("SelectionIntegrity", located(root), attribute + " selected count", 1, selected);
  }
};

const distinct = (
  root: Element,
  items: readonly Element[],
  options: GeometryOptions,
  report: Report,
) => {
  const attribute = options.distinct;

  if (!attribute) return;

  selectionIntegrity(root, items, options, attribute, report);

  const unselected = new Map<string, Element>();
  const enabled = items.filter((node) => !node.closest(disabled));

  for (const node of enabled) {
    const value = node.getAttribute(attribute);

    if (value === null && !options.selection)
      throw new Error(located(node) + " lacks " + attribute);

    if (value === "false") unselected.set(paintKey(node), node);
  }

  for (const node of enabled) {
    if (node.getAttribute(attribute) === "false") continue;
    const twin = unselected.get(paintKey(node));

    if (!twin) continue;

    if (options.indicator && indicators(root, node, options.indicator).length) continue;
    report(
      "StateDistinctness",
      located(node) + " / " + located(twin),
      attribute + " distinct paint",
      1,
      0,
    );
  }
};

const checkTarget = (root: Element, node: Element, options: GeometryOptions, report: Report) => {
  const focused = options.focusObscured && node.matches(":focus-within");

  if (focused) {
    containment(root, node, (_, at, property, expected, actual) =>
      report("FocusObscured", at, property, expected, actual),
    );

    if (!node.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
      report("FocusObscured", located(node), "visible focus", 1, 0);
  }

  if (options.hitOwnership || focused) {
    const hit = stolen(node);

    if (hit)
      report(
        focused ? "FocusObscured" : "HitOwnership",
        located(node),
        "point (" + hit.x + ", " + hit.y + ") reaches " + located(hit.owner),
        1,
        0,
      );
  }
};

export const groupChecks = (
  root: Element,
  items: readonly Element[],
  visual: readonly Element[],
  options: GeometryOptions,
  report: Report,
) => {
  if (options.containment) containment(root, root, report);

  if (options.visualOrder) checkOrder(root, items, visual, options, report);

  if (options.distinct || options.selection) distinct(root, items, options, report);

  if (options.textCollision || options.baseline) labels(items, options, report);

  for (const node of items) {
    if (options.containment) containment(root, node, report);

    if (node.closest(disabled)) continue;

    checkTarget(root, node, options, report);
  }
};
