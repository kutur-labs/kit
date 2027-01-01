import type { ParamMap } from "../Param.ts";
import type { SlotMap } from "../Slot.ts";
import type { PluralKind } from "./cldr-plurals.ts";

import * as Data from "effect/Data";
import * as Predicate from "effect/Predicate";

import { CatalogDefinitionError } from "../I18nError.ts";
import {
  isExactMatchKey,
  isPluralCategory,
  parseExactMatchValue,
  pluralCategoriesOf,
} from "./cldr-plurals.ts";

export interface TextNode {
  readonly _tag: "Text";
  readonly value: string;
}

export interface ParamNode {
  readonly _tag: "Param";
  readonly name: string;
}

export interface PluralNode {
  readonly _tag: "Plural";
  readonly param: string;
  readonly kind: PluralKind;
  readonly cases: Readonly<Record<string, ReadonlyArray<AstNode>>>;
}

export interface SelectNode {
  readonly _tag: "Select";
  readonly param: string;
  readonly cases: Readonly<Record<string, ReadonlyArray<AstNode>>>;
}

export type MatchSelector =
  | { readonly param: string; readonly kind: "cardinal" | "ordinal" }
  | { readonly param: string; readonly kind: "select" };

export interface MatchCase {
  readonly keys: ReadonlyArray<string>;
  readonly body: ReadonlyArray<AstNode>;
}

export interface MatchNode {
  readonly _tag: "Match";
  readonly selectors: ReadonlyArray<MatchSelector>;
  readonly cases: ReadonlyArray<MatchCase>;
}

export interface SlotNodeRefNode {
  readonly _tag: "SlotNode";
  readonly name: string;
}

export interface SlotTextAstNode {
  readonly _tag: "SlotText";
  readonly name: string;
  readonly body: ReadonlyArray<AstNode>;
}

export interface SlotWrapAstNode {
  readonly _tag: "SlotWrap";
  readonly name: string;
  readonly body: ReadonlyArray<AstNode>;
}

export type AstNode =
  | TextNode
  | ParamNode
  | PluralNode
  | SelectNode
  | MatchNode
  | SlotNodeRefNode
  | SlotTextAstNode
  | SlotWrapAstNode;

const Node = Data.taggedEnum<AstNode>();

const isTextNode = Node.$is("Text");

export const ExprBrand = Symbol.for("@kutur-kit/i18n/MessageExpr/1");
export const LeafExprBrand = Symbol.for("@kutur-kit/i18n/LeafExpr/1");
export const RefBrand = Symbol.for("@kutur-kit/i18n/SymbolicRef/1");

const PrunedAstKey = Symbol.for("@kutur-kit/i18n/PrunedAst/1");

// Unique frozen array identified by reference so AstNode stays unchanged across visitors.
const prunedAst: Array<AstNode> = [];

Object.defineProperty(prunedAst, PrunedAstKey, { value: true });

export const PRUNED_AST: ReadonlyArray<AstNode> = Object.freeze(prunedAst);

// A copy of this module has a `PRUNED_AST` of its own under the same registered key. The key's
// value has to be `true`: the key alone, with any other value, marks nothing.
export const isPrunedAst = (ast: ReadonlyArray<AstNode>): boolean =>
  ast === PRUNED_AST || Object.getOwnPropertyDescriptor(ast, PrunedAstKey)?.value === true;

export interface MessageExpr {
  readonly [ExprBrand]: ReadonlyArray<AstNode>;
}

export interface LeafExpr extends MessageExpr {
  readonly [LeafExprBrand]: true;
}

export interface ParamRef<
  out Name extends string = string,
  out IsNumeric extends boolean = boolean,
  out IsEnum extends boolean = boolean,
  out EnumValues extends string = never,
> {
  readonly [RefBrand]: "param";
  readonly name: Name;
  readonly numeric: IsNumeric;
  readonly selectable: IsEnum;
  readonly "~Enum"?: EnumValues;
}

export interface SlotNodeRef<out Name extends string = string> {
  readonly [RefBrand]: "slot-node";
  readonly name: Name;
}

export type SlotTextRef<Name extends string = string> = ((
  body: string | LeafExpr,
) => MessageExpr) & {
  readonly [RefBrand]: "slot-text";
  readonly slotName: Name;
};

export type SlotWrapRef<Name extends string = string> = ((
  body: string | MessageExpr,
) => MessageExpr) & {
  readonly [RefBrand]: "slot-wrap";
  readonly slotName: Name;
};

