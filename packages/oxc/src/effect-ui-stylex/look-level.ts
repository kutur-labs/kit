import type { ESTree } from "@oxlint/plugins";

import { defineRule } from "@oxlint/plugins";

import { exportOf, type Imports, importsOf, keyOf } from "../rules/imports.ts";

const side = "Top|Right|Bottom|Left|InlineStart|InlineEnd|BlockStart|BlockEnd";

// Each family of properties that set one side or one physical axis, with the property a caller
// writes for the level above it. StyleX applies the narrower property over the wider one
// whatever the order of the styles.
const levels: ReadonlyArray<readonly [RegExp, (...groups: ReadonlyArray<string>) => string]> = [
  [
    /^(padding|margin|scrollPadding|scrollMargin)(Inline|Block)(?:Start|End)$/,
    (box = "", axis = "") => `${box}${axis}`,
  ],
  [
    /^(padding|margin|scrollPadding|scrollMargin)(Top|Bottom|Left|Right)$/,
    (box = "", edge = "") => `${box}${edge === "Top" || edge === "Bottom" ? "Block" : "Inline"}`,
  ],
  [/^inset(Inline|Block)(?:Start|End)$/, (axis = "") => `inset${axis}`],
  [/^(top|bottom)$/, () => "insetBlock"],
  [/^(left|right)$/, () => "insetInline"],
  [new RegExp(`^border(?:${side})(Width|Style|Color)$`), (kind = "") => `border${kind}`],
  [
    /^border(?:TopLeft|TopRight|BottomLeft|BottomRight|StartStart|StartEnd|EndStart|EndEnd)Radius$/,
    () => "borderRadius",
  ],
  [/^(overflow|overscrollBehavior)[XY]$/, (property = "") => property],
];

// The property of the level above `property`, or `undefined` for one that sets a whole level.
const levelAbove = (property: string) => {
  for (const [pattern, above] of levels) {
    const match = pattern.exec(property);

    if (match !== null) return above(...match.slice(1));
  }

  return undefined;
};

export const lookLevel = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "In a library of drawn elements, hold a look to the properties its style option can replace.",
    },
    schema: [],
    messages: {
      level:
        "Write this look with {{above}}, or exclude {{above}} from the `style` option of the function that draws the element and say so in a comment that disables this rule for the line. StyleX applies {{property}} over a caller's {{above}} whatever the order of the styles, so the override would lose without a word.",
    },
  },
  createOnce(context) {
    let imports: Imports = new Map();

    const checkStyle = (style: ESTree.Node) => {
      // A dynamic style's properties are in the object its function returns.
      const object = style.type === "ArrowFunctionExpression" ? style.body : style;

      if (object.type !== "ObjectExpression") return;

      for (const property of object.properties) {
        const name = property.type === "Property" ? keyOf(property) : undefined;
        const above = name === undefined ? undefined : levelAbove(name);

        if (property.type === "Property" && name !== undefined && above !== undefined) {
          context.report({
            node: property.key,
            messageId: "level",
            data: { property: name, above },
          });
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
