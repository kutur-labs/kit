// @vitest-environment node
// effectUiStylex() runs StyleX's Vite plugin in dev and build and its Rollup plugin under Vitest,
// keeping StyleX's own `apply`, which turns StyleX off in dev for devMode "off". It passes StyleX
// the app's options with its own added.
import type { ConfigEnv, Plugin } from "vite";

import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import { build, createServer, resolveConfig } from "vite";
import { describe, expect, it, onTestFinished, vi } from "vitest";

import { effectUiStylex, type Options } from "../src/vite.ts";

const dev: ConfigEnv = { command: "serve", mode: "development" };

const vitest: ConfigEnv = { command: "serve", mode: "test" };

const production: ConfigEnv = { command: "build", mode: "production" };

const applies = (plugin: Plugin | undefined, env: ConfigEnv) =>
  Predicate.isFunction(plugin?.apply) ? plugin.apply({}, env) : undefined;

// The Lightningcss that StyleX's plugin runs, whose feature flags its options take.
const { Features } = Schema.decodeUnknownSync(
  Schema.Struct({ Features: Schema.Struct({ OklabColors: Schema.Int }) }),
)(createRequire(import.meta.resolve("@stylexjs/unplugin"))("lightningcss"));

// The CSS and the JavaScript a build of test/app writes, in production unless `mode` says
// otherwise, without whitespace.
const built = async (plugins: Array<Plugin>, mode = "production") => {
  const bundle = await build({
    configFile: false,
    logLevel: "silent",
    mode,
    root: fileURLToPath(new URL("app/", import.meta.url)),
    build: { write: false },
    plugins,
  });

  if (!("output" in bundle)) throw new Error("The build of test/app returned no single output.");

  const joined = (files: ReadonlyArray<string>) => files.join("").replaceAll(/\s/g, "");

  return {
    css: joined(
      bundle.output.flatMap((file) =>
        file.type === "asset" && file.fileName.endsWith(".css") && Predicate.isString(file.source)
          ? [file.source]
          : [],
      ),
    ),
    js: joined(bundle.output.flatMap((file) => (file.type === "chunk" ? [file.code] : []))),
  };
};

// A document with a script from public/, which Vite refuses to transform and the browser loads as
// it is, written with its type last and unquoted, then the client entry twice, a script from
// another origin, a relative one and Vite's client.
const page =
  '<!doctype html><html><head><meta charset="utf-8"><script src="/analytics.js" type=module></script></head><body><script type="module" src="/entry.ts"></script><script type="module" src="/entry.ts"></script><script type="module" src="//cdn.example/lib.js"></script><script type="module" src="./relative.ts"></script><script type="module" src="/@vite/client"></script></body></html>';

// A dev server over an app whose entry imports stylesheets directly, as a value, through a
// re-exported module and a named re-export, and a module from another origin, which Vite's module
// graph does not know.
const devServer = async (base: string) => {
  const root = await mkdtemp(join(tmpdir(), "effect-ui-stylex-dev-"));
  onTestFinished(() => rm(root, { recursive: true, force: true }));

  const files = {
    "entry.ts":
      'import "./first.css";\nimport inline from "./value.css?inline";\nimport "https://cdn.example/lib.js";\nexport * from "./reexported.ts";\nexport { b } from "./named.ts";\nexport const local = 1;\nconsole.log(inline);\n',
    // A module that accepts updates imports Vite's client, which the walk must not follow. It
    // imports a stylesheet the entry has too.
    "reexported.ts":
      'import "./first.css";\nimport "./second.css";\nimport "./shared.ts";\nexport const a = 1;\nimport.meta.hot?.accept();\n',
    "named.ts": 'import "./third.css";\nimport "./shared.ts";\nexport const b = 2;\n',
    "shared.ts": "export const shared = 1;\n",
    "relative.ts": 'import "./relative.css";\n',
    "public/analytics.js": "console.log(1);\n",
  };

  await mkdir(join(root, "public"));

  for (const [name, code] of Object.entries(files)) await writeFile(join(root, name), code);

  for (const name of ["first", "value", "second", "third", "relative"]) {
    await writeFile(join(root, `${name}.css`), `.${name} { color: red; }\n`);
  }

  const server = await createServer({
    configFile: false,
    logLevel: "silent",
    root,
    base,
    plugins: effectUiStylex(),
    // Pre-transforms would transform the client's imports whatever the walk does.
    server: { middlewareMode: true, ws: false, preTransformRequests: false },
  });

  onTestFinished(() => server.close());
  // As a browser that loaded a page before does.
  await server.transformRequest("/@vite/client");

  return server;
};