const makeError = (
  catalog: string,
  reason: string,
  key?: string,
  locale?: string,
): CatalogDefinitionError => {
  if (key !== undefined && locale !== undefined) {
    return new CatalogDefinitionError({ catalog, key, locale, reason });
  }

  if (key !== undefined) {
    return new CatalogDefinitionError({ catalog, key, reason });
  }

  if (locale !== undefined) {
    return new CatalogDefinitionError({ catalog, locale, reason });
  }

  return new CatalogDefinitionError({ catalog, reason });
};

const refuseCoercion =
  (catalog: string, key: string | undefined, kind: string, name: string) => () => {
    throw makeError(
      catalog,
      `Cannot coerce symbolic ${kind} "${name}" to string. Use the m\`...\` tagged template builder instead of plain template interpolation.`,
      key,
    );
  };

export const makeExpr = (nodes: ReadonlyArray<AstNode>, leaf: boolean): MessageExpr => {
  const frozen = Object.freeze(nodes);

  const toPrimitive = () => {
    throw makeError("<message>", "Cannot coerce a MessageExpr to string. Compose it with m`...`.");
  };

  if (leaf) {
    const expr: LeafExpr = { [ExprBrand]: frozen, [LeafExprBrand]: true };

    Object.defineProperty(expr, Symbol.toPrimitive, { value: toPrimitive });

    return Object.freeze(expr);
  }

  const expr: MessageExpr = { [ExprBrand]: frozen };

  Object.defineProperty(expr, Symbol.toPrimitive, { value: toPrimitive });

  return Object.freeze(expr);
};

export const nodesOf = (value: string | MessageExpr): ReadonlyArray<AstNode> => {
  if (Predicate.isString(value)) {
    return value === "" ? [] : [Object.freeze(Node.Text({ value }))];
  }

  return value[ExprBrand];
};

export const isMessageExpr = (value: unknown): value is MessageExpr =>
  Predicate.isObject(value) && ExprBrand in value;

export const isSymbolicRef = (
  value: unknown,
): value is ParamRef | SlotNodeRef | SlotTextRef | SlotWrapRef =>
  (Predicate.isObject(value) || Predicate.isFunction(value)) && RefBrand in value;

export const makeParamRef = (
  catalog: string,
  key: string | undefined,
  name: string,
  numeric: boolean,
  selectable: boolean,
): ParamRef => {
  const token: ParamRef = { [RefBrand]: "param", name, numeric, selectable };

  Object.defineProperty(token, Symbol.toPrimitive, {
    value: refuseCoercion(catalog, key, "param", name),
  });

  return Object.freeze(token);
};

export const makeSlotNodeRef = (
  catalog: string,
  key: string | undefined,
  name: string,
): SlotNodeRef => {
  const token: SlotNodeRef = { [RefBrand]: "slot-node", name };

  Object.defineProperty(token, Symbol.toPrimitive, {
    value: refuseCoercion(catalog, key, "slot", name),
  });

  return Object.freeze(token);
};

export const makeSlotTextRef = (
  catalog: string,
  key: string | undefined,
  name: string,
): SlotTextRef => {
  const fn = (body: string | LeafExpr): MessageExpr => {
    const inner = nodesOf(body);

    for (const node of inner) {
      if (containsSlots([node])) {
        throw makeError(
          catalog,
          `Slot.text "${name}" cannot contain nested slots. Use Slot.wrap instead.`,
          key,
        );
      }
    }

    return makeExpr([Object.freeze(Node.SlotText({ name, body: inner }))], false);
  };

  Object.defineProperty(fn, RefBrand, { value: "slot-text" });
  Object.defineProperty(fn, "slotName", { value: name });
  Object.defineProperty(fn, Symbol.toPrimitive, {
    value: refuseCoercion(catalog, key, "slot", name),
  });

  // SAFETY: function carries the symbolic ref brand and slotName property.
  return fn as SlotTextRef;
};

export const makeSlotWrapRef = (
  catalog: string,
  key: string | undefined,
  name: string,
): SlotWrapRef => {
  const fn = (body: string | MessageExpr): MessageExpr =>
    makeExpr([Object.freeze(Node.SlotWrap({ name, body: nodesOf(body) }))], false);

  Object.defineProperty(fn, RefBrand, { value: "slot-wrap" });
  Object.defineProperty(fn, "slotName", { value: name });
  Object.defineProperty(fn, Symbol.toPrimitive, {
    value: refuseCoercion(catalog, key, "slot", name),
  });

  // SAFETY: function carries the symbolic ref brand and slotName property.
  return fn as SlotWrapRef;
};

