// A recipe while styles are built: its rules, and the tables a view reads at runtime.
//
// The rules are `base`, each case of each variant and each compound. For a slot, the variants
// that decide it are those named by any rule that can set it; slots decided by the same variants
// are one table, and a table's rows are the combinations of its variants' cases. In a row a slot
// is drawn by the rule that names the most variants: one that names every variant another does
// and one more. Two rules that apply at once, set one slot and of which neither names more are
// refused, as the types refuse them.

import type * as Look from "../Look.ts";
import type { Dynamic } from "../Token.ts";
import type { Held, Slot } from "./look.ts";
import type { Contract } from "./part.ts";

import * as Predicate from "effect/Predicate";

import { writtenBy } from "./dynamic.ts";
import { Ambiguous, InvalidValue, shown, TooManyRows } from "./errors.ts";
import { classesOf, heldBy } from "./look.ts";
import { expression, statesOf } from "./part.ts";
import { shared } from "./realm.ts";
import { listDynamic } from "./registry.ts";

/** The keys the three kinds of variant hold their data under. */
export const FlagTypeId = "~strict-css/Recipe/Flag";

export const OptionalTypeId = "~strict-css/Recipe/Optional";

export const DefaultTypeId = "~strict-css/Recipe/Default";

/**
 * A table's rows: the classes, under one name for each of its variants' cases. The object under
 * a variant has no prototype.
 */
export type Rows = string | { readonly [name: string]: Rows };

/** A recipe as a view's bundle holds it. */
export type Compiled = readonly [
  base: string,
  allowed: RegExp,
  defaults: Readonly<Record<string, string | boolean>>,
  tables: ReadonlyArray<readonly [variants: ReadonlyArray<string>, rows: Rows]>,
  dynamic: Readonly<Record<string, readonly [property: string, unit: string]>> | undefined,
  states: RegExp | undefined,
];

/** The most rows one table holds, and the most a recipe does. */
export const limits = { table: 256, recipe: 1024 } as const;

/** The cases of a variant, a look each. */
export type Cases = Readonly<Record<string, Look.Any>>;

interface Flagged {
  readonly [FlagTypeId]: { readonly look: Look.Any };
}

interface Spare {
  readonly [OptionalTypeId]: Cases;
}

interface Defaulted {
  readonly [DefaultTypeId]: { readonly cases: Cases; readonly name: string };
}

/** A variant, as each of `Recipe`'s constructors makes it. */
export type Axis = Cases | Flagged | Spare | Defaulted;

const isFlagged = (axis: Axis): axis is Flagged => Predicate.hasProperty(axis, FlagTypeId);

const isSpare = (axis: Axis): axis is Spare => Predicate.hasProperty(axis, OptionalTypeId);

const isDefaulted = (axis: Axis): axis is Defaulted => Predicate.hasProperty(axis, DefaultTypeId);

/** A compound: looks for more than one variant at once. */
export interface Compound {
  readonly when?: Readonly<Record<string, string | boolean>> | undefined;
  readonly by?: string | undefined;
  readonly look?: Look.Any | undefined;
  readonly looks?: Cases | undefined;
}

/** What `Recipe.make` is given. */
export interface Definition {
  readonly base: Look.Any;
  readonly variants?: Readonly<Record<string, Axis>> | undefined;
  readonly compound?: Readonly<Record<string, Compound>> | undefined;
  readonly dynamic?: Readonly<Record<string, Dynamic<string>>> | undefined;
}

interface Variant {
  readonly name: string;
  /** Every value its prop can come to, as text: a case, `true`, `false`, or `undefined`. */
  readonly values: ReadonlyArray<string>;
  /** The look of each case that draws something. */
  readonly looks: ReadonlyMap<string, Held>;
  readonly fallback: string | boolean | undefined;
  readonly flag: boolean;
}

// The case of each variant, as text.
type Chosen = Readonly<Record<string, string>>;

interface Rule {
  readonly name: string;
  readonly axes: ReadonlyArray<string>;
  /** Every look the rule can draw. */
  readonly all: ReadonlyArray<Held>;
  /** The look it draws for some cases, or `undefined` where it does not apply. */
  readonly drawn: (chosen: Chosen) => Held | undefined;
}

const casesOf = (where: string, cases: Cases | undefined): ReadonlyMap<string, Held> => {
  if (!Predicate.isObject(cases) || Object.keys(cases).length === 0) {
    throw new InvalidValue({
      where,
      value: shown(cases),
      takes: "A variant has a case: a record of looks by the names of its cases.",
    });
  }

  // A table's rows are read by the case's name, as a property: this one names no property.
  if (Object.hasOwn(cases, "__proto__")) {
    throw new InvalidValue({
      where,
      value: '"__proto__"',
      takes: "A case has another name: this one is the prototype's in an object literal.",
    });
  }

  return new Map(
    Object.entries(cases).map(([name, look]) => [name, heldBy(`${where}.${name}`, look)]),
  );
};

