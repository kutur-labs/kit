import { defineRule, type ESTree } from "@oxlint/plugins";

import { type Imports, resolve, valueImportsOf } from "./imports.ts";

const boundaryFile = /\.(?:glue|boundary)\.[cm]?tsx?$/;
const directive = /^(?:oxlint-|eslint-|@ts-|@effect-diagnostics)/;
const effectOrKit = /^(?:effect(?:\/|$)|@(?:effect|kutur-kit)\/)/;

const isReasonComment = (comment: ESTree.Comment): boolean => {
  const text = comment.value.replace(/^\*/, "").trim();

  return !directive.test(text) && text.split(/\s+/).filter(Boolean).length >= 3;
};

const isServiceCall = (callee: ESTree.Node, imports: Imports): boolean => {
  const resolved = resolve(callee, imports);

  if (resolved === undefined || !effectOrKit.test(resolved.source)) return false;

  const leaf = resolved.path.split(".").at(-1) ?? "";

  return leaf === "Reference" || leaf.endsWith("Service");
};

export const boundaryFileShape = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Require `*.glue.ts` and `*.boundary.ts` files to start with a rationale comment and define no services.",
    },
    schema: [],
    messages: {
      reason:
        "Start this boundary file with a comment naming the host library or contract that requires it, such as `// Vitest invokes global setup with Promises.`.",
      service:
        "Define services outside boundary files and import them here to construct their Layer.",
    },
  },
  createOnce(context) {
    let imports: Imports = new Map();
    let active = false;

    const hasLeadingReason = (program: ESTree.Program): boolean => {
      const [first] = context.sourceCode.getAllComments();

      if (first === undefined) return false;

      const expectedLine =
        program.range[0] === 0 && context.sourceCode.text.startsWith("#!") ? 2 : 1;

      return first.loc.start.line === expectedLine && isReasonComment(first);
    };

    return {
      Program(program) {
        active = boundaryFile.test(context.filename);

        if (!active) return;

        imports = valueImportsOf(program);

        if (!hasLeadingReason(program)) {
          context.report({ node: program.body[0] ?? program, messageId: "reason" });
        }
      },
      CallExpression({ callee }) {
        if (active && isServiceCall(callee, imports)) {
          context.report({ node: callee, messageId: "service" });
        }
      },
    };
  },
});
