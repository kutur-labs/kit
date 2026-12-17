// A look while styles are built: its slots, each a longhand, a token or a pseudo-element's
// longhand, with the field that sets it. `Look.merge` and `Look.replace` are resolved here by
// slot, and a slot becomes a class when something is drawn: a look, a recipe's row, an override.

import type * as Look from "../Look.ts";
import type { Branched, Entry, Field } from "./branches.ts";
import type { Marked } from "./mark.ts";
import type { Rule } from "./store.ts";
import type { Spec } from "./table.ts";
import type { Single, Tree } from "./value.ts";

import * as Predicate from "effect/Predicate";

import { contentHeld, forcedHeld, motionHeld, owed, zoomHeld } from "./access.ts";
import { below } from "./baseline.ts";
import { fieldOf, framesOf } from "./branches.ts";
import { inconsistent, isShadowing, whereOf } from "./cond.ts";
import { mark } from "./drawable.ts";
import { InvalidValue, SelfReference, shown } from "./errors.ts";
import { running } from "./makers.ts";
import { nameOf, promisedBy as promisedByMark } from "./mark.ts";
import { emitter, markClass, valueId } from "./names.ts";
import { isPseudo } from "./pseudo.ts";
import { shared } from "./realm.ts";
import { madeKeyframes, putAtom, store } from "./registry.ts";
import { isStated, onOf, siteOf, type StatementId } from "./statement.ts";
import {
  constructedBy,
  familyOf,
  group,
  groupOf,
  kebab,
  leadOf,
  longhand,
  movedTo,
  fewApply,
  inapplicable,
  pseudoEngines,
  pseudoLetter,
  unvisitable,
  visitable,
  visits,
  wide,
} from "./table.ts";
import { anchoredWithin, isComposed, kindOf, read, readsVariable, Ref, wholeOf } from "./value.ts";

/** One thing a look sets. */
export interface Slot {
  /** What two looks must not share: `color`, `::before.color`, `--tone.base`, `mark`. */
  readonly id: string;
  /** What a contract and a part's facts hold it by: a longhand, `--group`, a pseudo-element. */
  readonly holds: ReadonlyArray<string>;
  /** The letters its class starts with. */
  readonly key: string;
  readonly property: Tree;
  readonly pseudo: string;
  readonly field: Field;
  /** The group it was written as: its longhands are one class where one field sets them all. */
  readonly group?: { readonly name: string; readonly key: string; readonly size: number };
  /** A mark's name, for the slot `mark`: its class has no rule of its own. */
  readonly mark?: string;
  /** A statement for the build's check of contrast: no class, and nothing in the stylesheet. */
  readonly statement?: StatementId;
  /**
   * Written by `Focus.shown`: the build reads the key in each cell of the element's focus, where
   * it may hide or move the element and its ring.
   */
  readonly shown?: true;
}

/** A look as it was made. */
export interface Held {
  readonly slots: ReadonlyMap<string, Slot>;
  /** The facts of a part its fields read, and those its mark promises. */
  readonly reads: ReadonlyArray<string>;
}

const looks = shared("looks/1", () => new WeakMap<WeakKey, Held>());

// Where each field was written: the stack of the call that made its look, read by the build's
// check of contrast to place a refusal at the author's line. A stack is formatted when read.
const places = shared("places/1", () => new WeakMap<Field, Error>());

/** Holds where the fields of some slots were written. */
export const placed = (slots: Iterable<Slot>, at: Error): void => {
  for (const slot of slots) {
    if (slot.mark === undefined && !places.has(slot.field)) places.set(slot.field, at);
  }
};

/** Holds a field made of others as written where `from` was: an override laid over a row. */
export const placedAs = (field: Field, from: Field): void => {
  const at = places.get(from);

  if (at !== undefined && !places.has(field)) places.set(field, at);
};

/** The stack of the call that wrote a field, where one is held. */
export const stackOf = (field: Field): string | undefined => places.get(field)?.stack;

const none: Field = { branches: [], reads: [] };

// The keys a constructor writes for a look made by none.
const nothing: ReadonlySet<string> = new Set();

const heldOf = (slots: ReadonlyMap<string, Slot>, promised: ReadonlyArray<string> = []): Held => ({
  slots,
  reads: [
    ...new Set([...promised, ...[...slots.values()].flatMap((slot) => slot.field.reads)]),
  ].sort(),
});

const atomOf = (slot: Slot, key: string, property: Tree, layer: "sc" | "so"): string => {
  const rules = slot.field.branches.map((branch): Rule => ({
    ...whereOf(branch.lits, slot.pseudo),
    value: branch.value,
  }));

  const encoding = JSON.stringify([
    emitter,
    layer,
    property,
    slot.pseudo,
    rules.map((rule) => [rule.at, rule.own, rule.around, rule.value]),
  ]);

  const className = `${layer === "so" ? "O" : ""}${key}${valueId(encoding)}`;

  putAtom({ className, layer, property, pseudo: slot.pseudo, rules, encoding });

  return className;
};

/**
 * The classes of some slots, in the layer of recipes and looks: one a longhand, and one for a
 * group whose longhands one field sets.
 */
