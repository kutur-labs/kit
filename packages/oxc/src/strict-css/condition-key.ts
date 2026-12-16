import { defineRule, type ESTree } from "@oxlint/plugins";

import { type Imported, importsOf, keyOf, resolve } from "../rules/imports.ts";
import { aliasesIn, bare, isAuthoringCall, objectsIn, textOf } from "./calls.ts";

// A condition's text: a state (`:hover`), a query (`@min-width:48rem`), an attribute
// (`[data-open]`), a mark (`~within(row)`), a negation (`!:hover`) or the element's own token
// (`style(--tone=loud)`). `::before` is a pseudo-element, which is a key of a look and no
// condition.
const condition = /^(?:[@[~!]|:(?!:)|style\()/;

// A pseudo-element with a name in it: a highlight's, a part's or a view transition's. Its key is
// made from the name by `Highlight.pseudoElement`, `ShadowPart.pseudoElement` or
// `ViewTransition.pseudoElement`.
const named = /^::(?:highlight|part|view-transition-(?:group|group-children|image-pair|old|new))\(/;

// Any module of the package: a key one of its functions makes is one it checked.
const ours = /^@kutur-kit\/strict-css(?:\/|$)/;

// The functions of `Cond` that join, negate or place conditions they are given, with the index
// of the first argument that is a condition: `within`, `beside` and `has` take a mark first. A
// condition typed as text and given to one is held to nothing a constructor checks, and the
// condition they return is then a key like any other.
const combinators: ReadonlyMap<string, number> = new Map([
  ["and", 0],
  ["not", 0],
  ["supportsSelector", 0],
  ["within", 1],
  ["beside", 1],
  ["has", 1],
]);

// The name of a combinator of `Cond` a callee resolves to: `Cond.and`, or `and` imported from
// "@kutur-kit/strict-css/Cond", or `Cond.and` from the package's entry.
const combinatorOf = (imported: Imported | undefined): string | undefined => {
  if (imported === undefined) return undefined;

  const name = imported.source.endsWith("/Cond")
    ? imported.path
    : imported.source === "@kutur-kit/strict-css"
      ? imported.path.replace(/^Cond\./, "")
      : undefined;

  return name !== undefined && combinators.has(name) ? name : undefined;
};

// `Css.when`, under its own name or imported from "@kutur-kit/strict-css/Css" or the entry: the
// first of each branch it is given is a condition, held as a combinator's argument is.
const isWhen = (imported: Imported | undefined): boolean =>
  imported !== undefined &&
  ((imported.source.endsWith("/Css") && imported.path === "when") ||
    (imported.source === "@kutur-kit/strict-css" && imported.path === "Css.when"));

// The tests of the branches `Css.when` is given, written out as a list of pairs.
const testsGiven = (
  node: ESTree.CallExpression,
  imports: ReadonlyMap<string, Imported>,
): ReadonlyArray<readonly [ESTree.Node, string]> => {
  const [branches] = node.arguments;

  if (!isWhen(resolve(node.callee, imports)) || branches?.type !== "ArrayExpression") return [];

  return branches.elements.flatMap((branch) => {
    if (branch === null) return [];

    // A spread or a list the rule cannot read: each of its members is a branch.
    if (branch.type !== "ArrayExpression") return [[branch, "Css.when"] as const];

    const [test] = branch.elements;

    return test === null || test === undefined ? [] : [[test, "Css.when"] as const];
  });
};

type Found = "text" | "named" | "foreign" | undefined;

// The name a member expression reads, where it is written out.
const memberKey = (node: ESTree.MemberExpression): string | undefined => {
  if (node.computed) return textOf(node.property);

  return node.property.type === "Identifier" ? node.property.name : undefined;
};

const ofText = (text: string): Found =>
  condition.test(text) ? "text" : named.test(text) ? "named" : undefined;

// Effect's `pipe`, under its own name or imported from a module of effect.
const isPipe = (callee: ESTree.Node, imports: ReadonlyMap<string, Imported>): boolean => {
  const imported = resolve(callee, imports);

  return imported === undefined
    ? callee.type === "Identifier" && callee.name === "pipe"
    : /^effect(?:\/|$)/.test(imported.source) && /(?:^|\.)pipe$/.test(imported.path);
};

// A combinator's call that `pipe` gives a value: `pipe(self, Cond.and(that))`.
const pipedTo = (
  node: ESTree.CallExpression,
  imports: ReadonlyMap<string, Imported>,
): ESTree.Node | undefined =>
  isPipe(node.callee, imports)
    ? node.arguments.find(
        (argument) =>
          argument.type === "CallExpression" &&
          combinatorOf(resolve(argument.callee, imports)) !== undefined,
      )
    : undefined;

// The arguments of a call that are conditions a combinator of `Cond` is given, with its name:
// its own, those of `Cond.and(that)(self)`, and what `pipe` gives the function it returns.
const conditionsGiven = (
  node: ESTree.CallExpression,
  imports: ReadonlyMap<string, Imported>,
): ReadonlyArray<readonly [ESTree.Node, string]> => {
  const combinator = combinatorOf(resolve(node.callee, imports));

  const own =
    combinator === undefined
      ? []
      : node.arguments
          .slice(combinators.get(combinator))
          .map((argument) => [argument, combinator] as const);

  const head = node.callee.type === "CallExpression" ? node.callee : pipedTo(node, imports);
  const [self] = node.arguments;

  const name =
    head?.type === "CallExpression" ? combinatorOf(resolve(head.callee, imports)) : undefined;

  return name === undefined || self === undefined || self === head ? own : [...own, [self, name]];
};

export const conditionKey = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Require a branch of @kutur-kit/strict-css to be keyed by a value of Cond, not by the condition's text, and a pseudo-element with a name by its constructor.",
    },
    schema: [],
    messages: {
      text: "Key this branch with the value Cond makes, as `[Cond.hover]` or `[facts.states.open]`. The text typed by hand is the same condition, and what its constructor checks of a mark or of an @supports value is then met when the style module runs, not here.",
      named:
        'Key this pseudo-element with the value its constructor makes from a name: `[Highlight.pseudoElement(hit)]`, `[ShadowPart.pseudoElement(label)]` or `[ViewTransition.pseudoElement(hero, "old")]`. The name a script or an element reads is then the one the look draws, and a transition is one that was made.',
      test: 'Give Css.when a condition Cond makes, as `Cond.minWidth("48rem")` or `Cond.ownToken(token, value)`, or a name bound to one. A condition typed as text is held to nothing its constructor checks: an @supports value, a token and its value.',
      argument:
        "Give Cond.{{name}} a condition Cond makes, as `Cond.hover` or `facts.states.open`, or a name bound to one. A condition typed as text is held to nothing its constructor checks: a mark, a token and its value, an attribute's value.",
      foreign:
        "Key this branch with a value @kutur-kit/strict-css makes, as `[Cond.hover]`, `[facts.states.open]` or `[Highlight.pseudoElement(hit)]`, or with a name bound to one. A key a function of the module's own computes, or one read from a record or a list the module writes, may be any text, and its type is then a condition's text that no constructor checked.",
    },
  },
  createOnce(context) {
    let imports = new Map<string, Imported>();
    // What each name of the module is bound to, wherever in the module: a key read from one is
    // what it was bound to.
    let bound = new Map<string, ESTree.Node>();
    let computed: Array<ESTree.Node> = [];
    // The conditions given to a combinator, with its name.
    let given: Array<readonly [ESTree.Node, string]> = [];

    // Whether a function is one of the package's, under its own name or another.
    const isOurs = (given: ESTree.Node, seen: ReadonlySet<string>): boolean => {
      const node = bare(given);

      if (ours.test(resolve(node, imports)?.source ?? "")) return true;

      const init = node.type === "Identifier" ? bound.get(node.name) : undefined;

      return (
        node.type === "Identifier" &&
        init !== undefined &&
        !seen.has(node.name) &&
        isOurs(init, new Set([...seen, node.name]))
      );
    };

    // A name of the module, followed to what it is bound to. A parameter and an import of
    // another module are typed by what they are given there.
    const traceName = (node: Readonly<{ name: string }>, seen: ReadonlySet<string>): Found => {
      if (ours.test(imports.get(node.name)?.source ?? "")) return undefined;

      const init = bound.get(node.name);

      if (init === undefined || imports.has(node.name)) return undefined;

      return seen.has(node.name) ? "foreign" : trace(init, new Set([...seen, node.name]));
    };

    // A member of the package's, of a record or a list the module writes, or of a name.
    const traceMember = (node: ESTree.MemberExpression, seen: ReadonlySet<string>): Found => {
      if (ours.test(resolve(node, imports)?.source ?? "")) return undefined;

      const owner = node.object.type === "Identifier" ? bound.get(node.object.name) : undefined;
      const record = owner && bare(owner);

      // A record the module writes: the key is the value under the name.
      if (record?.type === "ObjectExpression") {
        const name = memberKey(node);

        const property = record.properties.find(
          (entry) => entry.type === "Property" && keyOf(entry) === name,
        );

        return property?.type === "Property" ? trace(property.value, seen) : "foreign";
      }

      if (record?.type === "ArrayExpression") return "foreign";

      // `facts.states.open`: a member of what the package made.
      return trace(node.object, seen);
    };

    // What a computed key is: a condition's text, a named pseudo-element's, a value of some
    // other code, or one of the package's (`undefined`). `seen` stops a name bound to itself.
    const trace = (given: ESTree.Node, seen: ReadonlySet<string> = new Set()): Found => {
      const node = bare(given);
      const text = textOf(node);

      if (text !== undefined) return ofText(text);

      if (node.type === "Identifier") return traceName(node, seen);

      if (node.type === "MemberExpression") return traceMember(node, seen);

      // A key a function makes is one of the package's only where the function is.
      if (node.type === "CallExpression") return isOurs(node.callee, seen) ? undefined : "foreign";

      return "foreign";
    };

    return {
      Program(program) {
        imports = new Map(importsOf(program));
        bound = new Map();
        computed = [];
        given = [];
      },
      // A constructor under another name is the constructor: `const make = Look.make`.
      VariableDeclarator(node) {
        for (const [name, imported] of aliasesIn(node, imports)) imports.set(name, imported);

        if (node.id.type === "Identifier" && node.init !== null) bound.set(node.id.name, node.init);
      },
      CallExpression(node) {
        given.push(...conditionsGiven(node, imports), ...testsGiven(node, imports));

        if (!isAuthoringCall(node, imports)) return;

        const properties = objectsIn(node.arguments).flatMap((object) => object.properties);

        for (const property of properties) {
          if (property.type !== "Property") continue;

          if (property.computed) computed.push(property.key);
          else {
            const found = ofText(keyOf(property) ?? "");

            if (found !== undefined) context.report({ node: property.key, messageId: found });
          }
        }
      },
      // A name may be bound after the look that reads it is written, in a function called later.
      "Program:exit"() {
        for (const key of computed) {
          const found = trace(key);

          if (found !== undefined) context.report({ node: key, messageId: found });
        }

        for (const [argument, name] of given) {
          // A spread gives a list the rule cannot read: each of its members is a condition.
          const found = argument.type === "SpreadElement" ? "foreign" : trace(argument);

          if (found === "text" || found === "foreign") {
            context.report(
              name === "Css.when"
                ? { node: argument, messageId: "test" }
                : { node: argument, messageId: "argument", data: { name } },
            );
          }
        }
      },
    };
  },
});
