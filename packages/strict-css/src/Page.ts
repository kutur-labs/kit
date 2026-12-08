/**
 * A printed page: `@page`, with its size, its margins and its margin boxes.
 *
 * ```ts
 * // print.css.ts
 * const sheet = Page.make({
 *   size: "a4",
 *   margins: { top: "20mm", right: "15mm", bottom: "20mm", left: "15mm" },
 *   boxes: { "bottom-center": { content: Css.content([Css.counter(Css.ident("page"))]) } },
 *   first: { margins: { top: "40mm" } },
 * })
 *
 * export const report = Look.make({ page: sheet })
 * ```
 *
 * A page is a value of `page`: the element that sets it, and what is inside it, is printed on
 * such pages. It is named by its content; a build gives it a short name. The stylesheet has its
 * rules where a class reads it.
 *
 * A style module imports this module.
 *
 * @since 0.1.0
 */

import type { In, Value } from "./Css.ts";
import type { Block, Declaration } from "./internal/registry.ts";
import type * as Look from "./Look.ts";

import * as Predicate from "effect/Predicate";

import { shown } from "./internal/errors.ts";
import {
  block,
  declarationsOf,
  named,
  oneOf,
  onlyOptions,
  optionsOf,
  refuse,
} from "./internal/rule.ts";
import { listOf, read, wholeOf, type Loose } from "./internal/value.ts";

/**
 * A page: a value of `page`.
 *
 * @since 0.1.0
 * @category models
 */
export type Page = Value<"page", never>;

const sizes = ["a5", "a4", "a3", "b5", "b4", "jis-b5", "jis-b4", "letter", "legal", "ledger"];

const sides = ["top", "right", "bottom", "left"] as const;

const boxes = [
  ...(["top-left-corner", "top-left", "top-center", "top-right", "top-right-corner"] as const),
  ...(["bottom-left-corner", "bottom-left", "bottom-center", "bottom-right"] as const),
  ...(["bottom-right-corner", "left-top", "left-middle", "left-bottom"] as const),
  ...(["right-top", "right-middle", "right-bottom"] as const),
];

type Paper = "a5" | "a4" | "a3" | "b5" | "b4" | "jis-b5" | "jis-b4" | "letter" | "legal" | "ledger";

/**
 * A margin box of a page: where a running header, a footer or a page number is drawn.
 *
 * @since 0.1.0
 * @category models
 */
export type Box = (typeof boxes)[number];

/**
 * What a page is made of, and what of it differs on some pages.
 *
 * - `size`: a paper, a paper turned (`["a4", "landscape"]`), `"portrait"` or `"landscape"`
 *   alone, or a width and a height.
 * - `orientation`: how the page's content is turned on its sheet.
 * - `margins`: the page's margins, by the side of the sheet. A sheet has no direction of text,
 *   so its sides are the physical ones.
 * - `boxes`: the properties of each margin box, as a look names them.
 *
 * @since 0.1.0
 * @category models
 */
export interface Sheet {
  readonly size?:
    | Paper
    | "portrait"
    | "landscape"
    | readonly [paper: Paper, turned: "portrait" | "landscape"]
    | readonly [width: In["length"], height: In["length"]]
    | undefined;
  readonly orientation?: "upright" | "rotate-left" | "rotate-right" | undefined;
  readonly margins?: { readonly [S in (typeof sides)[number]]?: In["length"] } | undefined;
  readonly boxes?: { readonly [B in Box]?: Look.Declarations } | undefined;
}

/**
 * A page, and under `first`, `left`, `right` and `blank` what differs on the first page, on the
 * left and the right pages of a spread, and on a page with no content.
 *
 * @since 0.1.0
 * @category models
 */
export interface Options extends Sheet {
  readonly first?: Sheet | undefined;
  readonly left?: Sheet | undefined;
  readonly right?: Sheet | undefined;
  readonly blank?: Sheet | undefined;
}

const kinds = ["first", "left", "right", "blank"] as const;

// The properties of each margin box, held to their keys as a look's are: a sentence in place of
// one that is wrong.
type Checked<S> = {
  readonly [K in keyof S]: K extends "boxes"
    ? { readonly [B in keyof S[K]]: Look.CheckedDeclarations<S[K][B]> }
    : K extends (typeof kinds)[number]
      ? Checked<S[K]>
      : unknown;
};

