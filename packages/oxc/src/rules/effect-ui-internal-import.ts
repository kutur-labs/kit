import { defineRule } from "@oxlint/plugins";

import { moduleSources, posixPath } from "./module-sources.ts";

// A module under an `internal` directory of effect/ui, at any depth: effect/ui/internal,
// effect/ui/html/internal and effect/ui/kit/internal today.
const internal = /^effect\/ui\/(?:[^/]+\/)*internal(?:\/|$)/;

// A file of the effect package's build or source, named through the package or by a path into
// node_modules.
const file = /(?:^|\/)effect\/(?:dist|src)\/ui(?:\/|$)/;

// A file of @kutur-kit/effect-ui, named by a path into its directory: through node_modules, or
// in a workspace that holds the package beside the app. Its `exports` name every module an app
// imports, and a path past them reads a file the package may move.
const library = /(?:^|\/)(?:@kutur-kit\/)?effect-ui\/(?:dist|src)(?:\/|$)/;

export const internalImport = defineRule({
  meta: {
    type: "problem",
    docs: { description: "Import effect/ui by the modules its package exports." },
    schema: [],
    messages: {
      internal:
        "Import the module of effect/ui that exports this, such as effect/ui/kit/Dialog or effect/ui/html/Html. effect exports nothing under an `internal` directory, so {{source}} is no part of its API and changes without a version.",
      file: "Import effect/ui by a module its package exports, such as effect/ui/kit/Dialog. {{source}} names a file of the package, which another build of effect lays out differently.",
      library:
        "Import @kutur-kit/effect-ui by a module its package exports, such as @kutur-kit/effect-ui/button or @kutur-kit/effect-ui/button.css. {{source}} names a file of the package, which its exports do not hold and a release may move.",
    },
  },
  createOnce(context) {
    return moduleSources(({ source, node }) => {
      const path = posixPath(source);

      if (internal.test(path)) context.report({ node, messageId: "internal", data: { source } });
      else if (file.test(path)) context.report({ node, messageId: "file", data: { source } });
      // By a path, relative or whole: under the package's name such a file is no module, which
      // the compiler says.
      else if (library.test(path) && /^(?:\.\.?\/|\/)/.test(path)) {
        context.report({ node, messageId: "library", data: { source } });
      }
    });
  },
});
