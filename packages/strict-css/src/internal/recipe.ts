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

import {
  isShadowing,
  markFactsSentence,
  markOnPartSentence,
  shadowIn,
  shadowSentence,
  unpromisedOn,
} from "./cond.ts";
import { given, givenIn, writtenBy } from "./dynamic.ts";
import { Ambiguous, Exposed, InvalidValue, shown, TooManyRows } from "./errors.ts";
import { shownToken } from "./group-id.ts";
import { classesOf, evenly, heldBy, sided } from "./look.ts";
import { promisedTo } from "./mark.ts";
import { groupKey } from "./names.ts";
import { expression, leaves, statesOf, writesOf } from "./part.ts";
import { shared } from "./realm.ts";
import { listDynamic, store } from "./registry.ts";
import { isStatement, listedAlike } from "./statement.ts";
import { ruleKey, treesOf } from "./store.ts";
import { Ref, type Tree } from "./value.ts";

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
  writes: RegExp | undefined,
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

export interface Variant {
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

export interface Rule {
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

  // A prop left out is read as the row "undefined": a case of that name would be drawn for it.
  if (Object.hasOwn(cases, "undefined")) {
    throw new InvalidValue({
      where,
      value: '"undefined"',
      takes: "A case has another name: this one is the row of a prop left out.",
    });
  }

