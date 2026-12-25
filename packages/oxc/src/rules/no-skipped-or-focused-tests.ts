import type { ESTree } from "@oxlint/plugins";

import { defineRule } from "@oxlint/plugins";

import { keyOf } from "./imports.ts";

const runnerRoots: ReadonlySet<string> = new Set(["test", "it", "describe", "suite"]);

const focusedAliases: ReadonlySet<string> = new Set(["ftest", "fit", "fdescribe"]);

const skippedAliases: ReadonlySet<string> = new Set(["xtest", "xit", "xdescribe"]);

const propertyNameOf = (node: ESTree.MemberExpression): string | undefined => {
  if (!node.computed) return node.property.type === "Identifier" ? node.property.name : undefined;

  return node.property.type === "Literal" ? String(node.property.value) : undefined;
};

const rootNameOf = (node: ESTree.Expression): string | undefined => {
  let current: ESTree.Expression = node;

  while (current.type === "MemberExpression" || current.type === "CallExpression") {
    current = current.type === "MemberExpression" ? current.object : current.callee;
  }

  return current.type === "Identifier" ? current.name : undefined;
};

const ownMembersOf = (callee: ESTree.Expression): string[] => {
  const members: string[] = [];
  let current: ESTree.Expression = callee;

  while (current.type === "MemberExpression") {
    const name = propertyNameOf(current);

    if (name !== undefined) members.push(name);

    current = current.object;
  }

  return members.reverse();
};

const isFalsyOptionValue = (node: ESTree.Expression): boolean => {
  if (node.type === "Identifier") return node.name === "undefined";

  if (node.type !== "Literal") return false;

  return node.value === false || node.value === null || node.value === 0 || node.value === "";
};

const optionFlagOf = (
  options: ESTree.ObjectExpression,
):
  | {
      readonly kind: "focused" | "skipped";
      readonly name: string;
      readonly node: ESTree.ObjectProperty | ESTree.ObjectMethodProperty;
    }
  | undefined => {
  for (const property of options.properties) {
    if (property.type !== "Property") continue;

    const key = keyOf(property);

    if (key !== "only" && key !== "skip" && key !== "todo") continue;

    if (isFalsyOptionValue(property.value)) continue;

    return { kind: key === "only" ? "focused" : "skipped", name: key, node: property };
  }

  return undefined;
};

export const noSkippedOrFocusedTests = defineRule({
  meta: {
    type: "problem",
    docs: {
      description: "Disallow focused (`.only`) and skipped (`.skip`, `.todo`) tests.",
    },
    schema: [],
    messages: {
      focused:
        "Focused test (`{{name}}`). A focused test skips the rest of the suite. Fix: remove `.only` before committing.",
      skipped:
        "Skipped or todo test (`{{name}}`). Skipped tests hide broken assertions. Fix: run the test, delete it or disable this rule with a reason naming the tracking issue.",
    },
  },
  createOnce(context) {
    return {
      CallExpression(node) {
        if (node.callee.type === "Identifier") {
          if (focusedAliases.has(node.callee.name)) {
            context.report({ node, messageId: "focused", data: { name: node.callee.name } });

            return;
          }

          if (skippedAliases.has(node.callee.name)) {
            context.report({ node, messageId: "skipped", data: { name: node.callee.name } });

            return;
          }

          if (runnerRoots.has(node.callee.name) && node.arguments[1]?.type === "ObjectExpression") {
            const flag = optionFlagOf(node.arguments[1]);

            if (flag !== undefined) {
              context.report({
                node: flag.node,
                messageId: flag.kind,
                data: { name: `${node.callee.name}(..., { ${flag.name} })` },
              });
            }
          }

          return;
        }

        if (node.callee.type !== "MemberExpression") return;

        const root = rootNameOf(node.callee);

        if (root === undefined || !runnerRoots.has(root)) return;

        const members = ownMembersOf(node.callee);

        const modifier = members.find(
          (name) => name === "only" || name === "skip" || name === "todo",
        );

        if (modifier === undefined) return;

        context.report({
          node: node.callee,
          messageId: modifier === "only" ? "focused" : "skipped",
          data: { name: `${root}.${members.join(".")}` },
        });
      },
    };
  },
});
