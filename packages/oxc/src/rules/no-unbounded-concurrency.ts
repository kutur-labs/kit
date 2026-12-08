import type { ESTree } from "@oxlint/plugins";

import { defineRule } from "@oxlint/plugins";

import { keyOf } from "./imports.ts";

const promiseBatchMethods: ReadonlySet<string> = new Set(["all", "allSettled"]);

const arrayMapMethods: ReadonlySet<string> = new Set(["map", "flatMap"]);

const staticMemberNameOf = (callee: ESTree.Expression): string | undefined =>
  callee.type === "MemberExpression" && !callee.computed && callee.property.type === "Identifier"
    ? callee.property.name
    : undefined;

const isUnboundedLiteral = (node: ESTree.Expression): boolean =>
  (node.type === "Literal" && node.value === "unbounded") ||
  (node.type === "TemplateLiteral" &&
    node.expressions.length === 0 &&
    node.quasis[0]?.value.cooked === "unbounded");

const isMapCall = (node: ESTree.Node | undefined): boolean => {
  if (node?.type !== "CallExpression") return false;

  const method = staticMemberNameOf(node.callee);

  return method !== undefined && arrayMapMethods.has(method);
};

export const noUnboundedConcurrency = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow unbounded concurrency in `Promise.all(items.map(...))` and `{ concurrency: 'unbounded' }`.",
    },
    schema: [],
    messages: {
      promiseAllMap:
        "Unbounded concurrency in `Promise.{{method}}(….map(…))`. A large input starts one task per item at once. Fix: bound concurrency with a limit (for example `Effect.forEach` with `{ concurrency: N }`) or process the items in batches.",
      unboundedOption:
        '`concurrency: "unbounded"` starts one fiber per item with no upper bound. Fix: pass a numeric limit such as `{ concurrency: 10 }`.',
    },
  },
  createOnce(context) {
    return {
      CallExpression(node) {
        if (
          node.callee.type === "MemberExpression" &&
          node.callee.object.type === "Identifier" &&
          node.callee.object.name === "Promise"
        ) {
          const method = staticMemberNameOf(node.callee);

          if (
            method !== undefined &&
            promiseBatchMethods.has(method) &&
            isMapCall(node.arguments[0])
          ) {
            context.report({ node, messageId: "promiseAllMap", data: { method } });
          }
        }

        for (const argument of node.arguments) {
          if (argument.type !== "ObjectExpression") continue;

          for (const property of argument.properties) {
            if (
              property.type === "Property" &&
              keyOf(property) === "concurrency" &&
              isUnboundedLiteral(property.value)
            ) {
              context.report({ node: property, messageId: "unboundedOption" });
            }
          }
        }
      },
    };
  },
});