export const classesOf = (slots: ReadonlyArray<Slot>): ReadonlyArray<string> => {
  const whole = new Set<Slot>();
  const out: Array<string> = [];

  for (const slot of slots) {
    if (whole.has(slot) || slot.statement !== undefined) continue;

    if (slot.mark !== undefined) {
      out.push(markClass(slot.mark));

      continue;
    }

    const together =
      slot.group === undefined
        ? []
        : slots.filter(
            (other) =>
              other.group?.name === slot.group?.name &&
              other.pseudo === slot.pseudo &&
              other.field === slot.field,
          );

    // Several values one after another are a longhand's own reading: a shorthand reads them as
    // one value a longhand, so `border-radius:4px 8px` is two pairs of corners and
    // `border-start-start-radius:4px 8px` one corner's radius across and down.
    const several = slot.field.branches.some((branch) => branch.value.includes(" "));

    if (slot.group === undefined || together.length !== slot.group.size || several) {
      out.push(atomOf(slot, slot.key, slot.property, "sc"));

      continue;
    }

    for (const other of together) whole.add(other);

    out.push(
      atomOf(
        slot,
        `${slot.group.key}${pseudoLetter(slot.pseudo) ?? ""}`,
        [kebab(slot.group.name)],
        "sc",
      ),
    );
  }

  return out.sort();
};

// The text of every override made in the realm. An override is its classes and nothing else, and
// a class is a hash of its rules, so the same text is the same override wherever it was made.
const overrides = shared("overrides/1", () => new Set<string>());

// The slots of each override, by its text: the build reads the themes an exported one makes.
const overrideSlots = shared("override-slots/1", () => new Map<string, ReadonlyArray<Slot>>());

/**
 * An override of some slots: its classes in the layer of overrides, one a longhand, so a
 * contract reads each. The build's store holds the key it was made for, with the narrowing of
 * that contract, and what it states beside its classes, with where it was made.
 */
export const overrideOf = (
  slots: ReadonlyArray<Slot>,
  key: string,
  narrowed: ReadonlyArray<string> = [],
): string => {
  const text = slots
    .flatMap((slot) =>
      slot.statement === undefined ? [atomOf(slot, slot.key, slot.property, "so")] : [],
    )
    .sort()
    .join(" ");

  overrides.add(text);
  overrideSlots.set(text, slots);
  // The build's: a text made for one key in another build is not this one's.
  const { overrideKeys, overrideStatements } = store();
  const byKey = new Map(overrideKeys.get(text));
  const narrowing = [...narrowed].sort().join(" ");

  byKey.set(key, new Set([...(byKey.get(key) ?? []), narrowing]));
  overrideKeys.set(text, byKey);

  const stack = new Error("at").stack;
  const site = siteOf(stack);
  const module = running();
  const statements = statementsText(slots);

  // Every override made, also two at one place (a helper's two calls, a `map` of looks): only
  // the same one made again, as a module run twice in one pass makes it, is one (round
  // contracts2: a helper's two overrides of one text that stated apart were read as the later).
  overrideStatements.set(text, [
    ...(overrideStatements.get(text) ?? []).filter(
      (each) =>
        each.site !== site ||
        each.module !== module ||
        each.key !== key ||
        each.statements !== statements,
    ),
    { id: text, label: undefined, stack, module, site, key, statements, slots },
  ]);

  return text;
};

// What some slots state beside their classes, as one text: two that state the same give one.
const statementsText = (slots: ReadonlyArray<Slot>): string =>
  JSON.stringify(
    slots
      .flatMap((slot) =>
        slot.statement === undefined ? [] : [[slot.id, slot.field.branches] as const],
      )
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
  );

/** The slots of an override `Part.override` made, by its text, or `undefined`. */
export const overrideIn = (text: string): ReadonlyArray<Slot> | undefined =>
  text === "" ? undefined : overrideSlots.get(text);

/** Whether a text is an override `Part.override` made: an override that sets nothing is none. */
export const isOverride = (text: string): boolean => text !== "" && overrides.has(text);

/** What a value holds if it is a look made while styles are built, or `undefined`. */
export const lookIn = (value: WeakKey): Held | undefined => looks.get(value);

/**
 * A look from what it holds. One that reads no fact is drawn as it is, so it is what a compiled
 * look is: its classes in a list of one. One that reads a fact is drawn by a recipe alone, whose
 * part has the fact.
 */
export const lookOf = <L>(held: Held, named?: readonly [key: string, name: string]): L => {
  // One that reads a fact is no value `Drawing.make` draws. A surface holds its name under a key
  // of its own, which `on` reads, set before the value is frozen.
  const made =
    held.reads.length === 0
      ? mark([classesOf([...held.slots.values()]).join(" ")])
      : Object.freeze(named === undefined ? {} : { [named[0]]: named[1] });

  if (named !== undefined && held.reads.length === 0) {
    Object.defineProperty(made, named[0], { value: named[1] });
  }

  looks.set(made, held);

  // SAFETY: a look is opaque. While styles are built it is the value that holds its slots.
  return made as L;
};

