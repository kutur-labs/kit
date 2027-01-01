import type { Definition, ESTree, SourceCode } from "@oxlint/plugins";

import { defineRule } from "@oxlint/plugins";

import { type Imported, type Imports, importsOf, keyOf } from "../rules/imports.ts";
import { variableOf } from "../rules/scope.ts";
import { bare, textOf } from "../strict-css/calls.ts";

const catalogModule = "@kutur-kit/i18n/Catalog";

// The constructors whose functions write a message. A function given to `localizedModule` loads a
// module, and what it returns is the program's own data.
const messageConstructors: ReadonlySet<string> = new Set([
  "assembleCatalog",
  "catalog",
  "defineCatalog",
  "localeTranslations",
  "message",
]);

const moduleConstructor = "localizedModule";

type Identifier = Parameters<typeof variableOf>[1];

interface RuleOptions {
  readonly services?: ReadonlyArray<string>;
}

/** The name inside the Catalog module, `""` for the module itself and for a service made by it. */
const memberOf = (imported: Imported | undefined): string | undefined => {
  if (imported?.source === catalogModule) return imported.path;

  // The package's entry holds the module as `Catalog`.
  return imported?.source === "@kutur-kit/i18n"
    ? imported.path.replace(/^Catalog(?:\.|$)/, "")
    : undefined;
};

const member = (from: Imported | undefined, name: string): Imported | undefined =>
  from && { source: from.source, path: from.path === "" ? name : `${from.path}.${name}` };

const propertyNameOf = (node: ESTree.MemberExpression): string | undefined => {
  if (node.computed) return textOf(bare(node.property));

  return node.property.type === "Identifier" ? node.property.name : undefined;
};

/**
 * The expression a definition gives its name, with the property a pattern takes from it: `AppI18n`
 * and `catalog` for `const { catalog: make } = AppI18n`. A name that can be assigned again has
 * none.
 */
const valueOf = ({
  name,
  node,
}: Definition): Readonly<{ from: ESTree.Node; key?: string }> | undefined => {
  if (node.type === "ClassDeclaration" || node.type === "ClassExpression") return { from: node };

  if (
    node.type !== "VariableDeclarator" ||
    node.init === null ||
    node.parent.type !== "VariableDeclaration" ||
    node.parent.kind !== "const"
  ) {
    return undefined;
  }

  if (node.id.type === "Identifier") return { from: node.init };

  if (node.id.type !== "ObjectPattern") return undefined;

  const property = node.id.properties.find(
    (candidate) => candidate.type === "Property" && candidate.value === name,
  );

  const key = property?.type === "Property" ? keyOf(property) : undefined;

  return key === undefined ? undefined : { from: node.init, key };
};

/** The one definition of the name an identifier reads, or `undefined` where there are none or several. */
const definitionOf = (sourceCode: SourceCode, identifier: Identifier): Definition | undefined => {
  const definitions = variableOf(sourceCode, identifier)?.defs ?? [];

  return definitions.length === 1 ? definitions[0] : undefined;
};

const isConfiguredService = (
  imported: Imported | undefined,
  localName: string,
  services: ReadonlySet<string>,
): boolean => {
  if (imported === undefined || services.size === 0) return false;

  if (imported.path === "default" || imported.path === "") return services.has(localName);

  const head = imported.path.split(".")[0];

  return services.has(imported.path) || (head !== undefined && services.has(head));
};

/**
 * What an expression is of @kutur-kit/i18n, by the binding each name refers to where it is read.
 * It follows imports, configured imported service names, constants and classes that extend a service.
 */
const resolve = (
  node: ESTree.Node,
  sourceCode: SourceCode,
  imports: Imports,
  services: ReadonlySet<string>,
  // `const a = b, b = a` names nothing.
  seen: ReadonlySet<Definition> = new Set(),
): Imported | undefined => {
  const inner = bare(node);

  if (inner.type === "Identifier") return resolveName(inner, sourceCode, imports, services, seen);

  if (inner.type === "MemberExpression") {
    const prop = propertyNameOf(inner);

    return prop === undefined
      ? undefined
      : member(resolve(inner.object, sourceCode, imports, services, seen), prop);
  }

  if (inner.type === "ClassDeclaration" || inner.type === "ClassExpression") {
    return inner.superClass === null
      ? undefined
      : resolve(inner.superClass, sourceCode, imports, services, seen);
  }

  if (inner.type !== "CallExpression") return undefined;

  const callee = resolve(inner.callee, sourceCode, imports, services, seen);
  const calleeMember = memberOf(callee);

  if (calleeMember === "Service") return { source: catalogModule, path: "Service()" };

  if (calleeMember === "Service()") return { source: catalogModule, path: "" };

  return undefined;
};