  return new Map(
    Object.entries(cases).map(([name, look]) => [name, heldBy(`${where}.${name}`, look)]),
  );
};

const variantOf = (name: string, axis: Axis): Variant => {
  const where = `Recipe.make: variants.${name}`;

  // A view's props are a plain object, and a prop left out is read off it by name: a variant
  // named `toString` would find the prototype's member in place of its default.
  if (name in Object.prototype) {
    throw new InvalidValue({
      where,
      value: shown(name),
      takes: "A variant has another name: this one is a member of every object.",
    });
  }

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

  // With no `when` the table is the variant's own cases, written a second time.
  if (when.length === 0) {
    refuse(
      `by: ${by} with no when`,
      "A compound names more than one variant: give when, or write these looks as the variant's cases.",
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
// A dynamic property is read as a fact, and `listed` are those the recipe gives.
const fits = (
  where: string,
  held: Held,
  contract: Contract,
  listed: ReadonlyArray<string>,
): void => {
  const inline = [...held.slots.values()]
    .flatMap((slot) => slot.holds)
    .filter((key) => contract.facts.writes.includes(key));

  const lacking = held.reads.filter(
    (fact) => !contract.facts.facts.includes(fact) && !listed.includes(fact),
  );

  // What the mark the look draws promises and the part lacks is the mark's to say.
  const markedBy = held.slots.get("mark")?.mark;

  const unwritten =
    markedBy === undefined
      ? []
      : (promisedTo(markedBy) ?? []).filter(
          (fact) => !isShadowing(fact) && !contract.facts.facts.includes(fact),
        );

  if (markedBy !== undefined && unwritten.length > 0) {
    throw new InvalidValue({
      where,
      value: `the mark ${JSON.stringify(markedBy)}, which promises ${unwritten.join(", ")},`,
      takes: markFactsSentence,
    });
  }

  const unlisted = givenIn(lacking);

  if (inline.length > 0) {
    throw new InvalidValue({
      where,
      value: `a look that sets ${[...new Set(inline)].join(", ")}`,
      takes: "The part writes these inline, so no class can set them.",
    });
  }

  if (unlisted.length > 0) {
    throw new InvalidValue({
      where,
      value: `a look that reads the dynamic ${unlisted.join(", ")}`,
      takes:
        "A dynamic property is given by the recipe that lists it under `dynamic`: list it there.",
    });
  }

  if (lacking.length > 0) {
    throw new InvalidValue({
      where,
      value: `a look that reads ${lacking.join(", ")}`,
      takes: "This part does not have these facts.",
    });
  }

  // The types refuse this where the recipe is written (`Look.Unshadowed`); a look or a part
  // behind a cast meets it here, as the style module runs in the build.
  const shadow = shadowIn(contract.facts.states, held.slots.values());

  if (shadow !== undefined) {
    throw new InvalidValue({
      where,
      value: `a look that reads ${shadow.literals.join(", ")}`,
      takes: shadowSentence(shadow.state),
    });
  }

  // A mark drawn on the part promises the states that shadow a condition, so that a look that
  // reads the mark is held to them by `Cond.within` (`Look.MarkPromises` in the types).
  const marked = held.slots.get("mark")?.mark;

  const unpromised =
    marked === undefined ? [] : unpromisedOn(contract.facts.states, promisedTo(marked) ?? []);

  if (marked !== undefined && unpromised.length > 0) {
    throw new InvalidValue({
      where,
      value: `the mark ${JSON.stringify(marked)}`,
      takes: markOnPartSentence(unpromised),
    });
  }
};

type Reached = readonly [token: string, through: ReadonlyArray<string>];

// The trees a reference is read with, each with the tokens on the way to it: the declarations
// of keyframes, and a token's default where that is a fallback at the place the token is read.
const readWith = (
  piece: Ref,
  through: ReadonlyArray<string>,
): ReadonlyArray<readonly [tree: Tree, through: ReadonlyArray<string>]> => {
  if (Ref.$is("Frames")(piece)) {
    return (store().keyframes.get(piece.id)?.stops ?? []).flatMap((stop) =>
      stop.declarations.map((declaration) => [declaration.value, through] as const),
    );
  }

  // What a rule a value names reads is read with the value: a token in a fallback's inset.
  if (Ref.$is("Rule")(piece)) {
    return treesOf(store().rules.get(ruleKey(piece.kind, piece.id))).map(
      (tree) => [tree, through] as const,
    );
  }

  const variable = Ref.$is("Var")(piece) ? store().variables.get(piece.id) : undefined;

  return variable === undefined || variable.rooted
    ? []
    : [[variable.steps[0]?.value ?? [], [...through, variable.id]]];
};

// Whether a reference is a token an element around this one can set: one of a group made by
// `Token.vars` that the contract does not list. A group made by `Token.consts` takes no theme.
const isOpen = (piece: Ref, contract: Contract): boolean => {
  const variable = Ref.$is("Var")(piece) ? store().variables.get(piece.id) : undefined;
  const [group = ""] = variable?.id.split(".") ?? [];

  return (
    variable?.local === false &&
    variable.fixed !== true &&
    !contract.groups.includes(groupKey(group))
  );
};

// What the recipe's own looks set each token to, by the token: a theme in its base, a case or a
// compound. A key that reads the token reads those values on this element.
type Themed = ReadonlyMap<string, ReadonlyArray<Tree>>;

const themedBy = (looks: ReadonlyArray<Held>): Themed => {
  const themed = new Map<string, Array<Tree>>();

  for (const held of looks) {
    for (const slot of held.slots.values()) {
      if (!slot.id.startsWith("--")) continue;

      const values = themed.get(slot.id.slice(2)) ?? [];

      values.push(...slot.field.branches.map((branch) => branch.value));
      themed.set(slot.id.slice(2), values);
    }
  }

  return themed;
};

// What a token is read with on this element besides `readWith`: what the recipe itself sets it
// to. `Token.theme(listed, { c: unlisted.edge })` in the base is the value of `listed.c` here,
// whether the contract lists the group or it is the element's own, and an element around can
// set `unlisted.edge`.
const setHere = (
  piece: Ref,
  through: ReadonlyArray<string>,
  themed: Themed,
): ReadonlyArray<readonly [tree: Tree, through: ReadonlyArray<string>]> =>
  Ref.$is("Var")(piece)
    ? (themed.get(piece.id) ?? []).map((value) => [value, [...through, piece.id]] as const)
    : [];

// The first such token a value reads, with the tokens read on the way to it.
const reached = (
  tree: Tree,
  contract: Contract,
  themed: Themed,
  through: ReadonlyArray<string> = [],
): Reached | undefined => {
  for (const piece of tree) {
    // A token met on the way to itself has been read.
    if (Predicate.isString(piece) || (Ref.$is("Var")(piece) && through.includes(piece.id))) {
      continue;
    }

    if (isOpen(piece, contract)) return [Ref.$is("Var")(piece) ? piece.id : "", through];

    for (const [inner, way] of [...readWith(piece, through), ...setHere(piece, through, themed)]) {
      const found = reached(inner, contract, themed, way);

      if (found !== undefined) return found;
    }
  }

  return undefined;
};

interface Found {
  readonly where: string;
  readonly token: string;
  readonly through: ReadonlyArray<string>;
}

// A key the contract refuses a caller is one no element around the part changes either. A
// theme is an assignment that is inherited, so a refused key reads a token of an inherited
// group only where the contract lists the group: what an override may theme, a theme set
// around the element may too.
const exposedIn = (
  where: string,
  held: Held,
  contract: Contract,
  themed: Themed,
): ReadonlyArray<Found> =>
  [...held.slots.values()].flatMap((slot) => {
    if (leaves(contract, slot)) return [];

    return slot.field.branches.flatMap((branch): ReadonlyArray<Found> => {
      const found = reached(branch.value, contract, themed);

      return found === undefined
        ? []
        : [{ where: `${where}: ${slot.id}`, token: found[0], through: found[1] }];
    });
  });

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
    // A statement is read by the build alone, and is no class of a row.
    if (isStatement(id)) continue;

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

/**
 * Refuses lists a browser reads side by side that are not of one length in a combination of
 * cases: a base of two keyframes and a case of three durations, or a case of one variant with
 * two names and one of another with three durations. Each combination draws, of every slot of a
 * set, what the rule that wins there sets, as its row does.
 */
const evenAcross = (rules: ReadonlyArray<Rule>, variants: ReadonlyMap<string, Variant>): void => {
  const ids = [
    ...new Set(
      rules.flatMap((rule) =>
        rule.all.flatMap((held) =>
          [...held.slots.values()].flatMap((slot) => (sided(slot) ? [slot.id] : [])),
        ),
      ),
    ),
  ];

  const axes = decidingOf(rules);
  checkTogether(rules, variants, axes, ids);

  // Only the axes choosing one pair of bounds need to vary together.
  for (const min of axes.keys()) {
    if (!/(?:^|\.)min(?:Inline|Block)Size$/.test(min)) continue;
    const max = min.replace(/min(?=InlineSize|BlockSize)/, "max");

    if (axes.has(max)) checkTogether(rules, variants, axes, [min, max]);
  }
};

const checkTogether = (
  rules: readonly Rule[],
  variants: ReadonlyMap<string, Variant>,
  axes: ReturnType<typeof decidingOf>,
  ids: readonly string[],
) => {
  const deciding = [...variants.values()].filter((variant) =>
    ids.some((id) => axes.get(id)?.has(variant.name)),
  );

  if (deciding.length === 0) return;

  const walk = (index: number, chosen: Chosen): void => {
    const variant = deciding[index];

    if (variant !== undefined) {
      for (const value of variant.values) walk(index + 1, { ...chosen, [variant.name]: value });

      return;
    }

    const applied = rules.flatMap((rule): ReadonlyArray<Applied> => {
      const held = rule.drawn(chosen);

      return held === undefined ? [] : [{ rule, held }];
    });

    const drawn = new Map(
      ids.flatMap((id) =>
        winnerOf(
          id,
          applied.filter(({ held }) => held.slots.has(id)),
        ).map((slot) => [id, slot] as const),
      ),
    );

    const named = Object.entries(chosen)
      .map(([name, value]) => `${name} ${value}`)
      .join(", ");

    evenly(`Recipe.make: ${named}`, drawn);
  };

  walk(0, {});
};

/**
 * Refuses two rules that state one thing for one combination of cases where neither names more
 * variants, as a key's two rules are refused. A statement is no class, so no table's row asks it.
 */
const statedAcross = (rules: ReadonlyArray<Rule>, variants: ReadonlyMap<string, Variant>): void => {
  const deciding = decidingOf(rules);
  const ids = [...deciding.keys()].filter(isStatement);
  const axes = new Set(ids.flatMap((id) => [...(deciding.get(id) ?? [])]));
  const named = [...variants.values()].filter((variant) => axes.has(variant.name));

  if (ids.length === 0) return;

  const rows = combinations(named);

  if (rows > limits.table) {
    throw new TooManyRows({
      variants: named.map((variant) => variant.name).join(", "),
      keys: ids.join(", "),
      rows,
      limit: limits.table,
    });
  }

  const walk = (index: number, chosen: Chosen): void => {
    const variant = named[index];

    if (variant !== undefined) {
      for (const value of variant.values) walk(index + 1, { ...chosen, [variant.name]: value });

      return;
    }

    const applied = rules.flatMap((rule): ReadonlyArray<Applied> => {
      const held = rule.drawn(chosen);

      return held === undefined ? [] : [{ rule, held }];
    });

    for (const id of ids) {
      winnerOf(
        id,
        applied.filter(({ held }) => held.slots.has(id)),
      );
    }
  };

  walk(0, {});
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

// The dynamic properties of a recipe, by prop, and the facts its looks may read them as.
const dynamicsOf = (
  dynamic: Definition["dynamic"],
  variants: ReadonlyMap<string, Variant>,
): readonly [compiled: Compiled[4], listed: ReadonlyArray<string>] => {
  const props = new Map<string, string>();

  const entries = Object.entries(dynamic ?? {}).map(([prop, written]) => {
    const where = `Recipe.make: dynamic.${prop}`;
    const [name, custom, unit] = writtenBy(where, written);
    const twin = props.get(name);

    // Two props of one property would write it twice to one inline style, and the second wins
    // by its position in the record.
    if (twin !== undefined) {
      throw new InvalidValue({
        where,
        value: shown(prop),
        takes: `It gives the dynamic property ${name}, which ${JSON.stringify(twin)} gives: one prop a dynamic property.`,
      });
    }

    props.set(name, prop);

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

  return [
    entries.length === 0 ? undefined : Object.fromEntries(entries),
    [...props.keys()].map((name) => given(name)),
  ];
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
  /** What each combination of cases draws, for the build's check of contrast. */
  readonly drawn: Drawn | undefined;
}

/** A recipe's rules and variants: what its rows are made of. */
export interface Drawn {
  readonly rules: ReadonlyArray<Rule>;
  readonly variants: ReadonlyMap<string, Variant>;
}

// What each recipe compiled here was made of, by its tables, until `recipeOf` holds it.
const drawnOf = shared("drawn/1", () => new WeakMap<Compiled, Drawn>());

/** A row of a recipe: the case of each variant that decides a slot asked for, and its slots. */
export interface Row {
  readonly chosen: Readonly<Record<string, string>>;
  readonly slots: ReadonlyMap<string, Slot>;
}

// A recipe may have many callers with different overrides. Expand each set of
// requested slots once, before laying the callers' overrides over its rows.
export const drawnRows = (drawn: Drawn) => {
  const deciding = decidingOf(drawn.rules);
  const all = [...deciding.keys()];
  const rows = new Map<string, ReadonlyArray<Row>>();

  return (wanted: (id: string) => boolean): ReadonlyArray<Row> => {
    const ids = all.filter(wanted);
    const key = JSON.stringify(ids);
    const known = rows.get(key);

    if (known !== undefined) return known;

    const made = expandRows(drawn, deciding, ids);

    rows.set(key, made);

    return made;
  };
};

const expandRows = (
  drawn: Drawn,
  deciding: ReadonlyMap<string, ReadonlySet<string>>,
  ids: ReadonlyArray<string>,
): ReadonlyArray<Row> => {
  const axes = new Set(ids.flatMap((id) => [...(deciding.get(id) ?? [])]));
  const variants = [...drawn.variants.values()].filter((variant) => axes.has(variant.name));
  const seen = new Set<string>();
  const out: Array<Row> = [];
  const known = new Map<Slot, number>();

  const walk = (index: number, chosen: Chosen): void => {
    const variant = variants[index];

    if (variant !== undefined) {
      for (const value of variant.values) walk(index + 1, { ...chosen, [variant.name]: value });

      return;
    }

    const applied = drawn.rules.flatMap((rule): ReadonlyArray<Applied> => {
      const held = rule.drawn(chosen);

      return held === undefined ? [] : [{ rule, held }];
    });

    const slots = new Map(
      ids.flatMap((id) =>
        winnerOf(
          id,
          applied.filter(({ held }) => held.slots.has(id)),
        ).map((slot) => [id, slot] as const),
      ),
    );

    const key = [...slots.values()]
      .map((slot) => {
        const index_ = known.get(slot) ?? known.size;

        known.set(slot, index_);

        return index_;
      })
      .join(",");

    if (seen.has(key)) return;

    seen.add(key);
    out.push({ chosen, slots });
  };

  walk(0, {});

  return out;
};

// Every recipe of the realm, by the value a style module holds.
const recipes = shared("recipes/1", () => new WeakMap<WeakKey, Made>());

/** Holds a recipe as one a style module made, with the contract it was made for. */
export const recipeOf = (compiled: Compiled, part: WeakKey): Compiled => {
  recipes.set(compiled, { compiled, part, drawn: drawnOf.get(compiled) });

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

  const [dynamic, listed] = dynamicsOf(definition.dynamic, variants);

  const themed = themedBy(rules.flatMap((rule) => rule.all));

  const exposed = rules.flatMap((rule) =>
    rule.all.flatMap((held) => {
      fits(`Recipe.make: ${rule.name}`, held, contract, listed);

      return exposedIn(`Recipe.make: ${rule.name}`, held, contract, themed);
    }),
  );

  const [first] = exposed;

  // One refusal names every group the recipe's refused keys read: a build that named one a run
  // was a build a group.
  if (first !== undefined) {
    // Each token and group by its label, as a sentence names it.
    throw new Exposed({
      where: first.where,
      token: shownToken(first.token),
      through: first.through?.map(shownToken),
      groups: [...new Set(exposed.map((found) => shownToken(found.token.split(".")[0] ?? "")))],
      alike: listedAlike(contract.groups, first.token.split(".")[0] ?? ""),
    });
  }

  statedAcross(rules, variants);

  const tables = tablesOf(rules, variants);

  const compiled: Compiled = [
    classesOf((tables.get("")?.slots ?? []).flatMap((id) => base.slots.get(id) ?? [])).join(" "),
    expression(contract),
    Object.fromEntries(
      [...variants.values()].flatMap((variant) =>
        variant.fallback === undefined ? [] : [[variant.name, variant.fallback] as const],
      ),
    ),
    compiledOf(rules, tables),
    dynamic,
    statesOf(contract.facts),
    writesOf(contract.facts),
  ];

  // Check each table's row limit before combining the axes of two bounds.
  evenAcross(rules, variants);
  drawnOf.set(compiled, { rules, variants });

  return compiled;
};
