import type { ESTree } from "@oxlint/plugins";

import { type Imported, type Imports, resolve } from "../rules/imports.ts";

// The modules of @kutur-kit/strict-css that make styles. A style module imports each as a
// namespace, `import * as Look from "@kutur-kit/strict-css/Look"`, or names an export of one.
const authoring = /^@kutur-kit\/strict-css\/(?:Cond|Css|Look|Part|Recipe|Token)$/;

/** Whether a call is of a constructor of @kutur-kit/strict-css, such as `Look.make(...)`. */
export const isAuthoringCall = (node: ESTree.CallExpression, imports: Imports): boolean =>
  authoring.test(resolve(node.callee, imports)?.source ?? "");

// What an initializer is once `as const`, `satisfies T` and parentheses are taken off.
const bare = (node: ESTree.Expression): ESTree.Expression =>
  node.type === "TSAsExpression" ||
  node.type === "TSSatisfiesExpression" ||
  node.type === "TSNonNullExpression" ||
  node.type === "ParenthesizedExpression"
    ? bare(node.expression)
    : node;

/**
 * The names a declaration binds to something of an authoring module, with what each is:
 * `const make = Recipe.make` and `const { make: recipe } = Recipe`. A call of such a name is a
 * call of the constructor, which a rule that reads the callee's own text would not meet.
 */
export const aliasesIn = (
  node: ESTree.VariableDeclarator,
  imports: Imports,
): ReadonlyArray<readonly [string, Imported]> => {
  if (node.init === null) return [];

  const from = resolve(bare(node.init), imports);

  if (from === undefined || !authoring.test(from.source)) return [];

  if (node.id.type === "Identifier") return [[node.id.name, from]];

  if (node.id.type !== "ObjectPattern") return [];

  return node.id.properties.flatMap((property): ReadonlyArray<readonly [string, Imported]> => {
    if (
      property.type !== "Property" ||
      property.computed ||
      property.key.type !== "Identifier" ||
      property.value.type !== "Identifier"
    ) {
      return [];
    }

    const path = from.path === "" ? property.key.name : `${from.path}.${property.key.name}`;

    return [[property.value.name, { source: from.source, path }]];
  });
};

/**
 * The text of a literal or of a template with nothing computed in it, or `undefined`. A literal
 * that is no text is given as text: a rule that asks whether it is a condition is told no.
 */
export const textOf = (node: ESTree.Node): string | undefined => {
  if (node.type === "Literal") return String(node.value);

  return node.type === "TemplateLiteral" && node.expressions.length === 0
    ? node.quasis.map((quasi) => quasi.value.cooked ?? "").join("")
    : undefined;
};

/** The text a declaration binds a name to, for `const hover = ":hover"`, or `undefined`. */
export const textIn = (node: ESTree.VariableDeclarator): readonly [string, string] | undefined => {
  if (node.init === null || node.id.type !== "Identifier") return undefined;

  const text = textOf(bare(node.init));

  return text === undefined ? undefined : [node.id.name, text];
};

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