/** What a look holds, or `InvalidValue` for what is no look of this build. */
export const heldBy = (where: string, look: Look.Any): Held => {
  // A value that is no object is no key of the map, and is met as a look not made here.
  const held = looks.get(look);

  if (held === undefined) {
    throw new InvalidValue({
      where,
      value: shown(look),
      takes:
        "It takes a look made while styles are built: by Look.make, Look.merge, Look.replace or Token.theme. A compiled look is its classes alone.",
    });
  }

  return held;
};

const leafOf =
  (where: string, spec: Pick<Spec, "kinds" | "words" | "frames" | "range">) =>
  (input: Single, reads: Set<string>): Tree => {
    const frames = framesOf(input);

    if (frames !== undefined) {
      if (spec.frames) return [Ref.Frames({ id: frames })];

      throw new InvalidValue({
        where,
        value: "keyframes",
        takes: "Keyframes are a value of animationName.",
      });
    }

    const value = read(where, spec, input);

    anchoredWithin(where, spec.range, value.tree);

    for (const fact of value.reads) reads.add(fact);

    const tree = wholeOf(value);

    // How many values a list holds, and how many properties `Css.props` names: the lists a
    // browser reads side by side are held to one count where the look is put together.
    if (isComposed(input) && (kindOf(input) === "list" || kindOf(input) === "properties")) {
      counted.set(tree, input.items?.length ?? 1);
    }

    return tree;
  };

// The count of a list, by the tree it was read as. A value that is no list has none.
const counted = shared("counted/1", () => new WeakMap<Tree, number>());

/**
 * Refuses lists a browser reads side by side that are not of one count: two keyframes with
 * three durations. A key that is one value beside lists is the value of each, and the key that
 * leads the set (`animationName`) is one where it is no list. The lists are read side by side
 * where they hold together: a branch of one condition may hold lists of another count than the
 * branch of another (round keys2: one animation at rest and two under `:open` was refused).
 */
export const evenly = (where: string, slots: ReadonlyMap<string, Slot>): void => {
  for (const slot of slots.values()) {
    if (!slot.id.endsWith("Size") || !/(?:^|\.)min(?:Inline|Block)Size$/.test(slot.id)) continue;
    const max = slots.get(slot.id.replace(/min(?=InlineSize|BlockSize)/, "max"));

    if (max) boxConstraints(where, slot, max);
  }

  for (const [at, set] of setsOf(slots)) {
    const lead = at.slice(at.indexOf("|") + 1);

    for (const cell of cellsOfSet(set)) {
      const found = countsIn(set, lead, cell);

      if (new Set(found.values()).size < 2) continue;

      const under = [...cell].filter((literal) => !literal.startsWith("!"));

      throw new InvalidValue({
        where,
        value: `lists of ${[...found]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([name, count]) => `${name} (${count})`)
          .join(", ")}${under.length === 0 ? "" : ` under ${under.join(" and ")}`}`,
        takes: `A browser reads these lists side by side: each has as many values as ${lead}, or is one value for every one of them.`,
      });
    }
  }
};

// The count of each list of a set where some literals hold: one value beside lists is none, and
// the key that leads the set is one where it is no list.
const countsIn = (
  set: ReadonlyMap<string, Field>,
  lead: string,
  cell: ReadonlyArray<string>,
): ReadonlyMap<string, number> =>
  new Map(
    [...set].flatMap(([name, field]) => {
      const value = valueIn(field, cell);
      const count = value === undefined ? undefined : counted.get(value);
      const each = count ?? (value !== undefined && name === lead ? 1 : undefined);

      return each === undefined ? [] : [[name, each] as const];
    }),
  );

/** Whether a slot is of a set of lists a browser reads side by side: `animationName`'s. */
export const sided = (slot: Slot): boolean =>
  leadOf(slot.pseudo === "" ? slot.id : slot.id.slice(slot.pseudo.length + 1)) !== undefined;

// The fields of each set of lists, by the element they are of and the key that leads the set.
const setsOf = (
  slots: ReadonlyMap<string, Slot>,
): ReadonlyMap<string, ReadonlyMap<string, Field>> => {
  const sets = new Map<string, Map<string, Field>>();

  for (const slot of slots.values()) {
    const name = slot.pseudo === "" ? slot.id : slot.id.slice(slot.pseudo.length + 1);
    const lead = leadOf(name);

    if (lead === undefined) continue;

    const at = `${slot.pseudo}|${lead}`;

    sets.set(at, (sets.get(at) ?? new Map<string, Field>()).set(name, slot.field));
  }

  return sets;
};

// Whether the literals of a branch hold where some do: `!` before one that does not.
const holdsIn = (lits: ReadonlyArray<string>, cell: ReadonlyArray<string>): boolean =>
  lits.every((literal) =>
    literal.startsWith("!") ? !cell.includes(literal.slice(1)) : cell.includes(literal),
  );

// A field's value where some literals hold: of the branches that hold, the last.
const valueIn = (field: Field, cell: ReadonlyArray<string>): Tree | undefined =>
  field.branches.reduce<Tree | undefined>(
    (found, branch) => (holdsIn(branch.lits, cell) ? branch.value : found),
    undefined,
  );

