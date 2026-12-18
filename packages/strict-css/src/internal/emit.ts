// From the store to a stylesheet.
//
//   @layer sc,so;
//   @layer sc{
//     :where(:root){ the app's color-scheme; defaults that read no other token, once;
//                    their values under queries }
//     .co1x8f3a{color:...}                      an atom: its value where no branch holds
//     .co1x8f3a:where(:hover){color:...}        and its branches, at one specificity
//   }
//   @layer so{ ... }                            the atoms of callers' overrides
//   @property ...   @keyframes ...
//   @media (prefers-reduced-motion:reduce){::view-transition-group(*){animation-name:none}}
//                                               where an element names its snapshot
//   @view-transition ...   ::view-transition-*(name) ...
//
// Every condition is inside `:where()`, so the rules of one atom have one specificity and their
// order decides: a branch that says more is written after one that says less, which is the order
// an atom holds its rules in. No element has two atoms of one longhand in one layer, so the
// order between atoms decides nothing. A caller's override is in a layer of its own, declared
// after the first, so it replaces a key in every branch and no class is taken off an element.

import type { RuleKind, Tree } from "./value.ts";

import * as Predicate from "effect/Predicate";

import { InvalidValue } from "./errors.ts";
import { customName, dynamicName, framesName, markClass, ruleName } from "./names.ts";
import { alone, twins } from "./properties.ts";
import { writtenOf } from "./pseudo.ts";
import { initialOf } from "./registered.ts";
import {
  ruleKey,
  treesOf,
  type Atom,
  type Block,
  type Declaration,
  type Keyframes,
  type Listed,
  type NamedRule,
  type Rule,
  type Store,
} from "./store.ts";
import { statesInArgument } from "./table.ts";
import { Ref } from "./value.ts";

/** What each name is called in a stylesheet. An app's build gives short ones. */
export interface Naming {
  readonly atom: (className: string) => string;
  readonly variable: (id: string) => string;
  readonly dynamic: (name: string) => string;
  readonly keyframes: (id: string) => string;
  readonly mark: (name: string) => string;
  readonly rule: (kind: RuleKind, id: string) => string;
}

/** Names that are functions of content. */
export const hashed: Naming = {
  atom: (className) => className,
  variable: customName,
  dynamic: dynamicName,
  keyframes: framesName,
  mark: markClass,
  rule: ruleName,
};

// Whether a text is one value: nothing outside a string ends the declaration or the rule. A
// value made by `Css` always is; this is what a tree forged behind a cast meets.
const isOneValue = (text: string): boolean => {
  // Strings are read first, with their escapes, then the escapes of an identifier
  // (`Css.ident("a.b")` is `a\.b`), so what is left is the value's own syntax.
  const bare = text
    .replaceAll(/"(?:[^"\\\n\r\f]|\\[^\n\r\f])*"/g, "")
    .replaceAll(/\\(?:[\dA-Fa-f]{1,6} ?|[^\n\r\f\dA-Fa-f])/g, "_");

  let depth = 0;

  for (const char of bare) {
    if (char === "(") depth++;

    if (char === ")" && --depth < 0) return false;

    // A `;` ends the declaration outside a function, and `<` and `>` are no value's there. A
    // function is one value to its closing bracket: `if()` parts its branches by `;`, a query
    // in it compares by `>=`, and `attr()` names a type in `<>`.
    if (depth === 0 && (char === ";" || char === "<" || char === ">")) return false;
  }

  // `<` with `/` or `!` after it would end a <style> the stylesheet stands in.
  return text !== "" && depth === 0 && !/["'{}!@\\\n\r\f]|<[/!]|\/\*/.test(bare);
};

const refuse = (where: string, text: string, takes: string): never => {
  throw new InvalidValue({ where, value: JSON.stringify(text), takes });
};

// Everything below is what a tree forged behind a cast meets: the constructors of `Cond`, `Look`
// and `Token` write none of it. The stylesheet's writer puts no text in a rule that could end
// the rule: a name is a name, and a selector or a query holds no brace and no second rule.
const nameText = /^-?[A-Za-z_][\w-]*$/;

const customText = /^--[\w-]+$/;

// A name an author gave, written as an identifier: escapes and characters beyond ASCII.
const escape = String.raw`\\(?:[\dA-Fa-f]{1,6} ?|[^\n\r\f\dA-Fa-f])`;

const identText = new RegExp(
  String.raw`^(?:--|-?(?:[A-Z_a-z]|[^\x00-\x7F]|${escape}))(?:[\w-]|[^\x00-\x7F]|${escape})*$`,
  "u",
);

const propertyText = /^(?:--[\w-]+|-?[a-z][\da-z-]*)$/;

const stopText = /^(?:from|to|(?:\d+\.?\d*|\.\d+)%)$/;

