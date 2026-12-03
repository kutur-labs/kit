import { defineRule } from "@oxlint/plugins";

import { isPath, moduleSources, posixPath, resolveFrom } from "../rules/module-sources.ts";
import {
  directories,
  exportedPlace,
  type Layer,
  library,
  modules,
  type Place,
  placeOf,
} from "./modules.ts";

// The modules of another layer that a layer imports, with `*` for all of one. A layer also
// imports its own, and a component imports those beside it by name, which `crossing` checks.
const routes: Readonly<Record<Layer, ReadonlyArray<string>>> = {
  mechanism: [],
  design: ["mechanism/style", "mechanism/compiled"],
  component: ["design/looks", "design/tokens.stylex", "design/icons", "mechanism/style"],
  testing: ["mechanism/*"],
};

// What the message says a layer imports, with the reason where the layout does not show it.
const allowed: Readonly<Record<Layer, string>> = {
  mechanism:
    "The mechanism imports src/mechanism alone. It knows no look, and takes what it needs of one as an option, as `audit` takes `hairline`.",
  design:
    "The design imports src/design, and `style.ts` and `compiled.ts` of src/mechanism. A component draws with the design, so the design imports none.",
  component:
    "A component imports `looks.ts`, `tokens.stylex.ts` and `icons.ts` of src/design, `style.ts` of src/mechanism and the named exports of the components beside it.",
  testing:
    "src/testing.ts imports src/mechanism alone. An app's Playwright tests load it in Node, where StyleX has compiled no module of the design or the components.",
};

const reaches = (from: Layer, { layer, name }: Place) =>
  from === layer ||
  routes[from].includes(`${layer}/${name}`) ||
  routes[from].includes(`${layer}/*`);

/** A module's path under `src`, without its extension, for a message. */
const shown = ({ layer, name }: Place) =>
  layer === "testing" ? "src/testing" : `src/${directories[layer]}/${name}`;

/** Where a file is in a package laid out in layers: the package's directory and the path in `src`. */
const inSrc = (file: string) => {
  const [, root, path] = /^(.*)\/src\/(.+)$/.exec(file) ?? [];

  return root === undefined || path === undefined ? undefined : { root, path };
};

type Report = Readonly<{
  messageId: "layer" | "named" | "noLayer" | "outside" | "unexported";
  data: Readonly<Record<string, string>>;
}>;

/**
 * What is wrong with the place of `filename`, or `undefined` for a module of a layer and for a
 * file under no `src`. A component is a module the package exports, so a file of `src/components`
 * that is no export is a helper two components would share out of an app's sight.
 */
const misplaced = (filename: string): Report | undefined => {
  const file = inSrc(posixPath(filename));

  if (file === undefined) return undefined;

  const place = placeOf(file.path);

  if (place === undefined) return { messageId: "noLayer", data: { source: `src/${file.path}` } };

  return place.layer === "component" && !modules.has(place.name)
    ? { messageId: "unexported", data: { target: `src/${file.path}` } }
    : undefined;
};

/**
 * The module an import of `source` in `file` names: one the package exports, by its name, or a
 * file of the importing package's `src`, by a path. `undefined` is another package's module, and a
 * report a path that names no module of a layer.
 */
const targetOf = (file: string, root: string, source: string): Place | Report | undefined => {
  if (source.startsWith(`${library}/`)) {
    return (
      exportedPlace(source.slice(library.length + 1)) ?? { messageId: "noLayer", data: { source } }
    );
  }

  if (!isPath(source)) return undefined;

  const resolved = inSrc(resolveFrom(file, source));

  if (resolved?.root !== root) return { messageId: "outside", data: { source } };

  return placeOf(resolved.path) ?? { messageId: "noLayer", data: { source } };
};

/**
 * What is wrong with an import of `source` in `file`, a module under a `src` laid out in layers,
 * or `undefined` for an import the layers allow and for one of another package. A path names a
 * file of the package or leaves it, whether it starts at the importing file or at the root of the
 * file system. `named` is whether the import binds named exports alone.
 */
export const crossing = (filename: string, source: string, named: boolean): Report | undefined => {
  const file = posixPath(filename);
  const from = inSrc(file);
  const place = from && placeOf(from.path);

  if (from === undefined || place === undefined) return undefined;

  const target = targetOf(file, from.root, source);

  if (target === undefined || "messageId" in target) return target;

  if (target.layer === "component" && place.layer === "component") {
    if (!modules.has(target.name)) return { messageId: "unexported", data: { target: source } };

    return named ? undefined : { messageId: "named", data: { target: shown(target) } };
  }

  return reaches(place.layer, target)
    ? undefined
    : {
        messageId: "layer",
        data: { from: shown(place), target: shown(target), allowed: allowed[place.layer] },
      };
};

export const layers = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Hold the modules of @kutur-kit/effect-ui-stylex to their layers: mechanism, design and components.",
    },
    schema: [],
    messages: {
      layer: "{{from}} cannot import {{target}}. {{allowed}}",
      named:
        'Import the names you use of {{target}}, as `import { Button, type ButtonOptions } from "./button.ts"`. A component takes from another the types, drawn functions, styles and helpers it exports by name: no namespace, default or side-effect import, no re-export and no `import()`.',
      noLayer:
        "{{source}} is in no layer. A module of this package is under src/mechanism, a file of src/design or a file of src/components, and src/testing.ts is the one module beside them.",
      outside:
        "{{source}} is not under this package's src. A module of src imports files of src alone: the package publishes `src` and the `dist` built from it, so a path to anything else resolves in this checkout and not once installed.",
      unexported:
        "{{target}} is no module the package exports. Each file of src/components is a component an app imports, as `@kutur-kit/effect-ui-stylex/button`, and a component takes from another what an app can. Move what two components share into one of them, or export the module in package.json and add it to `modules` in @kutur-kit/oxc.",
    },
  },
  createOnce(context) {
    return {
      Program(program) {
        const report = misplaced(context.filename);

        if (report !== undefined) context.report({ node: program, ...report });
      },
      ...moduleSources(({ source, node, named }) => {
        const report = crossing(context.filename, source, named);

        if (report !== undefined) context.report({ node, ...report });
      }),
    };
  },
});