// Each choice of the literals a set's branches read, as the literals that hold, each with `!`
// before those that do not: past 12 literals, the branches' own, which a set of lists by
// condition writes alike in each key.
const cellsOfSet = (set: ReadonlyMap<string, Field>): ReadonlyArray<ReadonlyArray<string>> => {
  const atoms = [
    ...new Set(
      [...set.values()].flatMap((field) =>
        field.branches.flatMap((branch) =>
          branch.lits.map((literal) => (literal.startsWith("!") ? literal.slice(1) : literal)),
        ),
      ),
    ),
  ];

  if (atoms.length > 12) {
    return [...set.values()].flatMap((field) =>
      field.branches.map((branch) => branch.lits.filter((literal) => !literal.startsWith("!"))),
    );
  }

  return Array.from({ length: 2 ** atoms.length }, (_, index) =>
    atoms.flatMap((atom, bit) => (((index >> bit) & 1) === 1 ? [atom] : [`!${atom}`])),
  );
};

// The longhands keyframes animate are keys of the look that names them: an animation beats
// every declaration, so a part that writes one inline, or a contract, holds them too.
const animated = (field: Field): ReadonlyArray<string> =>
  field.branches.flatMap((branch) =>
    branch.value.flatMap((piece) =>
      !Predicate.isString(piece) && Ref.$is("Frames")(piece)
        ? (madeKeyframes(piece.id)?.animates ?? [])
        : [],
    ),
  );

const unknownKey = (where: string, name: string): never => {
  throw new InvalidValue({
    where,
    value: `the key ${JSON.stringify(name)}`,
    takes: name.startsWith("--")
      ? "A token is assigned by Token.theme: Look.merge(look, Token.theme(group, values))."
      : (movedTo(name)
          ?.replace(/^[a-z]/, (letter) => letter.toUpperCase())
          .concat(".") ?? "It is not a property a look sets."),
  });
};

