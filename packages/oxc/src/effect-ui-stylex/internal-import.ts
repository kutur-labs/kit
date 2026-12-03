import { defineRule } from "@oxlint/plugins";

import { moduleSources, posixPath } from "../rules/module-sources.ts";

// A module under an `internal` directory of effect/ui, at any depth: effect/ui/internal,
// effect/ui/html/internal and effect/ui/kit/internal today.
const internal = /^effect\/ui\/(?:[^/]+\/)*internal(?:\/|$)/;

// A file of the effect package's build or source, named through the package or by a path into
// node_modules.
const file = /(?:^|\/)effect\/(?:dist|src)\/ui(?:\/|$)/;

export const internalImport = defineRule({
  meta: {
    type: "problem",
    docs: { description: "Import effect/ui by the modules its package exports." },
    schema: [],
    messages: {
      internal:
        "Import the module of effect/ui that exports this, such as effect/ui/kit/Dialog or effect/ui/html/Html. effect exports nothing under an `internal` directory, so {{source}} is no part of its API and changes without a version.",
      file: "Import effect/ui by a module its package exports, such as effect/ui/kit/Dialog. {{source}} names a file of the package, which another build of effect lays out differently.",
    },
  },
  createOnce(context) {
    return moduleSources(({ source, node }) => {
      const path = posixPath(source);

      if (internal.test(path)) context.report({ node, messageId: "internal", data: { source } });
      else if (file.test(path)) context.report({ node, messageId: "file", data: { source } });
    });
  },
});