export const mergeAdjacentText = (nodes: ReadonlyArray<AstNode>): ReadonlyArray<AstNode> => {
  const out: Array<AstNode> = [];

  for (const node of nodes) {
    if (!isTextNode(node)) {
      out.push(node);
      continue;
    }

    if (node.value === "") continue;

    const prev = out[out.length - 1];

    if (prev !== undefined && isTextNode(prev)) {
      out[out.length - 1] = Object.freeze(Node.Text({ value: prev.value + node.value }));
    } else {
      out.push(Object.freeze(Node.Text({ value: node.value })));
    }
  }

  return Object.freeze(out);
};

const anyBranchContainsSlots = (branches: ReadonlyArray<ReadonlyArray<AstNode>>): boolean =>
  branches.some((branch) => containsSlots(branch));

const nodeContainsSlots = Node.$match({
  Text: () => false,
  Param: () => false,
  SlotNode: () => true,
  SlotText: () => true,
  SlotWrap: () => true,
  Plural: ({ cases }) => anyBranchContainsSlots(Object.values(cases)),
  Select: ({ cases }) => anyBranchContainsSlots(Object.values(cases)),
  Match: ({ cases }) => anyBranchContainsSlots(cases.map((entry) => entry.body)),
});

export const containsSlots = (nodes: ReadonlyArray<AstNode>): boolean =>
  nodes.some((node) => nodeContainsSlots(node));

const walkParams = (list: ReadonlyArray<AstNode>, params: Set<string>): void => {
  for (const node of list) {
    Node.$match(node, {
      Text: () => undefined,
      SlotNode: () => undefined,
      Param: ({ name }) => {
        params.add(name);
      },
      Plural: ({ param, cases }) => {
        params.add(param);

        for (const branch of Object.values(cases)) walkParams(branch, params);
      },
      Select: ({ param, cases }) => {
        params.add(param);

        for (const branch of Object.values(cases)) walkParams(branch, params);
      },
      Match: ({ selectors, cases }) => {
        for (const selector of selectors) params.add(selector.param);

        for (const entry of cases) walkParams(entry.body, params);
      },
      SlotText: ({ body }) => walkParams(body, params),
      SlotWrap: ({ body }) => walkParams(body, params),
    });
  }
};

export const collectReferencedParams = (nodes: ReadonlyArray<AstNode>): ReadonlySet<string> => {
  const params = new Set<string>();

  walkParams(nodes, params);

  return params;
};

const walkSlots = (list: ReadonlyArray<AstNode>, slots: Set<string>): void => {
  for (const node of list) {
    Node.$match(node, {
      Text: () => undefined,
      Param: () => undefined,
      SlotNode: ({ name }) => {
        slots.add(name);
      },
      SlotText: ({ name, body }) => {
        slots.add(name);
        walkSlots(body, slots);
      },
      SlotWrap: ({ name, body }) => {
        slots.add(name);
        walkSlots(body, slots);
      },
      Plural: ({ cases }) => {
        for (const branch of Object.values(cases)) walkSlots(branch, slots);
      },
      Select: ({ cases }) => {
        for (const branch of Object.values(cases)) walkSlots(branch, slots);
      },
      Match: ({ cases }) => {
        for (const entry of cases) walkSlots(entry.body, slots);
      },
    });
  }
};

export const collectReferencedSlots = (nodes: ReadonlyArray<AstNode>): ReadonlySet<string> => {
  const slots = new Set<string>();

  walkSlots(nodes, slots);

  return slots;
};

export interface ValidateAstContext {
  readonly catalog: string;
  readonly key?: string | undefined;
  readonly locale: string;
  readonly params: ParamMap;
  readonly slots: SlotMap;
}

type WalkFn = (
  list: ReadonlyArray<AstNode>,
  insideTextSlot: boolean,
) => CatalogDefinitionError | undefined;

const invalid = (ctx: ValidateAstContext, reason: string): CatalogDefinitionError =>
  makeError(ctx.catalog, reason, ctx.key, ctx.locale);

