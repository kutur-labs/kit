import type { ESTree } from "@oxlint/plugins";

import { defineRule } from "@oxlint/plugins";

import { type Imports, importsOf, keyOf } from "../rules/imports.ts";
import { madeBy } from "./components.ts";

type AnyFunction = ESTree.Function | ESTree.ArrowFunctionExpression;

const isFunction = (node: ESTree.Node): node is AnyFunction =>
  node.type === "FunctionDeclaration" ||
  node.type === "FunctionExpression" ||
  node.type === "ArrowFunctionExpression";

// A function that draws: the `view` of a component or of a component's options, or one that takes
// the element helper under the name Effect UI's docs give it, `h`. A function that only builds a
// styled component for its caller, such as a theme's `restyle`, is neither.
const isView = (fn: AnyFunction) =>
  (fn.parent.type === "Property" && fn.parent.value === fn && keyOf(fn.parent) === "view") ||
  fn.params.some((parameter) => parameter.type === "Identifier" && parameter.name === "h");

export const moduleScope = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Require XStyle.styled, its sibling functions and the theme's restyle to be called at module scope, not in a view.",
    },
    schema: [],
    messages: {
      scope:
        "Call {{styled}} once at module scope, as in `const Styled = {{styled}}(…)`, and call the result here. Inside a view it wraps the component again on every render.",
    },
  },
  createOnce(context) {
    let imports: Imports = new Map();

    return {
      Program(program) {
        imports = importsOf(program);
      },
      CallExpression(node) {
        if (madeBy(node.callee, imports) === undefined) return;

        for (
          let parent: ESTree.Node | null = node.parent;
          parent !== null;
          parent = parent.parent
        ) {
          if (isFunction(parent) && isView(parent)) {
            context.report({
              node,
              messageId: "scope",
              data: { styled: context.sourceCode.getText(node.callee) },
            });

            return;
          }
        }
      },
    };
  },
});
