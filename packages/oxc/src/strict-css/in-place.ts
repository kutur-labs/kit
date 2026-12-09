import type { ESTree } from "@oxlint/plugins";

import { defineRule } from "@oxlint/plugins";

import { type Imports, importsOf, resolve } from "../rules/imports.ts";
import { textOf } from "./calls.ts";

// What a sealed element, a look, a recipe and a built node of effect/ui are typed as is read-only,
// and TypeScript lets a read-only value be given where a writable one is taken: `Object.assign`
// takes any target. So each of these writes a value of the package or of effect/ui in place with
// no type error. Oxlint gives a rule of a plugin no types, so the rule cannot ask what a value is,
// and refuses the write on every value: an app draws with values it does not change in place.

// The members of `Object` and `Reflect` that write a value in place or change what it inherits.
// `Object.assign` is refused only where its target is not a literal it makes.
const writers = new Map([
  ["Object", new Set(["assign", "defineProperty", "defineProperties", "setPrototypeOf"])],
  ["Reflect", new Set(["set", "defineProperty", "deleteProperty", "setPrototypeOf", "apply"])],
]);

// The fields of an effect/ui builder that hold what the element is built with and the hooks
// that build it, the seal's among them. A view writes an element with its methods.
const fields: ReadonlySet<string> = new Set(["hooks", "elementAttrs", "elementProps", "owned"]);

// The functions of effect/ui that build a node or copy a builder with fields given as data: a
// node built by hand is drawn as it is, and a copy takes any field.
const builders: ReadonlySet<string> = new Set(["build", "toNode", "withFields"]);

// The names a global object is read under: `globalThis.Reflect` is `Reflect`.
const globals: ReadonlySet<string> = new Set([
  "globalThis",
  "window",
  "self",
  "global",
  "frames",
  "parent",
  "top",
]);

type Identifier = Extract<ESTree.Node, Readonly<{ type: "Identifier" }>>;

// The name a member expression reads, where it is written as a name, a literal or a template
// with nothing computed in it: `globalThis[`Reflect`]` reads `Reflect`.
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

// The name of a constructor's parameter property: `public hooks` defines `hooks` on the value
// the constructor makes, or on the one a base class's constructor returns.
const parameterName = (node: ESTree.TSParameterProperty) => {
  const parameter =
    node.parameter.type === "AssignmentPattern" ? node.parameter.left : node.parameter;

  return parameter.type === "Identifier" ? parameter.name : undefined;
};

// What a write through a computed key may be made to: a record or a list the code made where it
// declared the name. A write to such a value changes nothing a view was given.
const isMade = (init: ESTree.Node | null): boolean =>
  init !== null &&
  (init.type === "ObjectExpression" ||
    init.type === "ArrayExpression" ||
    (init.type === "NewExpression" &&
      init.callee.type === "Identifier" &&
      /^(?:Map|Set|WeakMap|WeakSet|Array)$/.test(init.callee.name)));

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

// A global and the node that reads it: `Object` for `Object`, for `globalThis.Object` and for
// `window.self[`Object`]`. A global object read any other way, under a name of its own or by a
// computed key, is `globalThis` itself: its members are then read where the rule cannot follow.
const globalRead = (identifier: Identifier): readonly [name: string, node: ESTree.Node] => {
  let name = identifier.name;
  let node: ESTree.Node = identifier;

  while (globals.has(name)) {
    const parent: ESTree.Node | null = node.parent;

    if (parent?.type !== "MemberExpression" || parent.object !== node) break;

    const member = memberName(parent);

    if (member === undefined) break;

    name = member;
    node = parent;
  }

  return [name, node];
};

// `fn.call(value)`, `fn.apply(value, …)` and `fn.bind(value)` of a method read off another value.
const borrows = (node: ESTree.CallExpression): boolean => {
  const { callee } = node;

  if (callee.type !== "MemberExpression") return false;

  const name = memberName(callee);

  return (
    (name === "call" || name === "apply" || name === "bind") &&
    callee.object.type === "MemberExpression"
  );
};