const validateBranches = (
  branches: ReadonlyArray<ReadonlyArray<AstNode>>,
  insideTextSlot: boolean,
  walk: WalkFn,
): CatalogDefinitionError | undefined => {
  for (const branch of branches) {
    const err = walk(branch, insideTextSlot);

    if (err !== undefined) return err;
  }

  return undefined;
};

const lookupSlot = (
  ctx: ValidateAstContext,
  name: string,
  expectedKind: "node" | "text" | "wrap",
  insideTextSlot: boolean,
): CatalogDefinitionError | undefined => {
  if (insideTextSlot) {
    return invalid(ctx, `Slot.${expectedKind} "${name}" cannot be nested inside Slot.text.`);
  }

  const slot = ctx.slots[name];

  if (slot === undefined || !Object.hasOwn(ctx.slots, name)) {
    return invalid(ctx, `Unknown slot "${name}".`);
  }

  if (slot.kind !== expectedKind) {
    return invalid(ctx, `Slot "${name}" is "${slot.kind}", not "${expectedKind}".`);
  }

  return undefined;
};

const canonicalMatchKey = (key: string): string => {
  const num = parseExactMatchValue(key);

  return num === undefined ? key : `=${num === 0 ? 0 : num}`;
};

const validatePlural = (
  node: PluralNode,
  ctx: ValidateAstContext,
  insideTextSlot: boolean,
  walk: WalkFn,
): CatalogDefinitionError | undefined => {
  const param = ctx.params[node.param];

  if (param === undefined || !Object.hasOwn(ctx.params, node.param)) {
    return invalid(ctx, `Unknown plural parameter "${node.param}".`);
  }

  if (!param.numeric) {
    return invalid(ctx, `Parameter "${node.param}" is not numeric and cannot be pluralized.`);
  }

  const seenExact = new Set<string>();

  for (const key of Object.keys(node.cases)) {
    if (!isPluralCategory(key) && !isExactMatchKey(key)) {
      return invalid(ctx, `Invalid ${node.kind} plural key "${key}" for "${node.param}".`);
    }

    if (isExactMatchKey(key)) {
      const canonical = canonicalMatchKey(key);

      if (seenExact.has(canonical)) {
        return invalid(ctx, `Duplicate ${node.kind} plural key "${key}" for "${node.param}".`);
      }

      seenExact.add(canonical);
    }
  }

  const missing = pluralCategoriesOf(ctx.locale, node.kind).filter(
    (category) => !Object.hasOwn(node.cases, category),
  );

  if (missing.length > 0) {
    return invalid(
      ctx,
      `Missing ${node.kind} plural categories for "${ctx.locale}" on "${node.param}": ${missing.join(", ")}.`,
    );
  }

  return validateBranches(Object.values(node.cases), insideTextSlot, walk);
};

const validateSelect = (
  node: SelectNode,
  ctx: ValidateAstContext,
  insideTextSlot: boolean,
  walk: WalkFn,
): CatalogDefinitionError | undefined => {
  const param = ctx.params[node.param];

  if (param === undefined || !Object.hasOwn(ctx.params, node.param)) {
    return invalid(ctx, `Unknown select parameter "${node.param}".`);
  }

  const values = param.values;

  if (param.kind !== "enum" || values === undefined) {
    return invalid(ctx, `Parameter "${node.param}" is not an enum parameter.`);
  }

  const allowed = new Set<string>(values);

  for (const key of Object.keys(node.cases)) {
    if (!allowed.has(key)) {
      return invalid(ctx, `Unexpected select variant "${key}" for "${node.param}".`);
    }
  }

  const missing = values.filter((value) => !Object.hasOwn(node.cases, value));

  if (missing.length > 0) {
    return invalid(ctx, `Missing select variants on "${node.param}": ${missing.join(", ")}.`);
  }

  return validateBranches(Object.values(node.cases), insideTextSlot, walk);
};

const validateMatchSelectors = (
  selectors: ReadonlyArray<MatchSelector>,
  ctx: ValidateAstContext,
): CatalogDefinitionError | undefined => {
  if (selectors.length === 0) {
    return invalid(ctx, "Match node requires at least one selector.");
  }

  for (const selector of selectors) {
    const param = ctx.params[selector.param];

    if (param === undefined || !Object.hasOwn(ctx.params, selector.param)) {
      return invalid(ctx, `Unknown match selector parameter "${selector.param}".`);
    }

    if (selector.kind === "select") {
      if (param.kind !== "enum" || param.values === undefined) {
        return invalid(ctx, `Match selector "${selector.param}" is not an enum parameter.`);
      }
    } else if (!param.numeric) {
      return invalid(ctx, `Match selector "${selector.param}" is not numeric.`);
    }
  }

  return undefined;
};

