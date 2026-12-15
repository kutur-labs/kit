// A compiled library's manifest: which of its style modules `strict-css build` compiled.
//
// The command leaves two files for each style module. `button.css.js` is the compiled module:
// its exports as text, with hashed names, for an app with no plugin, which links the library's
// `strict.css`. `button.css.src.js` is the module as it was authored. An app's plugin runs that
// one, in its own pass, with its own copy of this package: the library's looks are then named,
// checked and written with the app's, and its tokens and helpers are there for the app's style
// modules to read. Nothing of a library is taken on trust from data: the manifest names files,
// and holds no class, no rule and no contract.

import * as Effect from "effect/Effect";
import * as Predicate from "effect/Predicate";

import { ManifestInvalid } from "./errors.ts";

/** A style module by its file name. */
export const styleModule = /\.css\.[cm]?[jt]s$/;

/** The manifest's and the stylesheet's names in a library's directory. */
export const manifestName = "strict-css.json";

export const sheetName = "strict.css";

export interface Manifest {
  readonly version: 2;
  /** The compiled style modules, as paths from the manifest's directory. */
  readonly modules: ReadonlyArray<string>;
}

/** Where `strict-css build` keeps a style module as it was authored. */
export const sourceOf = (file: string): string => file.replace(/\.css\.(m?js)$/, ".css.src.$1");

export const encodeManifest = (modules: ReadonlyArray<string>): string =>
  `${JSON.stringify({ version: 2, modules: [...modules].sort() } satisfies Manifest, null, 2)}\n`;

// A module's path from the manifest's directory: it names a file inside it.
const isInside = (module: unknown): module is string =>
  Predicate.isString(module) && !module.startsWith("/") && !module.split("/").includes("..");

export const decodeManifest = (
  file: string,
  text: string,
): Effect.Effect<Manifest, ManifestInvalid> =>
  Effect.suspend(() => {
    const refuse = (issue: string) => Effect.fail(new ManifestInvalid({ file, issue }));

    let parsed: unknown;

    try {
      parsed = JSON.parse(text);
    } catch {
      return refuse("it is not JSON");
    }

    if (!Predicate.hasProperty(parsed, "version") || parsed.version !== 2) {
      return refuse("it is of another version of this package");
    }

    if (
      !Predicate.hasProperty(parsed, "modules") ||
      !Array.isArray(parsed.modules) ||
      !parsed.modules.every(isInside)
    ) {
      return refuse("its modules are not a list of paths inside the library");
    }

    return Effect.succeed({ version: 2, modules: parsed.modules });
  });
