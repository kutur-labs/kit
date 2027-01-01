import type { Definition, ESTree, SourceCode } from "@oxlint/plugins";

import { defineRule } from "@oxlint/plugins";

import { variableOf } from "../rules/scope.ts";
import { bare, textOf } from "../strict-css/calls.ts";

const dates = "`Translator.format.date` or a `Param.date` parameter";

// What @kutur-kit/i18n has in place of each constructor.
const constructors: ReadonlyMap<string, string> = new Map([
  ["DateTimeFormat", dates],
  ["NumberFormat", "`Translator.format.number` or a `Param.number` parameter"],
  [
    "PluralRules",
    "`Translator.format.pluralCategory` or `m.plural` over a `Param.integer` parameter",
  ],
  ["RelativeTimeFormat", "`Translator.format.relativeTime` or a `Param.relativeTime` parameter"],
  ["ListFormat", "`Translator.format.list` or a `Param.list` parameter"],
  ["DisplayNames", "`Translator.format.displayName` or a `Param.displayName` parameter"],
  ["Collator", "`Translator.format.collator`"],
]);

const dateMethods: ReadonlySet<string> = new Set(["toLocaleDateString", "toLocaleTimeString"]);

const globalRoots: ReadonlySet<string> = new Set(["globalThis", "window", "self"]);

type Identifier = Parameters<typeof variableOf>[1];

/** The name a member is read by, where the file writes it: `a.name` and `a["name"]`. */
const nameOf = (node: ESTree.MemberExpression): string | undefined => {
  if (node.computed) return textOf(bare(node.property));

  return node.property.type === "Identifier" ? node.property.name : undefined;
};

// A global has no definition in the file. A parameter, an import or a declaration of the same
// name has one and is the program's own value.
const isGlobal = (sourceCode: SourceCode, node: ESTree.Node, name: string): boolean =>
  node.type === "Identifier" &&
  node.name === name &&
  (variableOf(sourceCode, node)?.defs.length ?? 0) === 0;

const isGlobalRoot = (sourceCode: SourceCode, node: ESTree.Node): boolean =>
  node.type === "Identifier" &&
  globalRoots.has(node.name) &&
  (variableOf(sourceCode, node)?.defs.length ?? 0) === 0;

const definitionOf = (sourceCode: SourceCode, identifier: Identifier): Definition | undefined => {
  const definitions = variableOf(sourceCode, identifier)?.defs ?? [];

  return definitions.length === 1 ? definitions[0] : undefined;
};

const constInitOf = (
  definition: Definition,
): Readonly<{ init: ESTree.Node; key?: string }> | undefined => {
  const { name, node } = definition;

  if (
    node.type !== "VariableDeclarator" ||
    node.init === null ||
    node.parent.type !== "VariableDeclaration" ||
    node.parent.kind !== "const"
  ) {
    return undefined;
  }

  if (node.id.type === "Identifier") return { init: node.init };

  if (node.id.type !== "ObjectPattern") return undefined;

  const property = node.id.properties.find(
    (candidate) => candidate.type === "Property" && candidate.value === name,
  );

  if (property?.type !== "Property") return undefined;

  const key = property.computed
    ? textOf(bare(property.key))
    : property.key.type === "Identifier"
      ? property.key.name
      : textOf(property.key);

  return key === undefined ? undefined : { init: node.init, key };
};

const isIntl = (
  sourceCode: SourceCode,
  node: ESTree.Node,
  seen: ReadonlySet<Definition> = new Set(),
): boolean => {
  const inner = bare(node);

  if (isGlobal(sourceCode, inner, "Intl")) return true;

  if (inner.type === "MemberExpression") {
    return nameOf(inner) === "Intl" && isGlobalRoot(sourceCode, bare(inner.object));
  }

  if (inner.type !== "Identifier") return false;

  const definition = definitionOf(sourceCode, inner);

  if (definition === undefined || seen.has(definition)) return false;

  const binding = constInitOf(definition);

  if (binding === undefined) return false;

  const next = new Set([...seen, definition]);

  if (binding.key === undefined) return isIntl(sourceCode, binding.init, next);

  return binding.key === "Intl" && isGlobalRoot(sourceCode, bare(binding.init));
};

