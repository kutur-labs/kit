import type { ESTree } from "@oxlint/plugins";

import { defineRule } from "@oxlint/plugins";

import { textOf } from "./calls.ts";

// @kutur-kit/strict-css marks each look and recipe it makes under a symbol of the realm's
// registry, `Symbol.for("strict-css")`, and keeps its stores under `Symbol.for` keys of its
// name: every copy of the package in a page reads the same ones, as Vite's dev server can load
// two. A program that names the key writes the mark on a list of its own, which TypeScript then
// reads back as a recipe through a wider array type, with no cast. No symbol shared by two
// copies is one a program cannot name, so this rule reports the names: the package's keys, a key
// computed where it is written, and `Symbol` or `Symbol.for` under another name, where the key
// they are given is not read here.

// The mark's key and the prefix of the stores' keys.
const key = /^(?:strict-css|@kutur-kit\/strict-css(?:\/.*)?)$/;

// The name a member expression reads, where it is written as a name, a literal or a template
// with nothing computed in it.
const memberName = (node: ESTree.MemberExpression): string | undefined => {
  if (!node.computed) return node.property.type === "Identifier" ? node.property.name : undefined;

  return textOf(node.property);
};

// `Symbol`, or `Symbol` read off the global object: `globalThis.Symbol`.
const isSymbol = (node: ESTree.Node): boolean =>
  node.type === "Identifier"
    ? node.name === "Symbol"
    : node.type === "MemberExpression" && memberName(node) === "Symbol";

export const realmKey = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow the Symbol.for keys @kutur-kit/strict-css marks its values under: a list written with the mark is drawn as a recipe.",
    },
    schema: [],
    messages: {
      key: 'Make looks and recipes with their constructors: Symbol.for("{{name}}") is a key @kutur-kit/strict-css marks its values under, and a list written with it is drawn as a recipe.',
      computed:
        "Write the key Symbol.for is given as text: a key computed here can be one @kutur-kit/strict-css marks its values under.",
      alias:
        "Call Symbol.for by that name, with its key as text: Symbol or Symbol.for under another name, or given to a function, reaches the keys @kutur-kit/strict-css marks its values under where this rule cannot read them.",
    },
  },
  createOnce(context) {
    const report = (node: ESTree.Node, messageId: string, name = "") =>
      context.report({ node, messageId, data: { name } });

    // A read of `Symbol` that is not a read of one of its members by name, nor a call of it.
    const symbolRead = (node: ESTree.Node) => {
      const parent = node.parent ?? undefined;

      if (
        parent === undefined ||
        parent.type.startsWith("TS") ||
        (parent.type === "MemberExpression" &&
          (parent.object === node ? memberName(parent) !== undefined : !parent.computed)) ||
        (parent.type === "CallExpression" && parent.callee === node) ||
        (parent.type === "Property" && parent.key === node && !parent.computed)
      ) {
        return;
      }

      report(node, "alias");
    };

    return {
      Identifier(node) {
        if (node.name === "Symbol") symbolRead(node);
      },
      MemberExpression(node) {
        const name = memberName(node);

        // `globalThis.Symbol` is read as `Symbol` is.
        if (name === "Symbol") {
          symbolRead(node);

          return;
        }

        if (name !== "for" || !isSymbol(node.object)) return;

        const call = node.parent;

        if (call.type !== "CallExpression" || call.callee !== node) {
          report(node, "alias");

          return;
        }

        const [first] = call.arguments;

        // `Symbol.for()` is the key "undefined".
        if (first === undefined) return;

        const text = textOf(first);

        if (text === undefined) report(call, "computed");
        else if (key.test(text)) report(call, "key", text);
      },
    };
  },
});
