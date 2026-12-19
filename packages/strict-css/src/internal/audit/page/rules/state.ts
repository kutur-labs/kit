// WCAG 1.4.1 and 1.4.11 under forced colors: the system replaces every color, so a state drawn in
// a color of the page's own disappears. Each element in a state is held to a look its peers in
// another state do not share.
import * as Effect from "effect/Effect";

import { State, StateReason } from "../../finding.ts";
import { observe, describe, Dom, type LocatedObservation, type Page, selectorOf } from "../dom.ts";
import { paintOf } from "../paint.ts";
import { ask, type Ask } from "../pixels.ts";
import { labelBoxes, peakContrast } from "../state-paint.ts";

const aria = ["aria-checked", "aria-selected", "aria-pressed", "aria-current"];

const peersOf = (element: Element) => {
  const role = element.getAttribute("role");

  return role === null ? `${element.tagName.toLowerCase()}:not([role])` : `[role="${role}"]`;
};

// The nearest container that holds another element of the same role.
const containerOf = (element: Element, peers: string): Element | null => {
  const parent = element.parentElement;

  return parent === null || parent.querySelectorAll(peers).length > 1
    ? parent
    : containerOf(parent, peers);
};

// What a shape draws besides its paint: its box and its length, which tell a dash from a tick
// that is painted like it.
const outlineOf = (element: Element) => {
  if (!(element instanceof SVGGeometryElement)) return "";
  const { x, y, width, height } = element.getBBox();

  return [x, y, width, height, element.getTotalLength()].map((value) => value.toFixed(2)).join(",");
};

// Forced colors can place a backplate behind text even when the computed
// system colors form a valid pair. A flat text rectangle has no visible glyphs.
const label = (element: Element, peer: Element | undefined, current: string) =>
  ask(element, (shoot) =>
    Effect.map(shoot({}), (image) => {
      const at = describe(element);

      const missing = labelBoxes(element).some(
        (box) =>
          box.right - box.left >= 4 &&
          box.bottom - box.top >= 4 &&
          box.left >= 0 &&
          box.top >= 0 &&
          box.bottom <= innerHeight &&
          box.right <= innerWidth &&
          element.contains(
            document.elementFromPoint((box.left + box.right) / 2, (box.top + box.bottom) / 2),
          ) &&
          peakContrast(image, box) < 1.1,
      );

      return missing
        ? [
            observe(
              element,
              new State({
                at,
                pseudo: null,
                wcag: ["1.4.3"],
                state: current,
                twin: peer ? describe(peer) : "",
                reason: StateReason.cases.InvisibleLabel.make({}),
                message:
                  at +
                  " has no visible text under forced colors. Check the rendered text against its backplate.",
              }),
            ),
          ]
        : [];
    }),
  );

// Firefox changes ButtonFace under the pointer in some system themes. Count
// only persistent selection cues. A named highlight or kept fill stays as drawn.
const selectionPaint = (page: Page, element: Element) => {
  const css = getComputedStyle(element);

  if (!element.matches("button:hover") || css.forcedColorAdjust !== "auto")
    return paintOf(page, element);
  const background = css.backgroundColor;
  const sheet = new CSSStyleSheet();

  const set = (color: string) =>
    sheet.replaceSync(selectorOf(element) + "{background-color:" + color + "!important}");

  document.adoptedStyleSheets.push(sheet);

  try {
    set("revert");

    if (css.backgroundColor === background) set("ButtonFace");
    else sheet.replaceSync("");

    return paintOf(page, element);
  } finally {
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((entry) => entry !== sheet);
  }
};

export const state = Effect.fn("Audit.rule.State")(function* () {
  const page = yield* Dom;

  const attributes = [...new Set([...aria, ...[...(page.options.states ?? [])].sort()])];

  const stateOf = (element: Element) =>
    attributes
      .flatMap((attribute) => {
        const value = element.getAttribute(attribute);

        return value === null || value === "false" ? [] : [`${attribute}="${value}"`];
      })
      .join(" ");

  const lookOf = (element: Element) =>
    [element, ...element.querySelectorAll("*")]
      .map((part) => `${selectionPaint(page, part)}${outlineOf(part)}`)
      .join("/");

  const selector = attributes.map((attribute) => `[${attribute}]`).join(", ");

  const ownsPalette = (element: Element) =>
    element.matches(
      "button,input,select,textarea,:any-link,[role=button],[role=tab],[role=option]",
    ) && getComputedStyle(element).forcedColorAdjust === "none";

  return page.elements
    .filter((element) => element.matches(selector) || ownsPalette(element))
    .flatMap<LocatedObservation | Ask>((element) => {
      const current = stateOf(element);
      const peers = peersOf(element);
      const container = containerOf(element, peers);

      if (current === "" || container === null)
        return ownsPalette(element) && labelBoxes(element).length
          ? [label(element, undefined, current || "forced colors")]
          : [];
      const look = lookOf(element);

      const others = [...container.querySelectorAll(peers)].filter(
        (peer) => peer !== element && page.elements.includes(peer) && stateOf(peer) !== current,
      );

      const twin = others.find((peer) => lookOf(peer) === look);
      const peer = others[0];

      if (!twin)
        return (peer || ownsPalette(element)) && labelBoxes(element).length
          ? [label(element, peer, current)]
          : [];
      const at = describe(element);
      const other = describe(twin);

      return [
        observe(
          element,
          new State({
            at,
            pseudo: null,
            wcag: ["1.4.1", "1.4.11"],
            state: current,
            twin: other,
            reason: StateReason.cases.PaintsAlike.make({}),
            message: `${at} (${current}) paints the same as ${other} under forced colors, so its state disappears when the system replaces colors (WCAG 1.4.1, 1.4.11). Draw the state in a system color, such as Highlight, or with a border or mark.`,
          }),
        ),
      ];
    });
});
