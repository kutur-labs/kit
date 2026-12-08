import type { ESTree } from "@oxlint/plugins";

import { defineRule } from "@oxlint/plugins";

import { effectMemberOf, type Imports, importsOf, resolve } from "./imports.ts";

// Matches common placeholder messages without flagging domain errors such as "todo item not found".
const placeholderMessage =
  /^\s*(?:(?:todo|fixme|xxx|wip|tbd)(?:$|[:!-])|(?:not\s+implemented(?:\s+yet)?|unimplemented)(?:$|[\s:!.,-])|(?:placeholder|stub)(?:\s+implementation)?(?:$|[:!.-]))/i;

const effectFailureMethods: ReadonlySet<string> = new Set(["dieMessage", "fail"]);

const isQuotedString = (raw: string | null | undefined): boolean =>
  raw !== undefined && raw !== null && (raw.startsWith('"') || raw.startsWith("'"));

const staticTextOf = (node: ESTree.Node | undefined): string | undefined => {
  if (node?.type === "Literal" && isQuotedString(node.raw)) return String(node.value);

  if (node?.type === "TemplateLiteral" && node.expressions.length === 0) {
    return node.quasis[0]?.value.cooked ?? undefined;
  }

  return undefined;
};

const errorConstructorNameOf = (callee: ESTree.Expression): string | undefined => {
  if (callee.type === "Identifier") return callee.name;

  if (
    callee.type === "MemberExpression" &&
    !callee.computed &&
    callee.property.type === "Identifier"
  ) {
    return callee.property.name;
  }

  return undefined;
};

const thrownMessageOf = (argument: ESTree.Expression): string | undefined => {
  const direct = staticTextOf(argument);

  if (direct !== undefined) return direct;

  if (argument.type !== "NewExpression" && argument.type !== "CallExpression") return undefined;

  const name = errorConstructorNameOf(argument.callee);

  if (name === undefined || !name.endsWith("Error")) return undefined;

  return staticTextOf(argument.arguments[0]);
};

export const noPlaceholderCode = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow placeholder errors such as `throw new Error('not implemented')` or `TODO`.",
    },
    schema: [],
    messages: {
      placeholder:
        "Placeholder error (`{{message}}`). Finish the implementation before committing, or replace it with a real error describing the unsupported case.",
    },
  },
  createOnce(context) {
    let imports: Imports = new Map();

    const check = (node: ESTree.Node, message: string | undefined) => {
      if (message !== undefined && placeholderMessage.test(message)) {
        context.report({ node, messageId: "placeholder", data: { message: message.trim() } });
      }
    };

    return {
      Program(node) {
        imports = importsOf(node);
      },
      ThrowStatement(node) {
        check(node, thrownMessageOf(node.argument));
      },
      CallExpression(node) {
        const member = effectMemberOf(resolve(node.callee, imports), "Effect");

        if (member !== undefined && effectFailureMethods.has(member)) {
          check(node, staticTextOf(node.arguments[0]));
        }
      },
    };
  },
});
