import type { GeometryFinding, GeometryOptions } from "../geometry.ts";

import * as Predicate from "effect/Predicate";

import { ancestry, located, scrollport, selectorOf } from "./dom.ts";
import { labels } from "./labels.ts";
import { borderPaint } from "./paint.ts";
import { type Box, cornersOf, isInsideRounded, meet, viewportBox } from "./pixels.ts";

export type Report = (
  tag: GeometryFinding["_tag"],
  at: string,
  property: string,
  expected: number,
  actual: number,
) => void;

// A group must fit its containing box and its members must fit the group, even
// when overflow is visible. Inline ancestors may span multiple unrelated boxes.
export const containment = (
  root: Element,
  node: Element,
  report: Report,
  options?: GeometryOptions,
) => {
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
    checkAncestor(parent, boundary, box, compare, parent === root ? options : undefined);
  }
};

const checkAncestor = (
  parent: Element,
  root: Element | undefined,
  box: DOMRect,
  compare: (edge: string, distance: number) => void,
  options?: GeometryOptions,
) => {
  const css = getComputedStyle(parent);
  const own = parent === root;

  if (!own && css.overflowX === "visible" && css.overflowY === "visible") return;

  if (!parent.getClientRects().length) return;
  const bounds = parent.getBoundingClientRect();
  const label = located(parent);

  const { left, top, right, bottom } = scrollport(parent, options && scrollAxis(parent, options));

  if (own || css.overflowX !== "visible") {
    compare(label + " left", (css.overflowX === "visible" ? bounds.left : left) - box.left);
    compare(label + " right", box.right - (css.overflowX === "visible" ? bounds.right : right));
  }

  if (own || css.overflowY !== "visible") {
    compare(label + " top", (css.overflowY === "visible" ? bounds.top : top) - box.top);
    compare(label + " bottom", box.bottom - (css.overflowY === "visible" ? bounds.bottom : bottom));
  }
};

export const disabled = ":disabled,[aria-disabled=true],[inert]";

export const scrollAxis = (root: Element, options: Pick<GeometryOptions, "scrollAxis">) => {
  const { scrollAxis: axis } = options;

  if (!axis) return undefined;
  const css = getComputedStyle(root);
  const overflow = axis === "x" ? css.overflowX : css.overflowY;

  const excess =
    axis === "x" ? root.scrollWidth - root.clientWidth : root.scrollHeight - root.clientHeight;

  return excess > 0 && ["auto", "scroll"].includes(overflow) ? axis : undefined;
};

export const inView = (
  root: Element,
  node: Element,
  options: Pick<GeometryOptions, "scrollAxis">,
) => {
  const axis = scrollAxis(root, options);

  if (!axis) return true;
  const box = node.getBoundingClientRect();
  const bounds = scrollport(root, axis);

  return axis === "x"
    ? box.left >= bounds.left && box.right <= bounds.right
    : box.top >= bounds.top && box.bottom <= bounds.bottom;
};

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
      style.textDecorationLine === "none" ? "" : style.textDecoration,
      style.opacity,
      style.outlineStyle === "none" ? "" : style.outline,
      ...borderPaint(style),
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

