import type * as Param from "../Param.ts";
import type * as Slot from "../Slot.ts";
import type { AstNode } from "./ast.ts";
import type { FormatterCache } from "./format.ts";

import * as Data from "effect/Data";

import { FormattingError } from "../I18nError.ts";
import { parseExactMatchValue } from "./cldr-plurals.ts";
import * as Format from "./format.ts";

type Values<A = unknown> = Readonly<Record<string, A>>;

const Node = Data.taggedEnum<AstNode>();

const callSlotHandler = <A>(locale: string, run: () => A): A => {
  try {
    return run();
  } catch {
    // Slot handlers may have received a secret label. Never propagate their error text.
    throw new FormattingError({ locale, reason: "Could not render message." });
  }
};

export const renderAst = <Out>(
  locale: string,
  ast: ReadonlyArray<AstNode>,
  params: Param.ParamMap,
  paramValues: Values,
  slots: Slot.SlotMap,
  slotHandlers: Values,
  cache: FormatterCache,
  transformText?: (text: string) => string,
): ReadonlyArray<string | Out> => {
  const read = <A>(record: Values<A>, name: string): A => {
    if (!Object.hasOwn(record, name)) {
      throw new FormattingError({ locale, reason: "Missing message input or branch." });
    }

    // SAFETY: Own-property lookup above distinguishes missing entries from undefined node outputs.
    return record[name] as A;
  };

  const slot = <K extends Slot.SlotKind>(name: string, kind: K) => {
    if (read(slots, name).kind !== kind)
      throw new FormattingError({ locale, reason: "Wrong slot kind." });

    // SAFETY: The checked kind determines the corresponding SlotsInput handler.
    return read(slotHandlers, name) as Slot.SlotHandler<Slot.SlotDef<K>, Out>;
  };

  const walk = (nodes: ReadonlyArray<AstNode>): Array<string | Out> => {
    const parts: Array<string | Out> = [];

    for (const node of nodes) {
      Node.$match(node, {
        Text: (node) => {
          parts.push(transformText === undefined ? node.value : transformText(node.value));
        },
        Param: (node) => {
          parts.push(
            Format.formatParam(
              locale,
              read(params, node.name),
              read(paramValues, node.name),
              cache,
            ),
          );
        },
        Plural: (node) => {
          const value = Number(read(paramValues, node.param));
          const exact = Object.keys(node.cases).find((key) => parseExactMatchValue(key) === value);

          const key =
            exact ??
            Format.selectPluralCategory(locale, read(params, node.param), value, node.kind, cache);

          parts.push(...walk(read(node.cases, Object.hasOwn(node.cases, key) ? key : "other")));
        },

        Select: (node) => {
          parts.push(...walk(read(node.cases, String(read(paramValues, node.param)))));
        },
        Match: (node) => {
          const rankOf = (
            key: string,
            selector: { readonly param: string; readonly kind: "cardinal" | "ordinal" | "select" },
          ): number | undefined => {
            if (key === "*") return 0;

            const value = read(paramValues, selector.param);

            if (selector.kind === "select") return key === value ? 2 : undefined;

            const exact = parseExactMatchValue(key);

            if (exact !== undefined) return exact === Number(value) ? 2 : undefined;

            return key ===
              Format.selectPluralCategory(
                locale,
                read(params, selector.param),
                Number(value),
                selector.kind,
                cache,
              )
              ? 1
              : undefined;
          };

          const beats = (
            candidate: ReadonlyArray<number>,
            current: ReadonlyArray<number>,
          ): boolean => {
            for (let i = 0; i < candidate.length; i++) {
              const left = candidate[i] ?? 0;
              const right = current[i] ?? 0;

              if (left !== right) return left > right;
            }

            return false;
          };

          let best: (typeof node.cases)[number] | undefined;
          let bestRanks: ReadonlyArray<number> | undefined;

          for (const candidate of node.cases) {
            const ranks: Array<number> = [];
            let matched = true;

            for (let i = 0; i < node.selectors.length; i++) {
              const selector = node.selectors[i];
              const key = candidate.keys[i];

              if (selector === undefined || key === undefined) {
                matched = false;
                break;
              }

              const rank = rankOf(key, selector);

              if (rank === undefined) {
                matched = false;
                break;
              }

              ranks.push(rank);
            }

            if (matched && (bestRanks === undefined || beats(ranks, bestRanks))) {
              best = candidate;
              bestRanks = ranks;
            }
          }

          if (best === undefined)
            throw new FormattingError({ locale, reason: "No matching branch." });
          parts.push(...walk(best.body));
        },

        SlotNode: (node) => {
          parts.push(slot(node.name, "node"));
        },
        SlotText: (node) => {
          const handler = slot(node.name, "text");
          const label = walk(node.body).join("");

          parts.push(callSlotHandler(locale, () => handler(label)));
        },

        SlotWrap: (node) => {
          const handler = slot(node.name, "wrap");
          const children = walk(node.body);

          parts.push(callSlotHandler(locale, () => handler(children)));
        },
      });
    }

    return parts;
  };

  return walk(ast);
};
