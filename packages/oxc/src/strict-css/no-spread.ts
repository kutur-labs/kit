import { defineRule } from "@oxlint/plugins";

import { type Imported, importsOf } from "../rules/imports.ts";
import { aliasesIn, isAuthoringCall, objectsIn } from "./calls.ts";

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
    let imports = new Map<string, Imported>();

    return {
      Program(program) {
        imports = new Map(importsOf(program));
      },
      // A constructor under another name is the constructor: `const make = Look.make`.
      VariableDeclarator(node) {
        for (const [name, imported] of aliasesIn(node, imports)) imports.set(name, imported);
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
