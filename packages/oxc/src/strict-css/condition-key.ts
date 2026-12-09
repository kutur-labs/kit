import { defineRule, type ESTree } from "@oxlint/plugins";

import { type Imported, importsOf, keyOf, resolve } from "../rules/imports.ts";
import { aliasesIn, bare, isAuthoringCall, objectsIn, textOf } from "./calls.ts";

// A condition's text: a state (`:hover`), a query (`@min-width:48rem`), an attribute
// (`[data-open]`), a mark (`~within(row)`) or a negation (`!:hover`). `::before` is a
// pseudo-element, which is a key of a look and no condition.
const condition = /^(?:[@[~!]|:(?!:))/;

// A pseudo-element with a name in it: a highlight's, a part's or a view transition's. Its key is
// made from the name by `Highlight.pseudoElement`, `ShadowPart.pseudoElement` or
// `ViewTransition.pseudoElement`.
const named = /^::(?:highlight|part|view-transition-(?:group|group-children|image-pair|old|new))\(/;

// Any module of the package: a key one of its functions makes is one it checked.
const ours = /^@kutur-kit\/strict-css(?:\/|$)/;

type Found = "text" | "named" | "foreign" | undefined;

// The name a member expression reads, where it is written out.
const memberKey = (node: ESTree.MemberExpression): string | undefined => {
  if (node.computed) return textOf(node.property);

  return node.property.type === "Identifier" ? node.property.name : undefined;
};

const ofText = (text: string): Found =>
  condition.test(text) ? "text" : named.test(text) ? "named" : undefined;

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
      },
      // A constructor under another name is the constructor: `const make = Look.make`.
      VariableDeclarator(node) {
        for (const [name, imported] of aliasesIn(node, imports)) imports.set(name, imported);

        if (node.id.type === "Identifier" && node.init !== null) bound.set(node.id.name, node.init);
      },
      CallExpression(node) {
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
      },
    };
  },
});
