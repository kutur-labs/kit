import type { ESTree } from "@oxlint/plugins";

import { type Imports, resolve } from "../rules/imports.ts";

// The modules of @kutur-kit/strict-css that make styles. A style module imports each as a
// namespace, `import * as Look from "@kutur-kit/strict-css/Look"`, or names an export of one.
const authoring = /^@kutur-kit\/strict-css\/(?:Cond|Css|Look|Part|Recipe|Token)$/;

/** Whether a call is of a constructor of @kutur-kit/strict-css, such as `Look.make(...)`. */
export const isAuthoringCall = (node: ESTree.CallExpression, imports: Imports): boolean =>
  authoring.test(resolve(node.callee, imports)?.source ?? "");

/**
 * Every object literal written in the arguments of a call, at any depth of objects and lists.
 * A call inside is not entered: one of this package is visited by itself, and what any other
 * function is given is that function's.
 */
export const objectsIn = (
  nodes: ReadonlyArray<ESTree.Node | null>,
): ReadonlyArray<ESTree.ObjectExpression> =>
  nodes.flatMap((node): ReadonlyArray<ESTree.ObjectExpression> => {
    if (node === null) return [];

    if (node.type === "ArrayExpression") return objectsIn(node.elements);

    // `{ ... } as const` and `{ ... } satisfies T` are the literal still.
    if (node.type === "TSAsExpression" || node.type === "TSSatisfiesExpression") {
      return objectsIn([node.expression]);
    }

    if (node.type !== "ObjectExpression") return [];

    return [
      node,
      ...objectsIn(
        node.properties.flatMap((property) =>
          property.type === "Property" ? [property.value] : [],
        ),
      ),
    ];
  });
