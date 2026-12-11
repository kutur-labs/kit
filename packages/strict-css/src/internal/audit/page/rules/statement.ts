// What the build took on the author's word, held to the page: each statement of the look or
// recipe that drew an element, read from the build's manifest by the element's classes. A finding
// is raised only where every drawing that may have drawn the element states it: a drawing of the
// same classes that does not was checked by the build for these very styles.

import type { Page } from "../dom.ts";
import type { Candidate, Drawings } from "../drawings.ts";

import * as Effect from "effect/Effect";

import { Statement, StatementReason } from "../../finding.ts";
import { describe, Dom, hex, ratio, shown, style } from "../dom.ts";
import { alphaOf, behind, pseudos } from "../paint.ts";

// Seen: rendered, not faded out, and more than a pixel each way, as visually hidden text is not.
const isShown = (element: Element) => {
  const { width, height } = element.getBoundingClientRect();

  return (
    element.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
    alphaOf(element) > 0 &&
    width > 1 &&
    height > 1
  );
};

// The inputs whose value is drawn as text: not a slider's, a box's or a picker's.
const valueless = new Set(["range", "checkbox", "radio", "color", "file", "hidden", "image"]);

// The text an element shows of its own: its text nodes, the strings its ::before and ::after
// write, and an input's value or placeholder.
const ownText = (element: Element): ReadonlyArray<string> => {
  const nodes = [...element.childNodes].flatMap((node) =>
    node.nodeType === Node.TEXT_NODE && (node.textContent ?? "").trim() !== ""
      ? [(node.textContent ?? "").trim()]
      : [],
  );

  const generated = pseudos.slice(1).flatMap((pseudo) => {
    const { content } = style(element, pseudo);
    const text = /^"(.*)"$/s.exec(content)?.[1]?.trim() ?? "";

    return text === "" ? [] : [text];
  });

  const field =
    (element instanceof HTMLInputElement && !valueless.has(element.type)) ||
    element instanceof HTMLTextAreaElement
      ? [element.value, element.placeholder].filter((text) => text.trim() !== "")
      : [];

  return [...nodes, ...generated, ...field];
};

// The first text shown in an element or, with `deep`, anywhere inside it; with `drawnHere`, only
// text whose color is this element's: none of its descendants on the way is a drawing that
// sets a color of its own.
const textIn = (
  drawings: Drawings,
  element: Element,
  deep: boolean,
): { readonly text: string; readonly holder: Element } | undefined => {
  if (!isShown(element)) return undefined;
  const [text] = ownText(element);

  if (text !== undefined) return { text, holder: element };

  if (!deep) return undefined;

  for (const child of element.children) {
    const inks = (drawings.of(child) ?? []).some((candidate) => candidate.row.inks);
    const found = inks ? undefined : textIn(drawings, child, deep);

    if (found !== undefined) return found;
  }

  return undefined;
};

const disabledOf = (page: Page) =>
  ["[disabled]", '[aria-disabled="true"]', "[inert]", page.options.disabled]
    .filter((selector) => selector !== undefined)
    .join(", ");

const isDisabled = (page: Page, element: Element): boolean =>
  element.closest(disabledOf(page)) !== null || element.matches(":disabled");

// Whether the element, or a box it lies in, is out of the flow or in the top layer.
const isLayered = (element: Element): boolean => {
  for (let current: Element | null = element; current !== null; current = current.parentElement) {
    const { position } = style(current);

    if (
      position === "absolute" ||
      position === "fixed" ||
      current.matches(":popover-open, :modal, dialog[open]")
    ) {
      return true;
    }
  }

  return false;
};

// How large text is drawn: its computed size by the scale of its box, which a transform or a
// `scale` of an ancestor changes and computed styles do not show.
const drawnSize = (element: Element) => {
  const fontSize = Number.parseFloat(style(element).fontSize);
  const box = element.getBoundingClientRect();
  const width = element instanceof HTMLElement ? element.offsetWidth : box.width;
  const scale = width > 0 ? box.width / width : 1;

  return { fontSize, scale, drawn: fontSize * scale };
};

interface Kind {
  readonly statement: string;
  readonly states: (candidate: Candidate) => boolean;
  readonly check: (
    page: Page,
    drawings: Drawings,
    element: Element,
  ) =>
    | { readonly reason: Statement["reason"]; readonly message: string; readonly wcag: string }
    | undefined;
}

const textFound = (
  page: Page,
  found: { readonly text: string; readonly holder: Element },
  what: string,
) => {
  const color = page.rgba(style(found.holder).color);

  return {
    reason: StatementReason.cases.TextFound.make({
      text: found.text.slice(0, 40),
      color: hex(color),
    }),
    message: `${what}, and it holds the text "${found.text.slice(0, 40)}" in ${hex(color)}, whose contrast the build did not check (WCAG 1.4.3). Draw the text with a look that states it, or drop the statement.`,
    wcag: "1.4.3",
  };
};