export const indicators = (root: Element, node: Element, marker: string, tolerance = 0.001) =>
  [...root.querySelectorAll(marker)].filter((part) => {
    const box = part.getBoundingClientRect();
    const target = node.getBoundingClientRect();

    if (
      !box.width ||
      !box.height ||
      !part.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    )
      return false;

    const strip = root.getBoundingClientRect();

    // offsetWidth rounds fractional CSS pixels. A line marker can sit on
    // the strip's border outside its tab, but must still line up with that tab.
    const fits = (a: number, b: number, lo: number, hi: number) => {
      const rounding = Number.isInteger(b - a) && !Number.isInteger(hi - lo) ? 0.5 : 0;
      const limit = Math.max(tolerance, rounding);

      return a >= lo - limit && b <= hi + limit;
    };

    const x = fits(box.left, box.right, target.left, target.right);
    const y = fits(box.top, box.bottom, target.top, target.bottom);

    return (
      (x && y) ||
      (x &&
        box.height <= target.height / 4 &&
        fits(box.top, box.bottom, strip.top, strip.bottom)) ||
      (y && box.width <= target.width / 4 && fits(box.left, box.right, strip.left, strip.right))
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

    if (options.indicator && indicators(root, node, options.indicator, options.tolerance).length)
      continue;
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
    containment(
      root,
      node,
      (_, at, property, expected, actual) =>
        report("FocusObscured", at, property, expected, actual),
      options,
    );

    if (!node.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
      report("FocusObscured", located(node), "visible focus", 1, 0);
  }

  if ((options.hitOwnership || focused) && !node.closest(disabled)) {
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

const area = (box: Box) => box.right > box.left && box.bottom > box.top;

// A clip path can hide a nonempty layout box. Let the browser resolve the
// shape. Include elements behind overlays and labels that ignore the pointer.
const reachesPath = (node: Element, box: Box) => {
  const view = meet(box, viewportBox());

  if (!area(view)) return true;

  const sheet = new CSSStyleSheet();

  if (getComputedStyle(node).pointerEvents === "none") {
    sheet.replaceSync(selectorOf(node) + "{pointer-events:auto!important}");
    document.adoptedStyleSheets.push(sheet);
  }

  try {
    const samples = [0.5, 0.1, 0.9, 0.25, 0.75];

    return samples.some((x) =>
      samples.some((y) =>
        document
          .elementsFromPoint(
            view.left + (view.right - view.left) * x,
            view.top + (view.bottom - view.top) * y,
          )
          .includes(node),
      ),
    );
  } finally {
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((entry) => entry !== sheet);
  }
};

const visiblePanelBox = (node: Element, box: Box) => {
  let shown = box;
  let path = false;

  for (const ancestor of ancestry(node)) {
    const css = getComputedStyle(ancestor);

    if (css.clipPath !== "none") path = true;
    const paint = /\b(paint|strict|content)\b/.test(css.contain);
    const x = paint || css.overflowX === "hidden" || css.overflowX === "clip";
    const y = paint || css.overflowY === "hidden" || css.overflowY === "clip";

    if (!x && !y) continue;
    const bounds = scrollport(ancestor, undefined);
    shown = meet(shown, {
      left: x ? bounds.left : shown.left,
      right: x ? bounds.right : shown.right,
      top: y ? bounds.top : shown.top,
      bottom: y ? bounds.bottom : shown.bottom,
    });
  }

  return area(shown) && (!path || reachesPath(node, shown));
};

const panelVisible = (node: Element) =>
  node.checkVisibility({ visibilityProperty: true, opacityProperty: true }) &&
  !node.closest("[inert],[aria-hidden=true]");

const panelContains = (panel: Element, expected: string) => {
  const walker = document.createTreeWalker(panel, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let text = "";

  for (let part = walker.nextNode(); part; part = walker.nextNode()) {
    const node = part.parentElement;

    if (!node || !panelVisible(node)) continue;
    range.selectNodeContents(part);

    if ([...range.getClientRects()].some((box) => visiblePanelBox(node, box)))
      text += part.textContent;
  }

  return text.replaceAll(/\s+/g, " ").includes(expected.replaceAll(/\s+/g, " "));
};

const checkPanels = (
  root: Element,
  items: readonly Element[],
  options: GeometryOptions,
  report: Report,
) => {
  const selected = items.filter((item) => item.getAttribute("aria-selected") === "true");
  const [active] = selected;

  if (options.selection !== "single")
    report("PanelRelationship", located(root), "active tabs", 1, selected.length);

  if (!active) return;
  const id = active.getAttribute("aria-controls");
  const targets = id ? document.querySelectorAll("#" + CSS.escape(id)) : [];
  const panel = targets[0];
  const at = located(active);
  report("PanelRelationship", at, "unique aria-controls target", 1, targets.length);

  if (!panel) return;

  const linked =
    active.id !== "" &&
    document.querySelectorAll("#" + CSS.escape(active.id)).length === 1 &&
    panel.getAttribute("role") === "tabpanel" &&
    panel.getAttribute("aria-labelledby")?.split(/\s+/).includes(active.id);

  report("PanelRelationship", at, "tabpanel labelled by active tab", 1, Number(Boolean(linked)));

  const visible = (node: Element) =>
    panelVisible(node) && [...node.getClientRects()].some((box) => visiblePanelBox(node, box));

  const scope = Predicate.isString(options.panels)
    ? [...document.querySelectorAll(options.panels)]
    : [...document.querySelectorAll("[role=tabpanel]")].filter((node) =>
        items.some(
          (tab) =>
            (tab.id && node.getAttribute("aria-labelledby")?.split(/\s+/).includes(tab.id)) ||
            (node.id && tab.getAttribute("aria-controls") === node.id),
        ),
      );

  const shown = scope.filter(visible);
  report("PanelRelationship", located(root), "visible panels", 1, shown.length);
  report("PanelRelationship", at, "controlled panel visible", 1, Number(shown.includes(panel)));
  const expected = options.panelText?.[items.indexOf(active)];

  if (expected)
    report(
      "PanelRelationship",
      at,
      "panel contains " + JSON.stringify(expected),
      1,
      Number(panelContains(panel, expected)),
    );
};

const checkMemberBounds = (
  root: Element,
  node: Element,
  visible: boolean,
  options: GeometryOptions,
  report: Report,
) => {
  if (!visible && (options.containment || options.paint === "pixels")) {
    const horizontal = options.scrollAxis === "x";
    const available = horizontal ? root.clientWidth : root.clientHeight;
    const box = node.getBoundingClientRect();
    const extent = horizontal ? box.width : box.height;

    if (extent > available + 0.5)
      report("Containment", located(node), "item fits scrollport", available, extent);
  }

  if (options.containment)
    containment(
      root,
      node,
      (tag, at, edge, expected, actual) => {
        const along = options.scrollAxis === "x" ? / (left|right)$/ : / (top|bottom)$/;

        if (visible || !along.test(edge)) report(tag, at, edge, expected, actual);
      },
      options,
    );
};

export const groupChecks = (
  root: Element,
  items: readonly Element[],
  visual: readonly Element[],
  options: GeometryOptions,
  report: Report,
) => {
  if (options.count)
    report("Membership", located(root), "visible members", options.count, items.length);

  if (options.panels) checkPanels(root, items, options, report);

  if (options.containment) containment(root, root, report);

  if (options.visualOrder) checkOrder(root, items, visual, options, report);

  if (options.distinct || options.selection) distinct(root, items, options, report);

  if (options.textCollision || options.baseline) labels(items, options, report);

  for (const node of items) {
    const visible = inView(root, node, options);

    checkMemberBounds(root, node, visible, options, report);

    if (!visible && !node.matches(":focus-within")) continue;

    if (node.closest(disabled) && !node.matches(":focus-within")) continue;

    checkTarget(root, node, options, report);
  }
};
