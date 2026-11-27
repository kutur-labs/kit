// Every namespace of the core is themed by a module, src/<component>.ts, or waits in `notYet`, and
// a themed module exports what the README's table says. test/types/restyle.ts holds the types of
// each export's `restyle`.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import * as Core from "@kutur-kit/effect-ui-stylex";
import { Predicate, Schema } from "effect";
import { describe, expect, it } from "vitest";

const src = path.join(import.meta.dirname, "../src");

// The core's barrel as text: each namespace with the file it is in, which names the theme's module.
const barrel = readFileSync(
  fileURLToPath(import.meta.resolve("@kutur-kit/effect-ui-stylex")),
  "utf8",
);

const components = [
  ...barrel.matchAll(/^export \* as (\w+)Style from "\.\/([\w-]+)-style\.ts";$/gm),
].map(([, name = "", file = ""]) => ({ name, file: `${file}.ts` }));

// The namespaces of the core that have no themed module yet: none. A namespace a later core adds
// goes here until its module does; delete the name in the change that adds the module.
const notYet: ReadonlyArray<string> = [];

const themed = components.filter(({ file }) => existsSync(path.join(src, file)));

const decodeRecord = Schema.decodeUnknownSync(Schema.Record(Schema.String, Schema.Unknown));

// The @effect/ui-kit export each function of a core namespace styles, which the theme's module
// exports themed under the same name. `ToastStyle` styles `ToastProvider`.
const exportOf = new Map<string, (name: string) => string>([
  ["styled", (name) => (name === "Toast" ? "ToastProvider" : name)],
  ["styledTrigger", (name) => `${name}Trigger`],
  ["styledItem", (name) => `${name}Item`],
  ["styledProvider", (name) => `${name}Provider`],
  ["styledContext", (name) => `Context${name}`],
]);

// What each themed module must export: one themed component for each function of its namespace.
const expected = themed.map(({ name, file }) => ({
  name,
  file,
  exports: Object.keys(decodeRecord(decodeRecord(Core)[`${name}Style`]))
    .filter((key) => key.startsWith("styled"))
    .map(
      (key) => exportOf.get(key)?.(name) ?? `an export for ${name}Style.${key}, named in exportOf`,
    ),
}));

// Each themed module, imported while this file loads. Importing one compiles it with StyleX, as an
// app's build does, and the first import compiles the core too, which can outlast a test's timeout
// on a busy runner.
const modules = new Map(
  await Promise.all(
    themed.map(
      async ({ file }) => [file, decodeRecord(await import(path.join(src, file)))] as const,
    ),
  ),
);

// The members a themed component has beside its call, read as a record.
const membersOf = (file: string, name: string) => {
  const component = modules.get(file)?.[name];

  return Predicate.isFunction(component)
    ? decodeRecord(Object.fromEntries(Object.entries(component)))
    : undefined;
};

const readme = readFileSync(path.join(src, "../README.md"), "utf8");

// The README's components table: Component | Module | Exports | Helpers, with each export and each
// helper in backticks, and a helper written as `Export.helper`, which a part's name, as in
// `dialog.close`, is not.
const rows = [
  ...readme.matchAll(
    /^\| (\w+) +\| `@kutur-kit\/effect-ui-stylex-theme\/([\w-]+)` +\|([^|]*)\|([^|]*)\|$/gm,
  ),
].map(([, name = "", file = "", exported = "", helpers = ""]) => ({
  name,
  file: `${file}.ts`,
  exports: [...exported.matchAll(/`(\w+)`/g)].map(([, name = ""]) => name),
  helpers: [...helpers.matchAll(/`([A-Z]\w*\.\w+)`/g)].map(([, helper = ""]) => helper),
}));

// The type tests of every `restyle`, which `typecheck` compiles. Each module writes its `restyle`
// out by hand, so one could lose the check against the theme's look, or its call's services, with
// every other test green.
const restyleTypes = readFileSync(path.join(src, "../test/types/restyle.ts"), "utf8");

// The theme sets nothing on a form, so no layer of an app's can go under its look.
const withoutLook = ["Form"];

describe("coverage", () => {
  it("reads the core's namespaces", () => {
    expect(components.map(({ name }) => name)).toContain("Button");
  });

  it("themes every namespace of the core or lists it in notYet, and never both", () => {
    const names = components.map(({ name }) => name);

    expect(
      names.filter((name) => themed.some((entry) => entry.name === name) === notYet.includes(name)),
      "Add src/<component>.ts for each namespace below, or list it in notYet; delete from notYet the ones that have a module.",
    ).toEqual([]);
    expect(notYet.filter((name) => !names.includes(name))).toEqual([]);
  });

  it("has no module for a component the core does not style", () => {
    const files = readdirSync(src).filter(
      (file) => file.endsWith(".ts") && !["tokens.stylex.ts", "testing.ts"].includes(file),
    );

    expect(files.filter((file) => !components.some((entry) => entry.file === file))).toEqual([]);
  });

  it.each(expected.flatMap(({ file, exports }) => exports.map((name) => ({ file, name }))))(
    "src/$file exports $name, themed, with restyle",
    ({ file, name }) => {
      const members = membersOf(file, name);

      expect(members, `Export ${name} from src/${file}, made with themed().`).toBeDefined();
      expect(members?.["restyle"]).toBeTypeOf("function");
    },
  );

  it.each(expected.flatMap(({ exports }) => exports.map((name) => ({ name }))))(
    "test/types/restyle.ts holds $name to @effect/ui-kit's call and its restyle to the theme's look",
    ({ name }) => {
      // A headless component's arguments and result, for services of the app's; or a view
      // function's own type, with the core's `styled` rejecting it.
      expect(restyleTypes).toMatch(
        new RegExp(
          String.raw`Parameters<typeof ${name}<[^;]+;\n\nexport const \w+: Same<\s+ReturnType<typeof ${name}<|: typeof \w+ = ${name};\n\n// @ts-expect-error -- .+\nexport const \w+ = \w+Style\.\w+\(${name}\);`,
        ),
      );

      if (withoutLook.includes(name)) return;

      expect(restyleTypes).toMatch(
        new RegExp(
          String.raw`^export const \w+ = ${name}\.restyle\([^;]+;\n\n// @ts-expect-error -- .+\nexport const \w+ = ${name}\.restyle\(`,
          "m",
        ),
      );
    },
  );

  it("lists every themed component in the README with its module's exports, in the core's order", () => {
    expect(rows.map(({ name, file, exports }) => ({ name, file, exports }))).toEqual(expected);
  });

  it.each(rows.flatMap(({ file, helpers }) => helpers.map((helper) => ({ file, helper }))))(
    "src/$file has the README's $helper",
    ({ file, helper }) => {
      const [name = "", member = ""] = helper.split(".");

      expect(
        membersOf(file, name),
        `Add ${member} to ${name} in src/${file}, or fix the README's row.`,
      ).toHaveProperty(member);
    },
  );

  // A helper is what a themed component has beside its call and `restyle`.
  it.each(rows)("lists every helper of $name in the README", ({ file, exports, helpers }) => {
    const unlisted = exports.flatMap((name) =>
      Object.keys(membersOf(file, name) ?? {})
        .filter((member) => member !== "restyle")
        .map((member) => `${name}.${member}`)
        .filter((helper) => !helpers.includes(helper)),
    );

    expect(unlisted, "Add each to the Helpers cell of the README's row.").toEqual([]);
  });
});
