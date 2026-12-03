import { defineRule } from "@oxlint/plugins";

import { isPath, moduleSources, posixPath, resolveFrom } from "../rules/module-sources.ts";
import { exportedPlace, library, placeOf } from "./modules.ts";

// The library's files as an app can name them: through the package, or by a path, relative or
// absolute, into the directory it is installed or checked out in.
const throughPackage = new RegExp(`^${library}/(?:src|dist)/(.+)$`);

const byPath = /^(.*\/effect-ui-stylex)\/(?:src|dist)\/(.+)$/;

/**
 * The file of the library an import names from `file`, as a path under its `src` or `dist`, or
 * `undefined` for an import of anything else. A module of the library reaches its own files by
 * path, so a path that stays inside the one checkout names none.
 */
export const libraryFile = (filename: string, source: string) => {
  const file = posixPath(filename);
  const [, through] = throughPackage.exec(posixPath(source)) ?? [];

  if (through !== undefined || !isPath(source)) return through;

  const [, root, path] = byPath.exec(resolveFrom(file, source)) ?? [];

  return root === undefined || file.startsWith(`${root}/`) ? undefined : path;
};

/** The module to import in place of a file of the library, if the library exports that file. */
export const exportedAs = (path: string) => {
  const place = placeOf(path);
  const exported = place && exportedPlace(place.name);

  return exported?.layer === place?.layer ? exported?.name : undefined;
};

export const subpath = defineRule({
  meta: {
    type: "problem",
    docs: {
      description: "Import @kutur-kit/effect-ui-stylex by the modules it exports, not by file.",
    },
    schema: [],
    messages: {
      exported:
        "Import {{library}}/{{module}}. {{source}} names a file of the package, and the layout of its `src` and `dist` changes without a version.",
      unexported:
        "{{source}} names a file that {{library}} does not export, which changes without a version. Import one of the package's modules, such as {{library}}/button.",
    },
  },
  createOnce(context) {
    return moduleSources(({ source, node }) => {
      const path = libraryFile(context.filename, source);

      if (path === undefined) return;

      const module = exportedAs(path);

      context.report({
        node,
        messageId: module === undefined ? "unexported" : "exported",
        data: { library, module: module ?? "", source },
      });
    });
  },
});
