// From the store to a stylesheet.
//
//   @layer sc,so;
//   @layer sc{
//     :where(:root){ defaults that read no other token, once; their values under queries }
//     .co1x8f3a{color:...}                      an atom: its value where no branch holds
//     .co1x8f3a:where(:hover){color:...}        and its branches, at one specificity
//   }
//   @layer so{ ... }                            the atoms of callers' overrides
//   @property ...   @keyframes ...
//
// Every condition is inside `:where()`, so the rules of one atom have one specificity and their
// order decides: a branch that says more is written after one that says less, which is the order
// an atom holds its rules in. No element has two atoms of one longhand in one layer, so the
// order between atoms decides nothing. A caller's override is in a layer of its own, declared
// after the first, so it replaces a key in every branch and no class is taken off an element.

import type { Atom, Listed, Rule, Store } from "./registry.ts";
import type { Tree } from "./value.ts";

import * as Predicate from "effect/Predicate";

import { InvalidValue } from "./errors.ts";
import { customName, dynamicName, framesName, markClass } from "./names.ts";
import { pseudoLetter } from "./table.ts";
import { Ref } from "./value.ts";

/** What each name is called in a stylesheet. An app's build gives short ones. */
export interface Naming {
  readonly atom: (className: string) => string;
  readonly variable: (id: string) => string;
  readonly dynamic: (name: string) => string;
  readonly keyframes: (id: string) => string;
  readonly mark: (name: string) => string;
}

/** Names that are functions of content. */
export const hashed: Naming = {
  atom: (className) => className,
  variable: customName,
  dynamic: dynamicName,
  keyframes: framesName,
  mark: markClass,
};

// Whether a text is one value: nothing outside a string ends the declaration or the rule. A
// value made by `Css` always is; this is what a tree forged behind a cast meets.
const isOneValue = (text: string): boolean => {
  // Strings are read first, with their escapes, so what is left is the value's own syntax.
  const bare = text.replaceAll(/"(?:[^"\\\n\r\f]|\\[^\n\r\f])*"/g, "");
  let depth = 0;

  for (const char of bare) {
    if (char === "(") depth++;

    if (char === ")" && --depth < 0) return false;
  }

  return text !== "" && depth === 0 && !/["';{}<>!@\\\n\r\f]|\/\*/.test(bare);
};

const refuse = (where: string, text: string, takes: string): never => {
  throw new InvalidValue({ where, value: JSON.stringify(text), takes });
};

// Everything below is what a tree forged behind a cast meets: the constructors of `Cond`, `Look`
// and `Token` write none of it. The stylesheet's writer puts no text in a rule that could end
// the rule: a name is a name, and a selector or a query holds no brace and no second rule.
const nameText = /^-?[A-Za-z_][\w-]*$/;

const customText = /^--[\w-]+$/;

const propertyText = /^(?:--[\w-]+|-?[a-z][\da-z-]*)$/;

const stopText = /^(?:from|to|(?:\d+\.?\d*|\.\d+)%)$/;

const atText = /^@(?:media|supports|container|starting-style)(?![\w-])/;