const atText = /^@(?:media|supports|container|scope|starting-style)(?![\w-])/;

// A descriptor of a named rule, the prelude of one of its blocks and a rule inside one: a page's
// `:first` and its margin boxes, the part of a view transition.
const descriptorText = /^-?[a-z][\da-z-]*$/;

const preludeText =
  /^(?::(?:first|left|right|blank))?$|^(?:group|image-pair|old|new)(?:!?@reduced-motion)?$/;

const marginText =
  /^@(?:top|bottom)-(?:left-corner|left|center|right|right-corner)$|^@(?:left|right)-(?:top|middle|bottom)$/;

const syntaxText = /^[\w<>|+#* -]+$/;

// A block of named alternates in `@font-feature-values`, and the indices of one name.
const alternatesText = /^@(?:swash|stylistic|ornaments|annotation|styleset|character-variant)$/;

const indicesText = /^(?:0|[1-9]\d*)(?: (?:0|[1-9]\d*))*$/;

// The parameters of a custom function, each a syntax a token registers and a default written as
// text, and what it returns. A number JavaScript prints with an exponent has a sign in it
// (`1e+21`), which the engines that read `@function` read (test/browser/functions.test.ts).
const signatureText =
  /^\((?:--\d+ <[a-z-]+>(?::[\w.%#+-]+)?(?:,--\d+ <[a-z-]+>(?::[\w.%#+-]+)?)*)?\) returns <[a-z-]+>$/;

const held = (where: string, pattern: RegExp, text: string): string =>
  pattern.test(text) ? text : refuse(where, text, "It is no name a stylesheet takes.");

// Whether a text is a selector's or a query's inside: its brackets close, and nothing outside a
// string ends the rule it stands in.
const isEnclosed = (text: string): boolean => {
  const bare = text.replaceAll(/"(?:[^"\\\n\r\f]|\\[^\n\r\f])*"/g, "");
  const open: Array<string> = [];

  for (const char of bare) {
    if (char === "(" || char === "[") open.push(char);

    if ((char === ")" && open.pop() !== "(") || (char === "]" && open.pop() !== "[")) return false;
  }

  // `<` alone is a range's, as in `(width<40rem)`: with `/` or `!` after it, it would end a
  // <style> the stylesheet stands in.
  return open.length === 0 && !/["';{}@\\\n\r\f]|<[/!]|\/\*/.test(bare);
};

const selectorPart = (text: string): string =>
  isEnclosed(text) ? text : refuse("a condition", text, "It is no selector of one element.");

const atRule = (text: string): string =>
  atText.test(text) && isEnclosed(text.slice(1))
    ? text
    : refuse("a condition", text, "It is no query of the page.");

const webkitOnly = ["box-decoration-break", "initial-letter"];

// Type smoothed as a key says: Firefox names the one smoothing `grayscale`, and `auto` and a
// keyword of every property are the same text under both names. `none` and
// `subpixel-antialiased` are the WebKit name's alone.
const smoothing = (text: string): string =>
  text === "none" || text === "subpixel-antialiased"
    ? `-webkit-font-smoothing:${text}`
    : `-webkit-font-smoothing:${text};-moz-osx-font-smoothing:${text === "antialiased" ? "grayscale" : text}`;

/**
 * The declarations of one property and its value's text: the property's own, and a prefixed
 * spelling before it where an engine reads that one alone.
 */
export const declaring =
  (prefixed: Readonly<Record<string, string>>, renamed: Readonly<Record<string, string>> = {}) =>
  (property: string, text: string): string => {
    held("a property", propertyText, property);

    if (!isOneValue(text)) {
      throw new InvalidValue({
        where: property,
        value: JSON.stringify(text),
        takes: "A value is one CSS value: no second declaration, no rule and no comment.",
      });
    }

    // Safari reads `user-select` by its prefixed name alone.
    if (property === "user-select") return `-webkit-user-select:${text};user-select:${text}`;

    // No standard property smooths type: WebKit and Blink read one name, Firefox on macOS another.
    if (property === "font-smoothing") return smoothing(text);

    // Safari before 18 reads the prefixed name alone.
    if (property === "backdrop-filter") {
      return `-webkit-backdrop-filter:${text};backdrop-filter:${text}`;
    }

    // Safari reads these two by their prefixed names alone; the data has neither prefixed name.
    if (webkitOnly.includes(property)) return `-webkit-${property}:${text};${property}:${text}`;

    // `text` is read under the prefixed name by every browser, and under the standard one by some.
    if (property === "background-clip" && text === "text") {
      return `-webkit-background-clip:${text};background-clip:${text}`;
    }

    // No engine reads the standard name (scripts/engines.json): each clamps by the prefixed one.
    // It clamps a box whose direction `boxOrient` sets, which a look writes beside it: written
    // here too, it was a second key of `-webkit-box-orient`, and the stylesheet's order chose.
    if (property === "line-clamp") return `-webkit-line-clamp:${text}`;

    const only = renamed[property];

    // No engine reads the property under a name without a prefix.
    if (only !== undefined) return `${only}:${text}`;

    const twin = prefixed[property];

    return twin === undefined ? `${property}:${text}` : `${twin}:${text};${property}:${text}`;
  };

/** `declaring` with the prefixed names the engines were found to read: scripts/engines.json. */
export const declared = declaring(twins, alone);

// A query of `at` that may be written outside the others: the rule is under each of them
// whatever their order, except that a scope inside another is looked for within it.
const outerOf = (at: ReadonlyArray<string>): ReadonlyArray<string> => {
  const scope = at.findIndex((query) => query.startsWith("@scope"));

  return at.filter((query, index) => !query.startsWith("@scope") || index === scope);
};

// Where a new block of the queries `at` goes among `blocks`: after the last block from `from` on
// that shares the most queries with it, and last where none shares one, so that `nested` writes
// the two in one block. The blocks of other classes may move down: the order between two classes
// decides nothing.
const beside = (
  blocks: ReadonlyArray<{ readonly at: ReadonlyArray<string> }>,
  from: number,
  at: ReadonlyArray<string>,
): number => {
  let best = 0;
  let place = blocks.length;

  for (let index = from; index < blocks.length; index += 1) {
    const other = blocks[index]?.at ?? [];
    const shared = at.filter((query) => other.includes(query)).length;

    if (shared > 0 && shared >= best) {
      best = shared;
      place = index + 1;
    }
  }

  return place;
};

// Blocks in the order given, each run of them under one query written as one block of it, and
// so on inside: `@media A{x}@media B{@media A{y}}` is `@media A{x@media B{y}}`. The query is the
// one the longest run shares. The rules stand in the order they had, so the cascade is the same.
const nested = (
  blocks: ReadonlyArray<{ readonly at: ReadonlyArray<string>; readonly body: string }>,
): string => {
  let out = "";
  let index = 0;

  // Declarations are joined by `;`, and one before a block ends in it: a rule ends in `}`.
  const add = (piece: string): void => {
    out += out === "" || out.endsWith("}") ? piece : `;${piece}`;
  };

  while (index < blocks.length) {
    const block = blocks[index] ?? { at: [], body: "" };

    if (block.at.length === 0) {
      add(block.body);
      index += 1;
      continue;
    }

    let outer = "";
    let end = index + 1;

    for (const query of outerOf(block.at)) {
      let reach = index + 1;

      while (reach < blocks.length && outerOf(blocks[reach]?.at ?? []).includes(query)) {
        reach += 1;
      }

      if (outer === "" || reach > end) {
        outer = query;
        end = reach;
      }
    }

    add(
      `${atRule(outer)}{${nested(
        blocks
          .slice(index, end)
          .map((inner) => ({ at: inner.at.filter((query) => query !== outer), body: inner.body })),
      )}}`,
    );
    index = end;
  }

  return out;
};

// Within one query block, a class can join an earlier declaration only after its
// own preceding branch. Identical suffixes keep unsupported pseudo-elements apart.
const groupRules = (compact: boolean) => {
  const groups: Array<{ classes: Array<string>; suffix: string; declaration: string }> = [];
  const last = new Map<string, number>();

  const add = (selector: string, suffix: string, declaration: string, after: number): number => {
    const key = JSON.stringify([suffix, declaration]);
    const index = last.get(key);
    const group = index === undefined || index < after ? undefined : groups[index];

    if (group !== undefined && index !== undefined) {
      group.classes.push(selector);

      return index + 1;
    }

    last.set(key, groups.length);

    return groups.push({ classes: [selector], suffix, declaration });
  };

  const text = () =>
    groups
      .map(({ classes, suffix, declaration }) => {
        const selectors =
          compact && classes.length > 1 && suffix.startsWith(":where(")
            ? `:is(${classes.join(",")})${suffix}`
            : classes.map((name) => name + suffix).join(",");

        return `${selectors}{${declaration}}`;
      })
      .join("");

  const write = (
    selector: string,
    suffixes: ReadonlyArray<string>,
    declaration: string,
    after = 0,
  ) => suffixes.reduce((next, suffix) => add(selector, suffix, declaration, next), after);

  return { write, text };
};

// Merge adjacent stops only. A later stop at the same offset can override an earlier one.
const stopsOf = (frames: Keyframes, text: (tree: Tree) => string): string => {
  const groups: Array<{ offsets: Array<string>; body: string }> = [];

  for (const stop of frames.stops) {
    const offset = held("a stop", stopText, stop.stop);

    const body = stop.declarations
      .map((declaration) => declared(declaration.property, text(declaration.value)))
      .join(";");

    const last = groups.at(-1);

    if (last?.body === body) last.offsets.push(offset);
    else groups.push({ offsets: [offset], body });
  }

  return groups.map(({ offsets, body }) => `${offsets.join(",")}{${body}}`).join("");
};

/**
 * The stylesheet of a store. It holds the rules of every atom, and of the tokens, dynamic
 * properties and keyframes the atoms read. `scheme` is the root's `color-scheme`, the schemes a
 * build was told the app draws.
 */
export const render = (store: Store, naming: Naming = hashed, scheme?: string): string => {
  const variables = new Set<string>();
  const dynamics = new Set<string>();
  const keyframes = new Set<string>();
  const rules = new Set<string>();

  // What a value reads is in the stylesheet with it: a token's default, and what that reads.
  const noteAll = (tree: Tree): void => {
    for (const piece of tree) if (!Predicate.isString(piece)) note(piece);
  };

  const note = Ref.$match({
    Var: ({ id }) => {
      if (variables.has(id)) return;

      variables.add(id);

      for (const step of store.variables.get(id)?.steps ?? []) noteAll(step.value);
    },
    Fact: () => undefined,
    Dynamic: ({ name }) => {
      dynamics.add(name);
    },
    Frames: ({ id }) => {
      if (keyframes.has(id)) return;

      keyframes.add(id);

      for (const stop of store.keyframes.get(id)?.stops ?? []) {
        for (const declaration of stop.declarations) noteAll(declaration.value);
      }
    },
    Mark: () => undefined,
    Param: () => undefined,
    Rule: ({ kind, id }) => {
      const key = ruleKey(kind, id);

      if (rules.has(key)) return;

      rules.add(key);

      for (const tree of treesOf(store.rules.get(key))) noteAll(tree);
    },
  });

  const text = (tree: Tree): string =>
    tree.map((piece) => (Predicate.isString(piece) ? piece : named(piece))).join("");

  const named: (ref: Ref) => string = Ref.$match({
    Var: ({ id, bare }) => {
      const variable = store.variables.get(id);

      const fallback =
        variable === undefined || variable.rooted ? undefined : variable.steps[0]?.value;

      const custom = held("a token", customText, naming.variable(id));

      if (bare === true) return custom;

      return fallback === undefined ? `var(${custom})` : `var(${custom},${text(fallback)})`;
    },
    Fact: ({ name, otherwise }) =>
      otherwise === undefined
        ? `var(${held("a fact", customText, name)})`
        : `var(${held("a fact", customText, name)},${otherwise})`,
    Dynamic: ({ name }) => `var(${held("a dynamic property", customText, naming.dynamic(name))})`,
    Frames: ({ id }) => held("keyframes", nameText, naming.keyframes(id)),
    Mark: ({ name }) => held("a mark", nameText, naming.mark(name)),
    // Named alternates have no name of their own: a value that reads them names the
    // alternates, and the rule is written under its family.
    Rule: ({ kind, id }) =>
      kind === "font-feature-values"
        ? ""
        : held(
            `a ${kind} rule`,
            kind === "position-try" || kind === "font-palette-values" || kind === "function"
              ? customText
              : kind === "view-transition"
                ? identText
                : nameText,
            naming.rule(kind, id),
          ),
    Param: ({ index }) =>
      refuse(
        "a parameter of a custom function",
        `var(--${index})`,
        "It is read in the result of its function alone.",
      ),
  });

  // The result of a custom function, where its parameters are read.
  const resultText = (tree: Tree): string =>
    tree
      .map((piece) => {
        if (Predicate.isString(piece)) return piece;

        return Ref.$is("Param")(piece) ? `var(--${piece.index})` : named(piece);
      })
      .join("");

  const atoms = [...store.atoms.values()].sort((a, b) => {
    const left = naming.atom(a.className);
    const right = naming.atom(b.className);

    if (left === right) return a.className < b.className ? -1 : 1;

    return left < right ? -1 : 1;
  });

  const has = (key: string): boolean => store.rules.has(key);

  // What each pseudo-element is written as, once: a rule for each.
  const pseudoTexts = new Map<string, ReadonlyArray<Tree>>();

  const writtenAs = (pseudo: string): ReadonlyArray<Tree> => {
    const held = pseudoTexts.get(pseudo) ?? writtenOf(pseudo, has);

    pseudoTexts.set(pseudo, held);

    return held;
  };

  for (const atom of atoms) {
    noteAll(atom.property);

    for (const tree of writtenAs(atom.pseudo)) noteAll(tree);

    for (const rule of atom.rules) noteAll(rule.value);
  }

  // A custom property a look sets is declared by its name; one it reads is read with `var()`.
  const propertyOf = (atom: Atom): string =>
    atom.property
      .map((piece) => {
        if (Predicate.isString(piece)) return piece;

        return Ref.$is("Var")(piece) ? naming.variable(piece.id) : named(piece);
      })
      .join("");

  // A selector for each name the pseudo-element is written under: a list of them would be
  // dropped whole by an engine that reads one name and not another.
  const suffixesOf = (atom: Atom, step: Rule): ReadonlyArray<string> => {
    const element = `${
      step.own.length === 0 ? "" : `:where(${selectorPart(text(step.own))})`
    }${step.around.map((around) => `:where(${selectorPart(text(around))})`).join("")}`;

    // A pseudo-element's own state stands after it, where no `:where()` may, or as its
    // argument: `::cue(:past)`.
    const self = step.self === undefined ? "" : selectorPart(text(step.self));
    const inside = self !== "" && statesInArgument.includes(atom.pseudo);

    return writtenAs(atom.pseudo).map((pseudo) =>
      inside ? `${element}${text(pseudo)}(${self})` : `${element}${text(pseudo)}${self}`,
    );
  };

  const unconditional = (rule: Rule): boolean =>
    rule.own.length === 0 && rule.around.length === 0 && (rule.self?.length ?? 0) === 0;

  // Chromium paints a Canvas backplate behind a block or flex label when
  // adjustment resumes inside the highlight. Keep label wrappers in the
  // pair's palette, ending at an independent control, swatch or surface.
  const highlighted = new Map<string, { at: readonly string[]; selectors: Set<string> }>();
  const borders: Array<{ at: readonly string[]; body: string }> = [];

  const swatches = new Set<string>();

  const boundaries = new Set<string>([
    "button",
    "input",
    "textarea",
    "select",
    ":any-link",
    '[tabindex]:not([tabindex="-1"])',
    "[role=button],[role=link],[role=checkbox],[role=radio],[role=switch],[role=tab],[role=textbox],[role=combobox],[role=option],[role=menuitem]",
    ":empty:not(svg *)",
  ]);

  const resets = () => {
    if (!highlighted.size) return "";

    const stop = `:where(${[...boundaries].join(",")})`;
    const kept = swatches.size ? `:where(:not(${[...swatches].join(",")}))` : "";

    // A named system border wins over the fallback. Other atoms and inline
    // label colors must never win just because a hover branch comes later.
    const paint = [
      "::before,::after{forced-color-adjust:auto}",
      ":scope *{color:inherit!important;background-color:transparent!important}",
      'svg [fill]:not([fill="none" i]),svg[fill]:not([fill="none" i]){fill:currentColor!important}',
      'svg [stroke]:not([stroke="none" i]),svg[stroke]:not([stroke="none" i]){stroke:currentColor!important}',
      ":scope,:scope *{-webkit-text-fill-color:currentColor!important;box-shadow:none!important;text-shadow:none!important;background-image:none!important;border-color:currentColor!important;text-decoration-color:currentColor!important;text-emphasis-color:currentColor!important;column-rule-color:currentColor!important;caret-color:currentColor!important}",
      nested(borders),
    ].join("");

    return nested(
      [...highlighted.values()].map(({ at, selectors }) => {
        const parent = `:where(${[...selectors].join(",")})${kept}`;

        return {
          at,
          body: `${parent} ${stop}{forced-color-adjust:auto}@scope (${parent}) to (${stop}){${paint}}`,
        };
      }),
    );
  };

  const independent = (atom: Atom, property: string) =>
    property === "forced-color-adjust" ||
    (property === "color" &&
      atom.rules.some(
        (rule) =>
          text(rule.value) !== "currentColor" &&
          rule.at.some((entry) => text(entry).includes("forced-colors:active")),
      ));

  const layer = (name: Atom["layer"]): string => {
    // Keep authored states explicit in Sheet.css() and dev, where tools inspect
    // individual selectors. Short names belong to the compiled stylesheet.
    const compact = naming !== hashed;
    const rest = groupRules(compact);

    // Rules under the same queries share the queries' block, across classes. The order between
    // two classes decides nothing, and the order of one class's rules decides which branch is
    // drawn: so each rule of a class goes into the first block of its queries that stands after
    // the block its class's rule before it went into, and into a new block after that where
    // there is none (`beside`). Every class's rules are then in the order the class holds them,
    // a query that many classes branch on is written once, and `nested` writes the blocks that
    // share a query inside one block of it.
    const blocks: Array<{
      readonly at: ReadonlyArray<string>;
      readonly key: string;
      readonly rules: ReturnType<typeof groupRules>;
    }> = [];

    const blockFor = (at: ReadonlyArray<string>, key: string, from: number) => {
      const found = blocks.findIndex((block, index) => index >= from && block.key === key);
      const existing = blocks[found];

      if (existing !== undefined) return { index: found, rules: existing.rules };

      const index = beside(blocks, from, at);
      const rules = groupRules(compact);

      blocks.splice(index, 0, { at, key, rules });

      return { index, rules };
    };

    // Forced.keep owns the element even if a conditional system pair resets it.
    const kept = groupRules(compact);

    const usesHighlight = (atom: Atom) =>
      propertyOf(atom) === "color" &&
      atom.rules.some((rule) => text(rule.value) === "HighlightText");

    const addBorder = (
      selector: string,
      suffixes: readonly string[],
      at: readonly string[],
      declaration: string,
    ) => {
      for (const suffix of suffixes) {
        const target = selector + suffix;
        borders.push({
          at,
          body: `:scope${target},:scope ${target}{${declaration}!important}`,
        });
      }
    };

    const adjustmentFor = (
      kind: "highlight" | "border" | undefined,
      selector: string,
      suffixes: readonly string[],
      at: readonly string[],
      value: string,
      declaration: string,
    ) => {
      if (!kind || !at.some((entry) => entry.includes("forced-colors:active"))) return "";

      if (kind === "border") {
        addBorder(selector, suffixes, at, declaration);

        return "";
      }

      if (value !== "HighlightText") return ";forced-color-adjust:auto";

      const key = at.join("\n");
      const group = highlighted.get(key) ?? { at, selectors: new Set<string>() };
      highlighted.set(key, group);

      for (const suffix of suffixes) group.selectors.add(selector + suffix);

      return ";forced-color-adjust:none";
    };

    const adjustmentKind = (atom: Atom, property: string) => {
      if (usesHighlight(atom)) return "highlight";

      if (atom.pseudo === "" && /^border(?:-[a-z]+)*-color$/.test(property)) return "border";

      return undefined;
    };

    const writeAtom = (atom: Atom) => {
      const selector = "." + held("a class", nameText, naming.atom(atom.className));
      const property = propertyOf(atom);
      let from = 0;
      let previous: ReturnType<typeof groupRules> | undefined;
      let after = 0;
      let fallback: string | undefined;

      // Chromium can paint a Canvas backplate behind HighlightText. Keep the system
      // pair together only while that branch wins, including conditional resets.
      const kind = adjustmentKind(atom, property);
      const block = property === "forced-color-adjust" ? kept : rest;

      if (independent(atom, property)) boundaries.add(selector);

      if (property === "forced-color-adjust") swatches.add(selector);

      for (const rule of atom.rules) {
        const value = text(rule.value);
        const at = rule.at.map(text);
        const suffixes = suffixesOf(atom, rule);

        const base = declared(property, value);
        const declaration = base + adjustmentFor(kind, selector, suffixes, at, value, base);

        const key = at.join("\n");
        // :where() adds no specificity. The same value under a state cannot
        // change the preceding unconditional declaration in this query.
        const current = JSON.stringify([key, declaration]);

        if (compact && fallback === current && (rule.self?.length ?? 0) === 0) continue;

        fallback = unconditional(rule) ? current : undefined;

        if (at.length === 0 && fallback !== undefined) {
          block.write(selector, suffixes, declaration);

          continue;
        }

        const { index, rules } = blockFor(at, key, from);

        if (previous !== rules) after = 0;

        from = index;
        previous = rules;

        after = rules.write(selector, suffixes, declaration, after);
      }
    };

    for (const atom of atoms) if (atom.layer === name) writeAtom(atom);

    return (
      rest.text() +
      nested(blocks.map(({ at, rules }) => ({ at, body: rules.text() }))) +
      kept.text()
    );
  };

  // A mark a container query names is its element's container name. The root and the limit of
  // a scope are read by their classes.
  const queried = new Set(
    atoms.flatMap((atom) =>
      atom.rules.flatMap((rule) =>
        rule.at.flatMap((query) =>
          (query[0] === "@container " ? query : []).flatMap((piece) =>
            !Predicate.isString(piece) && Ref.$is("Mark")(piece) ? [piece.name] : [],
          ),
        ),
      ),
    ),
  );

  const containers = [...queried]
    .map((name) => {
      const mark = held("a mark", nameText, naming.mark(name));

      return `.${mark}{container-name:${mark}}`;
    })
    .sort()
    .join("");

  const root = (): string => {
    const rooted = [...variables]
      .flatMap((id) => store.variables.get(id) ?? [])
      .filter((variable) => variable.rooted)
      .sort((a, b) => (naming.variable(a.id) < naming.variable(b.id) ? -1 : 1));

    const pieces: Array<string> = scheme === undefined ? [] : [`color-scheme:${scheme}`];
    // The values under queries, each query's in one block of it, as a class's rules are. A
    // token's own steps keep their order.
    const blocks: Array<{ at: ReadonlyArray<string>; key: string; body: string }> = [];

    for (const variable of rooted) {
      let from = 0;

      variable.steps.forEach((step, index) => {
        const declaration = declared(naming.variable(variable.id), text(step.value));

        if (index === 0) {
          pieces.push(declaration);

          return;
        }

        const key = step.at.join("\n");
        const found = blocks.findIndex((block, at) => at >= from && block.key === key);

        if (found === -1) {
          const place = beside(blocks, from, step.at);

          blocks.splice(place, 0, { at: step.at, key, body: declaration });
          from = place;
        } else {
          (blocks[found] ?? { body: "" }).body += `;${declaration}`;
          from = found;
        }
      });
    }

    const nested_ = nested(blocks);

    return pieces.length === 0
      ? ""
      : // At no specificity: a theme drawn on `<html>` is a class of the same element, as is a
        // `colorScheme` an app's own choice of scheme sets over the build's, and in
        // `vite dev` each style module brings the defaults it reads in a `<style>` of its own,
        // after the theme's where that module loads later.
        `:where(:root){${pieces.join(";")}${nested_ === "" ? "" : `;${nested_}`}}`;
  };

  const base = layer("sc");
  const over = layer("so");
  const body = `${root()}${containers}${resets()}${base}`;

  for (const name of store.listed) dynamics.add(name);

  // A token an element keeps to itself: a property that does not inherit, of any syntax. It has
  // no initial value, so where no rule of the element sets it a read takes its fallback.
  // A registered token: the syntax of its kind, inherited, and a value where no element sets it.
  const owned = [...variables]
    .flatMap((id) => {
      const variable = store.variables.get(id);
      const name = (): string => held("a token", customText, naming.variable(id));
      const initial = variable?.syntax === undefined ? undefined : initialOf(variable.syntax);

      if (variable?.local === true) return [`@property ${name()}{syntax:"*";inherits:false}`];

      return initial === undefined || variable?.syntax === undefined
        ? []
        : [
            `@property ${name()}{syntax:"${held("a token", syntaxText, variable.syntax)}";inherits:true;initial-value:${initial}}`,
          ];
    })
    .sort();

  const registered = [...dynamics]
    .flatMap((name) => store.dynamics.get(dynamicName(name)) ?? [])
    .map(
      (dynamic) =>
        `@property ${held("a dynamic property", customText, naming.dynamic(dynamic.name))}{syntax:"${held("a dynamic property", syntaxText, dynamic.syntax)}";inherits:true;initial-value:${isOneValue(dynamic.initial) ? dynamic.initial : refuse("a dynamic property", dynamic.initial, "It is no one value.")}}`,
    )
    .sort();

  const animated = [...keyframes]
    .flatMap((id) => store.keyframes.get(id) ?? [])
    .map(
      (frames) =>
        `@keyframes ${held("keyframes", nameText, naming.keyframes(frames.id))}{${stopsOf(frames, text)}}`,
    )
    .sort();

  // A descriptor is no property of an element: it is written as it is, under no prefixed twin.
  const described = (declarations: ReadonlyArray<Declaration>, properties: boolean): string =>
    declarations
      .map((declaration) => {
        const value = text(declaration.value);

        if (properties) return declared(declaration.property, value);

        return `${held("a descriptor", descriptorText, declaration.property)}:${
          isOneValue(value) ? value : refuse(declaration.property, value, "It is no one value.")
        }`;
      })
      .join(";");

  const inside = (block: Block, properties: boolean): string =>
    [
      described(block.declarations, properties),
      ...block.nested.map(
        (inner) =>
          `${held("a margin box", marginText, inner.at)}{${described(inner.declarations, true)}}`,
      ),
    ]
      .filter((part) => part !== "")
      // A declaration ends at its semicolon: without one, a rule after it is read as its value.
      .reduce((all, part) => (all === "" || all.endsWith("}") ? all + part : `${all};${part}`), "");

  // A part of a view transition drawn under reduced motion, or outside it: its rule in a media
  // query.
  const paced = (prelude: string, rule: (part: string) => string): string => {
    const at = prelude.indexOf("@reduced-motion");

    if (at === -1) return rule(prelude);

    const negated = prelude[at - 1] === "!";

    return `@media ${negated ? "not " : ""}(prefers-reduced-motion:reduce){${rule(prelude.slice(0, negated ? at - 1 : at))}}`;
  };

  // The rules values name, each under the name its values read it by.
  const ruled = (rule: NamedRule): ReadonlyArray<string> => {
    const name = named(Ref.Rule({ kind: rule.kind, id: rule.id }));

    const prelude = (block: Block): string => held("a rule", preludeText, block.prelude);

    switch (rule.kind) {
      case "font-face": {
        return rule.blocks.map(
          (block) => `@font-face{font-family:${name};${inside(block, false)}}`,
        );
      }

      case "counter-style": {
        return rule.blocks.map((block) => `@counter-style ${name}{${inside(block, false)}}`);
      }

      case "font-palette-values": {
        return rule.blocks.map((block) => `@font-palette-values ${name}{${inside(block, false)}}`);
      }

      case "position-try": {
        return rule.blocks.map((block) => `@position-try ${name}{${inside(block, true)}}`);
      }

      case "page": {
        return rule.blocks.map((block) => `@page ${name}${prelude(block)}{${inside(block, true)}}`);
      }

      case "view-transition": {
        return rule.blocks.map((block) =>
          // A page takes part in a transition between two documents where its stylesheet says
          // so: the block with no part is that, written once for the stylesheet.
          block.prelude === ""
            ? `@view-transition{${inside(block, false)}}`
            : paced(
                prelude(block),
                (part) => `::view-transition-${part}(${name}){${inside(block, true)}}`,
              ),
        );
      }

      case "view-transition-class": {
        return rule.blocks.map((block) =>
          paced(
            prelude(block),
            (part) => `::view-transition-${part}(*.${name}){${inside(block, true)}}`,
          ),
        );
      }

      // The family's name, and a block of names for each kind of alternate.
      case "font-feature-values": {
        return rule.blocks.map(
          (block) =>
            `@font-feature-values ${text(block.declarations.flatMap((declaration) => declaration.value))}{${block.nested
              .map(
                (inner) =>
                  `${held("a block of alternates", alternatesText, inner.at)}{${inner.declarations
                    .map(
                      (declaration) =>
                        `${held("an alternate", nameText, declaration.property)}:${held("an alternate", indicesText, text(declaration.value))}`,
                    )
                    .join(";")}}`,
              )
              .join("")}}`,
        );
      }

      case "function": {
        return rule.blocks.map((block) => {
          const [result] = block.declarations;
          const value = resultText(result?.value ?? []);

          return `@function ${name}${held("a custom function", signatureText, block.prelude)}{result:${
            isOneValue(value) ? value : refuse("a custom function", value, "It is no one value.")
          }}`;
        });
      }
    }
  };

  // By name, and the blocks of one rule in the order it holds them: a page's own rule is
  // before the one of its first page. A block two rules share is written once
  // (`@view-transition`).
  const namedRules = [
    ...new Set(
      [...rules]
        .flatMap((key) => store.rules.get(key) ?? [])
        .map((rule) => [naming.rule(rule.kind, rule.id), rule] as const)
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .flatMap(([, rule]) => ruled(rule)),
    ),
  ];

  const written = `${over === "" ? "" : "@layer sc,so;"}${body === "" ? "" : `@layer sc{${body}}`}${
    over === "" ? "" : `@layer so{${over}}`
  }${owned.join("")}${registered.join("")}${animated.join("")}`;

  // Every group of a view transition stops under reduced motion: the browser moves and sizes a
  // group by its own animation, which no engine stops there, and a group named `auto` or
  // `match-element` has no rule an author could answer it in. A group's own rule, after it, says
  // more; the snapshots still cross-fade. It is written where the stylesheet names an element's
  // snapshot, which is where a group of the author's is drawn.
  const snapshots =
    [...rules].some((key) => key.startsWith("view-transition")) ||
    atoms.some((atom) => propertyOf(atom) === "view-transition-name");

  return `${written}${snapshots ? stilledGroups : ""}${namedRules.join("")}`;
};

/** The rule that stops every group of a view transition under reduced motion. */
export const stilledGroups =
  "@media (prefers-reduced-motion:reduce){::view-transition-group(*){animation-name:none}}";

/**
 * The classes some atoms are, each with what it declares, and after them the class of each mark
 * named: a mark's class names its element for the selectors of others and declares nothing.
 */
export const listed = (
  atoms: Iterable<Atom>,
  marks: ReadonlyArray<string> = [],
): ReadonlyArray<Listed> => [
  ...Array.from(atoms, (atom) => ({
    className: atom.className,
    property: atom.property
      .map((piece) => {
        if (Predicate.isString(piece)) return piece;

        return Ref.$is("Var")(piece) ? hashed.variable(piece.id) : "";
      })
      .join(""),
    pseudo: atom.pseudo,
    override: atom.layer === "so",
  })),
  ...marks.map((name) => ({
    className: hashed.mark(name),
    property: "",
    pseudo: "",
    override: false,
  })),
];