const variantOf = (name: string, axis: Axis): Variant => {
  const where = `Recipe.make: variants.${name}`;

  if (isFlagged(axis)) {
    return {
      name,
      values: ["false", "true"],
      looks: new Map([["true", heldBy(where, axis[FlagTypeId].look)]]),
      fallback: false,
      flag: true,
    };
  }

  if (isSpare(axis)) {
    const looks = casesOf(where, axis[OptionalTypeId]);

    return {
      name,
      values: [...looks.keys(), "undefined"],
      looks,
      fallback: undefined,
      flag: false,
    };
  }

  if (!isDefaulted(axis)) {
    const looks = casesOf(where, axis);

    return { name, values: [...looks.keys()], looks, fallback: undefined, flag: false };
  }

  const looks = casesOf(where, axis[DefaultTypeId].cases);
  const fallback = axis[DefaultTypeId].name;

  if (!looks.has(fallback)) {
    throw new InvalidValue({
      where,
      value: shown(fallback),
      takes: `The default is a case of the variant: ${[...looks.keys()].join(", ")}.`,
    });
  }

  return { name, values: [...looks.keys()], looks, fallback, flag: false };
};

/** A variant with the cases of another and that one's default or optionality, with other looks. */
export const likeOf = (variant: Cases | Spare | Defaulted, looks: Cases): Axis => {
  const cases = isSpare(variant)
    ? variant[OptionalTypeId]
    : isDefaulted(variant)
      ? variant[DefaultTypeId].cases
      : variant;

  const names = Object.keys(cases);

  if (
    names.length !== Object.keys(looks).length ||
    names.some((name) => !Object.hasOwn(looks, name))
  ) {
    throw new InvalidValue({
      where: "Recipe.like",
      value: `looks for ${Object.keys(looks).join(", ")}`,
      takes: `It takes a look for each case of the variant and no other: ${names.join(", ")}.`,
    });
  }

  if (isSpare(variant)) return { [OptionalTypeId]: looks };

  return isDefaulted(variant)
    ? { [DefaultTypeId]: { cases: looks, name: variant[DefaultTypeId].name } }
    : looks;
};

// What a compound's `when` selects: one case of each variant it names.
const selectionOf = (
  where: string,
  when: Compound["when"],
  variants: ReadonlyMap<string, Variant>,
): ReadonlyArray<readonly [variant: string, value: string]> =>
  Object.entries(when ?? {}).map(([variant, value]) => {
    const text = String(value);

    if (!(variants.get(variant)?.values.includes(text) ?? false) || text === "undefined") {
      throw new InvalidValue({
        where,
        value: `${variant}: ${text}`,
        takes: variants.has(variant)
          ? `It is not a case of "${variant}".`
          : `"${variant}" is not a variant of this recipe.`,
      });
    }

    return [variant, text];
  });

const compoundOf = (name: string, rule: Compound, variants: ReadonlyMap<string, Variant>): Rule => {
  const where = `Recipe.make: compound.${name}`;

  const refuse = (value: string, takes: string): never => {
    throw new InvalidValue({ where, value, takes });
  };

  const when = selectionOf(where, rule.when, variants);

  const holds = (chosen: Chosen): boolean =>
    when.every(([variant, value]) => chosen[variant] === value);

  const named = `the compound "${name}"`;
  const { by } = rule;

  if (by === undefined) {
    if (when.length === 0) {
      refuse("no when", "A compound names a variant: when selects at least one.");
    }

    // SAFETY: a compound with no `by` has a look; `heldBy` refuses what is none.
    const look = heldBy(where, rule.look as Look.Any);

    return {
      name: named,
      axes: when.map(([variant]) => variant),
      all: [look],
      drawn: (chosen) => (holds(chosen) ? look : undefined),
    };
  }

  const variant = variants.get(by);

  if (variant === undefined || variant.flag || when.some(([selected]) => selected === by)) {
    return refuse(
      `by: ${by}`,
      variant?.flag === true
        ? "A flag has one case: write when: { flag: true } and look."
        : "by names a variant of this recipe that when does not select.",
    );
  }

  const looks = casesOf(where, rule.looks);
  const names = [...variant.looks.keys()];

  if (names.length !== looks.size || names.some((known) => !looks.has(known))) {
    refuse(
      `looks for ${[...looks.keys()].join(", ")}`,
      `looks names every case of "${variant.name}" and no other: ${names.join(", ")}.`,
    );
  }

  return {
    name: named,
    axes: [...when.map(([selected]) => selected), variant.name],
    all: [...looks.values()],
    drawn: (chosen) => (holds(chosen) ? looks.get(chosen[variant.name] ?? "") : undefined),
  };
};