// The functions of a filter that change the colors text is drawn in, and a filter's reference.
const recolors = /\b(?:brightness|contrast|saturate|grayscale|invert|sepia|hue-rotate|url)\(/;

// What a look takes of a key the accessibility check reads exactly only in some forms (S4, S5):
// an opacity that is a number, a filter of shadows, a backdrop's of blurs and shadows, and no
// blend. A `Surface.decor` takes the rest, through its own fields.
const narrowings = new Map<string, (value: Single, text: string) => string | undefined>(
  Object.entries({
    opacity: (value) =>
      Predicate.isNumber(value)
        ? undefined
        : "An opacity is a number literal: the check reads a token, a calculation or a part's fact of it nowhere exactly. A Surface.decor takes any.",
    filter: (_, text) =>
      recolors.test(text) || /\bblur\(/.test(text)
        ? "A filter, blend or mask changes the colors of text after they are checked: a look's filter is Css.filter({ dropShadow }). Draw it on a Surface.decor."
        : undefined,
    backdropFilter: (_, text) =>
      recolors.test(text)
        ? "A backdrop filter of a look takes blur and dropShadow alone: the others change the colors text is read over."
        : undefined,
    mixBlendMode: (value) =>
      value === "normal"
        ? undefined
        : 'A filter, blend or mask changes the colors of text after they are checked: a look\'s mixBlendMode is "normal". Draw it on a Surface.decor.',
    scrollBehavior: (value) =>
      value === "smooth"
        ? "Smooth scrolling is written by Motion.smoothScroll, which stops it under reduced motion."
        : undefined,
    // A line through the glyphs, or a stroke over them, paints over the text in a color the
    // contrast check does not read: 1.5em of a line-through in the ground's color, or 0.3em of a
    // stroke, left no glyph pixel in Chromium, Firefox and WebKit (round c2 N1, N2).
    textDecorationThickness: (value) =>
      value === 0 || (Predicate.isString(value) && thinLine(value))
        ? undefined
        : "A decoration thicker than 0.15em or 2px can cover the glyphs it runs through, in a color the contrast check does not read: a look's textDecorationThickness is auto, from-font, or a length of at most 0.15em or 2px.",
    // A text size is a size of a type scale, which checked it once against zoom, a token whose
    // default is one, or a keyword every property takes.
    fontSize: (value) =>
      (isComposed(value) && value.sized === true) ||
      (Predicate.isString(value) && wide.includes(value))
        ? undefined
        : "A text size is a size of a type scale, TypeScale.make(sizes), a token whose default is one, or inherit: the scale checks each size once against what zoom owes a reader (WCAG 2.2 1.4.4).",
    // A text color of `initial` or `revert` is the engine's, not the color around the text: the
    // check reads neither (round neon C9: initial drew black text on a dark region at 1.11:1).
    color: (value) => (unread(value) ? inkTakes : undefined),
    WebkitTextFillColor: (value) => (unread(value) ? inkTakes : undefined),
    WebkitTextStrokeWidth: (value) =>
      value === 0 ||
      (Predicate.isString(value) && (noLength.includes(value) || wide.includes(value)))
        ? undefined
        : "A text stroke paints over the glyphs in a color the contrast check does not read: a look writes no stroke of text, WebkitTextStrokeWidth 0 alone.",
  }),
);

// The keywords of a text color that draw the engine's color, which the check does not read.
const unread = (value: Single): boolean =>
  Predicate.isString(value) && ["initial", "revert", "revert-layer", "revert-rule"].includes(value);

const inkTakes =
  "A text color of initial or revert draws the engine's own color, which the check does not read: write a color, or inherit or unset for the color around it.";

// A thickness of a decoration that covers no glyph: the font's, or at most 0.15em or 2px.
const thinLine = (text: string): boolean => {
  if (text === "auto" || text === "from-font" || wide.includes(text) || noLength.includes(text)) {
    return true;
  }

  const found = /^(\d*\.?\d+)(em|px)$/.exec(text);

  return found !== null && Number(found[1]) <= (found[2] === "px" ? 2 : 0.15);
};

// No length, in any unit.
const noLength: ReadonlyArray<string> = ["0", "0px", "0em", "0rem"];

/** Refuses a value of a key a look takes in a narrow form only, as `Narrowed` of Look.ts does. */
export const narrowed = (where: string, name: string, value: Single): void => {
  const refused = narrowings.get(name)?.(value, JSON.stringify(value));

  if (refused !== undefined) throw new InvalidValue({ where, value: shown(value), takes: refused });
};

// The pseudo-elements the engine draws in colors of its own where the author sets a color alone:
// highlighted text (selected, found, misspelt, named ranges), and a button or a picker it fills,
// as `EngineColored` of Look.ts. A file input's button drew #767676 on Chromium's
// rgb(239, 239, 239), 3.95:1, read on the input's white (round c3 K2b).
const highlighted = (pseudo: string): boolean =>
  [
    "::selection",
    "::target-text",
    "::search-text",
    "::spelling-error",
    "::grammar-error",
    "::file-selector-button",
    "::picker(select)",
  ].includes(pseudo) || pseudo.startsWith("::highlight(");

const highlightTakes =
  "The engine draws the pseudo-element in colors of its own the build does not read: give it a Surface's look, Surface.own({ fill, ink }), whose ink the build reads on its fill.";

/**
 * Refuses a key a constructor writes, which the build reads exactly as it writes it. A part of a
 * view transition times the browser's animation of it, as its rule does (ViewTransition.make):
 * its animation keys are the document's. A pseudo-element takes a surface's look as its value
 * (round neon M7: the sentence named a constructor whose look no pseudo-element seemed to take).
 */
const constructedHeld = (
  where: string,
  name: string,
  pseudo: string,
  writes: ReadonlySet<string>,
): void => {
  const timed = pseudo.startsWith("::view-transition") && name.startsWith("animation");
  const by = writes.has(name) || timed ? undefined : constructedBy(name);

  if (by === undefined) return;

  const surfaced =
    pseudo === "" || !name.startsWith("background")
      ? ""
      : ` A pseudo-element takes a surface's look as its value: "${pseudo}": ${
          highlighted(pseudo)
            ? "Surface.own({ fill, ink })"
            : "Look.merge(Surface.decor({ fill }), Look.make({ content }))"
        }.`;

  throw new InvalidValue({
    where: pseudo === "" ? where : `${where}: ${pseudo}`,
    value: `the key ${JSON.stringify(name)}`,
    takes: `${by.replace(/^"[^"]*" /, "It ")}.${surfaced}`,
  });
};

/** The slots one key of a look or of a pseudo-element sets. */
const slotsOf = (
  where: string,
  name: string,
  written: Entry,
  pseudo: string,
  writes: ReadonlySet<string>,
): Array<Slot> => {
  constructedHeld(where, name, pseudo, writes);

  const own = longhand(name);
  const shared = own === undefined ? group(name) : undefined;
  const spec = own ?? shared ?? unknownKey(where, name);
  const refused = inapplicable(pseudo, name);
  const few = below(spec.engines);

  if (few !== undefined) {
    throw new InvalidValue({ where, value: `the key ${JSON.stringify(name)}`, takes: few });
  }

  const fewer = pseudo === "" ? undefined : fewApply(pseudo, name);

  if (refused !== undefined || fewer !== undefined) {
    throw new InvalidValue({
      where: `${where}: ${pseudo}`,
      value: `the key ${JSON.stringify(name)}`,
      takes: refused ?? fewer ?? "",
    });
  }

  const at = `${where}: ${pseudo}${pseudo === "" ? "" : "."}${name}`;

  // The engine colors selected and found text in its own colors with the author's: a color of
  // its text is a Surface's ink, read with the surface's fill (round c1 C17, white on white).
  if (highlighted(pseudo) && (name === "color" || name === "WebkitTextFillColor")) {
    throw new InvalidValue({
      where: `${where}: ${pseudo}`,
      value: `the key ${JSON.stringify(name)}`,
      takes: highlightTakes,
    });
  }

  const leaf = leafOf(name, spec);

  const field = fieldOf(
    at,
    written,
    // Generated content and a text size are held as each value is written: what a value is made
    // of is not in the text it comes to.
    (value, reads) => {
      if (name === "content" && pseudo !== "::marker") contentHeld(at, value);

      if (name === "fontSize" || name === "zoom" || name === "scale") zoomHeld(at, value, name);

      // The kind first: a value of another kind is refused as such, before its form is read.
      const tree = leaf(value, reads);

      // A surface's ink is a text color too: it takes no keyword of the engine's color.
      if (!writes.has(name) || name === "color" || name === "WebkitTextFillColor") {
        narrowed(at, name, value);
      }

      return tree;
    },
    // A rule for `:visited` that sets another property is one no browser applies.
    (lits) => (visits(lits) && !visitable.some((key) => key === name) ? unvisitable : undefined),
    // An answer to forced colors and to reduced motion is the value's, where it stands.
    (value, place) => {
      forcedHeld(at, name, value, place, writes.has(name));

      if (name === "animationName") motionHeld(at, value, place);
    },
  );

  owed(at, name, field, writes.has(name));

  const letter = pseudoLetter(pseudo) ?? "";
  const prefix = pseudo === "" ? "" : `${pseudo}.`;

  const one = (member: string, key: string): Slot => {
    const slot: Slot = {
      id: `${prefix}${member}`,
      holds:
        pseudo === ""
          ? [member, ...(member === "animationName" ? animated(field) : [])]
          : [pseudo, ...(member === "animationName" ? ["animationName"] : [])],
      key: `${key}${letter}`,
      property: [kebab(member)],
      pseudo,
      field,
    };

    return shared === undefined
      ? slot
      : { ...slot, group: { name, key: shared.key, size: shared.longhands.length } };
  };

  return shared === undefined
    ? [one(name, spec.key)]
    : shared.longhands.map((member) => one(member, longhand(member)?.key ?? ""));
};

const put = (where: string, slots: Map<string, Slot>, added: ReadonlyArray<Slot>): void => {
  for (const slot of added) {
    if (slots.has(slot.id)) {
      throw new InvalidValue({
        where,
        value: `the key ${JSON.stringify(slot.id)}`,
        takes: `Two keys of this look set it${
          groupOf(slot.id) === undefined ? "" : ": a group and one of its longhands"
        }. Write the longhands.`,
      });
    }

    slots.set(slot.id, slot);
  }
};

/** What `Look.make` is given: a field a key, a pseudo-element's fields under its name, a mark. */
export type Fields = Readonly<Record<string, Entry | Marked>>;

const markSlot = (mark: Marked): Slot => ({
  id: "mark",
  holds: ["mark"],
  key: "M",
  property: [],
  pseudo: "",
  field: none,
  mark: nameOf(mark),
});

// What the colors of an element draw, by condition: a value of `Contrast` a branch.
const contrastSlot = (where: string, written: Entry | Marked): Slot => ({
  id: "contrast",
  holds: [],
  key: "",
  property: [],
  pseudo: "",
  statement: "contrast",
  // SAFETY: what is no field is refused by `fieldOf`, and a leaf that is no value of `Contrast`
  // by the reader given it.
  field: fieldOf(`${where}: contrast`, written as Entry, (value) => {
    if (!isStated(value)) {
      throw new InvalidValue({
        where: `${where}: contrast`,
        value: shown(value),
        takes:
          "It takes Contrast.text, Contrast.mark, Contrast.nothing({ because }) or Contrast.inactive, or those by condition.",
      });
    }

    return value.tree;
  }),
});

// The surfaces an element lies on: one value, the names of the surfaces.
const onSlot = (where: string, written: Entry | Marked): Slot => ({
  id: "on",
  holds: [],
  key: "",
  property: [],
  pseudo: "",
  statement: "on",
  field: { branches: [{ lits: [], value: onOf(where, written) }], reads: [] },
});

// A Surface's look drawn on a pseudo-element: its slots, each moved under the pseudo-element.
// Its statements are the element's, and none is read on a pseudo-element.
// A look given to a pseudo-element, made and checked by its own constructor: a Surface's, the
// transitions `Motion.transitions` writes, fields, or a merge of them, of keys it applies.
const surfaceIn = (where: string, pseudo: string, held: Held): Array<Slot> => {
  const letter = pseudoLetter(pseudo) ?? "";

  // A look of a color alone, given to a pseudo-element the engine colors, is read on no fill of
  // its own: a Surface's look draws one (round c3 K2b, a look in place of the fields).
  const inked = ["color", "WebkitTextFillColor"].find((id) => held.slots.has(id));

  if (highlighted(pseudo) && inked !== undefined && !held.slots.has("surface")) {
    throw new InvalidValue({
      where: `${where}: ${pseudo}`,
      value: `the key ${JSON.stringify(inked)}`,
      takes: highlightTakes,
    });
  }

  return [...held.slots.values()].flatMap((slot): ReadonlyArray<Slot> => {
    if (slot.statement !== undefined) return [];

    const refused = slot.pseudo === "" ? inapplicable(pseudo, slot.id) : `it sets ${slot.id}`;

    if (refused !== undefined) {
      throw new InvalidValue({
        where: `${where}: ${pseudo}`,
        value: `the key ${JSON.stringify(slot.id)}`,
        takes: refused,
      });
    }

    return [
      { ...slot, id: `${pseudo}.${slot.id}`, holds: [pseudo], key: `${slot.key}${letter}`, pseudo },
    ];
  });
};

// The slots of a pseudo-element's own fields.
const pseudoSlots = (where: string, pseudo: string, written: Entry | Marked): Array<Slot> => {
  const surface = Predicate.isObjectOrArray(written) ? looks.get(written) : undefined;

  if (surface !== undefined) return surfaceIn(where, pseudo, surface);

  if (!Predicate.isObject(written)) {
    throw new InvalidValue({
      where: `${where}: ${pseudo}`,
      value: shown(written),
      takes: "A pseudo-element takes an object of keys and their values.",
    });
  }

  // SAFETY: a pseudo-element's fields are fields again; `fieldOf` refuses what is none.
  const fields = Object.entries<Entry>(written as Branched);

  if (fields.length === 0) {
    throw new InvalidValue({
      where: `${where}: ${pseudo}`,
      value: "no field",
      takes: "A pseudo-element has a field: give it one, or leave it out.",
    });
  }

  const few = below(pseudoEngines[familyOf(pseudo)]);

  if (few !== undefined) {
    throw new InvalidValue({ where, value: `the key ${JSON.stringify(pseudo)}`, takes: few });
  }

  return fields.flatMap(([inner, value]) => slotsOf(where, inner, value, pseudo, nothing));
};

/**
 * What `Look.make` holds of its fields. `markOf` reads the field `mark`. `writes` names the keys
 * a constructor writes that a look does not (`constructed`): a Surface's fill, a page's scheme.
 */
/**
 * Checks one value of a key as a look's field takes it, with the keys a constructor writes, and
 * keeps nothing: what an option of a constructor is held to where it is written (round keys2:
 * `Motion.animate(k, { fill: "auto" })` was refused by the types and taken by the run until a
 * look wrote it).
 */
export const fieldHeld = (
  where: string,
  name: string,
  written: Entry,
  writes: ReadonlySet<string>,
): void => {
  try {
    slotsOf(where, name, written, "", writes);
  } catch (cause) {
    // The key's own check names the key: the author wrote the option.
    if (cause instanceof InvalidValue && !cause.where.startsWith(where)) {
      throw new InvalidValue({ where, value: cause.value, takes: cause.takes });
    }

    throw cause;
  }
};

export const fromFields = (
  where: string,
  fields: Fields,
  markOf: (given: Entry | Marked) => Marked,
  writes: ReadonlySet<string> = nothing,
): Held => {
  if (!Predicate.isObject(fields) || Array.isArray(fields)) {
    throw new InvalidValue({
      where,
      value: shown(fields),
      takes: "It takes an object of keys and their values.",
    });
  }

  const slots = new Map<string, Slot>();
  let promised: ReadonlyArray<string> = [];

  for (const [name, written] of Object.entries(fields)) {
    if (name === "mark") {
      const mark = markOf(written);

      // A mark's states that shadow a condition are no facts its element reads: a mark drawn on
      // two parts promises the states of both (`Look.MarkFacts`).
      promised = promisedByMark(mark).filter((fact) => !isShadowing(fact));
      put(where, slots, [markSlot(mark)]);
    } else if (name === "contrast") {
      put(where, slots, [contrastSlot(where, written)]);
    } else if (name === "on") {
      put(where, slots, [onSlot(where, written)]);
    } else if (isPseudo(where, name, (key) => store().rules.has(key))) {
      put(where, slots, pseudoSlots(where, name, written));
    } else {
      // SAFETY: a key that is neither holds a field; `fieldOf` refuses what is none.
      put(where, slots, slotsOf(where, name, written as Entry, "", writes));
    }
  }

  evenly(where, slots);
  placed(slots.values(), new Error("at"));

  return heldOf(slots, promised);
};

/** A look of slots made elsewhere: what `Token.theme` gives. */
export const fromSlots = (slots: ReadonlyArray<Slot>): Held =>
  heldOf(new Map(slots.map((slot) => [slot.id, slot])));

const promisedBy = (held: Held): ReadonlyArray<string> =>
  held.reads.filter(
    (fact) => ![...held.slots.values()].some((slot) => slot.field.reads.includes(fact)),
  );

/**
 * Refuses themes that set tokens in a circle on one element: `--a: var(--b); --b: var(--a)`
 * leaves both with no value, as `--a: var(--a)` does. What each token set reads of the others is
 * followed back to itself, under whatever condition: a circle that closes in one state of the
 * page is a circle.
 */
export const uncircular = (slots: Iterable<Slot>): void => {
  const themes = new Map(
    [...slots].flatMap((slot) => (slot.id.startsWith("--") ? [[slot.id.slice(2), slot]] : [])),
  );

  // Each token the themes set, and the tokens each reads on its way to another.
  const readBy = (
    id: string,
  ): ReadonlyArray<readonly [next: string, way: ReadonlyArray<string>]> => {
    const slot = themes.get(id);

    return slot === undefined
      ? []
      : [...themes.keys()].flatMap((other) => {
          const way = wayIn(slot, other, themes);

          return way === undefined ? [] : [[other, way] as const];
        });
  };

  if (themes.size < 2 && ![...themes.keys()].some((id) => readBy(id).length > 0)) return;

  const back = (from: string, at: string, way: ReadonlyArray<string>): void => {
    for (const [next, between] of readBy(at)) {
      if (next === from) throw new SelfReference({ token: from, through: [...way, ...between] });

      if (!way.includes(next)) back(from, next, [...way, ...between, next]);
    }
  };

  for (const id of themes.keys()) back(id, id, []);
};

// The tokens a theme's value reads on its way to the token `id` under some condition: none where
// it reads `id`, and those whose defaults read it, where a default is a fallback at the place the
// token is read and no theme here sets the token (round tokens2: a theme of `palette.fg` to a
// token whose default is `palette.fg` was refused as SC114, past 32 steps, or not at all).
const wayIn = (
  slot: Slot,
  id: string,
  themes: ReadonlyMap<string, Slot>,
): ReadonlyArray<string> | undefined => {
  for (const branch of slot.field.branches) {
    const way = wayTo(branch.value, id, themes, []);

    if (way !== undefined) return way;
  }

  return undefined;
};

const wayTo = (
  tree: Tree,
  id: string,
  themes: ReadonlyMap<string, Slot>,
  seen: ReadonlyArray<string>,
): ReadonlyArray<string> | undefined => {
  if (readsVariable(tree, id)) return [];

  for (const piece of tree) {
    // A token a theme here sets is read by its theme, which `uncircular` follows.
    if (
      Predicate.isString(piece) ||
      !Ref.$is("Var")(piece) ||
      themes.has(piece.id) ||
      seen.includes(piece.id)
    ) {
      continue;
    }

    const variable = store().variables.get(piece.id);

    if (variable === undefined || variable.rooted) continue;

    const way = wayTo(variable.steps[0]?.value ?? [], id, themes, [...seen, piece.id]);

    if (way !== undefined) return [piece.id, ...way];
  }

  return undefined;
};

/** Looks as one, where no two set one slot. */
export const merged = (where: string, all: ReadonlyArray<Held>): Held => {
  const slots = new Map<string, Slot>();

  for (const held of all) {
    const shared = [...held.slots.keys()].filter((id) => slots.has(id));

    if (shared.length > 0) {
      throw new InvalidValue({
        where,
        value: `looks that both set ${shared.join(", ")}`,
        takes: "It takes looks that share no key: Look.replace says which one is drawn.",
      });
    }

    for (const [id, slot] of held.slots) slots.set(id, slot);
  }

  // Each theme was checked alone where it was made: two of them close a circle only together.
  if (all.length > 1) uncircular(slots.values());

  // And so were the lists of each look: those of two looks are read side by side too.
  if (all.length > 1) evenly(where, slots);

  return heldOf(slots, all.flatMap(promisedBy));
};

/** A look less some longhands of its own, each of which it sets. */
export const without = (where: string, self: Held, longhands: ReadonlyArray<string>): Held => {
  const unset = longhands.filter((id) => !self.slots.has(id));

  if (unset.length > 0) {
    throw new InvalidValue({
      where,
      value: unset.join(", "),
      takes: "It takes keys the look sets.",
    });
  }

  return heldOf(
    new Map([...self.slots].filter(([id]) => !longhands.includes(id))),
    promisedBy(self),
  );
};

/** A look with slots of it replaced: each slot of `that` is one `self` sets. */
export const replaced = (where: string, self: Held, that: Held): Held => {
  const added = [...that.slots.keys()].filter((id) => !self.slots.has(id));

  if (added.length > 0) {
    throw new InvalidValue({
      where,
      value: `a look that sets ${added.join(", ")}`,
      takes: "The look replaced does not set these keys: add them with Look.merge.",
    });
  }

  const slots = new Map([...self.slots, ...that.slots]);

  uncircular(slots.values());
  evenly(where, slots);

  return heldOf(slots, [...promisedBy(self), ...promisedBy(that)]);
};

const dimension = (value: Tree | undefined) => {
  if (!value || value.length !== 1 || !Predicate.isString(value[0])) return undefined;

  return /^([.\d]+)([a-z]+|%)?$/.exec(value[0]);
};

const boxConstraints = (where: string, min: Slot, max: Slot) => {
  const fields = new Map([
    [min.id, min.field],
    [max.id, max.field],
  ]);

  const atoms = new Set(
    [...fields.values()].flatMap((field) =>
      field.branches.flatMap((branch) => branch.lits.map((lit) => lit.replace(/^!/, ""))),
    ),
  );

  // Only complete cells prove that a later branch cannot override either constraint.
  if (atoms.size > 12) return;

  for (const cell of cellsOfSet(fields)) {
    const low = dimension(valueIn(min.field, cell));
    const high = dimension(valueIn(max.field, cell));

    if (
      !low ||
      !high ||
      (low[2] !== high[2] && Number(high[1]) !== 0) ||
      Number(low[1]) <= Number(high[1]) ||
      inconsistent(cell) !== undefined
    )
      continue;
    throw new InvalidValue({
      where: where + " BoxConstraints",
      value:
        min.id +
        " " +
        low[0] +
        " exceeds " +
        max.id +
        " " +
        high[0] +
        " at " +
        (cell.join(" & ") || "rest"),
      takes: "Keep the minimum at or below the maximum.",
    });
  }
};
