import type { ESTree } from "@oxlint/plugins";

import { defineRule } from "@oxlint/plugins";

import { type Imports, importsOf, resolve } from "../rules/imports.ts";

const cond = "@kutur-kit/strict-css/Cond";

export const hoverGate = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Require a hover condition of @kutur-kit/strict-css to hold only where the device hovers.",
    },
    schema: [],
    messages: {
      gate: "Join this with Cond.hoverable, as Cond.and(Cond.hover, Cond.hoverable), or key the branch with `hover` of @kutur-kit/effect-ui/conds, which is that. Touch browsers keep :hover after a tap, so the style sticks.",
    },
  },
  createOnce(context) {
    let imports: Imports = new Map();

    // Whether `node` is the export `name` of Cond, as `Cond.hover` or a `hover` imported by name.
    const names = (node: ESTree.Node | undefined | null, name: string) => {
      if (node === undefined || node === null) return false;

      const resolved = resolve(node, imports);

      return resolved?.source === cond && resolved.path === name;
    };

    // Whether the condition holds only where the device hovers: a `Cond.and` around it also
    // takes `Cond.hoverable`, through any other call of Cond around it, as
    // `Cond.and(Cond.within(row, Cond.hover), Cond.hoverable)`, or the branch it keys lies under
    // one keyed `[Cond.hoverable]`.
    const gated = (node: ESTree.Node): boolean => {
      const { parent } = node;

      if (parent === undefined || parent === null) return false;

      if (parent.type === "CallExpression" && resolve(parent.callee, imports)?.source === cond) {
        return (
          (names(parent.callee, "and") &&
            parent.arguments.some((argument) => names(argument, "hoverable"))) ||
          gated(parent)
        );
      }

      // The key of a branch, or a value nested in one: look at the branches around it.
      if (parent.type === "Property") {
        return (
          (parent.computed && parent.key !== node && names(parent.key, "hoverable")) ||
          gated(parent)
        );
      }

      return parent.type === "ObjectExpression" ? gated(parent) : false;
    };

    return {
      Program(program) {
        imports = importsOf(program);
      },
      MemberExpression(node) {
        if (names(node, "hover") && !gated(node)) context.report({ node, messageId: "gate" });
      },
      Identifier(node) {
        // `import { hover } from "@kutur-kit/strict-css/Cond"`, read by its own name.
        if (
          node.parent?.type !== "MemberExpression" &&
          node.parent?.type !== "ImportSpecifier" &&
          names(node, "hover") &&
          !gated(node)
        ) {
          context.report({ node, messageId: "gate" });
        }
      },
    };
  },
});