export const inPlace = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow writing a value in place by reflection, and the effect/ui functions that build a node by hand: a sealed element, a look and a recipe are typed read-only, and TypeScript lets a read-only value be written through these.",
    },
    schema: [],
    messages: {
      writer:
        "Make a new value instead of {{name}}: TypeScript lets it write a read-only value in place, so a sealed element, a look or a recipe given to it is changed with no type error.",
      alias:
        "Call {{name}}'s members by name, as {{name}}.keys(…): a member read by a computed key or through another name is one this rule cannot tell from a write.",
      delete:
        "Make a new value without the key instead of delete: TypeScript lets it remove a read-only key, such as the hooks that seal a drawn element.",
      clone:
        "Draw the value as it is: a clone of a look or a recipe is an unfrozen copy that a program can write and draw.",
      global:
        "Read the global you need by name, as globalThis.Reflect or Reflect: the global object under another name, or read by a computed key, reaches Object and Reflect where this rule cannot see it.",
      prototype:
        "Call the method on the value: a method borrowed from {{name}}.prototype runs on a value whose type refuses it, such as a read-only list of an element's hooks.",
      proxy:
        "Give the value itself: a proxy answers each read with what it likes, so the props or the record a binding reads once may not be what it draws.",
      accessor:
        "Write a data property: an accessor answers each read with what it likes, so props a recipe reads for two variants can give a row no props give.",
      field:
        "Write the element with its methods: {{name}} is a field effect/ui builds an element from, and one written or read by a view can take the seal off a drawn element.",
      fieldKey:
        "Name a class field with a name or a literal: a field under a computed key may be one effect/ui builds an element from, and the rule cannot read which.",
      reexport:
        "Import View from effect/ui in the module that calls it: a module that hands View or its builders on, or loads them with import(), reaches View.build and View.withFields where this rule cannot see them.",
      view: "Call View's members by name, as View.text(…): the module under another name, or given to a function, reaches View.build and View.withFields where this rule cannot see them.",
      computed:
        "Write to a record or a list this code made, or make a new value: a write through a computed key to a value it was given changes that value in place, and TypeScript does not hold a read-only field to it where the key or the value is generic, as `to[key] = from[key]` takes the hooks off a sealed element.",
      builder:
        "Return the element and let effect/ui build it: a node built or copied by hand with View.{{name}} is drawn as it is, with any class or style.",
      forward:
        "Place the element with the wrap option of Style.on: a forward hook set after Style.on runs before the seal's, and what it returns is what effect/ui draws.",
      borrow:
        "Call the method on the value it belongs to: one called with call, apply or bind on another value runs on a value whose type refuses it, such as a read-only list of an element's hooks.",
    },
  },
  createOnce(context) {
    let imports: Imports = new Map();

    // A write through a computed key, to anything but a name bound once to a record or a list
    // the code made where it declared the name.
    const written = (target: ESTree.MemberExpression) => {
      const { object } = target;

      const variable =
        object.type === "Identifier"
          ? context.sourceCode
              .getScope(object)
              .references.find(({ identifier }) => identifier === object)?.resolved
          : undefined;

      const [definition] = variable?.defs ?? [];
      const declarator = definition?.node;

      if (
        variable?.defs.length !== 1 ||
        declarator?.type !== "VariableDeclarator" ||
        declarator.id.type !== "Identifier" ||
        !isMade(declarator.init) ||
        variable.references.filter((reference) => reference.isWrite()).length > 1
      ) {
        report(target, "computed");
      }
    };

    // `name` fills the message's `{{name}}`, where it has one.
    const report = (node: ESTree.Node, messageId: string, name = "") =>
      context.report({ node, messageId, data: { name } });

    // `Object.assign(…)` and the rest: what a read of `Object` or `Reflect` is used for.
    const writer = (owner: string, node: ESTree.Node) => {
      const parent = node.parent ?? undefined;

      if (parent?.type === "BinaryExpression" && parent.operator === "instanceof") return;

      if (parent?.type !== "MemberExpression" || parent.object !== node) {
        report(node, "alias", owner);

        return;
      }

      const name = memberName(parent);

      if (name === undefined) {
        report(parent, "alias", owner);

        return;
      }

      if (name === "prototype") {
        report(parent, "prototype", owner);

        return;
      }

      if (!writers.get(owner)?.has(name)) return;

      const call = parent.parent ?? undefined;

      if (call?.type !== "CallExpression" || call.callee !== parent) {
        report(parent, "alias", `${owner}.${name}`);

        return;
      }

      const [target] = call.arguments;

      // `Object.assign({}, a, b)` writes the object it makes.
      if (
        name === "assign" &&
        (target?.type === "ObjectExpression" || target?.type === "ArrayExpression")
      ) {
        return;
      }

      report(parent, "writer", `${owner}.${name}`);
    };

    // A global the file reads and does not declare.
    const global = (identifier: Identifier) => {
      const [name, node] = globalRead(identifier);
      const parent = node.parent ?? undefined;

      // `typeof window` and `window === undefined` ask whether there is one, and read nothing.
      if (globals.has(name)) {
        if (
          !(parent?.type === "UnaryExpression" && parent.operator === "typeof") &&
          parent?.type !== "BinaryExpression"
        ) {
          report(node, "global");
        }

        return;
      }

      if (writers.has(name)) {
        writer(name, node);

        return;
      }

      if (name === "structuredClone") {
        report(node, "clone");

        return;
      }

      if (name === "Proxy") {
        report(node, "proxy");

        return;
      }

      // `Array.prototype.push`: a built-in's prototype, read at all.
      if (
        /^[A-Z]/.test(name) &&
        parent?.type === "MemberExpression" &&
        parent.object === node &&
        memberName(parent) === "prototype"
      ) {
        report(parent, "prototype", name);
      }
    };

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

    return {
      Program(program) {
        imports = importsOf(program);
      },
      // A read of the module `View`, or of the namespace of "effect/ui", that is no read of a
      // member by its name.
      Identifier(node) {
        const imported = imports.get(node.name);

        if (!isViewModule(imported)) return;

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
      // `import("effect/ui")`, and an import of a module named by a computed value.
      ImportExpression(node) {
        const source = textOf(node.source);

        if (source === undefined || isEffectUiView(source)) report(node, "reexport");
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
      AssignmentExpression(node) {
        if (node.left.type === "MemberExpression" && node.left.computed) written(node.left);
      },
      UpdateExpression(node) {
        if (node.argument.type === "MemberExpression" && node.argument.computed) {
          written(node.argument);
        }
      },
      "Program:exit"() {
        const scope = context.sourceCode.scopeManager.globalScope;

        // A built-in a configuration declares is a variable of the global scope, with the reads
        // of it as its references; one it does not declare is read through the scope.
        const references = [
          ...(scope?.through ?? []),
          ...(scope?.variables ?? [])
            .filter(({ defs }) => defs.length === 0)
            .flatMap((variable) => variable.references),
        ];

        for (const { identifier } of references) {
          if (identifier.type === "Identifier") global(identifier);
        }
      },
      MemberExpression(node) {
        const name = memberName(node);
        const parent = node.parent ?? undefined;

        // A computed member a pattern or a loop writes: `[to[k]] = [v]`, `for (to[k] of list)`.
        if (
          node.computed &&
          (parent?.type === "ArrayPattern" ||
            parent?.type === "RestElement" ||
            (parent?.type === "AssignmentPattern" && parent.left === node) ||
            (parent?.type === "Property" &&
              parent.value === node &&
              parent.parent.type === "ObjectPattern") ||
            ((parent?.type === "ForInStatement" || parent?.type === "ForOfStatement") &&
              parent.left === node))
        ) {
          written(node);
        }

        if (name === "__proto__") {
          report(node, "prototype", "Object");

          return;
        }

        if (name !== undefined && fields.has(name)) {
          report(node, "field", name);

          return;
        }

        if (isBuilder(node, imports)) report(node, "builder", name);
      },
      // A field's name as a literal or a template: a function generic in its key writes
      // `element[key]` for it.
      Literal(node) {
        const text = String(node.value);

        if (fields.has(text)) report(node, "field", text);
      },
      TemplateLiteral(node) {
        const text = textOf(node);

        if (text !== undefined && fields.has(text)) report(node, "field", text);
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
      CallExpression(node) {
        if (borrows(node)) report(node.callee, "borrow");
        // `element.forward(place)`, and not `history.forward()`: a sealed element's type refuses
        // the hook, and the same element typed as the builder it extends takes one.
        else if (
          node.arguments.length === 1 &&
          node.callee.type === "MemberExpression" &&
          memberName(node.callee) === "forward"
        ) {
          report(node.callee, "forward");
        }
      },
      ImportSpecifier(node) {
        // `import { build } from "effect/ui/View"`: each use is then a plain call of `build`.
        const { parent } = node;

        if (parent.type !== "ImportDeclaration" || parent.source.value !== "effect/ui/View") return;

        const name = node.imported.type === "Identifier" ? node.imported.name : node.imported.value;

        if (builders.has(name)) report(node, "builder", name);
      },
      UnaryExpression(node) {
        if (node.operator === "delete" && node.argument.type === "MemberExpression") {
          report(node, "delete");
        }
      },
      Property(node) {
        const key = keyName(node);

        if (node.kind === "get" || node.kind === "set") report(node, "accessor");
        else if (key === "__proto__" && !node.shorthand) report(node, "prototype", "Object");
        // A record that names a field, written out or in shorthand, is one a function generic
        // in its key copies onto a builder: `copyInto(drawn, { hooks: undefined })`.
        else if (key !== undefined && fields.has(key) && node.key.type === "Identifier") {
          report(node, "field", key);
        }
      },
      // A class with such a field makes records that name it, and so does one whose base class
      // returns another value from its constructor: the field is then defined on that value.
      PropertyDefinition(node) {
        const key = keyName(node);

        if (node.computed && key === undefined) report(node.key, "fieldKey");
        else if (key !== undefined && fields.has(key) && node.key.type === "Identifier") {
          report(node, "field", key);
        }
      },
      AccessorProperty(node) {
        report(node, "accessor");
      },
      TSParameterProperty(node) {
        const name = parameterName(node);

        if (name !== undefined && fields.has(name)) report(node, "field", name);
      },
      MethodDefinition(node) {
        if (node.kind === "get" || node.kind === "set") report(node, "accessor");
      },
    };
  },
});
