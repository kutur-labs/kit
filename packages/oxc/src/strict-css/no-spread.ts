import { defineRule } from "@oxlint/plugins";

import { type Imports, importsOf } from "../rules/imports.ts";
import { isAuthoringCall, objectsIn } from "./calls.ts";

export const noSpread = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow a spread in what a constructor of @kutur-kit/strict-css is given: of two keys the later one wins, by position.",
    },
    schema: [],
    messages: {
      spread:
        "Write the fields, or join looks with Look.merge and replace keys with Look.replace. Of a key that is also in this spread the later one is drawn: TypeScript reports the key written before a spread and not the one written after, and the build sees one record.",
    },
  },
  createOnce(context) {
    let imports: Imports = new Map();

    return {
      Program(program) {
        imports = importsOf(program);
      },
      CallExpression(node) {
        if (!isAuthoringCall(node, imports)) return;

        for (const object of objectsIn(node.arguments)) {
          for (const property of object.properties) {
            if (property.type === "SpreadElement") {
              context.report({ node: property, messageId: "spread" });
            }
          }
        }
      },
    };
  },
});
