import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { styledBy, themedIn } from "../src/effect-ui-stylex/components.ts";
import { complements, stateAttributes } from "../src/effect-ui-stylex/state-attributes.ts";
import { tokenProperty, tokens } from "../src/effect-ui-stylex/styles.ts";
import { followers, writers } from "../src/effect-ui-stylex/trigger-order.ts";

// Read as text: the core's barrel throws in plain Node, where StyleX has not compiled it.
const index = fileURLToPath(import.meta.resolve("@kutur-kit/effect-ui-stylex"));

const src = dirname(index);

const read = (file: string) => readFileSync(join(src, file), "utf8");

// Each namespace the core exports, with its module's source.
const namespaces = Array.from(
  read("index.ts").matchAll(/^export \* as (\w+Style) from "\.\/(.+)";$/gm),
  ([, name = "", file = ""]) => ({ name, module: read(file) }),
);

// The @effect/ui-kit the core is tested with, which this package does not depend on.
const ui = dirname(createRequire(index).resolve("@effect/ui-kit"));

const declarations = readdirSync(ui)
  .filter((file) => file.endsWith(".d.ts"))
  .map((file) => readFileSync(join(ui, file), "utf8"))
  .join("\n");

await test("effect-ui-stylex-unstyled knows every function of the core that styles a component", () => {
  const exported = namespaces.flatMap(({ name, module }) =>
    Array.from(module.matchAll(/^export const (styled\w*) =/gm), ([, fn = ""]) => `${name}.${fn}`),
  );

  assert.ok(namespaces.length > 0, `No namespace found in ${index}.`);

  assert.deepEqual(
    [...styledBy.values()].sort(),
    exported.sort(),
    `Compare src/effect-ui-stylex/components.ts with the modules ${index} exports.`,
  );
});

await test("each component the rule names is one @effect/ui-kit exports", () => {
  for (const component of styledBy.keys()) {
    assert.match(declarations, new RegExp(`^export declare const ${component}:`, "m"), component);
  }
});

await test("effect-ui-stylex-condition-key knows every attribute the core reads state from", () => {
  const readers =
    /(?:has|isTrue|oneOf|oneOfOrNull|numberOf)\(\s*attributes,\s*"data-([a-z-]+)"|attributes\["data-([a-z-]+)"\]/g;

  const sources = readdirSync(src, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".ts"))
    .map(read);

  const found = new Set(
    sources.flatMap((source) =>
      Array.from(source.matchAll(readers), ([, called, indexed]) => called ?? indexed ?? ""),
    ),
  );

  assert.deepEqual(
    [...stateAttributes].sort(),
    [...found].sort(),
    `Compare src/effect-ui-stylex/state-attributes.ts with the readers under ${src}.`,
  );

  // A complement is in no reader: the core documents it beside the attribute a State field reads.
  for (const name of complements) {
    assert.ok(
      sources.some((source) => source.includes(`false with \`data-${name}\``)),
      `No State field of the core documents data-${name}.`,
    );
  }
});

await test("effect-ui-stylex-trigger-order follows how the core reads popupOpen", () => {
  const moduleOf = (component: string) => {
    const namespace = styledBy.get(component)?.split(".")[0];

    return namespaces.find(({ name }) => name === namespace)?.module ?? "";
  };

  // A follower has only the data attribute to read, which is why its order matters.
  for (const component of followers.keys()) {
    assert.match(
      moduleOf(component),
      /popupOpen: has\(attributes, "data-popup-open"\)/,
      `${component} no longer reads popupOpen from data-popup-open.`,
    );
  }

  // A writer's trigger reads its own `aria-expanded`, which a follower applied after it leaves
  // alone. Were it the data attribute, no order would suit the pair.
  assert.match(
    read("internal/popup.ts"),
    /popupOpenState = [^;]*popupOpen: isTrue\(attributes, "aria-expanded"\)/,
    "popupOpenState no longer reads popupOpen from aria-expanded.",
  );

  for (const component of writers.keys()) {
    assert.ok(styledBy.has(component), `${component} is no component the core styles.`);
  }
});

await test("effect-ui-stylex-styles names the theme's tokens as the theme does", () => {
  const source = readFileSync(fileURLToPath(import.meta.resolve(tokens)), "utf8");

  assert.match(source, /^export type ThemeOverrides\b/m);

  // The prefix of every custom property a token reads.
  const prefixes = new Set(
    Array.from(source.matchAll(/var\((--[a-z]+-)/g), ([, prefix = ""]) => prefix),
  );

  assert.deepEqual([...prefixes], [tokenProperty]);
});

await test("the theme exports its components as the rules read them", () => {
  const theme = dirname(fileURLToPath(import.meta.resolve(tokens)));

  // A component of the theme is what `themed` returns: callable, with `restyle` as a member.
  const themed = readdirSync(theme)
    .filter((file) => file.endsWith(".ts"))
    .flatMap((file) =>
      Array.from(
        readFileSync(join(theme, file), "utf8").matchAll(/^export const (\w+) = themed\(/gm),
        ([, name = ""]) => name,
      ),
    );

  assert.ok(themed.length > 0, `No themed component found in ${theme}.`);

  // Named as @effect/ui-kit names the component, which is how a rule knows what a call draws.
  assert.deepEqual(
    themed.filter((name) => !styledBy.has(name)),
    [],
    "Name each as the @effect/ui-kit export it styles, or teach src/effect-ui-stylex/components.ts the name.",
  );
});

await test("effect-ui-stylex-unstyled sends each component to the module of the theme that exports it", () => {
  for (const component of styledBy.keys()) {
    const module = themedIn(component);

    assert.match(
      readFileSync(fileURLToPath(import.meta.resolve(module)), "utf8"),
      new RegExp(`^export const ${component} = themed\\(`, "m"),
      `${module} does not export ${component}.`,
    );
  }
});
