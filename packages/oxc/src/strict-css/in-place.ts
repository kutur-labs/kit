import type { ESTree } from "@oxlint/plugins";

import { defineRule } from "@oxlint/plugins";

import { type Imports, importsOf, resolve } from "../rules/imports.ts";
import { textOf } from "./calls.ts";

// A view of effect/ui writes an element with its methods, and lets effect/ui build the node.
// The fields an effect/ui builder holds its attributes in, and the functions of `View` that build
// a node or copy a builder with fields given as data, reach a drawn element past its seal. Writing
// them is outside what @kutur-kit/strict-css refuses, as a cast is: this rule reports the forms
// that name them, which no other code has a reason to write. It reads no general JavaScript:
// `Object.assign`, an accessor or a proxy is any program's.

// The fields of an effect/ui builder that hold what the element is built with. `hooks` and
// `owned` are such fields too, and are words an app uses for its own data.
const fields: ReadonlySet<string> = new Set(["elementAttrs", "elementProps"]);

// The functions of effect/ui that build a node or copy a builder with fields given as data: a
// node built by hand is drawn as it is, and a copy takes any field.
const builders: ReadonlySet<string> = new Set(["build", "toNode", "withFields"]);

// The name a member expression reads, where it is written as a name, a literal or a template
// with nothing computed in it.
const memberName = (node: ESTree.MemberExpression): string | undefined => {
  if (!node.computed) return node.property.type === "Identifier" ? node.property.name : undefined;

  return textOf(node.property);
};

// A property's key as written: a name, a literal, or a template with nothing computed in it.
const keyName = (property: Readonly<{ computed: boolean; key: ESTree.PropertyKey }>) =>
  property.computed || property.key.type !== "Identifier"
    ? textOf(property.key)
    : property.key.name;

const isEffectUiView = (source: string) => source === "effect/ui" || source === "effect/ui/View";

// Whether an import is the module `View` of effect/ui itself, whose members build a node, or the
// namespace of "effect/ui" that holds it.
const isViewModule = (imported: Readonly<{ source: string; path: string }> | undefined) =>
  imported !== undefined &&
  ((imported.source === "effect/ui" && (imported.path === "View" || imported.path === "")) ||
    (imported.source === "effect/ui/View" && imported.path === ""));

// The name of a constructor's parameter property: `public elementAttrs` defines the field on the
// value the constructor makes.
const parameterName = (node: ESTree.TSParameterProperty) => {
  const parameter =
    node.parameter.type === "AssignmentPattern" ? node.parameter.left : node.parameter;

  return parameter.type === "Identifier" ? parameter.name : undefined;
};

// Whether a resolved import is one of `builders`: `View.build` from "effect/ui", or `build` from
// "effect/ui/View".
const isBuilder = (node: ESTree.MemberExpression, imports: Imports): boolean => {
  const owner = resolve(node.object, imports);
  const name = memberName(node);

  const imported =
    owner && name !== undefined
      ? { source: owner.source, path: owner.path === "" ? name : `${owner.path}.${name}` }
      : undefined;

  if (imported === undefined || !isEffectUiView(imported.source)) return false;

  const path =
    imported.source === "effect/ui" ? imported.path.replace(/^View\./, "") : imported.path;

  return builders.has(path);
};