const validateMatchKey = (
  selector: MatchSelector,
  key: string,
  ctx: ValidateAstContext,
): CatalogDefinitionError | undefined => {
  if (key === "*") return undefined;

  if (selector.kind === "select") {
    const values: ReadonlyArray<string> = ctx.params[selector.param]?.values ?? [];

    return values.includes(key)
      ? undefined
      : invalid(ctx, `Unexpected match key "${key}" for enum selector "${selector.param}".`);
  }

  return isPluralCategory(key) || isExactMatchKey(key)
    ? undefined
    : invalid(ctx, `Invalid ${selector.kind} match key "${key}" for selector "${selector.param}".`);
};

const validateMatchCase = (
  entry: MatchCase,
  selectors: ReadonlyArray<MatchSelector>,
  ctx: ValidateAstContext,
  seen: Set<string>,
  insideTextSlot: boolean,
  walk: WalkFn,
): CatalogDefinitionError | undefined => {
  if (entry.keys.length !== selectors.length) {
    return invalid(
      ctx,
      `Match case has ${entry.keys.length} keys but expected ${selectors.length}.`,
    );
  }

  const signature = JSON.stringify(
    entry.keys.map((key, index) =>
      selectors[index]?.kind === "select" ? key : canonicalMatchKey(key),
    ),
  );

  if (seen.has(signature)) {
    return invalid(ctx, `Duplicate match case keys: (${entry.keys.join(", ")}).`);
  }

  seen.add(signature);

  for (let i = 0; i < selectors.length; i++) {
    const selector = selectors[i];
    const key = entry.keys[i];

    if (selector === undefined || key === undefined) continue;

    const err = validateMatchKey(selector, key, ctx);

    if (err !== undefined) return err;
  }

  return walk(entry.body, insideTextSlot);
};

const validateMatch = (
  node: MatchNode,
  ctx: ValidateAstContext,
  insideTextSlot: boolean,
  walk: WalkFn,
): CatalogDefinitionError | undefined => {
  const selectorErr = validateMatchSelectors(node.selectors, ctx);

  if (selectorErr !== undefined) return selectorErr;

  const seen = new Set<string>();
  let hasCatchAll = false;

  for (const entry of node.cases) {
    if (entry.keys.every((key) => key === "*")) hasCatchAll = true;

    const err = validateMatchCase(entry, node.selectors, ctx, seen, insideTextSlot, walk);

    if (err !== undefined) return err;
  }

  if (!hasCatchAll) {
    return invalid(
      ctx,
      `Match expression requires a catch-all case (${node.selectors.map(() => '"*"').join(", ")}).`,
    );
  }

  return undefined;
};

const validateNode = (
  node: AstNode,
  ctx: ValidateAstContext,
  insideTextSlot: boolean,
  walk: WalkFn,
): CatalogDefinitionError | undefined =>
  Node.$match(node, {
    Text: () => undefined,
    Param: ({ name }) =>
      Object.hasOwn(ctx.params, name) ? undefined : invalid(ctx, `Unknown parameter "${name}".`),
    SlotNode: ({ name }) => lookupSlot(ctx, name, "node", insideTextSlot),
    SlotText: ({ name, body }) => lookupSlot(ctx, name, "text", insideTextSlot) ?? walk(body, true),
    SlotWrap: ({ name, body }) =>
      lookupSlot(ctx, name, "wrap", insideTextSlot) ?? walk(body, false),
    Plural: (plural) => validatePlural(plural, ctx, insideTextSlot, walk),
    Select: (select) => validateSelect(select, ctx, insideTextSlot, walk),
    Match: (match) => validateMatch(match, ctx, insideTextSlot, walk),
  });

/**
 * Validates an AST against declared params, declared slots and live `Intl.PluralRules`
 * categories for `ctx.locale`. Returns the first validation error or `undefined`.
 */
export const validateAst = (
  nodes: ReadonlyArray<AstNode>,
  ctx: ValidateAstContext,
): CatalogDefinitionError | undefined => {
  const walk: WalkFn = (list, insideTextSlot) => {
    for (const node of list) {
      const err = validateNode(node, ctx, insideTextSlot, walk);

      if (err !== undefined) return err;
    }

    return undefined;
  };

  return walk(nodes, false);
};