// `a` names every variant `b` names, and one more.
const more = (a: Rule, b: Rule): boolean =>
  a.axes.length > b.axes.length && b.axes.every((axis) => a.axes.includes(axis));

// How many rows the combinations of some variants' cases are.
const combinations = (variants: ReadonlyArray<Variant>): number =>
  variants.reduce((rows, variant) => rows * variant.values.length, 1);

// A look a part can take: it sets nothing the part writes inline and reads no fact it lacks.
const fits = (where: string, held: Held, contract: Contract): void => {
  const inline = [...held.slots.values()]
    .flatMap((slot) => slot.holds)
    .filter((key) => contract.facts.writes.includes(key));

  const lacking = held.reads.filter((fact) => !contract.facts.facts.includes(fact));

  if (inline.length > 0) {
    throw new InvalidValue({
      where,
      value: `a look that sets ${[...new Set(inline)].join(", ")}`,
      takes: "effect/ui/kit writes these inline on this part, so no class can set them.",
    });
  }

  if (lacking.length > 0) {
    throw new InvalidValue({
      where,
      value: `a look that reads ${lacking.join(", ")}`,
      takes: "This part does not have these facts.",
    });
  }
};

const joined = (classes: ReadonlyArray<string>): string =>
  classes.map((name) => ` ${name}`).join("");

// The variants that decide each slot: those of every rule that can set it.
const decidingOf = (rules: ReadonlyArray<Rule>): ReadonlyMap<string, ReadonlySet<string>> => {
  const deciding = new Map<string, Set<string>>();

  for (const rule of rules) {
    for (const id of rule.all.flatMap((held) => [...held.slots.keys()])) {
      const axes = deciding.get(id) ?? new Set<string>();

      for (const axis of rule.axes) axes.add(axis);

      deciding.set(id, axes);
    }
  }

  return deciding;
};

interface Table {
  readonly variants: ReadonlyArray<Variant>;
  readonly slots: Array<string>;
}

// Slots decided by the same variants are one table, its variants in the order declared. The
// slots no variant decides are the table of no variant: the recipe's base.
const tablesOf = (
  rules: ReadonlyArray<Rule>,
  variants: ReadonlyMap<string, Variant>,
): ReadonlyMap<string, Table> => {
  const tables = new Map<string, Table>();

  for (const [id, axes] of decidingOf(rules)) {
    const named = [...variants.values()].filter((variant) => axes.has(variant.name));
    const key = named.map((variant) => variant.name).join(",");
    const table = tables.get(key) ?? { variants: named, slots: [] };

    table.slots.push(id);
    tables.set(key, table);
  }

  return tables;
};

interface Applied {
  readonly rule: Rule;
  readonly held: Held;
}

// The slot one combination draws: of the rules that apply and set it, the one that names more
// variants than every other.
const winnerOf = (id: string, setting: ReadonlyArray<Applied>): ReadonlyArray<Slot> => {
  const winner = setting.find((candidate) =>
    setting.every((other) => other === candidate || more(candidate.rule, other.rule)),
  );

  const [first, second] = setting;

  if (winner === undefined && first !== undefined && second !== undefined) {
    const tied =
      setting.find(
        (other) =>
          other !== first && !more(first.rule, other.rule) && !more(other.rule, first.rule),
      ) ?? second;

    throw new Ambiguous({
      key: `Recipe.make: ${id}`,
      first: first.rule.name,
      second: tied.rule.name,
      fix: "One rule owns a key: say what the two draw together in a compound that names the variants of both.",
    });
  }

  const slot = winner?.held.slots.get(id);

  return slot === undefined ? [] : [slot];
};

const rowOf = (
  rules: ReadonlyArray<Rule>,
  slots: ReadonlyArray<string>,
  chosen: Chosen,
): string => {
  const applied = rules.flatMap((rule): ReadonlyArray<Applied> => {
    const held = rule.drawn(chosen);

    return held === undefined ? [] : [{ rule, held }];
  });

  return joined(
    classesOf(
      slots.flatMap((id) =>
        winnerOf(
          id,
          applied.filter(({ held }) => held.slots.has(id)),
        ),
      ),
    ),
  );
};