const constructorNameOf = (
  sourceCode: SourceCode,
  node: ESTree.Node,
  seen: ReadonlySet<Definition> = new Set(),
): string | undefined => {
  const inner = bare(node);

  if (inner.type === "MemberExpression") {
    const name = nameOf(inner);

    return name !== undefined && constructors.has(name) && isIntl(sourceCode, inner.object, seen)
      ? name
      : undefined;
  }

  if (inner.type !== "Identifier") return undefined;

  const definition = definitionOf(sourceCode, inner);

  if (definition === undefined || seen.has(definition)) return undefined;

  const binding = constInitOf(definition);

  if (binding === undefined) return undefined;

  const next = new Set([...seen, definition]);

  if (binding.key === undefined) return constructorNameOf(sourceCode, binding.init, next);

  return constructors.has(binding.key) && isIntl(sourceCode, binding.init, next)
    ? binding.key
    : undefined;
};

// `textOf` gives a number as text too, and a number is no locale.
const isText = (node: ESTree.Node | null): boolean => {
  if (node === null) return false;

  const inner = bare(node);
  const text = textOf(inner);

  return text !== undefined && (inner.type !== "Literal" || inner.value === text);
};

const isUndefinedValue = (sourceCode: SourceCode, node: ESTree.Node): boolean =>
  isGlobal(sourceCode, node, "undefined") ||
  (node.type === "UnaryExpression" && node.operator === "void");

// `toLocaleString` is also a method of a program's own classes, and its first argument may be
// anything there. No argument, `undefined` or a locale written as text is the built-in's signature.
const takesLocale = (sourceCode: SourceCode, [first]: ReadonlyArray<ESTree.Argument>): boolean => {
  if (first === undefined) return true;

  const inner = bare(first);

  if (isUndefinedValue(sourceCode, inner) || isText(inner)) return true;

  return (
    inner.type === "ArrayExpression" &&
    inner.elements.length > 0 &&
    inner.elements.every((element) => element !== null && isText(element))
  );
};

export const noRawIntl = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow `Intl` formatters, `toLocaleDateString`, `toLocaleTimeString` and `toLocaleString` in place of @kutur-kit/i18n. `toLocaleString` is reported with no argument, `undefined` or a locale written as text, and left alone with any other first argument.",
    },
    schema: [],
    messages: {
      raw: "`{{name}}` does not take its locale from the translator, so its text can differ from the messages around it. Use {{replacement}} of `@kutur-kit/i18n`.",
    },
  },
  createOnce(context) {
    const checkConstructor = (node: ESTree.CallExpression | ESTree.NewExpression) => {
      const callee = bare(node.callee);
      const name = constructorNameOf(context.sourceCode, callee);
      const replacement = name === undefined ? undefined : constructors.get(name);

      if (replacement === undefined) return;

      context.report({
        node: callee,
        messageId: "raw",
        data: { name: `Intl.${name}`, replacement },
      });
    };

    return {
      NewExpression: checkConstructor,
      CallExpression(node) {
        checkConstructor(node);

        const callee = bare(node.callee);

        if (callee.type !== "MemberExpression") return;

        const name = nameOf(callee);

        if (name === undefined) return;

        if (dateMethods.has(name)) {
          context.report({
            node: callee.property,
            messageId: "raw",
            data: { name, replacement: dates },
          });
        } else if (name === "toLocaleString" && takesLocale(context.sourceCode, node.arguments)) {
          context.report({
            node: callee.property,
            messageId: "raw",
            data: {
              name,
              replacement:
                "`Translator.format.number`, `Translator.format.date` or a `Param.*` parameter",
            },
          });
        }
      },
    };
  },
});
