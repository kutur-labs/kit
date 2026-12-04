// From the store to a stylesheet.
//
//   @layer sc{
//     :root{ defaults that read no other token, once; their values under queries }
//     .co1x8f3a{color:...}                      an atom: its value at rest
//     .co1x8f3a:where(:hover){color:...}        and its steps, in order, at one specificity
//     @media (forced-colors:active){...}        trailing steps under a query, shared per query
//     @layer g{ ... }                           the group atoms
//   }
//   @property ...   @keyframes ...
//
// A rule directly in a layer beats every rule of a layer nested in it, wherever the rules stand,
// so a longhand beats its group and no `@layer` statement orders anything. Every condition is
// inside `:where()`, so the rules of one atom have one specificity and their order decides.

import type { Atom, Step, Store } from "./registry.ts";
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
    return `-webkit-font-smoothing:${text};-moz-osx-font-smoothing:${text === "antialiased" ? "grayscale" : "auto"}`;
  }

  return `${property}:${text}`;
};

const pageQuery = /^@media \(min-width:([\d.]+)rem\)$/;

// The order of the shared blocks: every query but a width, as text; then the widths, the narrow
// before the wide, so a step under a wider one comes later and wins.
const width = (key: string): number => Number(pageQuery.exec(key)?.[1] ?? -1);

const before = (a: string, b: string): boolean =>
  width(a) === width(b) ? a < b : width(a) < width(b);

// From which step on a cascade's steps can leave for the shared blocks: the trailing steps under
// at-rules whose blocks come in the order the steps do. Order matters only among one atom's
// rules, and the blocks stand after every other rule of the layer.
const sharedFrom = (keys: ReadonlyArray<string>): number => {
  let from = keys.length;

  while (from > 0) {
    const key = keys[from - 1] ?? "";
    const next = keys[from];

    if (key === "" || (next !== undefined && !before(key, next))) break;
    from--;
  }

  return from;
};

const wrapped = (at: ReadonlyArray<string>, inner: string): string =>
  at.reduceRight((body, rule) => `${atRule(rule)}{${body}}`, inner);

// The rules under at-rules that several atoms share: one block per chain of at-rules, and in it
// one rule per declaration, with the selector of every atom that has it.
class Blocks {
  private readonly blocks = new Map<
    string,
    { at: ReadonlyArray<string>; rules: Map<string, Array<string>> }
  >();

  add(at: ReadonlyArray<string>, selector: string, declaration: string): void {
    const key = at.join(" ");
    const block = this.blocks.get(key) ?? { at, rules: new Map<string, Array<string>>() };
    const selectors = block.rules.get(declaration) ?? [];

    selectors.push(selector);
    block.rules.set(declaration, selectors);
    this.blocks.set(key, block);
  }

  text(
    rule: (selectors: ReadonlyArray<string>, declaration: string) => string,
    separator: string,
  ): string {
    return [...this.blocks.entries()]
      .sort(([a], [b]) => (a === b ? 0 : before(a, b) ? -1 : 1))
      .map(([, block]) =>
        wrapped(
          block.at,
          [...block.rules.entries()]
            .map(([declaration, selectors]) => rule(selectors, declaration))
            .join(separator),
        ),
      )
      .join("");
  }
}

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
    Fact: ({ name }) => `var(${held("a fact", customText, name)})`,
    Dynamic: ({ name }) => `var(${held("a dynamic property", customText, naming.dynamic(name))})`,
    Frames: ({ id }) => held("keyframes", nameText, naming.keyframes(id)),
    Mark: ({ name }) => held("a mark", nameText, naming.mark(name)),
  });

  const atoms = [...store.atoms.values()].sort((a, b) =>
    naming.atom(a.className) < naming.atom(b.className) ? -1 : 1,
  );

  for (const atom of atoms) {
    noteAll(atom.property);

    for (const step of atom.steps) noteAll(step.value);
  }

  // A custom property a look sets is declared by its name; one it reads is read with `var()`.
  const propertyOf = (atom: Atom): string =>
    atom.property
      .map((piece) => {
        if (Predicate.isString(piece)) return piece;

        return Ref.$is("Var")(piece) ? naming.variable(piece.id) : named(piece);
      })
      .join("");

  const selectorOf = (atom: Atom, step: Step): string => {
    if (atom.pseudo !== "" && pseudoLetter(atom.pseudo) === undefined) {
      refuse("a look", atom.pseudo, "It is no pseudo-element a look draws.");
    }

    return `.${held("a class", nameText, naming.atom(atom.className))}${
      step.own.length === 0 ? "" : `:where(${selectorPart(text(step.own))})`
    }${step.around
      .map((around) => `:where(${selectorPart(text(around))})`)
      .join("")}${atom.pseudo}`;
  };

  const isRest = (step: Step): boolean =>
    step.at.length === 0 && step.own.length === 0 && step.around.length === 0;

  const layer = (rank: Atom["rank"]): string => {
    const blocks = new Blocks();
    // The values at rest, first: one rule for every class of a pseudo-element that declares the
    // same. A class's steps all stand after it, so its own order holds; two classes of one key
    // are never on one element, so theirs does not matter.
    const rest = new Map<string, { declaration: string; selectors: Array<string> }>();

    const inline = atoms
      .filter((atom) => atom.rank === rank)
      .map((atom) => {
        // A value at rest never leaves: `sharedFrom` stops at a step under no at-rule.
        const from = sharedFrom(atom.steps.map((step) => step.at.join(" ")));

        return atom.steps
          .map((step, index) => {
            const declaration = checked(propertyOf(atom), text(step.value));
            const selector = selectorOf(atom, step);

            if (index === 0 && isRest(step)) {
              const key = `${atom.pseudo} ${declaration}`;
              const held = rest.get(key) ?? { declaration, selectors: [] };

              held.selectors.push(selector);
              rest.set(key, held);

              return "";
            }

            if (index < from) return wrapped(step.at, `${selector}{${declaration}}`);
            blocks.add(step.at, selector, declaration);

            return "";
          })
          .join("");
      })
      .join("");

    return (
      [...rest.values()]
        .map(({ declaration, selectors }) => `${selectors.join(",")}{${declaration}}`)
        .join("") +
      inline +
      blocks.text((selectors, declaration) => `${selectors.join(",")}{${declaration}}`, "")
    );
  };

  const root = (): string => {
    const blocks = new Blocks();

    const rooted = [...variables]
      .flatMap((id) => store.variables.get(id) ?? [])
      .filter((variable) => variable.rooted)
      .sort((a, b) => (naming.variable(a.id) < naming.variable(b.id) ? -1 : 1));

    const pieces: Array<string> = [];
    const inline: Array<string> = [];

    for (const variable of rooted) {
      const from = Math.max(1, sharedFrom(variable.steps.map((step) => step.at.join(" "))));

      variable.steps.forEach((step, index) => {
        const declaration = checked(naming.variable(variable.id), text(step.value));

        if (index === 0) pieces.push(declaration);
        else if (index < from) inline.push(wrapped(step.at, declaration));
        else blocks.add(step.at, "", declaration);
      });
    }

    const nested = inline.join("") + blocks.text((_, declaration) => declaration, ";");

    return pieces.length === 0
      ? ""
      : `:root{${pieces.join(";")}${nested === "" ? "" : `;${nested}`}}`;
  };

  const own = layer("own");
  const grouped = layer("group");
  const body = `${root()}${own}${grouped === "" ? "" : `@layer g{${grouped}}`}`;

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

  return `${body === "" ? "" : `@layer sc{${body}}`}${registered.join("")}${animated.join("")}`;
};
