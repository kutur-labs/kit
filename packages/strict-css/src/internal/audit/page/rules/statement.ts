// What the build took on the author's word, held to the page: each statement of the look or
// recipe that drew an element, read from the build's manifest by the element's classes. A finding
// is raised only where every drawing that may have drawn the element states it: a drawing of the
// same classes that does not was checked by the build for these very styles.

import type { StatementKind } from "../../finding.ts";
import type { Page } from "../dom.ts";
import type { Candidate, Drawings } from "../drawings.ts";

import * as Effect from "effect/Effect";

import { Statement, StatementReason } from "../../finding.ts";
import { observe, ancestry, describe, Dom, hex, ratio, shown, style } from "../dom.ts";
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

// What a ::before or ::after writes: any content but none, an empty string, or images alone. A
// counter or an attribute is text as much as a string is.
const generatedText = (content: string): string => {
  if (["none", "normal", '""', "''"].includes(content)) return "";
  const quoted = /^"(.*)"$/s.exec(content)?.[1];

  if (quoted !== undefined) return quoted.trim();

  return content
    .replaceAll(
      /(?:url|image-set|(?:repeating-)?(?:linear|radial|conic)-gradient)\((?:[^()]|\([^()]*\))*\)/g,
      "",
    )
    .trim() === ""
    ? ""
    : content;
};

// The text an element shows of its own, each with the pseudo-element that colors it: its text
// nodes, whose first line `::first-line` colors, what its ::before and ::after write, an input's
// value or placeholder, and a select's chosen option. Text at a font size of 0 shows nothing.
const ownText = (
  element: Element,
): ReadonlyArray<{ readonly text: string; readonly pseudo: string | undefined }> => {
  if (Number.parseFloat(style(element).fontSize) === 0) return [];

  const nodes = [...element.childNodes].flatMap((node) =>
    node.nodeType === Node.TEXT_NODE && (node.textContent ?? "").trim() !== ""
      ? [{ text: (node.textContent ?? "").trim(), pseudo: "::first-line" }]
      : [],
  );

  const generated = pseudos.slice(1).flatMap((pseudo) => {
    const text = generatedText(style(element, pseudo).content);

    return text === "" ? [] : [{ text, pseudo }];
  });

  const field =
    (element instanceof HTMLInputElement && !valueless.has(element.type)) ||
    element instanceof HTMLTextAreaElement
      ? [element.value, element.placeholder].filter((text) => text.trim() !== "")
      : element instanceof HTMLSelectElement
        ? [...element.selectedOptions].flatMap((option) =>
            option.text.trim() === "" ? [] : [option.text.trim()],
          )
        : [];

  return [...nodes, ...generated, ...field.map((text) => ({ text, pseudo: undefined }))];
};

/** Text shown, the element whose box draws it, and the pseudo-element that colors it. */
interface Held {
  readonly text: string;
  readonly holder: Element;
  readonly pseudo: string | undefined;
}

// The text shown in an element and in what it holds, each with its holder, down to children
// drawn with a look that sets a text color, which the build read. Text in any other color, a
// style attribute's or the browser's own, is text whose contrast the build did not check. The
// element's own text comes first.
const textIn = (drawings: Drawings, element: Element): ReadonlyArray<Held> => {
  if (!isShown(element)) return [];

  return [
    ...ownText(element).map(({ text, pseudo }) => ({ text, holder: element, pseudo })),
    ...[...element.children].flatMap((child) =>
      (drawings.of(child) ?? []).some((candidate) => candidate.row.inks)
        ? []
        : textIn(drawings, child),
    ),
  ];
};

// Whether the element, or a box it lies in, is in the top layer, or out of the flow or stuck over
// something else the page draws. A box out of the flow that holds all the page draws, as an
// app's root of position: absolute; inset: 0 does, lies over nothing.
const isLayered = (element: Element, drawn: () => ReadonlyArray<Element>): boolean =>
  ancestry(element).some((current) => {
    if (current.matches(":popover-open, :modal, dialog[open]")) return true;

    if (!["absolute", "fixed", "sticky"].includes(style(current).position)) return false;

    return drawn().some((other) => !current.contains(other) && !other.contains(current));
  });

// The elements of the page with a box that shows, read once a run where a statement asks.
const drawnOnce = (): (() => ReadonlyArray<Element>) => {
  let found: ReadonlyArray<Element> | undefined;

  return () =>
    (found ??= [...document.body.querySelectorAll("*")].filter((element) => {
      const { width, height } = element.getBoundingClientRect();

      return width > 0 && height > 0 && element.checkVisibility({ visibilityProperty: true });
    }));
};

// How large text is drawn: its computed size by the scale of its box, which a transform or a
// `scale` of an ancestor changes and computed styles do not show. The scale is read off the
// nearest box that is no inline one, whose layout width is not cut to whole pixels.
const drawnSize = (element: Element) => {
  const fontSize = Number.parseFloat(style(element).fontSize);
  const block = ancestry(element).find((each) => style(each).display !== "inline") ?? element;
  const box = block.getBoundingClientRect();
  const width = block instanceof HTMLElement ? block.offsetWidth : box.width;
  const scale = width > 0 ? box.width / width : 1;

  return { fontSize, scale, drawn: fontSize * scale };
};

interface Kind {
  readonly statement: typeof StatementKind.Type;
  readonly states: (candidate: Candidate) => boolean;
  readonly check: (
    page: Page,
    drawings: Drawings,
    element: Element,
    drawn: () => ReadonlyArray<Element>,
  ) =>
    | { readonly reason: Statement["reason"]; readonly message: string; readonly wcag: string }
    | undefined;
}