export const inPlace = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow the fields an effect/ui builder holds its attributes in and the functions of View that build a node by hand: each reaches an element drawn by @kutur-kit/strict-css past its seal.",
    },
    schema: [],
    messages: {
      field:
        "Write the element with its methods: {{name}} is a field effect/ui builds an element from, and one written or read by a view reaches a drawn element past its seal.",
      builder:
        "Return the element and let effect/ui build it: a node built or copied by hand with View.{{name}} is drawn as it is, with any class or style.",
      view: "Call View's members by name, as View.text(…): the module under another name, or given to a function, reaches View.build and View.withFields where this rule cannot see them.",
      reexport:
        "Import View from effect/ui in the module that calls it: a module that hands View or its builders on, or loads them with import(), reaches View.build and View.withFields where this rule cannot see them.",
    },
  },
  createOnce(context) {
    let imports: Imports = new Map();

    // `name` fills the message's `{{name}}`, where it has one.
    const report = (node: ESTree.Node, messageId: string, name = "") =>
      context.report({ node, messageId, data: { name } });

    // A read of the module `View` that is no read of a member by its name.
    const viewRead = (node: ESTree.Node) => {
      const parent = node.parent ?? undefined;

      if (
        parent === undefined ||
        parent.type.startsWith("TS") ||
        parent.type.startsWith("Import") ||
        (parent.type === "MemberExpression" &&
          (parent.object === node ? memberName(parent) !== undefined : !parent.computed)) ||
        (parent.type === "Property" &&
          parent.key === node &&
          !parent.shorthand &&
          !parent.computed) ||
        // `const { text } = View` reads members by name, and `VariableDeclarator` holds the
        // builders and a rest element.
        (parent.type === "VariableDeclarator" && parent.id.type === "ObjectPattern")
      ) {
        return;
      }

      report(node, "view");
    };

    // A key that names a field: of a record, a class's field or a constructor's parameter.
    const named = (node: ESTree.Node, key: string | undefined) => {
      if (key !== undefined && fields.has(key)) report(node, "field", key);
    };

    return {
      Program(program) {
        imports = importsOf(program);
      },
      // A read of the module `View`, or of the namespace of "effect/ui", that is no read of a
      // member by its name.
      Identifier(node) {
        const imported = imports.get(node.name);

        if (!isViewModule(imported)) return;

        // `export { View } from "effect/ui"` names an export of that module, and no binding of
        // this one: the export itself is reported.
        const exported = node.parent?.type === "ExportSpecifier" ? node.parent.parent : undefined;

        if (exported?.type === "ExportNamedDeclaration" && exported.source !== null) return;

        // `ui["View"]` is a member `resolve` cannot follow to the builders.
        if (
          imported?.path === "" &&
          imported.source === "effect/ui" &&
          node.parent?.type === "MemberExpression" &&
          node.parent.object === node &&
          node.parent.computed
        ) {
          report(node, "view");

          return;
        }

        viewRead(node);
      },
      // `import("effect/ui")`.
      ImportExpression(node) {
        const source = textOf(node.source);

        if (source !== undefined && isEffectUiView(source)) report(node, "reexport");
      },
      // `export * from "effect/ui"` and `export * as Vm from "effect/ui/View"`.
      ExportAllDeclaration(node) {
        if (node.exportKind !== "type" && isEffectUiView(node.source.value)) {
          report(node, "reexport");
        }
      },
      // `export { View as Vu } from "effect/ui"` and `export { build } from "effect/ui/View"`.
      ExportNamedDeclaration(node) {
        const from = node.source?.value;

        if (from === undefined || !isEffectUiView(from) || node.exportKind === "type") return;

        for (const specifier of node.specifiers) {
          const { local } = specifier;
          const name = local.type === "Identifier" ? local.name : String(local.value);

          if (
            specifier.exportKind !== "type" &&
            (from === "effect/ui" ? name === "View" : builders.has(name))
          ) {
            report(specifier, "reexport");
          }
        }
      },
      // `ui.View` read off the namespace of "effect/ui", and not by a member's name.
      "MemberExpression:exit"(node) {
        const imported = resolve(node, imports);

        if (imported?.source === "effect/ui" && imported.path === "View") viewRead(node);
      },
      MemberExpression(node) {
        const name = memberName(node);

        // A computed key written as a literal or a template is read where that is visited.
        if (!node.computed && name !== undefined && fields.has(name)) report(node, "field", name);
        else if (isBuilder(node, imports)) report(node, "builder", name);
      },
      // A field's name as a literal or a template: a function generic in its key writes
      // `element[key]` for it.
      Literal(node) {
        named(node, String(node.value));
      },
      TemplateLiteral(node) {
        named(node, textOf(node));
      },
      // `const { withFields } = View`: each use is then a plain call of the builder.
      VariableDeclarator(node) {
        if (node.id.type !== "ObjectPattern" || node.init === null) return;

        const from = resolve(node.init, imports);

        if (from?.path !== (from?.source === "effect/ui" ? "View" : "")) return;

        if (from === undefined || !isEffectUiView(from.source)) return;

        for (const property of node.id.properties) {
          const name = property.type === "Property" ? keyName(property) : undefined;

          // A rest element holds every builder, and a computed key may name one.
          if (name === undefined || builders.has(name)) report(property, "builder", name);
        }
      },
      // `import { build } from "effect/ui/View"`: each use is then a plain call of `build`.
      ImportSpecifier(node) {
        const { parent } = node;

        if (parent.type !== "ImportDeclaration" || parent.source.value !== "effect/ui/View") return;

        const name = node.imported.type === "Identifier" ? node.imported.name : node.imported.value;

        if (builders.has(name)) report(node, "builder", name);
      },
      // A record or a class that names a field, written out or in shorthand, is one a function
      // generic in its key copies onto a builder.
      Property(node) {
        if (node.key.type === "Identifier") named(node, keyName(node));
      },
      PropertyDefinition(node) {
        if (node.key.type === "Identifier") named(node, keyName(node));
      },
      TSParameterProperty(node) {
        named(node, parameterName(node));
      },
    };
  },
});