const resolveName = (
  identifier: Identifier,
  sourceCode: SourceCode,
  imports: Imports,
  services: ReadonlySet<string>,
  seen: ReadonlySet<Definition>,
): Imported | undefined => {
  const definition = definitionOf(sourceCode, identifier);

  if (definition === undefined || seen.has(definition)) return undefined;

  if (definition.type === "ImportBinding") {
    const imported = imports.get(identifier.name);

    return isConfiguredService(imported, identifier.name, services)
      ? { source: catalogModule, path: "" }
      : imported;
  }

  const value = valueOf(definition);

  if (value === undefined) return undefined;

  const from = resolve(value.from, sourceCode, imports, services, new Set([...seen, definition]));

  return value.key === undefined ? from : member(from, value.key);
};

/**
 * The call a value is written in an argument of, through objects, lists and assertions. What any
 * other expression does with the value is not followed.
 */
const callGiven = (node: ESTree.Node): ESTree.CallExpression | undefined => {
  const { parent } = node;

  if (parent?.type === "CallExpression") return parent.callee === node ? undefined : parent;

  // The object that holds the property.
  if (parent?.type === "Property") {
    return parent.value === node ? callGiven(parent.parent) : undefined;
  }

  // `bare` takes off what stands around a value and leaves it the same value.
  return parent?.type === "ArrayExpression" || (parent && bare(parent) !== parent)
    ? callGiven(parent)
    : undefined;
};

/** The name a member chain starts from, as `m` in `m.plural`. */
const rootOf = (node: ESTree.Node): ESTree.Node =>
  node.type === "MemberExpression" ? rootOf(node.object) : node;

export const noDynamicCatalogSpread = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow spreads and computed keys in what a catalog or message of @kutur-kit/i18n is made from, so each message, locale and plural category is written in the file.",
    },
    schema: [
      {
        type: "object",
        properties: {
          services: { type: "array", items: { type: "string" } },
        },
        additionalProperties: false,
      },
    ],
    defaultOptions: [{ services: [] }],
    messages: {
      spread:
        "Write out the keys of `{{value}}` in place of the spread. Of a key that is also in the spread the later one is used, and TypeScript does not report one written after it.",
      computed:
        "Write the key `[{{value}}]` as a literal. TypeScript can read a computed key as any string, so a missing or misspelled message, locale or plural category is not reported.",
    },
  },
  createOnce(context) {
    let imports: Imports = new Map();
    let services: ReadonlySet<string> = new Set();

    const isMessageCall = (call: ESTree.CallExpression): boolean =>
      messageConstructors.has(
        memberOf(resolve(call.callee, context.sourceCode, imports, services)) ?? "",
      ) || isBuilderCall(call);

    // `m.plural(...)` in `({ m }) => m.plural(...)`, where the function is given to a constructor.
    const isBuilderCall = (call: ESTree.CallExpression): boolean => {
      const root = rootOf(call.callee);

      if (root.type !== "Identifier") return false;

      const definition = definitionOf(context.sourceCode, root);

      if (definition?.type !== "Parameter") return false;

      const given = callGiven(definition.node);

      return given !== undefined && isMessageCall(given);
    };

    const isMatchCall = (call: ESTree.CallExpression): boolean => {
      const callee = bare(call.callee);

      return (
        callee.type === "MemberExpression" &&
        propertyNameOf(callee) === "match" &&
        isBuilderCall(call)
      );
    };

    const isGivenToConstructor = (object: ESTree.Node): boolean => {
      const call = callGiven(object);

      return (
        call !== undefined &&
        (isMessageCall(call) ||
          memberOf(resolve(call.callee, context.sourceCode, imports, services)) ===
            moduleConstructor)
      );
    };

    return {
      Program(program) {
        imports = importsOf(program);

        // SAFETY: Oxlint validates options against meta.schema and merges over meta.defaultOptions.
        const rawOptions = context.options[0] as RuleOptions;
        services = new Set(rawOptions.services ?? []);
      },
      ObjectExpression(node) {
        const dynamic = node.properties.filter(
          (property) =>
            property.type === "SpreadElement" ||
            (property.computed && textOf(bare(property.key)) === undefined),
        );

        if (dynamic.length === 0 || !isGivenToConstructor(node)) return;

        for (const property of dynamic) {
          const [reported, value, messageId] =
            property.type === "SpreadElement"
              ? ([property, property.argument, "spread"] as const)
              : ([property.key, property.key, "computed"] as const);

          context.report({
            node: reported,
            messageId,
            data: { value: context.sourceCode.getText(value) },
          });
        }
      },
      ArrayExpression(node) {
        const spreads = node.elements.filter(
          (element): element is ESTree.SpreadElement => element?.type === "SpreadElement",
        );

        if (spreads.length === 0) return;

        const call = callGiven(node);

        if (call === undefined || !isMatchCall(call)) return;

        for (const spread of spreads) {
          context.report({
            node: spread,
            messageId: "spread",
            data: { value: context.sourceCode.getText(spread.argument) },
          });
        }
      },
    };
  },
});