// The rows of a table: under each case of its first variant, the rows of the rest.
const rowsOf = (rules: ReadonlyArray<Rule>, table: Table, index: number, chosen: Chosen): Rows => {
  const variant = table.variants[index];

  if (variant === undefined) return rowOf(rules, table.slots, chosen);

  // With no prototype: the runtime reads a case as a property, and a prop that names a member of
  // `Object.prototype` must find nothing.
  // SAFETY: an object with no prototype and no property is rows that hold none yet.
  const rows = Object.create(null) as Record<string, Rows>;

  for (const value of variant.values) {
    rows[value] = rowsOf(rules, table, index + 1, { ...chosen, [variant.name]: value });
  }

  return rows;
};

const dynamicsOf = (
  dynamic: Definition["dynamic"],
  variants: ReadonlyMap<string, Variant>,
): Compiled[4] => {
  const entries = Object.entries(dynamic ?? {}).map(([prop, given]) => {
    const where = `Recipe.make: dynamic.${prop}`;
    const [name, custom, unit] = writtenBy(where, given);

    if (variants.has(prop)) {
      throw new InvalidValue({
        where,
        value: shown(prop),
        takes: "It is a variant of this recipe: a prop is a variant or a dynamic property.",
      });
    }

    listDynamic(name);

    return [prop, [custom, unit]] as const;
  });

  return entries.length === 0 ? undefined : Object.fromEntries(entries);
};

// The tables of the variants, each held to the most rows a table and a recipe take.
const compiledOf = (
  rules: ReadonlyArray<Rule>,
  tables: ReadonlyMap<string, Table>,
): Compiled[3] => {
  let total = 0;

  return [...tables.values()].flatMap((table) => {
    if (table.variants.length === 0) return [];

    const rows = combinations(table.variants);

    total += rows;

    if (rows > limits.table || total > limits.recipe) {
      throw new TooManyRows({
        variants: table.variants.map((variant) => variant.name).join(", "),
        keys: table.slots.join(", "),
        rows: rows > limits.table ? rows : total,
        limit: rows > limits.table ? limits.table : limits.recipe,
        whole: rows <= limits.table,
      });
    }

    return [[table.variants.map((variant) => variant.name), rowsOf(rules, table, 0, {})] as const];
  });
};

/** A recipe as it was made: what a view reads, and the contract it was made for. */
export interface Made {
  readonly compiled: Compiled;
  /** The contract, as the opaque value `Part.make` gave. */
  readonly part: WeakKey;
}

// Every recipe of the realm, by the value a style module holds.
const recipes = shared("recipes/1", () => new WeakMap<WeakKey, Made>());

/** Holds a recipe as one a style module made, with the contract it was made for. */
export const recipeOf = (compiled: Compiled, part: WeakKey): Compiled => {
  recipes.set(compiled, { compiled, part });

  return compiled;
};

/** What a recipe was made as, or `undefined` for what is no recipe made here. */
export const recipeIn = (value: WeakKey): Made | undefined => recipes.get(value);

/** Compiles a recipe's definition for a contract. */
export const compile = (contract: Contract, definition: Definition): Compiled => {
  if (!Predicate.isObject(definition)) {
    throw new InvalidValue({
      where: "Recipe.make",
      value: shown(definition),
      takes: "It takes { base, variants, compound, dynamic }.",
    });
  }

  const variants = new Map(
    Object.entries(definition.variants ?? {}).map(([name, axis]) => [name, variantOf(name, axis)]),
  );

  const base = heldBy("Recipe.make: base", definition.base);

  const rules: ReadonlyArray<Rule> = [
    { name: "base", axes: [], all: [base], drawn: () => base },
    ...[...variants.values()].map((variant): Rule => ({
      name: `the variant "${variant.name}"`,
      axes: [variant.name],
      all: [...variant.looks.values()],
      drawn: (chosen) => variant.looks.get(chosen[variant.name] ?? ""),
    })),
    ...Object.entries(definition.compound ?? {}).map(([name, rule]) =>
      compoundOf(name, rule, variants),
    ),
  ];

  for (const rule of rules) {
    for (const held of rule.all) fits(`Recipe.make: ${rule.name}`, held, contract);
  }

  const tables = tablesOf(rules, variants);

  return [
    classesOf((tables.get("")?.slots ?? []).flatMap((id) => base.slots.get(id) ?? [])).join(" "),
    expression(contract),
    Object.fromEntries(
      [...variants.values()].flatMap((variant) =>
        variant.fallback === undefined ? [] : [[variant.name, variant.fallback] as const],
      ),
    ),
    compiledOf(rules, tables),
    dynamicsOf(definition.dynamic, variants),
    statesOf(contract.facts),
  ];
};