const lengthOf = (where: string, given: Loose): string => {
  // SAFETY: `read` refuses what is no length.
  const value = read(where, { kinds: ["length"], words: [], range: { min: 0 } }, given as never);
  const pieces = wholeOf(value);
  const text = pieces.filter((piece) => Predicate.isString(piece));

  if (value.reads.length > 0 || text.length !== pieces.length) {
    return refuse(
      where,
      "a length that reads a token or a fact",
      "A page reads no custom property: write the length.",
    );
  }

  return text.join("");
};

const sizeOf = (where: string, given: Loose): string => {
  if (!Array.isArray(given)) return oneOf(where, given, [...sizes, "portrait", "landscape"]);

  const pair = listOf(given);
  const [first, second] = pair;

  if (pair.length !== 2) {
    return refuse(
      where,
      shown(given),
      "It takes a paper, a paper and how it is turned, or a width and a height.",
    );
  }

  return sizes.some((paper) => paper === first)
    ? `${oneOf(where, first, sizes)} ${oneOf(where, second, ["portrait", "landscape"])}`
    : `${lengthOf(where, first)} ${lengthOf(where, second)}`;
};

const sheetOf = (
  where: string,
  prelude: string,
  given: Loose,
  known: ReadonlyArray<string>,
): Block => {
  const sheet = optionsOf(where, given);

  onlyOptions(where, sheet, known);

  const declarations: Array<Declaration> = [];

  if (sheet["size"] !== undefined) {
    declarations.push({ property: "size", value: [sizeOf(`${where}: size`, sheet["size"])] });
  }

  if (sheet["orientation"] !== undefined) {
    declarations.push({
      property: "page-orientation",
      value: [
        oneOf(`${where}: orientation`, sheet["orientation"], [
          "upright",
          "rotate-left",
          "rotate-right",
        ]),
      ],
    });
  }

  if (sheet["margins"] !== undefined) {
    const margins = optionsOf(`${where}: margins`, sheet["margins"]);

    onlyOptions(`${where}: margins`, margins, sides);

    for (const side of sides) {
      if (margins[side] !== undefined) {
        declarations.push({
          property: `margin-${side}`,
          value: [lengthOf(`${where}: margins: ${side}`, margins[side])],
        });
      }
    }
  }

  const inner = sheet["boxes"] === undefined ? {} : optionsOf(`${where}: boxes`, sheet["boxes"]);

  onlyOptions(`${where}: boxes`, inner, boxes);

  const nested = Object.entries(inner).map(([name, fields]) => ({
    at: `@${name}`,
    declarations: declarationsOf(`${where}: boxes: ${name}`, fields),
  }));

  if (declarations.length === 0 && nested.length === 0) {
    refuse(
      where,
      "a page that sets nothing",
      "It sets a size, an orientation, a margin or a margin box.",
    );
  }

  return { ...block(prelude, declarations), nested };
};

/**
 * A page.
 *
 * It throws `InvalidValue` for what the types refuse: a page that sets nothing, a paper or a
 * margin box that is none, a margin below 0 or one that reads a token, a property of a margin
 * box its key does not take.
 *
 * @since 0.1.0
 * @category constructors
 */
export const make = <const O extends Options>(options: O & Checked<O>): Page => {
  const where = "Page.make";
  const given = optionsOf(where, options);
  const own = ["size", "orientation", "margins", "boxes"];
  const rest = Object.fromEntries(Object.entries(given).filter(([name]) => own.includes(name)));

  onlyOptions(where, given, [...own, ...kinds]);

  return named("page", "page", [
    // A page that differs on some pages alone has no rule for every page.
    ...(Object.keys(rest).length === 0 && kinds.some((kind) => given[kind] !== undefined)
      ? []
      : [sheetOf(where, "", rest, own)]),
    ...kinds.flatMap((kind) =>
      given[kind] === undefined ? [] : [sheetOf(`${where}: ${kind}`, `:${kind}`, given[kind], own)],
    ),
  ]);
};