const kinds: ReadonlyArray<Kind> = [
  {
    statement: "Surface.decor",
    states: (candidate) => candidate.row.surface === "~decor",
    check: (page, drawings, element) => {
      const found = textIn(drawings, element, true);

      return found === undefined
        ? undefined
        : textFound(page, found, "is a Surface.decor, which states it holds no text");
    },
  },
  ...(["nothing", "mark"] as const).map((name): Kind => ({
    statement: `Contrast.${name}`,
    states: (candidate) => candidate.row.surface !== "~decor" && candidate.holds.contrast === name,
    check: (page, drawings, element) => {
      const found = textIn(drawings, element, true);

      return found === undefined
        ? undefined
        : textFound(
            page,
            found,
            `states Contrast.${name}: its colors draw ${name === "nothing" ? "nothing a reader reads" : "a mark and no text"}`,
          );
    },
  })),
  {
    statement: "Contrast.inactive",
    states: (candidate) => candidate.holds.contrast === "inactive",
    check: (page, _, element) =>
      isDisabled(page, element)
        ? undefined
        : {
            reason: StatementReason.cases.NotDisabled.make({}),
            message:
              "states Contrast.inactive, which exempts its colors as a disabled control's, and it is enabled: nothing disables it, aria-disables it or makes it inert (WCAG 1.4.3, 1.4.11). Hold the statement to the state that disables it.",
            wcag: "1.4.3",
          },
  },
  {
    statement: "Contrast.large",
    states: (candidate) => candidate.holds.contrast === "large",
    check: (_, drawings, element) => {
      if (textIn(drawings, element, false) === undefined) return undefined;
      const { fontSize, scale, drawn } = drawnSize(element);
      const required = Number.parseFloat(style(element).fontWeight) >= 700 ? 18.667 : 24;

      return drawn + 0.01 >= required
        ? undefined
        : {
            reason: StatementReason.cases.DrawnSmaller.make({ fontSize, scale, drawn, required }),
            message: `states Contrast.large, which holds its text to 3:1 as large text, and its text is drawn ${Math.round(drawn * 100) / 100}px tall (${fontSize}px by a scale of ${Math.round(scale * 1000) / 1000}), below the ${required}px of large text (WCAG 1.4.3). Draw it at the large size, or drop the statement.`,
            wcag: "1.4.3",
          };
    },
  },
  {
    statement: "Surface.unknown",
    states: (candidate) => candidate.row.on?.includes("~unknown") === true,
    check: (_, __, element) =>
      isLayered(element)
        ? undefined
        : {
            reason: StatementReason.cases.NotLayered.make({ position: style(element).position }),
            message:
              "names Surface.unknown in on, which states it lies over the page as a layer, as a popup does, and it lies in the flow: neither it nor a box it is in is absolute, fixed or in the top layer (WCAG 1.4.3). Name the surfaces it lies on.",
            wcag: "1.4.3",
          },
  },
  {
    statement: "Forced.keep",
    states: (candidate) => candidate.holds.kept !== undefined,
    check: (page, drawings, element) => {
      if (!matchMedia("(forced-colors: active)").matches) return undefined;
      const found = textIn(drawings, element, false);

      if (found === undefined) return undefined;
      const backdrop = behind(page, element);

      // Over an image the fill is unknown, and the Edge rule's Unmeasured says so.
      if (backdrop instanceof Element) return undefined;
      const fill = backdrop;
      const ink = page.rgba(style(element).color);
      const contrast = ratio(ink, fill);
      const { drawn } = drawnSize(element);
      const bold = Number.parseFloat(style(element).fontWeight) >= 700;
      const required = drawn >= 24 || (bold && drawn >= 18.667) ? 3 : 4.5;

      return contrast >= required
        ? undefined
        : {
            reason: StatementReason.cases.KeptLow.make({
              contrast,
              required,
              ink: hex(ink),
              fill: hex(fill),
            }),
            message: `keeps its own colors under forced colors (Forced.keep), and its text reads ${shown(contrast)} over the kept fill, below ${required}:1 (WCAG 1.4.3). Keep colors that read, or let forced colors draw it.`,
            wcag: "1.4.3",
          };
    },
  },
];

export const statement = Effect.fn("Audit.rule.Statement")(function* (
  drawings: Drawings,
  elements: ReadonlyArray<Element>,
) {
  const page = yield* Dom;

  const unidentified = drawings.unidentified
    .filter(([element]) => elements.includes(element))
    .map(([element, classes]) => {
      const at = describe(element);

      return new Statement({
        at,
        pseudo: null,
        wcag: [],
        statement: "none",
        drawings: [],
        reason: StatementReason.cases.Unidentified.make({ classes }),
        message: `${at} holds the classes ${classes.join(" ")}, each of the build's, and no look or recipe of the build draws them together, so what it states cannot be checked. Draw it with Style.on, or read the statements of the build the page is served from.`,
      });
    });

  const contradicted = elements.flatMap((element) => {
    const candidates = drawings.of(element) ?? [];

    if (candidates.length === 0) return [];

    return kinds.flatMap((kind) => {
      if (!candidates.every(kind.states)) return [];
      const found = kind.check(page, drawings, element);

      if (found === undefined) return [];
      const at = describe(element);
      const names = [...new Set(candidates.map((candidate) => candidate.drawing.name))];

      return [
        new Statement({
          at,
          pseudo: null,
          wcag: [found.wcag],
          statement: kind.statement,
          drawings: names,
          reason: found.reason,
          message: `${at}, drawn with ${names.join(" or ")}, ${found.message}`,
        }),
      ];
    });
  });

  return [...unidentified, ...contradicted];
});
