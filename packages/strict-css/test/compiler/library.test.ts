// A library: `strict-css build` compiles its style modules in place, keeps each as it was
// authored beside it and writes a stylesheet and a manifest. An app's build runs the authored
// modules in its own pass, so the library's classes are named, checked and written with its own.

import { execFile } from "node:child_process";
import { cp, readFile, realpath, rm, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import * as NodeServices from "@effect/platform-node/NodeServices";
import { afterAll, describe, expect, it, layer as shared } from "@effect/vitest";
import { Context, Effect, Layer, Predicate } from "effect";
import * as Command from "effect/cli/Command";
import * as TestConsole from "effect/testing/TestConsole";

import { command, reported } from "../../src/internal/cli.ts";
import { layer } from "../../src/internal/evaluator-node.ts";
import { thrown } from "../thrown.ts";
import { both, cleared, copied, refused, sheet, type App } from "./app.ts";
import { consumer, library, tinted } from "./library.ts";

afterAll(cleared);

// A path as a pattern that matches it alone.
const escaped = (text: string): string => text.replaceAll(/[.*+?^${}()|[\]\\]/g, "\\$&");

const cli = (...given: ReadonlyArray<string>) =>
  Command.runWith(command, { version: "0.0.0" })(given).pipe(
    Effect.provide(Layer.merge(layer, NodeServices.layer)),
  );

/** What `consumer` exports of the library and of the app, in an app's server bundle. */
interface Held {
  /** The library's recipe: its base, then its contract. */
  readonly badge: readonly [string, RegExp, ...ReadonlyArray<unknown>];
  readonly card: readonly [string];
  readonly tinted: readonly [string];
  readonly moved: string;
  readonly hidden: string;
  /** The bundle's `Drawing.make`, which draws what the bundle's compiled modules marked. */
  readonly make: (
    recipe: Held["badge"],
    options: Readonly<{ override: string }>,
  ) => readonly [classes: string, ...ReadonlyArray<unknown>];
}

const isClasses = (value: unknown): value is readonly [string] =>
  Array.isArray(value) && Predicate.isString(value[0]);

const isRecipe = (value: unknown): value is Held["badge"] =>
  Array.isArray(value) && Predicate.isString(value[0]) && value[1] instanceof RegExp;

const isHeld = (value: unknown): value is Held =>
  Predicate.isObject(value) &&
  isRecipe(value["badge"]) &&
  isClasses(value["card"]) &&
  isClasses(value["tinted"]) &&
  Predicate.isString(value["moved"]) &&
  Predicate.isString(value["hidden"]) &&
  Predicate.isFunction(value["make"]);

const heldBy = (file: string) =>
  Effect.promise(async () => {
    const module: unknown = await import(file);

    if (!Predicate.hasProperty(module, "held") || !isHeld(module.held)) {
      throw new Error(`${file} is not the consumer's server entry.`);
    }

    return module.held;
  });

// A library, compiled once with the command line, and an app that lists it, built once.
class Fixture extends Context.Service<
  Fixture,
  { readonly root: string; readonly dist: string; readonly app: App }
>()("test/library/Fixture") {}

const fixture = Layer.effect(
  Fixture,
  Effect.gen(function* () {
    const root = yield* Effect.promise(() =>
      copied("library", {
        ...library("fixture-lib"),
        "server.ts": consumer("fixture-lib"),
        "tinted.css.ts": tinted("fixture-lib"),
      }),
    );

    const dist = path.join(root, "node_modules/fixture-lib/dist");

    yield* cli("build", dist);

    const app = yield* Effect.promise(() => both(root, { libraries: ["fixture-lib"] }));

    return { root, dist, app };
  }),
).pipe(Layer.provide(TestConsole.layer));

const text = (file: string) => Effect.promise(() => readFile(file, "utf8"));

shared(fixture, { timeout: "2 minutes" })("strict-css build", (it) => {
  it.effect("leaves in each style module its exports as literals, marked by Drawing alone", () =>
    Effect.gen(function* () {
      const { dist } = yield* Fixture;
      const badge = yield* text(path.join(dist, "badge.css.js"));
      const tokens = yield* text(path.join(dist, "tokens.css.js"));

      const map = yield* Effect.promise(() =>
        readFile(path.join(dist, "badge.css.js.map"), "utf8").catch(() => "removed"),
      );

      // The function that marks a look or a recipe as drawn, then the recipe: its base, its
      // contract's expression and its part's state. The contract itself exists while styles are
      // built: it is `undefined` here, under its name, so the module that hands it on links.
      expect(badge).toMatch(
        /^import \{ compiled as f \} from "@kutur-kit\/strict-css\/Drawing";\nexport const badge = \/\* @__PURE__ \*\/ f\(\["co\d\w{5} di\d\w{5}", \/\^\(\?:O\(\?!\(\?:an\|di\)\\d\)\[a-z\]\+\\d\[\\da-z\]\*\(\?: \(\?!\$\)\|\$\)\)\+\$\/, undefined, undefined, undefined, \/\^data-\(\?:on\)\$\/i\]\);\nexport const part = undefined;\n$/,
      );
      expect(tokens).toBe("export const ground = undefined;\nexport const hue = undefined;\n");
      // The map described the module before it was compiled.
      expect(map).toBe("removed");
    }),
  );

  it.effect("keeps each style module as it was authored beside the compiled one", () =>
    Effect.gen(function* () {
      const { dist } = yield* Fixture;
      const manifest = yield* text(path.join(dist, "strict-css.json"));

      expect(yield* text(path.join(dist, "tokens.css.src.js"))).toContain(
        'Token.vars("libraryHue", { fg: "#445566" })',
      );
      expect(yield* text(path.join(dist, "badge.css.src.js"))).toContain("Look.make({");
      // The manifest names files. It holds no class, no rule and no contract to forge.
      expect(JSON.parse(manifest)).toEqual({
        version: 2,
        modules: ["badge.css.js", "tokens.css.js", "unused.css.js"],
      });
    }),
  );

  it.effect("writes a stylesheet with hashed names that has a rule for every class", () =>
    Effect.gen(function* () {
      const { dist } = yield* Fixture;
      const css = yield* text(path.join(dist, "strict.css"));
      const badge = yield* text(path.join(dist, "badge.css.js"));
      const [, color = "", display = ""] = /"(co\w+) (di\w+)"/.exec(badge) ?? [];

      expect(css).toContain(`.${color}:where([data-on]){color:#000009}`);
      expect(css).toContain(`.${display}{display:inline-flex}`);
      expect(css).toContain("{cursor:grab}");
    }),
  );

  it.effect("refuses a directory that is compiled already", () =>
    Effect.gen(function* () {
      const { dist } = yield* Fixture;
      const refusal = yield* Effect.flip(cli("build", dist));

      expect(refusal.message).toBe(
        `${path.join(dist, "strict-css.json")} is no manifest this package reads: the directory is compiled already, and a compiled module cannot be compiled again. Build the library again with strict-css build.`,
      );
    }),
  );

  it.effect("has its classes named by the app that lists it, in the app's stylesheet", () =>
    Effect.gen(function* () {
      const { app } = yield* Fixture;
      const held = yield* heldBy(app.server);
      const [, css] = sheet(app.client);
      const [color = "", display = ""] = held.badge[0].split(" ");

      expect(held.badge[0]).toMatch(/^[a-z]\d [a-z]\d$/);
      // The library's own stylesheet, with its hashed names, is not the app's.
      expect(css).not.toMatch(/\.co\d\w{5}/);
      expect(css).toContain(`.${color}:where([data-on]){color:#000009}`);
      expect(css).toContain(`.${display}{display:inline-flex}`);
    }),
  );

  it.effect("adds no rule of a module the app does not import", () =>
    Effect.gen(function* () {
      const { app } = yield* Fixture;
      const [, css] = sheet(app.client);

      expect(css).toContain("{padding-inline:32px}");
      expect(css).not.toContain("cursor:grab");
    }),
  );

  it.effect("has its contract held to the app's names", () =>
    Effect.gen(function* () {
      const { app } = yield* Fixture;
      const held = yield* heldBy(app.server);

      const drawn = (override: string) => {
        let classes = "";

        const refusal = thrown(() => {
          [classes] = held.make(held.badge, { override });
        });

        return refusal === "nothing" ? classes : refusal;
      };

      // The app's override of opacity is one the library's contract leaves a caller; display,
      // from an override made for another contract, is one it refuses.
      expect(held.moved).toMatch(/^O[a-z]\d$/);
      expect(drawn(held.moved)).toBe(`${held.badge[0]} ${held.moved}`);
      expect(drawn(held.hidden)).toBe(`StyleError Denied {"override":"${held.hidden}"}`);
    }),
  );

  it.effect("lets an app's style module read its token, theme it and call its helper", () =>
    Effect.gen(function* () {
      const { app } = yield* Fixture;
      const held = yield* heldBy(app.server);
      const [, css] = sheet(app.client);
      const [, token = ""] = /:where\(:root\)\{[^}]*?(--[a-z]+):#456/.exec(css) ?? [];
      const classes = held.tinted[0].split(" ");

      // The token's custom property is one: the badge's color, the theme and the outline read it.
      expect(token).not.toBe("");
      expect(css).toContain(`{color:var(${token})}`);
      expect(css).toContain(`{column-rule-color:var(${token})}`);
      expect(css).toContain(`{${token}:#000001}`);
      expect(css).toContain(`{background-color:color-mix(in oklab,var(${token}) 20%,#fff)}`);
      expect(classes).toHaveLength(3);
      expect(classes.filter((name) => !css.includes(`.${name}{`))).toEqual([]);
    }),
  );

  // A copy of the app and of its compiled library, with something changed.
  const changed = (
    name: string,
    change: (library: string, root: string) => Promise<void>,
    options: Parameters<typeof both>[1] = { libraries: ["fixture-lib"] },
  ) =>
    Effect.gen(function* () {
      const { root } = yield* Fixture;

      return yield* Effect.promise(async () => {
        const copy = await copied(name, {
          "server.ts": consumer("fixture-lib"),
          "tinted.css.ts": tinted("fixture-lib"),
        });

        const library = path.join(copy, "node_modules/fixture-lib");

        await cp(path.join(root, "node_modules/fixture-lib"), library, { recursive: true });
        await change(library, copy);

        return { library, copy, ...(await refused(() => both(copy, options))) };
      });
    });

  // Each library was compiled alone, where its mark was the only one of the name. The app runs
  // both as they were authored, in one pass: the two marks would be one class in its stylesheet.
  it.effect("is refused beside another compiled library whose mark has the name of its own", () =>
    Effect.gen(function* () {
      const marked = (name: string) => ({
        [`node_modules/${name}/package.json`]: JSON.stringify({
          name,
          version: "1.0.0",
          type: "module",
          exports: { ".": "./dist/row.css.js", "./package.json": "./package.json" },
        }),
        [`node_modules/${name}/dist/row.css.js`]: `import * as Cond from "@kutur-kit/strict-css/Cond";\nimport * as Look from "@kutur-kit/strict-css/Look";\n\nconst row = Cond.mark("sharedRow");\n\nexport const row_${name.replace("-", "_")} = Look.make({ mark: row, display: "grid" });\n`,
      });

      const { message } = yield* Effect.gen(function* () {
        const copy = yield* Effect.promise(() =>
          copied("two-marks", {
            ...marked("mark-one"),
            ...marked("mark-two"),
            "server.ts": `import { row_mark_one } from "mark-one";\nimport { row_mark_two } from "mark-two";\n\nexport { href } from "virtual:strict-css";\n\nexport const held = { row_mark_one, row_mark_two };\n`,
          }),
        );

        yield* cli("build", path.join(copy, "node_modules/mark-one/dist"));
        yield* cli("build", path.join(copy, "node_modules/mark-two/dist"));

        const said = yield* Effect.promise(() =>
          refused(() => both(copy, { libraries: ["mark-one", "mark-two"] })),
        );

        return said;
      });

      expect(message).toMatch(
        new RegExp(
          `^SC004 Clash: Two marks are named sharedRow: in mark-one/dist/row\\.css\\.js and in mark-two/dist/row\\.css\\.js\\. Rename one of them\\.$`,
        ),
      );
    }),
  );

  // Two libraries, each compiled alone, each with rules its values name and a scope and a query
  // of its marks. The app runs both in one pass: a rule of each is written once under its own
  // name, and what each look reads is a rule of the stylesheet.
  it.effect(
    "writes the rules of two compiled libraries, each under a name of its own",
    () =>
      Effect.gen(function* () {
        const ruled = (name: string, seed: string) => ({
          [`node_modules/${name}/package.json`]: JSON.stringify({
            name,
            version: "1.0.0",
            type: "module",
            exports: { ".": "./dist/rules.css.js", "./package.json": "./package.json" },
          }),
          [`node_modules/${name}/dist/rules.css.js`]: [
            'import * as Cond from "@kutur-kit/strict-css/Cond";',
            'import * as CounterStyle from "@kutur-kit/strict-css/CounterStyle";',
            'import * as Css from "@kutur-kit/strict-css/Css";',
            'import * as FontFace from "@kutur-kit/strict-css/FontFace";',
            'import * as Look from "@kutur-kit/strict-css/Look";',
            'import * as Motion from "@kutur-kit/strict-css/Motion";',
            'import * as Token from "@kutur-kit/strict-css/Token";',
            "",
            `const marker = CounterStyle.make({ system: "cyclic", symbols: ["${seed}"] });`,
            `const face = FontFace.family(FontFace.make({ sources: [FontFace.local("${seed} Sans")] }));`,
            // Keyframes of a border's color: what text the row draws is read in no frame of them.
            `const fade = Motion.keyframes({ from: { borderColor: "#000000" }, to: { borderColor: "#00000${seed.length}" } });`,
            `const turn = Token.registered("turn${seed}", { angle: "${seed.length}deg" });`,
            `const shell = Cond.mark("shell${seed}");`,
            `const slot = Cond.mark("slot${seed}");`,
            "",
            `export const shellLook = Look.make({ mark: shell, containerType: "size" });`,
            `export const slotLook = Look.make({ mark: slot });`,
            'export const rules = Look.merge(Motion.animations(Motion.animate(fade, { duration: "1s" })), Look.make({',
            "  listStyleType: marker,",
            '  fontFamily: Css.fontStack(face, "serif"),',
            "  rotate: turn.angle,",
            '  rowGap: { rest: "0px", [Cond.scope(shell, slot)]: "1px" },',
            '  zIndex: { rest: 1, [Cond.minBlockSize(shell, "10rem")]: 2 },',
            "}));",
            "",
          ].join("\n"),
        });

        const css = yield* Effect.gen(function* () {
          const copy = yield* Effect.promise(() =>
            copied("two-rules", {
              ...ruled("rules-one", "Alpha"),
              ...ruled("rules-two", "Bravo"),
              "server.ts": [
                'import { rules as one, shellLook as oneShell, slotLook as oneSlot } from "rules-one";',
                'import { rules as two, shellLook as twoShell, slotLook as twoSlot } from "rules-two";',
                "",
                'export { href } from "virtual:strict-css";',
                "",
                "export const held = { one, oneShell, oneSlot, two, twoShell, twoSlot };",
                "",
              ].join("\n"),
            }),
          );

          yield* cli("build", path.join(copy, "node_modules/rules-one/dist"));
          yield* cli("build", path.join(copy, "node_modules/rules-two/dist"));

          const app = yield* Effect.promise(() =>
            both(copy, { libraries: ["rules-one", "rules-two"] }),
          );

          return sheet(app.client)[1];
        });

        const namesOf = (rule: RegExp): ReadonlyArray<string> =>
          [...css.matchAll(rule)].map((found) => found[1] ?? "");

        const counters = namesOf(/@counter-style ([\w-]+)\{/g);
        const faces = namesOf(/@font-face\{font-family:([\w-]+);/g);
        const frames = namesOf(/@keyframes ([\w-]+)\{/g);
        const registered = namesOf(/@property (--[\w-]+)\{syntax:"<angle>"/g);

        expect(css).toContain('symbols:"Alpha"');
        expect(css).toContain('symbols:"Bravo"');

        // Two rules of each kind under two names, and each name read by a declaration.
        for (const [names, read] of [
          [counters, "list-style-type:"],
          [faces, "font-family:"],
          [frames, "animation-name:"],
          [registered, "rotate:var("],
        ] as const) {
          expect(new Set(names).size).toBe(2);
          expect(names.filter((name) => !css.includes(`${read}${name}`))).toEqual([]);
        }

        // A scope and a container query of each library's marks, and a container name for each.
        expect(css.match(/@scope \(\.\w+\) to \(\.\w+\)\{/g)).toHaveLength(2);
        expect(css.match(/@container \w+ \(block-size>=10rem\)/g)).toHaveLength(2);
        expect(css.match(/\{container-name:\w+\}/g)).toHaveLength(2);
      }),
    60_000,
  );

  it.effect("is refused by an app that was not told of it, by the first of its modules met", () =>
    Effect.gen(function* () {
      const { library, message } = yield* changed("unlisted", () => Promise.resolve(), {});

      expect(message).toBe(
        `SC109 LibraryNotListed: ${path.join(library, "dist/index.js")} is a module of ${library}, whose style modules strict-css build compiled with names of its own. This build would have no rule for its classes and none of its tokens. Add the package to the plugin's libraries option.`,
      );
    }),
  );

  it.effect("is refused unlisted where a view alone imports it, by its compiled module", () =>
    Effect.gen(function* () {
      // No style module of the app reads the library: the page's bundle meets its classes.
      const { library, message } = yield* changed(
        "unlisted-view",
        async (_, root) => {
          await writeFile(
            path.join(root, "main.ts"),
            `import { badge } from "fixture-lib";\n\ndocument.body.className = String(badge);\n`,
          );
          await writeFile(path.join(root, "server.ts"), "export const held = {};\n");
        },
        { names: "hash" },
      );

      expect(message).toMatch(
        new RegExp(
          `^SC109 LibraryNotListed: ${path.join(library, "dist/(?:index|badge\\.css)\\.js")} is a module of `,
        ),
      );
    }),
  );

  it.effect(
    "is found by an app whose package.json depends on it, with no option",
    () =>
      Effect.gen(function* () {
        const { message, copy } = yield* changed(
          "discovered",
          (_, root) =>
            writeFile(
              path.join(root, "package.json"),
              JSON.stringify({
                name: "app",
                type: "module",
                dependencies: { "fixture-lib": "1.0.0" },
              }),
            ),
          {},
        );

        const held = yield* heldBy(path.join(copy, "dist/server/server.js"));

        expect(message).toBe("nothing was refused");
        expect(held.badge[0]).toMatch(/^[a-z]\d [a-z]\d$/);
      }),
    60_000,
  );

  it.effect("is refused when its manifest is of a version this package does not read", () =>
    Effect.gen(function* () {
      const { library, message } = yield* changed("version", async (directory) => {
        const file = path.join(directory, "dist/strict-css.json");

        await writeFile(
          file,
          (await readFile(file, "utf8")).replace('"version": 2', '"version": 1'),
        );
      });

      expect(message).toBe(
        `SC108 ManifestInvalid: ${path.join(library, "dist/strict-css.json")} is no manifest this package reads: it is of another version of this package. Build the library again with strict-css build.`,
      );
    }),
  );

  it.effect("is refused when a compiled module has lost the module it was made from", () =>
    Effect.gen(function* () {
      const { library, message } = yield* changed("lost", (directory) =>
        rm(path.join(directory, "dist/badge.css.src.js")),
      );

      expect(message).toBe(
        `SC108 ManifestInvalid: ${path.join(library, "dist/strict-css.json")} is no manifest this package reads: badge.css.src.js does not exist. Build the library again with strict-css build.`,
      );
    }),
  );

  it.effect(
    "gives a class written into its compiled module by hand no rule and no name",
    () =>
      Effect.gen(function* () {
        // The compiled text is not what an app's build reads: the authored module is. A class
        // forged there, with a declaration its key does not name, is in no stylesheet.
        const { copy, message } = yield* changed("forged", (directory) =>
          writeFile(
            path.join(directory, "dist/badge.css.js"),
            'export const badge = ["zi1aaaaa", /^.*$/];\n',
          ),
        );

        const held = yield* heldBy(path.join(copy, "dist/server/server.js"));

        expect(message).toBe("nothing was refused");
        expect(held.badge[0]).toMatch(/^[a-z]\d [a-z]\d$/);
        // Nor is the contract forged there the app's: the forged one would take every override.
        expect(held.badge[1].test(held.hidden)).toBe(false);
      }),
    60_000,
  );
});

describe("the strict-css command, run by Node", () => {
  const bin = fileURLToPath(new URL("../../src/bin.ts", import.meta.url));

  const run = (cwd: string, ...given: ReadonlyArray<string>) =>
    Effect.promise(
      () =>
        new Promise<{ readonly code: number; readonly printed: string }>((done) => {
          execFile(process.execPath, [bin, ...given], { cwd }, (error, stdout, stderr) => {
            done({ code: error === null ? 0 : Number(error.code), printed: stdout + stderr });
          });
        }),
    );

  it.effect(
    "extracts an app's override for the contract of a library that was compiled",
    () =>
      Effect.gen(function* () {
        const root = yield* Effect.promise(() =>
          copied("cli-library", {
            ...library("fixture-lib"),
            "tinted.css.js": tinted("fixture-lib"),
          }),
        );

        const built = yield* run(root, "build", "node_modules/fixture-lib/dist");
        // The compiled library exports its contract as `undefined`: the command gives the app's
        // style module the library's modules as they were authored.
        const extracted = yield* run(root, "extract", "tinted.css.js", "--out", "out.css");
        const css = yield* text(path.join(root, "out.css"));

        expect([built.code, extracted.code]).toEqual([0, 0]);
        expect(css).toMatch(/@layer so\{\.Odi\w+\{display:none\}\.Oop\w+\{opacity:1\}\}$/);
        expect(css).toMatch(/:where\(:root\)\{color-scheme:light dark;--x\w{6}:#456\}/);
      }),
    60_000,
  );

  // Round contracts1: `strict-css check` read an app's override of a compiled library's contract
  // alone, over the page, where `vite build` joined it to the library's recipe: a light label
  // over the library's dark chip was refused by check and taken by the build, and a dim one the
  // other way round. Check now compiles the library modules the app's import, as a build does.
  it.effect(
    "check reads an app's override of a compiled library's contract over its recipes, as a build does",
    () =>
      Effect.gen(function* () {
        const chip = `import * as Part from "@kutur-kit/strict-css/Part";\nimport * as Recipe from "@kutur-kit/strict-css/Recipe";\nimport * as Surface from "@kutur-kit/strict-css/Surface";\n\nexport const part = Part.make("chip-lib/Chip", Part.noFacts, { allow: ["color"] });\n\nexport const chip = Recipe.make(part, {\n  base: Surface.own({ label: "chip", fill: "#171717", ink: "#ffffff" }),\n});\n`;

        const label = (color: string) =>
          `import * as Look from "@kutur-kit/strict-css/Look";\nimport * as Part from "@kutur-kit/strict-css/Part";\nimport { part } from "chip-lib/chip.css";\n\nexport const label = Part.override(part, Look.make({ color: "${color}" }));\n`;

        const app = (color: string) =>
          Effect.promise(() =>
            copied("cli-library-join", {
              "node_modules/chip-lib/package.json": JSON.stringify({
                name: "chip-lib",
                version: "1.0.0",
                type: "module",
                exports: { "./chip.css": "./dist/chip.css.js", "./package.json": "./package.json" },
              }),
              "node_modules/chip-lib/dist/chip.css.js": chip,
              "label.css.ts": label(color),
              "server.ts": `import { chip } from "chip-lib/chip.css";\nimport { label } from "./label.css.ts";\nimport { card } from "./page.css.ts";\n\nexport { href } from "virtual:strict-css";\n\nexport const held = { chip, label, card };\n`,
            }),
          );

        const read = (color: string) =>
          Effect.gen(function* () {
            const root = yield* app(color);
            const built = yield* run(root, "build", "node_modules/chip-lib/dist");
            const checked = yield* run(root, "check", "label.css.ts", "page.css.ts");

            const { message } = yield* Effect.promise(() =>
              refused(() => both(root, { libraries: ["chip-lib"] })),
            );

            return { built: built.code, checked, message };
          });

        // #fafafa on the chip's #171717 reads; alone on the page's white it would not.
        const light = yield* read("#fafafa");

        expect(light).toEqual({
          built: 0,
          checked: { code: 0, printed: "strict-css: 2 style modules, nothing refused\n" },
          message: "nothing was refused",
        });

        // #656565 on #171717 is 3.07:1: refused by both, in one sentence.
        const dim = yield* read("#656565");

        const said =
          /SC112 LowContrast: label\.css\.ts label over [^,]*chip\.css\.js chip, light scheme, at rest: text color #656565 \(#656565\) on backgroundColor #171717 \(#171717\)/;

        expect(dim.built).toBe(0);
        expect(dim.checked.code).toBe(1);
        expect(dim.checked.printed).toMatch(said);
        expect(dim.message).toMatch(said);
      }),
    120_000,
  );

  // Round contracts2: the library's contract and its recipe in two modules, the recipe imported
  // by the view alone. check compiled only the library modules the style modules imported, read
  // the app's override alone and took it, where the build joined it to the recipe and refused it.
  // The app gives the library's key to a contract of its own too: two packages may share a key
  // (SC125 is of one package, mutation D4).
  it.effect(
    "check reads a library's recipe that only a view imports, as a build does",
    () =>
      Effect.gen(function* () {
        const parts = `import * as Part from "@kutur-kit/strict-css/Part";\n\nexport const part = Part.make("split-lib/Chip", Part.noFacts, { allow: ["color"] });\n`;

        const chip = `import * as Look from "@kutur-kit/strict-css/Look";\nimport * as Part from "@kutur-kit/strict-css/Part";\nimport * as Recipe from "@kutur-kit/strict-css/Recipe";\nimport * as Surface from "@kutur-kit/strict-css/Surface";\nimport { part } from "./parts.css.js";\n\nexport const chip = Recipe.make(part, {\n  base: Surface.own({ label: "chip", fill: "#171717", ink: "#ffffff" }),\n});\n\nexport const bright = Part.override(part, Look.make({ color: "#fafafa" }));\n`;

        const label = (look: string) =>
          `import * as Contrast from "@kutur-kit/strict-css/Contrast";\nimport * as Look from "@kutur-kit/strict-css/Look";\nimport * as Part from "@kutur-kit/strict-css/Part";\nimport { part } from "split-lib/parts.css";\n\nexport const label = Part.override(part, Look.make(${look}));\n\n// The library's key, given in another package: one component in two packages is two.\nexport const own = Part.make("split-lib/Chip", Part.noFacts);\n`;

        const read = (look: string) =>
          Effect.gen(function* () {
            const root = yield* Effect.promise(() =>
              copied("cli-library-split", {
                "node_modules/split-lib/package.json": JSON.stringify({
                  name: "split-lib",
                  version: "1.0.0",
                  type: "module",
                  exports: {
                    "./parts.css": "./dist/parts.css.js",
                    "./chip.css": "./dist/chip.css.js",
                    "./package.json": "./package.json",
                  },
                }),
                "node_modules/split-lib/dist/parts.css.js": parts,
                "node_modules/split-lib/dist/chip.css.js": chip,
                "label.css.ts": label(look),
                "server.ts": `import { chip } from "split-lib/chip.css";\nimport { label } from "./label.css.ts";\nimport { card } from "./page.css.ts";\n\nexport { href } from "virtual:strict-css";\n\nexport const held = { chip, label, card };\n`,
              }),
            );

            const built = yield* run(root, "build", "node_modules/split-lib/dist");
            const checked = yield* run(root, "check", "label.css.ts", "page.css.ts");

            const vite = yield* Effect.promise(() =>
              refused(() => both(root, { libraries: ["split-lib"] })),
            );

            return { root, built: built.code, checked, vite };
          });

        // #fafafa on the chip's #171717 reads.
        const light = yield* read(`{ color: "#fafafa" }`);

        expect([light.built, light.checked, light.vite.message]).toEqual([
          0,
          { code: 0, printed: "strict-css: 2 style modules, nothing refused\n" },
          "nothing was refused",
        ]);

        // #656565 on #171717 is 3.07:1: refused by both, in one sentence.
        const dim = yield* read(`{ color: "#656565" }`);

        const said =
          /SC112 LowContrast: label\.css\.ts label over [^,]*chip\.css\.js chip, light scheme, at rest: text color #656565 \(#656565\) on backgroundColor #171717 \(#171717\)/;

        expect(dim.checked.code).toBe(1);
        expect(dim.checked.printed).toMatch(said);
        expect(dim.vite.message).toMatch(said);

        // The library's `bright` and the app's label: one look of one key, stated apart. Refused
        // by both, at the app's override, which its author can change.
        const alike = yield* read(
          `{ color: "#fafafa", contrast: Contrast.nothing({ because: "a logo's own colors" }) }`,
        );

        const label6 = path.join(alike.root, "label.css.ts");

        // One sentence, with one place for the library's: its compiled module, at the line of the
        // module as authored.
        expect(alike.checked.code).toBe(1);
        expect(alike.checked.printed).toMatch(
          new RegExp(`^${escaped(label6)}:6:\\d+ ${escaped(alike.vite.message)}\\n$`),
        );
        expect([alike.vite.file, alike.vite.line]).toEqual([label6, 6]);
        expect(alike.vite.message).toBe(
          "SC126 OverridesAlike: The overrides made at node_modules/split-lib/dist/chip.css.js:11 and at label.css.ts:6 for split-lib/Chip set the same classes and give Contrast apart: an element of split-lib/Chip drawn with either holds the same classes, so the build and the audit cannot tell which of the two it was drawn with. Make them one override that states what holds wherever it is drawn (in on, every surface it lies on), or tell them apart by a value one of them sets.",
        );
      }),
    120_000,
  );

  it.effect("check reports the refusal of every module, and one a module imports once", () =>
    Effect.gen(function* () {
      const bad = (key: string) =>
        `import * as Look from "@kutur-kit/strict-css/Look";\n\nexport const bad = Look.make({\n  ${key}: "1.rem",\n});\n`;

      const root = yield* Effect.promise(() =>
        copied("cli-check-all", {
          "styles/a.css.js": bad("inlineSize"),
          "styles/b.css.js": bad("blockSize"),
          // It imports a refused module: the refusal is that module's, said once.
          "styles/c.css.js": `export { bad } from "./a.css.js";\n`,
        }),
      );

      const { code, printed } = yield* run(root, "check", "styles");
      const lines = printed.trim().split("\n");

      expect(code).toBe(1);
      expect(lines).toHaveLength(2);
      expect(lines[0]).toContain(
        `${path.join(root, "styles/a.css.js")}:3:25 SC001 InvalidValue: inlineSize`,
      );
      expect(lines[1]).toContain(
        `${path.join(root, "styles/b.css.js")}:3:25 SC001 InvalidValue: blockSize`,
      );
    }),
  );

  it.effect("check --engines refuses a key fewer engines read, and takes it without", () =>
    Effect.gen(function* () {
      const root = yield* Effect.promise(() =>
        copied("cli-check-engines", {
          "styles/a.css.js": `import * as Look from "@kutur-kit/strict-css/Look";\n\nexport const one = Look.make({\n  baselineSource: "first",\n});\n`,
        }),
      );

      const taken = yield* run(root, "check", "styles");
      const two = yield* run(root, "check", "styles", "--engines", "2");
      const three = yield* run(root, "check", "styles", "--engines", "3");
      const four = yield* run(root, "check", "styles", "--engines", "4");

      expect([taken.code, two.code, three.code]).toEqual([0, 0, 1]);
      expect(three.printed).toContain(
        'SC001 InvalidValue: Look.make: the key "baselineSource" is not taken. Chromium and Firefox alone read it, and this build takes what 3 of the 3 engines read: the option engines.',
      );
      expect(four.code).not.toBe(0);
    }),
  );

  it.effect("check and extract --schemes read the schemes given alone, and state them", () =>
    Effect.gen(function* () {
      // A label whose dark half is 1.66:1 on the dark page.
      const root = yield* Effect.promise(() =>
        copied("cli-schemes", {
          "styles/a.css.js": `import * as Css from "@kutur-kit/strict-css/Css";\nimport * as Look from "@kutur-kit/strict-css/Look";\nimport * as Surface from "@kutur-kit/strict-css/Surface";\n\nexport const ground = Surface.ground("cliGround", { fill: Css.lightDark("#ffffff", "#000000"), ink: Css.lightDark("#171717", "#ededed") });\nexport const html = Surface.page(ground);\nexport const label = Look.make({ color: Css.lightDark("#171717", "#333333") });\n`,
        }),
      );

      const light = yield* run(root, "check", "styles", "--schemes", "light");
      const both = yield* run(root, "check", "styles", "--schemes", "light,dark");
      const fallback = yield* run(root, "check", "styles");

      const extracted = yield* run(
        root,
        "extract",
        "styles",
        "--out",
        "out.css",
        "--schemes",
        "light",
      );

      const css = yield* text(path.join(root, "out.css"));

      expect([light.code, both.code, fallback.code, extracted.code]).toEqual([0, 1, 1, 0]);
      expect(both.printed).toContain("SC112 LowContrast: a.css.js label, dark scheme, at rest");
      expect(fallback.printed).toBe(both.printed);
      expect(css).toMatch(/^@layer sc\{:where\(:root\)\{color-scheme:light;/);
    }),
  );

  // A token group's id is its label and a hash of its definition: one label of two contents is
  // two groups, and one content under two labels in one package is a copy.
  it.effect("check takes one label of two contents in two modules, and refuses a copy", () =>
    Effect.gen(function* () {
      const group = (label: string, value: string) =>
        `import * as Token from "@kutur-kit/strict-css/Token";\n\nexport const twice = Token.vars("${label}", { fg: "${value}" });\n`;

      const root = yield* Effect.promise(() =>
        copied("cli-check-clash", {
          "styles/a.css.js": group("cliTwice", "#010101"),
          "styles/b.css.js": group("cliTwice", "#020202"),
          "copied/a.css.js": group("cliTwice", "#010101"),
          "copied/b.css.js": group("cliTwice", "#010101"),
        }),
      );

      expect(yield* run(root, "check", "styles")).toEqual({
        code: 0,
        printed: "strict-css: 2 style modules, nothing refused\n",
      });

      const copy = yield* run(root, "check", "copied");

      expect(copy.code).toBe(1);
      expect(copy.printed).toContain(
        "SC124 DuplicateGroup: The token groups cliTwice in a.css.js and cliTwice in b.css.js are written alike under one label, so they are one group: a theme of either sets both. Keep one and import it where the other is read, or give one another label to theme the two apart.",
      );
    }),
  );

  it.effect("says of a path that is not there, or holds no style module, that it is so", () =>
    Effect.gen(function* () {
      const root = yield* Effect.promise(() => copied("cli-paths", { "empty/readme.txt": "" }));
      const missing = yield* run(root, "check", "nope");
      const empty = yield* run(root, "check", "empty");
      const none = yield* run(root, "check");

      expect(missing).toEqual({
        code: 1,
        printed: "strict-css: nope is no file and no directory.\n",
      });
      expect(empty).toEqual({
        code: 1,
        printed:
          "strict-css: empty holds no style module: a style module is a file named *.css.ts, *.css.mts, *.css.js or *.css.mjs.\n",
      });
      // No path at all is a usage error of the command's own.
      expect(none.code).not.toBe(0);
      expect(none.printed).not.toContain("nothing refused");
    }),
  );

  it.effect("says of a module only a bundler can run that the command runs it as Node does", () =>
    Effect.gen(function* () {
      const root = yield* Effect.promise(() =>
        copied("cli-bare", {
          "env.css.ts": `import * as Look from "@kutur-kit/strict-css/Look";\n\nexport const card = Look.make({ opacity: import.meta.env.PROD ? 1 : 0.5 });\n`,
        }),
      );

      const { code, printed } = yield* run(root, "check", "env.css.ts");

      expect(code).toBe(1);
      expect(printed).toContain("SC101 ModuleThrew");
      expect(printed).toContain(
        "The strict-css command runs it as Node does, with no bundler: an alias, import.meta.env, an import with no extension and an enum are a Vite build's to take, so such a module is checked by vite build.",
      );
    }),
  );

  // A refusal of extract and of build ends the process with 1 and writes no stylesheet, so a
  // script or a step of CI stops there. A status of 0 read after `| sed` is the status of sed.
  it.effect("ends extract and build with 1 on a refusal, and writes no stylesheet", () =>
    Effect.gen(function* () {
      const bad = `import * as Look from "@kutur-kit/strict-css/Look";\n\nexport const bad = Look.make({\n  inlineSize: "1.rem",\n});\n`;

      const root = yield* Effect.promise(() =>
        copied("cli-refused", { "bad.css.js": bad, "dist/bad.css.js": bad }),
      );

      const extracted = yield* run(root, "extract", "bad.css.js", "--out", "out.css");
      const built = yield* run(root, "build", "dist");

      const written = yield* Effect.promise(() =>
        Promise.all(
          ["out.css", "dist/strict.css", "dist/strict-css.json"].map((file) =>
            readFile(path.join(root, file)).then(
              () => file,
              () => "",
            ),
          ),
        ),
      );

      expect([extracted.code, built.code]).toEqual([1, 1]);
      expect(extracted.printed).toContain("SC001 InvalidValue: inlineSize");
      expect(built.printed).toContain("SC001 InvalidValue: inlineSize");
      expect(written.filter((file) => file !== "")).toEqual([]);
    }),
  );

  it.effect("prints a refusal as one line with its place and ends with 1", () =>
    Effect.gen(function* () {
      const root = yield* Effect.promise(() =>
        copied("cli-check", {
          "bad.css.js": `import * as Look from "@kutur-kit/strict-css/Look";\n\nexport const bad = Look.make({\n  inlineSize: "1.rem",\n});\n`,
        }),
      );

      const { code, printed } = yield* run(root, "check", "bad.css.js");

      expect(code).toBe(1);
      expect(printed.trim()).toMatch(
        new RegExp(
          `^${path.join(root, "bad.css.js")}:3:25 SC001 InvalidValue: inlineSize: "1\\.rem" is not taken\\. [^\\n]*$`,
        ),
      );
    }),
  );
});

describe("strict-css extract and check", () => {
  it.effect("write the stylesheet of some style modules, and print a refusal as one line", () =>
    Effect.gen(function* () {
      const root = yield* Effect.promise(() =>
        copied("extract", {
          "bad.css.ts": `import * as Look from "@kutur-kit/strict-css/Look";\n\nexport const bad = Look.make({ color: "#zz" });\n`,
        }),
      );

      yield* cli("extract", path.join(root, "page.css.ts"), "--out", path.join(root, "out.css"));

      const css = yield* text(path.join(root, "out.css"));
      const before = process.exitCode;

      yield* reported(cli("check", path.join(root, "bad.css.ts")));

      const code = process.exitCode;
      const printed = yield* TestConsole.errorLines;

      process.exitCode = before;

      expect(css).toMatch(/^@layer sc,so;@layer sc\{:where\(:root\)\{/);
      expect(css).toContain("{padding-inline:32px}");
      expect(code).toBe(1);
      expect(printed).toEqual([
        `${path.join(root, "bad.css.ts")}:3:25 SC001 InvalidValue: color: "#zz" is not taken. It takes a color.`,
      ]);
    }),
  );
  // `import()` gives a promise, and a promise resolved with a module that exports `then` calls
  // it: the command took what the function gave for the module, or waited for it for ever.
  it.effect.each([
    { what: "that resolves with other exports", body: "resolve({ look: 1 });" },
    { what: "that never resolves", body: "" },
  ])("check refuses a style module that exports a function then $what", ({ body }) =>
    Effect.gen(function* () {
      const root = yield* Effect.promise(() =>
        copied("check-then", {
          "styles/then.css.ts": `import * as Look from "@kutur-kit/strict-css/Look";\n\nexport const look = Look.make({ opacity: 1 });\n\nexport function then(resolve: (given: object) => void): void {\n  ${body}\n}\n`,
        }),
      );

      const before = process.exitCode;

      yield* reported(cli("check", path.join(root, "styles")));

      const code = process.exitCode;

      process.exitCode = before;

      expect(code).toBe(1);
      expect(yield* TestConsole.errorLines).toEqual([
        `${path.join(root, "styles/then.css.ts")} SC111 NotKept: ${path.join(root, "styles/then.css.ts")}: the export then is not kept: a module that exports then is a promise to import(), which calls it in place of giving the module. A compiled style module holds each export as a literal.`,
      ]);
    }),
  );

  it.effect("extract makes the directory of the file it writes", () =>
    Effect.gen(function* () {
      const root = yield* Effect.promise(() => copied("extract-out", {}));
      const out = path.join(root, "static/nested/app.css");

      yield* cli("extract", path.join(root, "page.css.ts"), "--out", out);

      expect(yield* text(out)).toMatch(/^@layer sc,so;@layer sc\{/);
    }),
  );

  // Round a11y examples: a directory given by a link (`/tmp` on macOS is `/private/tmp`) printed
  // a refusal's place by the real path and the element by the path given, and "1 style modules".
  it.effect("check names a module by its real path, in its place and in its sentence", () =>
    Effect.gen(function* () {
      const root = yield* Effect.promise(() =>
        copied("check-real", {
          "styles/a.css.ts": `import * as Look from "@kutur-kit/strict-css/Look";\n\nexport const faint = Look.make({ color: "#eeeeee" });\n`,
          "styles/sub/b.css.ts": `import * as Look from "@kutur-kit/strict-css/Look";\n\nexport const fainter = Look.make({ color: "#efefef" });\n`,
        }),
      );

      const linked = `${root}-link`;

      yield* Effect.promise(() => symlink(root, linked));

      const before = process.exitCode;

      yield* reported(cli("check", path.join(linked, "styles"), path.join(root, "page.css.ts")));

      process.exitCode = before;

      const printed = yield* TestConsole.errorLines;
      const real = yield* Effect.promise(() => realpath(root));

      expect(printed).toHaveLength(2);
      expect(printed[0]).toMatch(
        new RegExp(
          `^${escaped(path.join(real, "styles/a.css.ts"))}:3:\\d+ SC112 LowContrast: styles/a\\.css\\.ts faint, `,
        ),
      );
      expect(printed[1]).toMatch(
        new RegExp(
          `^${escaped(path.join(real, "styles/sub/b.css.ts"))}:3:\\d+ SC112 LowContrast: styles/sub/b\\.css\\.ts fainter, `,
        ),
      );
    }),
  );

  // Round leftovers1: a look a barrel re-exports was said twice, under the barrel and under the
  // module that made it, both placed in the module.
  it.effect("check says a look a barrel re-exports once, by the module that made it", () =>
    Effect.gen(function* () {
      const root = yield* Effect.promise(() =>
        copied("check-barrel", {
          "styles/low.css.ts": `import * as Look from "@kutur-kit/strict-css/Look";\n\nexport const faint = Look.make({ color: "#eeeeee" });\n`,
          "styles/index.css.ts": `export * from "./low.css.ts";\n`,
        }),
      );

      const before = process.exitCode;

      yield* reported(cli("check", path.join(root, "styles"), path.join(root, "page.css.ts")));

      process.exitCode = before;

      const printed = yield* TestConsole.errorLines;
      const real = yield* Effect.promise(() => realpath(root));

      expect(printed).toHaveLength(1);
      expect(printed[0]).toMatch(
        new RegExp(
          `^${escaped(path.join(real, "styles/low.css.ts"))}:3:\\d+ SC112 LowContrast: styles/low\\.css\\.ts faint, `,
        ),
      );
    }),
  );

  it.effect("check names first the theme its refusals fail under", () =>
    Effect.gen(function* () {
      const root = yield* Effect.promise(() =>
        copied("check-theme", {
          "styles/ink.css.ts": `import * as Surface from "@kutur-kit/strict-css/Surface";\nimport * as Token from "@kutur-kit/strict-css/Token";\n\nexport const ink = Token.vars("cliInk", { text: "#171717" });\n\nexport const a = Surface.own({ label: "cliA", fill: "#ffffff", ink: ink.text });\n\nexport const b = Surface.own({ label: "cliB", fill: "#fafafa", ink: ink.text });\n\nexport const faint = Token.theme(ink, { text: "#aaaaaa" });\n`,
        }),
      );

      const before = process.exitCode;

      yield* reported(cli("check", path.join(root, "styles"), path.join(root, "page.css.ts")));

      process.exitCode = before;

      const printed = yield* TestConsole.errorLines;

      expect(printed).toHaveLength(3);
      expect(printed[0]).toMatch(
        /^strict-css: 2 of the 2 refusals fail under the theme of cliInk made at .+ink\.css\.ts:10:\d+: each reads a color that theme sets, so look at its colors first\.$/,
      );
    }),
  );

  it.effect(
    "check enters no node_modules and no linked directory, so a link back to the start ends",
    () =>
      Effect.gen(function* () {
        const root = yield* Effect.promise(() =>
          copied("check-walk", {
            "styles/own.css.ts": `import * as Look from "@kutur-kit/strict-css/Look";\n\nexport const own = Look.make({ opacity: 1 });\n`,
            // Refused if it were run: it is a dependency's, and not what was asked for.
            "styles/node_modules/other/bad.css.ts": `import * as Look from "@kutur-kit/strict-css/Look";\n\nexport const bad = Look.make({ color: "#zz" });\n`,
          }),
        );

        yield* Effect.promise(() =>
          symlink(path.join(root, "styles"), path.join(root, "styles/again")),
        );
        yield* cli("check", path.join(root, "styles"));

        expect(yield* TestConsole.logLines).toContain(
          "strict-css: 1 style module, nothing refused",
        );
      }),
  );

  // Node names a module by a URL, which spells a space `%20`: read as a path, no package.json
  // was above either file, and the app's surface and the library's were one package's copies
  // (round ids2: SC123 in the CLI and in vite build).
  it.effect(
    "check and a build of an app whose path has a space take a library's surface written again",
    () =>
      Effect.gen(function* () {
        const root = yield* Effect.promise(() =>
          copied("space app", {
            "package.json": JSON.stringify({ name: "space-app", private: true, type: "module" }),
            "node_modules/probe-lib/package.json": JSON.stringify({
              name: "probe-lib",
              version: "1.0.0",
              type: "module",
              exports: { "./chip.css": "./chip.css.js" },
            }),
            "node_modules/probe-lib/chip.css.js": `import * as Look from "@kutur-kit/strict-css/Look";\nimport * as Surface from "@kutur-kit/strict-css/Surface";\n\nexport const chip = Surface.own({ label: "chip", fill: "#eef2ff", ink: "#171717" });\nexport const chipText = Look.make({ color: "#404040", on: [chip] });\n`,
            "src/app.css.ts": `import * as Look from "@kutur-kit/strict-css/Look";\nimport * as Surface from "@kutur-kit/strict-css/Surface";\nimport { chipText } from "probe-lib/chip.css";\n\nexport const tag = Surface.own({ label: "tag", fill: "#eef2ff", ink: "#171717" });\nexport const tagText = Look.make({ color: "#404040", on: [tag] });\nexport const held = { chipText, tag, tagText };\n`,
            "main.ts": `import { held } from "./src/app.css.ts";\n\nconsole.log(held);\n`,
            "server.ts": `export { href } from "virtual:strict-css";\nexport { held } from "./src/app.css.ts";\n`,
          }),
        );

        expect(root).toContain(" ");

        yield* cli("check", path.join(root, "src"));

        expect(yield* TestConsole.logLines).toContain(
          "strict-css: 1 style module, nothing refused",
        );

        const built = yield* Effect.promise(() => both(root, { libraries: ["probe-lib"] }));

        expect(sheet(built.client)[1]).toContain("{background-color:#eef2ff}");
      }),
  );
});
