import type { ESTree } from "@oxlint/plugins";

import { defineRule } from "@oxlint/plugins";

import { exportOf, type Imports, importsOf, keyOf } from "../rules/imports.ts";
import { stateAttributes } from "./state-attributes.ts";

const written: ReadonlySet<string> = new Set(stateAttributes);

type Attribute = Readonly<{ name: string; value: string | undefined }>;

// A condition key that selects data attributes: the ones it needs, in `:is(...)`, and the ones
// it excludes, in `:not(...)`.
type StateKey = Readonly<{ needs: ReadonlyArray<Attribute>; excludes: ReadonlyArray<Attribute> }>;

const attributesIn = (selector: string): ReadonlyArray<Attribute> =>
  Array.from(
    selector.matchAll(
      /\[\s*data-([a-z]+(?:-[a-z]+)*)\s*(?:[~|^$*]?=\s*["']?([^\]"']*)["']?\s*)?\]/g,
    ),
    ([, name = "", value]) => ({ name, value }),
  );

// Reads `:is([data-side="top"]):not([data-instant])`. `undefined` for a key with no data
// attribute in it, and for a bare `[data-x]`, which `effect-ui-stylex-condition-key` reports.
const stateKeyOf = (key: string): StateKey | undefined => {
  if (!key.startsWith(":") || !key.includes("[data-")) return undefined;

  const [first = "", ...negated] = key.split(":not(");

  return { needs: attributesIn(first), excludes: attributesIn(negated.join(" ")) };
};

// Whether no element matches both keys: one excludes an attribute the other needs, or both need
// one attribute at different values.
const exclusive = (a: StateKey, b: StateKey) =>
  a.needs.some(({ name, value }) =>
    b.needs.some(
      (other) =>
        other.name === name &&
        value !== undefined &&
        other.value !== undefined &&
        other.value !== value,
    ),
  ) ||
  a.needs.some(({ name }) => b.excludes.some((other) => other.name === name)) ||
  b.needs.some(({ name }) => a.excludes.some((other) => other.name === name));

export const stateKey = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Hold a StyleX key on a data attribute to one @effect/ui-kit writes, with a plain value, exclusive of the property's other such keys.",
    },
    schema: [],
    messages: {
      unknown:
        "@effect/ui-kit writes no data-{{name}}, so '{{key}}' matches none of its parts. Pass state as a value, as stylex.attrs(styles.base, isOpen && styles.open), from what the view gets. A key on an attribute is for one that @effect/ui-kit writes and hands the view no value for.",
      nested:
        "Give '{{key}}' a plain value. StyleX's valid-styles rule takes no conditions under a key on an attribute. Put the other condition around it, as { '@media (…)': { default: …, '{{key}}': … } }.",
      overlap:
        "'{{key}}' and '{{other}}' can match one element, and StyleX ranks keys on attributes of one property equally, so the stylesheet's order picks between them. Exclude one from the other, as '{{key}}:not([data-{{name}}])'.",
    },
  },
  createOnce(context) {
    let imports: Imports = new Map();

    // The conditions of one property, or of one condition under it.
    const checkConditions = (conditions: ESTree.ObjectExpression) => {
      const keys = conditions.properties.flatMap((property) => {
        const key = property.type === "Property" ? keyOf(property) : undefined;
        const state = key === undefined ? undefined : stateKeyOf(key);

        return property.type !== "Property" || key === undefined || state === undefined
          ? []
          : [{ key, state, property }];
      });

      for (const [index, { key, state, property }] of keys.entries()) {
        const unknown = [...state.needs, ...state.excludes].find(({ name }) => !written.has(name));

        if (unknown !== undefined) {
          context.report({
            node: property.key,
            messageId: "unknown",
            data: { key, name: unknown.name },
          });
        }

        if (property.value.type === "ObjectExpression") {
          context.report({ node: property.key, messageId: "nested", data: { key } });
        }

        const other = keys.slice(index + 1).find((later) => !exclusive(state, later.state));
        const [needed] = other?.state.needs ?? [];

        if (other !== undefined) {
          context.report({
            node: other.property.key,
            messageId: "overlap",
            data: { key: other.key, other: key, name: state.needs[0]?.name ?? needed?.name ?? "" },
          });
        }
      }

      for (const property of conditions.properties) {
        if (property.type === "Property" && property.value.type === "ObjectExpression") {
          checkConditions(property.value);
        }
      }
    };

    const checkStyle = (style: ESTree.Node) => {
      // A dynamic style's conditions are in the object its function returns.
      const object = style.type === "ArrowFunctionExpression" ? style.body : style;

      if (object.type !== "ObjectExpression") return;

      for (const property of object.properties) {
        if (property.type === "Property" && property.value.type === "ObjectExpression") {
          checkConditions(property.value);
        }
      }
    };

    return {
      Program(program) {
        imports = importsOf(program);
      },
      CallExpression(node) {
        const [styles] = node.arguments;

        if (
          exportOf(node.callee, imports, "@stylexjs/stylex") !== "create" ||
          styles?.type !== "ObjectExpression"
        ) {
          return;
        }

        for (const entry of styles.properties) {
          if (entry.type === "Property") checkStyle(entry.value);
        }
      },
    };
  },
});