const syntaxText = /^[\w<>|+#* -]+$/;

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

const webkitOnly = ["text-size-adjust", "box-decoration-break", "initial-letter"];

const checked = (property: string, text: string): string => {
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
  if (property === "font-smoothing") {
    // Firefox names the one smoothing `grayscale`; `auto` and a keyword of every property are
    // the same text under both names.
    return `-webkit-font-smoothing:${text};-moz-osx-font-smoothing:${text === "antialiased" ? "grayscale" : text}`;
  }

  // Safari before 18 reads the prefixed name alone.
  if (property === "backdrop-filter") {
    return `-webkit-backdrop-filter:${text};backdrop-filter:${text}`;
  }

  // Safari reads these three by their prefixed names alone.
  if (webkitOnly.includes(property)) return `-webkit-${property}:${text};${property}:${text}`;

  // `text` is read under the prefixed name by every browser, and under the standard one by some.
  if (property === "background-clip" && text === "text") {
    return `-webkit-background-clip:${text};background-clip:${text}`;
  }

  // No browser clamps lines by the standard name alone. The prefixed one needs the box's
  // direction, which no other key sets.
  if (property === "line-clamp") {
    return text === "none"
      ? `-webkit-line-clamp:${text};line-clamp:${text}`
      : `-webkit-box-orient:vertical;-webkit-line-clamp:${text};line-clamp:${text}`;
  }

  return `${property}:${text}`;
};

const wrapped = (at: ReadonlyArray<string>, inner: string): string =>
  at.reduceRight((body, rule) => `${atRule(rule)}{${body}}`, inner);

/**
 * The stylesheet of a store. It holds the rules of every atom, and of the tokens, dynamic
 * properties and keyframes the atoms read.
 */
export const render = (store: Store, naming: Naming = hashed): string => {
  const variables = new Set<string>();
  const dynamics = new Set<string>();
  const keyframes = new Set<string>();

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
  });

  const text = (tree: Tree): string =>
    tree.map((piece) => (Predicate.isString(piece) ? piece : named(piece))).join("");

  const named: (ref: Ref) => string = Ref.$match({
    Var: ({ id }) => {
      const variable = store.variables.get(id);

      const fallback =
        variable === undefined || variable.rooted ? undefined : variable.steps[0]?.value;

      const custom = held("a token", customText, naming.variable(id));

      return fallback === undefined ? `var(${custom})` : `var(${custom},${text(fallback)})`;
    },
    Fact: ({ name, otherwise }) =>
      otherwise === undefined
        ? `var(${held("a fact", customText, name)})`
        : `var(${held("a fact", customText, name)},${otherwise})`,
    Dynamic: ({ name }) => `var(${held("a dynamic property", customText, naming.dynamic(name))})`,
    Frames: ({ id }) => held("keyframes", nameText, naming.keyframes(id)),
    Mark: ({ name }) => held("a mark", nameText, naming.mark(name)),
  });

  const atoms = [...store.atoms.values()].sort((a, b) =>
    naming.atom(a.className) < naming.atom(b.className) ? -1 : 1,
  );

  for (const atom of atoms) {
    noteAll(atom.property);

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

  const selectorOf = (atom: Atom, step: Rule): string => {
    if (atom.pseudo !== "" && pseudoLetter(atom.pseudo) === undefined) {
      refuse("a look", atom.pseudo, "It is no pseudo-element a look draws.");
    }

    return `.${held("a class", nameText, naming.atom(atom.className))}${
      step.own.length === 0 ? "" : `:where(${selectorPart(text(step.own))})`
    }${step.around
      .map((around) => `:where(${selectorPart(text(around))})`)
      .join("")}${atom.pseudo}`;
  };

  const isRest = (rule: Rule): boolean =>
    rule.at.length === 0 && rule.own.length === 0 && rule.around.length === 0;

  const layer = (name: Atom["layer"]): string => {
    // The values where no branch holds, first: one rule for every class that declares the same.
    // A class's other rules all stand after it.
    const rest = new Map<string, { declaration: string; selectors: Array<string> }>();

    // Rules under the same queries share the queries' block, across classes. The order between
    // two classes decides nothing, and the order of one class's rules decides which branch is
    // drawn: so each rule of a class goes into the first block of its queries that stands after
    // the block its class's rule before it went into, and into a new last block where there is
    // none. Every class's rules are then in the order the class holds them, and a query that
    // many classes branch on is written once.
    const blocks: Array<{
      readonly at: ReadonlyArray<string>;
      readonly key: string;
      body: string;
    }> = [];

    for (const atom of atoms) {
      if (atom.layer !== name) continue;

      let from = 0;

      for (const rule of atom.rules) {
        const declaration = checked(propertyOf(atom), text(rule.value));
        const selector = selectorOf(atom, rule);

        if (isRest(rule)) {
          const key = `${atom.pseudo} ${declaration}`;
          const held = rest.get(key) ?? { declaration, selectors: [] };

          held.selectors.push(selector);
          rest.set(key, held);

          continue;
        }

        const at = rule.at.map(text);
        const key = at.join("\n");
        const found = blocks.findIndex((block, index) => index >= from && block.key === key);

        if (found === -1) blocks.push({ at, key, body: `${selector}{${declaration}}` });
        else (blocks[found] ?? { body: "" }).body += `${selector}{${declaration}}`;

        from = found === -1 ? blocks.length - 1 : found;
      }
    }

    return (
      [...rest.values()]
        .map(({ declaration, selectors }) => `${selectors.join(",")}{${declaration}}`)
        .join("") + blocks.map((block) => wrapped(block.at, block.body)).join("")
    );
  };

  // A mark a container query names is its element's container name.
  const queried = new Set(
    atoms.flatMap((atom) =>
      atom.rules.flatMap((rule) =>
        rule.at.flatMap((query) =>
          query.flatMap((piece) =>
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

    const pieces: Array<string> = [];
    const inline: Array<string> = [];

    for (const variable of rooted) {
      variable.steps.forEach((step, index) => {
        const declaration = checked(naming.variable(variable.id), text(step.value));

        if (index === 0) pieces.push(declaration);
        else inline.push(wrapped(step.at, declaration));
      });
    }

    const nested = inline.join("");

    return pieces.length === 0
      ? ""
      : // At no specificity: a theme drawn on `<html>` is a class of the same element, and in
        // `vite dev` each style module brings the defaults it reads in a `<style>` of its own,
        // after the theme's where that module loads later.
        `:where(:root){${pieces.join(";")}${nested === "" ? "" : `;${nested}`}}`;
  };

  const body = `${root()}${containers}${layer("sc")}`;
  const over = layer("so");

  for (const name of store.listed) dynamics.add(name);

  // A token an element keeps to itself: a property that does not inherit, of any syntax. It has
  // no initial value, so where no rule of the element sets it a read takes its fallback.
  const owned = [...variables]
    .flatMap((id) => {
      const variable = store.variables.get(id);

      return variable?.local === true
        ? [
            `@property ${held("a token", customText, naming.variable(id))}{syntax:"*";inherits:false}`,
          ]
        : [];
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
        `@keyframes ${held("keyframes", nameText, naming.keyframes(frames.id))}{${frames.stops
          .map(
            (stop) =>
              `${held("a stop", stopText, stop.stop)}{${stop.declarations.map((declaration) => checked(declaration.property, text(declaration.value))).join(";")}}`,
          )
          .join("")}}`,
    )
    .sort();

  return `${over === "" ? "" : "@layer sc,so;"}${body === "" ? "" : `@layer sc{${body}}`}${
    over === "" ? "" : `@layer so{${over}}`
  }${owned.join("")}${registered.join("")}${animated.join("")}`;
};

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
