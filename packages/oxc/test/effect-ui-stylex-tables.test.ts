import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { drawnAs, drawnFunction, drawnParts } from "../src/effect-ui-stylex/components.ts";
import { stateAttributes } from "../src/effect-ui-stylex/state-attributes.ts";

// Read as text: the library's modules throw in plain Node, where StyleX has not compiled them.
const button = fileURLToPath(import.meta.resolve("@kutur-kit/effect-ui/button"));

const src = dirname(button);

// The @effect/ui-kit the library is tested with, which this package does not depend on.
const ui = dirname(createRequire(button).resolve("@effect/ui-kit"));

const modules = readdirSync(src)
  .filter((file) => file.endsWith(".ts"))
  .map((file) => ({ file, source: readFileSync(join(src, file), "utf8") }));

// For each component a module exports from @effect/ui-kit, the parts the module applies in a
// function named after the component and the part: `DialogPopup`, which calls `.popup(`. A
// component in `drawnAs` is drawn by the functions named after another.
const derived = Object.fromEntries(
  modules.flatMap(({ source }) => {
    const components = Array.from(
      source.matchAll(/^export \{ ([\w, ]+) \} from "@effect\/ui-kit\/\w+";$/gm),
      ([, names = ""]) => names.split(", "),
    ).flat();

    return components.flatMap((component) => {
      const parts = Array.from(
        source.matchAll(
          new RegExp(`^export const ${drawnAs.get(component) ?? component}([A-Z]\\w*) =`, "gm"),
        ),
        ([, suffix = ""]) => `${suffix.slice(0, 1).toLowerCase()}${suffix.slice(1)}`,
      ).filter((part) => source.includes(`.${part}(`));

      return parts.length === 0 ? [] : [[component, parts.sort()] as const];
    });
  }),
);

await test("effect-ui-raw-part knows every part the library has a drawn function for", () => {
  assert.ok(modules.length > 0, `No module found in ${src}.`);

  assert.deepEqual(
    Object.fromEntries(Array.from(drawnParts, ([name, parts]) => [name, [...parts]])),
    derived,
    `Replace drawnParts in src/effect-ui-stylex/components.ts with:\n${JSON.stringify(derived, null, 2)}`,
  );
});

await test("each drawn function the rule names is in the module named after its component", () => {
  for (const [component, parts] of drawnParts) {
    // The module the rule's message names: the one an app imports the component from, which
    // re-exports it. A second component of an upstream module, such as AccordionItem, is in the
    // first one's.
    const reexports = new RegExp(
      `^export \\{ (?:[\\w, ]+, )?${component}(?:, [\\w, ]+)? \\} from "@effect/ui-kit/\\w+";$`,
      "m",
    );

    const { file = `${component}.ts`, source = "" } =
      modules.find((module) => reexports.test(module.source)) ?? {};

    for (const part of parts) {
      assert.match(
        source,
        new RegExp(`^export const ${drawnFunction(component, part)} =`, "m"),
        `${basename(file)} exports no ${drawnFunction(component, part)}`,
      );
    }
  }
});

await test("effect-ui-state-key knows every data attribute @effect/ui-kit writes", () => {
  const written = new Set(
    readdirSync(ui, { recursive: true, encoding: "utf8" })
      .filter((file) => file.endsWith(".js"))
      .flatMap((file) =>
        Array.from(
          readFileSync(join(ui, file), "utf8").matchAll(/data-([a-z]+(?:-[a-z]+)*)/g),
          ([, name = ""]) => name,
        ),
      ),
  );

  const sorted = [...written].sort();

  assert.ok(written.has("starting-style"), `No data attribute found in ${ui}.`);

  assert.deepEqual(
    [...stateAttributes],
    sorted,
    `Replace stateAttributes in src/effect-ui-stylex/state-attributes.ts with:\n${JSON.stringify(sorted, null, 2)}`,
  );
});