describe("effectUiStylex", () => {
  const [vite, rollup] = effectUiStylex();

  for (const [name, env, expected] of [
    ["dev", dev, { vite: true, rollup: false }],
    ["Vitest", vitest, { vite: false, rollup: true }],
    ["build", production, { vite: true, rollup: false }],
  ] as const) {
    it(`applies one StyleX plugin in ${name}`, () => {
      expect({ vite: applies(vite, env), rollup: applies(rollup, env) }).toEqual(expected);
    });
  }

  it('keeps StyleX off in dev with devMode "off"', () => {
    const [offVite, offRollup] = effectUiStylex({ devMode: "off" });

    expect({ vite: applies(offVite, dev), rollup: applies(offRollup, dev) }).toEqual({
      vite: false,
      rollup: false,
    });
  });

  it("loads this package and the components through Vite for server rendering and Vitest", async () => {
    const config = await resolveConfig({ configFile: false, plugins: effectUiStylex() }, "serve");

    expect(config.ssr.noExternal).toEqual(
      expect.arrayContaining(["@kutur-kit/effect-ui-stylex", "@kutur-kit/effect-ui"]),
    );
  });

  // Under Vitest the compiled modules insert their CSS through this module, which Vite would
  // otherwise find mid-run and reload the tests for. test/app/dialog-audit.ts sees the CSS.
  it("pre-bundles StyleX's style injection under Vitest alone", async () => {
    const included = async (mode: string) =>
      (await resolveConfig({ configFile: false, mode, plugins: effectUiStylex() }, "serve"))
        .optimizeDeps.include ?? [];

    expect({ vitest: await included("test"), dev: await included("development") }).toEqual({
      vitest: ["@stylexjs/stylex/lib/stylex-inject"],
      dev: [],
    });
  });

  // A build in mode "test" applies the plugins Vitest runs. Its CSS cannot tell the two apart: it
  // may hold rules that StyleX collected in an earlier build of the process.
  it("lets the app turn runtimeInjection off under Vitest", async () => {
    const injects = async (options?: Options) =>
      (await built(effectUiStylex(options), "test")).js.includes("{inset:0}");

    expect({ byDefault: await injects(), off: await injects({ runtimeInjection: false }) }).toEqual(
      { byDefault: true, off: false },
    );
  });

  // StyleX's Vite plugin keeps the packages it compiles out of dependency pre-bundling.
  it("compiles the app's externalPackages along with its own two, and nothing else", async () => {
    const excluded = async (options?: Options) =>
      (await resolveConfig({ configFile: false, plugins: effectUiStylex(options) }, "serve"))
        .optimizeDeps.exclude;

    expect({
      byDefault: await excluded(),
      withOne: await excluded({ externalPackages: ["@acme/tokens"] }),
    }).toEqual({
      byDefault: ["@kutur-kit/effect-ui-stylex", "@kutur-kit/effect-ui"],
      withOne: ["@kutur-kit/effect-ui-stylex", "@kutur-kit/effect-ui", "@acme/tokens"],
    });
  });

  // Pre-bundling would bundle an installed copy uncompiled. Vite serves a linked one as source,
  // and excluding it would hide its imports from the dependency scan, which reloads the tests.
  it("keeps installed packages alone out of pre-bundling under Vitest, not a linked or a missing one", async () => {
    const root = await mkdtemp(join(tmpdir(), "effect-ui-stylex-vite-"));
    onTestFinished(() => rm(root, { recursive: true, force: true }));
    // Like this package and the components, neither exports ./package.json.
    const manifest = (name: string) => JSON.stringify({ name, exports: { ".": "./index.js" } });
    await mkdir(join(root, "node_modules/@acme/tokens"), { recursive: true });
    await writeFile(join(root, "node_modules/@acme/tokens/package.json"), manifest("@acme/tokens"));
    await mkdir(join(root, "linked"));
    await writeFile(join(root, "linked/package.json"), manifest("@acme/linked"));
    await symlink(join(root, "linked"), join(root, "node_modules/@acme/linked"));

    const config = await resolveConfig(
      {
        configFile: false,
        root,
        mode: "test",
        plugins: effectUiStylex({
          externalPackages: ["@acme/tokens", "@acme/linked", "@acme/not-installed"],
        }),
      },
      "serve",
    );

    expect(config.optimizeDeps.exclude).toEqual(["@acme/tokens"]);
  });

  // Vite serves the installed components as they are, and with them the effect/ui/kit modules
  // they import, each with a second copy of effect/ui beside the app's pre-bundled one. The
  // packed app of the gallery's test:packed holds the failure that follows; this holds the list.
  it("pre-bundles effect/ui/kit's modules for installed components, not for this package alone or linked components", async () => {
    const components = "@kutur-kit/effect-ui";

    const included = async (place: (root: string) => Promise<void>) => {
      const root = await mkdtemp(join(tmpdir(), "effect-ui-stylex-vite-"));
      onTestFinished(() => rm(root, { recursive: true, force: true }));
      // The entry, two components, a declaration and a module the package keeps to itself.
      await mkdir(join(root, "node_modules/effect/dist/ui/kit/internal"), { recursive: true });

      for (const file of ["index.js", "Dialog.js", "Dialog.d.ts", "Tabs.js", "internal/id.js"]) {
        await writeFile(join(root, "node_modules/effect/dist/ui/kit", file), "");
      }

      await mkdir(join(root, "node_modules/@kutur-kit/effect-ui-stylex"), { recursive: true });
      await place(root);

      const config = await resolveConfig(
        { configFile: false, root, plugins: effectUiStylex() },
        "serve",
      );

      return config.optimizeDeps.include ?? [];
    };

    expect({
      installed: await included((root) =>
        mkdir(join(root, "node_modules", components), { recursive: true }).then(() => undefined),
      ),
      alone: await included(() => Promise.resolve()),
      linked: await included(async (root) => {
        await mkdir(join(root, "linked"));
        await symlink(join(root, "linked"), join(root, "node_modules", components));
      }),
    }).toEqual({
      installed: ["effect/ui/kit", "effect/ui/kit/Dialog", "effect/ui/kit/Tabs"],
      alone: [],
      linked: [],
    });
  });

  // Vite's client adds a script's stylesheets only once the script runs. A document names its
  // client entry without `base`, and Vite adds it to the document's URLs after the plugin runs.
  for (const base of ["/", "/app/"]) {
    it(`links the stylesheets a document's scripts import ahead of StyleX's in dev, under base ${base}`, async () => {
      const server = await devServer(base);
      // The modules the walk asks Vite to transform.
      const walked = vi.spyOn(server.environments.client, "transformRequest");

      const html = await server.transformIndexHtml("/", page);

      // Each stylesheet once, in the order the browser evaluates the modules that import them:
      // not the one imported as a value, and not the one behind a relative script.
      expect(
        Array.from(html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g), ([, href]) => href),
      ).toEqual([
        `${base}first.css`,
        `${base}second.css`,
        `${base}third.css`,
        `${base}virtual:stylex.css`,
      ]);

      // The head's elements: Vite's client, the document's own two, then the links, at the end of
      // the head and before the two StyleX adds.
      expect(
        Array.from(
          html.slice(0, html.indexOf("</head>")).matchAll(/<([a-z]+)[ >]/g),
          ([, tag]) => tag,
        ),
      ).toEqual([
        "html",
        "head",
        "script",
        "meta",
        "script",
        "link",
        "link",
        "link",
        "script",
        "link",
      ]);

      // Each module once, though the document names the entry twice and two modules import the
      // shared one. Not Vite's client, nor a script from another origin or a relative one.
      expect(walked.mock.calls.map(([url]) => url)).toEqual([
        "/analytics.js",
        "/entry.ts",
        "/reexported.ts",
        "/shared.ts",
        "/named.ts",
      ]);
    });
  }

  // On a cold start Vite holds the first pre-bundle until the modules requested so far have been
  // transformed, and StyleX's transform waits for the pre-bundle of what a module imports. A walk
  // that transformed test/app's entry before then waited for itself, and the server answered
  // nothing from then on, a stop signal included. A tab left open reloads as the server restarts.
  it("answers a document that arrives as a server with no dependency cache starts", async () => {
    const cacheDir = await mkdtemp(join(tmpdir(), "effect-ui-stylex-cache-"));
    onTestFinished(() => rm(cacheDir, { recursive: true, force: true }));

    const server = await createServer({
      configFile: false,
      logLevel: "silent",
      root: fileURLToPath(new URL("app/", import.meta.url)),
      cacheDir,
      plugins: effectUiStylex(),
      server: { middlewareMode: true, ws: false },
    });

    // A server whose walk waits for itself never closes either.
    onTestFinished(() => {
      void server.close();
    });

    const answered = await Promise.race([
      server.transformIndexHtml(
        "/",
        '<!doctype html><html><head></head><body><script type="module" src="/index.ts"></script></body></html>',
      ),
      delay(5000, "No document after five seconds."),
    ]);

    expect(answered).toContain('<link rel="stylesheet" href="/virtual:stylex.css">');
  });

  // The dependency optimizer finishing mid-walk fails a transform with this code.
  it("walks again when a transform fails on an outdated pre-bundle", async () => {
    const server = await devServer("/");

    const client = server.environments.client;
    const transform = client.transformRequest.bind(client);
    const transforms = vi.spyOn(client, "transformRequest");

    // Fails the entry's first transform, and no transform after it.
    transforms.mockImplementation((url) =>
      url === "/entry.ts" && transforms.mock.calls.filter(([asked]) => asked === url).length === 1
        ? Promise.reject(
            Object.assign(new Error("outdated"), { code: "ERR_OUTDATED_OPTIMIZED_DEP" }),
          )
        : transform(url),
    );

    const html = await server.transformIndexHtml("/", page);

    expect(
      Array.from(html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g), ([, href]) => href),
    ).toEqual(["/first.css", "/second.css", "/third.css", "/virtual:stylex.css"]);
  });

  it("walks once when the walk fails for another reason, and reports the failure", async () => {
    const server = await devServer("/");

    const graph = server.environments.client.moduleGraph;
    const known = graph.getModuleByUrl.bind(graph);
    const lookups = vi.spyOn(graph, "getModuleByUrl");

    // Fails the walk's first lookup of the stylesheet, and no lookup after it.
    lookups.mockImplementation((url) =>
      url === "/first.css" && lookups.mock.calls.filter(([asked]) => asked === url).length === 1
        ? Promise.reject(new Error("The module graph failed."))
        : known(url),
    );

    await expect(server.transformIndexHtml("/", page)).rejects.toThrow("The module graph failed.");
  });

  it("links a document's stylesheets in dev alone", () => {
    const links = effectUiStylex().find((plugin) => plugin.name.endsWith(":dev-stylesheets"));

    expect({
      dev: applies(links, dev),
      vitest: applies(links, vitest),
      build: applies(links, production),
    }).toEqual({ dev: true, vitest: false, build: false });
  });

  it("names each plugin of its own after the package", () => {
    expect(
      effectUiStylex().flatMap(({ name }) => (name.startsWith("@kutur-kit/") ? [name] : [])),
    ).toEqual([
      "@kutur-kit/effect-ui-stylex:test-injection",
      "@kutur-kit/effect-ui-stylex:shared-ui-kit",
      "@kutur-kit/effect-ui-stylex:ssr",
      "@kutur-kit/effect-ui-stylex:dev-stylesheets",
      "@kutur-kit/effect-ui-stylex:client-css",
    ]);
  });

  // StyleX appends its rules to the client's CSS file, and a build without one links none.
  describe("a build whose entry imports no CSS file", () => {
    const bundled = async (ssr: boolean) => {
      const root = await mkdtemp(join(tmpdir(), "effect-ui-stylex-build-"));
      onTestFinished(() => rm(root, { recursive: true, force: true }));
      await writeFile(join(root, "entry.ts"), "console.log(1);\n");

      return build({
        configFile: false,
        logLevel: "silent",
        root,
        build: { write: false, ssr, rolldownOptions: { input: join(root, "entry.ts") } },
        plugins: effectUiStylex(),
      });
    };

    it("fails for the client, and says what to add", async () => {
      await expect(bundled(false)).rejects.toThrow(
        "Import a CSS file from the client entry or link one from index.html, even an empty one. StyleX appends its rules, this package's included, to that file; without one, the pages link no StyleX CSS.",
      );
    });

    it("passes for a server, which links no CSS", async () => {
      await expect(bundled(true)).resolves.toBeDefined();
    });
  });

  // Chrome 80 has neither inset, oklch() nor light-dark(). Its targets expand inset; the app's
  // exclude keeps oklch() and the package's keeps light-dark().
  it("passes the app's Lightningcss options with its own exclusion of light-dark()", async () => {
    const { css } = await built(
      effectUiStylex({
        lightningcssOptions: { targets: { chrome: 80 << 16 }, exclude: Features.OklabColors },
      }),
    );

    expect(css).toContain("{top:0;bottom:0;left:0;right:0;");
    expect(css).toContain("{background-color:oklch(");
    expect(css).toContain("{color:light-dark(");
  });

  // Lightningcss lowers :dir(rtl) to a list of :lang() selectors, under StyleX's default targets
  // too. A style then follows the page's language: Arabic text in a `dir="ltr"` element is drawn
  // as right-to-left, and a `dir="rtl"` element of an English page as left-to-right.
  for (const [targets, lightningcssOptions] of [
    ["StyleX's default targets", {}],
    ["Chrome 80", { targets: { chrome: 80 << 16 } }],
  ] as const) {
    it(`keeps a :dir() condition as written, under ${targets}`, async () => {
      const { css } = await built(effectUiStylex({ lightningcssOptions }));

      expect(css).toMatch(/:dir\(rtl\)[^{,]*\{rotate:-90deg/);
      expect(css).not.toContain(":lang(");
    });
  }
});
