import type { ESTree } from "@oxlint/plugins";

import { defineRule } from "@oxlint/plugins";

const rejectionHandlerIndex: ReadonlyMap<string, number> = new Map([
  ["catch", 0],
  ["then", 1],
]);

const methodNameOf = (callee: ESTree.Expression): string | undefined => {
  if (callee.type !== "MemberExpression") return undefined;

  if (!callee.computed) {
    return callee.property.type === "Identifier" ? callee.property.name : undefined;
  }

  return callee.property.type === "Literal" ? String(callee.property.value) : undefined;
};

const isEmptyFunction = (node: ESTree.Node | undefined): node is ESTree.Node =>
  (node?.type === "ArrowFunctionExpression" || node?.type === "FunctionExpression") &&
  node.body?.type === "BlockStatement" &&
  node.body.body.length === 0;

export const noSilentCatch = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow empty rejection handlers passed to `.catch(...)` or `.then(..., ...)`.",
    },
    schema: [],
    messages: {
      silentCatch:
        "Empty rejection handler swallows errors without handling or logging them. Fix: handle the error, return an explicit fallback value or let the rejection propagate.",
    },
  },
  createOnce(context) {
    return {
      CallExpression(node) {
        const method = methodNameOf(node.callee);

        if (method === undefined) return;

        const index = rejectionHandlerIndex.get(method);

        if (index === undefined) return;

        const handler = node.arguments[index];

        if (isEmptyFunction(handler)) {
          context.report({ node: handler, messageId: "silentCatch" });
        }
      },
    };
  },
});