// The text's color is the pseudo-element's that draws it (round gemini1: text a decor's ::before
// or ::first-line drew in #dddddd was named in the element's #111111).
const textFound = (page: Page, found: Held, what: string) => {
  // An engine that keeps no style of the pseudo-element gives its color as empty.
  const color = page.rgba(style(found.holder, found.pseudo).color || style(found.holder).color);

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
    statement: "Focus.delegated",
    states: (candidate) => candidate.holds.focus === "delegated",
    check: (_, drawings, element) =>
      ancestry(element)
        .slice(1)
        .some(
          (parent) =>
            isShown(parent) &&
            drawings.of(parent)?.some((candidate) => candidate.holds.focus === "within"),
        )
        ? undefined
        : {
            reason: StatementReason.cases.FocusDelegation.make({}),
            message:
              "delegates its focus ring without a visible ancestor drawn with Focus.within. Wrap the control in its ring or draw focus on the control.",
            wcag: "2.4.7",
          },
  },
  {
    statement: "Surface.decor",
    states: (candidate) => candidate.row.surface === "~decor",
    check: (page, drawings, element) => {
      const [found] = textIn(drawings, element);

      return found === undefined
        ? undefined
        : textFound(page, found, "is a Surface.decor, which states it holds no text");
    },
  },
  ...(["nothing", "mark"] as const).map((name): Kind => ({
    statement: name === "nothing" ? "Contrast.nothing" : "Contrast.mark",
    states: (candidate) => candidate.row.surface !== "~decor" && candidate.holds.contrast === name,
    check: (page, drawings, element) => {
      const [found] = textIn(drawings, element);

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
      page.isDisabled(element)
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
    // Each text it holds, its own or a child's that no look inks: a child may draw it smaller.
    check: (_, drawings, element) => {
      const [small] = textIn(drawings, element).flatMap(({ text, holder }) => {
        const { fontSize, scale, drawn } = drawnSize(holder);
        const required = Number.parseFloat(style(holder).fontWeight) >= 700 ? 18.667 : 24;

        return drawn + 0.01 >= required ? [] : [{ text, fontSize, scale, drawn, required }];
      });

      if (small === undefined) return undefined;
      const { text, fontSize, scale, drawn, required } = small;

      return {
        reason: StatementReason.cases.DrawnSmaller.make({ fontSize, scale, drawn, required }),
        message: `states Contrast.large, which holds its text to 3:1 as large text, and its text "${text.slice(0, 40)}" is drawn ${Math.round(drawn * 100) / 100}px tall (${fontSize}px by a scale of ${Math.round(scale * 1000) / 1000}), below the ${required}px of large text (WCAG 1.4.3). Draw it at the large size, or drop the statement.`,
        wcag: "1.4.3",
      };
    },
  },
  {
    statement: "Surface.unknown",
    states: (candidate) => candidate.row.on?.includes("~unknown") === true,
    check: (_, __, element, drawn) =>
      isLayered(element, drawn)
        ? undefined
        : {
            reason: StatementReason.cases.NotLayered.make({ position: style(element).position }),
            message:
              "names Surface.unknown in on, which states it lies over the page as a layer, as a popup does, and it lies in the flow: neither it nor a box it is in is absolute, fixed, sticky or in the top layer over something else in scope (WCAG 1.4.3). Name the surfaces it lies on.",
            wcag: "1.4.3",
          },
  },
  {
    statement: "Forced.keep",
    states: (candidate) => candidate.holds.kept !== undefined,
    // Forced colors keep the colors of all the element holds: each text but what a look that
    // inks draws, which the build read, over the fill behind it.
    check: (page, drawings, element) => {
      if (!matchMedia("(forced-colors: active)").matches) return undefined;

      const [low] = textIn(drawings, element).flatMap(({ holder }) => {
        const backdrop = behind(page, holder);

        // Over an image the fill is unknown to computed styles: the Nesting rule reads text that
        // sets its own color there in pixels.
        if (backdrop instanceof Element) return [];
        const ink = page.rgba(style(holder).color);
        const contrast = ratio(ink, backdrop);
        const { drawn } = drawnSize(holder);
        const bold = Number.parseFloat(style(holder).fontWeight) >= 700;
        const required = drawn >= 24 || (bold && drawn >= 18.667) ? 3 : 4.5;

        return contrast >= required ? [] : [{ contrast, required, ink, fill: backdrop }];
      });

      if (low === undefined) return undefined;
      const { contrast, required, ink, fill } = low;

      return {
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

      return observe(
        element,
        new Statement({
          at,
          pseudo: null,
          wcag: [],
          statement: null,
          drawings: [],
          reason: StatementReason.cases.Unidentified.make({ classes }),
          message: `${at} holds the classes ${classes.join(" ")} of the build, and no look or recipe of the build draws them together, so what it states cannot be checked. Draw it with Style.on, or read the statements of the build the page is served from.`,
        }),
      );
    });

  const drawn = drawnOnce();

  const contradicted = elements.flatMap((element) => {
    const candidates = drawings.of(element) ?? [];

    if (candidates.length === 0) return [];

    return kinds.flatMap((kind) => {
      if (!candidates.every(kind.states)) return [];
      const found = kind.check(page, drawings, element, drawn);

      if (found === undefined) return [];
      const at = describe(element);
      const names = [...new Set(candidates.map((candidate) => candidate.drawing.name))];

      return [
        observe(
          element,
          new Statement({
            at,
            pseudo: null,
            wcag: [found.wcag],
            statement: kind.statement,
            drawings: names,
            reason: found.reason,
            message: `${at}, drawn with ${names.join(" or ")}, ${found.message}`,
          }),
        ),
      ];
    });
  });

  return [...unidentified, ...contradicted];
});
