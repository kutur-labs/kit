// The table `kit/effect-ui-raw-part` reads, held to the source of @kutur-kit/ui: a part
// the package has a drawn function for is one the rule names, and no other.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

// Read by its path: the preset exports the rule and not its table.
import {
  boundBy,
  drawnAs,
  drawnFunction,
  drawnParts,
} from "../../../packages/oxc/src/effect-ui/components.ts";

// Read as text: a view module imports style modules, which run only where styles are built.
const src = dirname(fileURLToPath(import.meta.resolve("@kutur-kit/ui/button")));

const modules = readdirSync(src)
  .filter((file) => file.endsWith(".ts") && !file.endsWith(".css.ts"))
  .map((file) => ({ file, source: readFileSync(join(src, file), "utf8") }));

// The parts a parameter list picks of the component's parts object: `Pick<DialogParts, "popup"
// | "transitionStatus">`. TypeScript holds each name to a member of the parts.
const picked = (text: string) =>
  Array.from(text.matchAll(/Pick<[^,]+,((?:\s*\|?\s*"\w+")+),?\s*>/g), ([, keys = ""]) =>
    Array.from(keys.matchAll(/"(\w+)"/g), ([, key = ""]) => key),
  ).flat();

// The text of each export named `prefix` and a suffix, up to the export after it.
const exportsOf = (source: string, prefix: string) =>
  Array.from(source.matchAll(new RegExp(`^export const ${prefix}([A-Z]\\w*) =`, "gm")), (match) => {
    const next = source.indexOf("\nexport ", match.index + 1);

    return {
      suffix: match[1] ?? "",
      body: source.slice(match.index, next === -1 ? undefined : next),
    };
  });

const lower = (name: string) => `${name.slice(0, 1).toLowerCase()}${name.slice(1)}`;

// For each component a module exports from effect/ui/kit, the parts the module draws: those a
// function named after the component and the part picks of the parts object, as `DialogPopup`
// picks `popup`, or, for a component one function draws, the functions that one returns.
const derived = Object.fromEntries(
  modules.flatMap(({ source }) => {
    const components = Array.from(
      source.matchAll(/^export \{ ([\w, ]+) \} from "effect\/ui\/kit\/\w+";$/gm),
      ([, names = ""]) => names.split(", "),
    ).flat();

    return components.flatMap((component) => {
      const bound = boundBy.get(component);

      const parts =
        bound === undefined
          ? exportsOf(source, drawnAs.get(component) ?? component).flatMap(({ suffix, body }) =>
              picked(body).includes(lower(suffix)) ? [lower(suffix)] : [],
            )
          : exportsOf(source, component).flatMap(({ suffix, body }) =>
              `${component}${suffix}` === bound
                ? picked(body).filter((part) => new RegExp(`^    ${part}: \\(`, "m").test(body))
                : [],
            );

      return parts.length === 0 ? [] : [[component, [...new Set(parts)].sort()] as const];
    });
  }),
);

await test("effect-ui-raw-part knows every part the library has a drawn function for", () => {
  assert.ok(modules.length > 0, `No module found in ${src}.`);

  assert.deepEqual(
    Object.fromEntries(Array.from(drawnParts, ([name, parts]) => [name, [...parts]])),
    derived,
    `Replace drawnParts in packages/oxc/src/effect-ui/components.ts with:\n${JSON.stringify(derived, null, 2)}`,
  );
});

await test("each drawn function the rule names is in the module named after its component", () => {
  for (const [component, parts] of drawnParts) {
    // The module the rule's message names: the one an app imports the component from, which
    // re-exports it. A second component of an upstream module, such as AccordionItem, is in the
    // first one's.
    const reexports = new RegExp(
      `^export \\{ (?:[\\w, ]+, )?${component}(?:, [\\w, ]+)? \\} from "effect/ui/kit/\\w+";$`,
      "m",
    );

    const { file = `${component}.ts`, source = "" } =
      modules.find((module) => reexports.test(module.source)) ?? {};

    const bound = boundBy.get(component);

    for (const part of parts) {
      const drawn = bound ?? drawnFunction(component, part);

      assert.match(
        source,
        new RegExp(`^export const ${drawn} =`, "m"),
        `${basename(file)} exports no ${drawn}`,
      );
    }
  }
});
