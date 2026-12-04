// A library: `strict-css build` compiles its style modules in place, keeps each as it was
// authored beside it and writes a stylesheet and a manifest. An app's build runs the authored
// modules in its own pass, so the library's classes are named, checked and written with its own.

import { cp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import path from "node:path";

import * as NodeServices from "@effect/platform-node/NodeServices";
import { afterAll, describe, expect, it, layer as shared } from "@effect/vitest";
import { Context, Effect, Layer, Predicate } from "effect";
import * as Command from "effect/cli/Command";
import * as TestConsole from "effect/testing/TestConsole";

import { command, reported } from "../../src/internal/cli.ts";
import { layer } from "../../src/internal/evaluator-node.ts";
import * as Style from "../../src/Style.ts";
import { built, helper } from "../h.ts";
import { thrown } from "../thrown.ts";
import { both, cleared, copied, refused, sheet, type App } from "./app.ts";
import { consumer, library, tinted } from "./library.ts";

afterAll(cleared);

const cli = (...given: ReadonlyArray<string>) =>
  Command.runWith(command, { version: "0.0.0" })(given).pipe(
    Effect.provide(Layer.merge(layer, NodeServices.layer)),
  );

/** What `consumer` exports of the library and of the app, in an app's server bundle. */
type Held = Readonly<Record<"badge" | "part" | "card" | "indented" | "tinted", string>>;

const isHeld = (value: unknown): value is Held =>
  Predicate.isObject(value) &&
  ["badge", "part", "card", "indented", "tinted"].every((name) => Predicate.isString(value[name]));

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
  it.effect("leaves in each style module its exports as text, with no import", () =>
    Effect.gen(function* () {
      const { dist } = yield* Fixture;
      const badge = yield* text(path.join(dist, "badge.css.js"));
      const tokens = yield* text(path.join(dist, "tokens.css.js"));

      const map = yield* Effect.promise(() =>
        readFile(path.join(dist, "badge.css.js.map"), "utf8").catch(() => "removed"),
      );

      expect(badge).toMatch(
        /^export const badge = "co\d\w{5} di\d\w{5} \?on";\nexport const part = "\^[^"]+";\n$/,
      );
      expect(tokens).toBe("export {};\n");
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
      const [, color = "", display = ""] = /"(co\w+) (di\w+) /.exec(badge) ?? [];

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
      const [color = "", display = ""] = held.badge.split(" ");

      expect(held.badge).toMatch(/^[a-z]\d [a-z]\d \?[a-z]$/);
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

  it.effect("has its part held to the app's names", () =>
    Effect.gen(function* () {
      const h = yield* helper;
      const { app } = yield* Fixture;
      const held = yield* heldBy(app.server);

      const drawn = (over: string) => {
        let classes = "";

        const refusal = thrown(() => {
          // SAFETY: a bundle's exports are text. `Style` takes them under their opaque types.
          const styled = Style.part(held.part as never, [held.badge] as never, over as never);

          classes = built(h.div.pipe(styled)).attrs["class"] ?? "";
        });

        return refusal === "nothing" ? classes : refusal;
      };

      // The app's card sets display, which the library's part denies; its indent does not.
      expect(drawn(held.card)).toBe("StyleViolation Denied");
      expect(drawn(held.indented)).toBe(`${held.badge.replace(/ \?\w+$/, "")} ${held.indented}`);
    }),
  );

  it.effect("lets an app's style module read its token, theme it and call its helper", () =>
    Effect.gen(function* () {
      const { app } = yield* Fixture;
      const held = yield* heldBy(app.server);
      const [, css] = sheet(app.client);
      const [, token = ""] = /:root\{[^}]*?(--[a-z]+):#456/.exec(css) ?? [];
      const classes = held.tinted.split(" ");

      // The token's custom property is one: the badge's color, the theme and the outline read it.
      expect(token).not.toBe("");
      expect(css).toContain(`{color:var(${token})}`);
      expect(css).toContain(`{outline-color:var(${token})}`);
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

  it.effect("is found by an app whose package.json depends on it, with no option", () =>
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
      expect(held.badge).toMatch(/^[a-z]\d [a-z]\d \?[a-z]$/);
    }),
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

  it.effect("gives a class written into its compiled module by hand no rule and no name", () =>
    Effect.gen(function* () {
      // The compiled text is not what an app's build reads: the authored module is. A class
      // forged there, with a declaration its key does not name, is in no stylesheet.
      const { copy, message } = yield* changed("forged", (directory) =>
        writeFile(
          path.join(directory, "dist/badge.css.js"),
          'export const badge = "zi1aaaaa";\nexport const part = "^\\\\? ^$";\n',
        ),
      );

      const held = yield* heldBy(path.join(copy, "dist/server/server.js"));

      expect(message).toBe("nothing was refused");
      expect(held.badge).toMatch(/^[a-z]\d [a-z]\d \?[a-z]$/);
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

      expect(css).toMatch(/^@layer sc\{:root\{/);
      expect(css).toContain("{padding-inline:32px}");
      expect(code).toBe(1);
      expect(printed).toEqual([
        `${path.join(root, "bad.css.ts")}:3:25 SC001 InvalidValue: color: "#zz" is not taken. It takes a color, "inherit".`,
      ]);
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
          "strict-css: 1 style modules, nothing refused",
        );
      }),
  );
});
