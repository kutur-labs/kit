import {
  access,
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { Predicate } from "effect";
import {
  build,
  createBuilder,
  createServer,
  parseSync,
  type InlineConfig,
  type Plugin,
  type Rolldown,
} from "vite";
import { afterEach, describe, expect, test } from "vitest";

import * as Vite from "../src/Vite.ts";

const options = { locales: ["en", "pl"], default: "en" };
const rules = { fileName: "cart.ts", locales: options.locales, defaultLocale: "en", locale: "pl" };

describe("pruneSource", () => {
  test("edits only translation sites, even after multi-byte text and surrogate pairs", () => {
    const labels = 'const labels = { en: "English", pl: "Polski" };';

    const result = Vite.pruneSource(
      `
      const heading = "Zażółć gęślą jaźń 🛒";
      ${labels}
      App.catalog("cart", {
        title: { ["en"]: "Cart", pl: "Koszyk 🛒" },
        save: App.message({}, { en({ m }) { return m\`Save\`; }, pl: "Zapisz" }),
      });
      App.message({}, { en, pl });
      App.localizedModule({ en: () => import("./english"), pl: () => import("./polish") });
    `,
      rules,
    );

    expect(result.edits).toBe(4);
    expect(result.code).toContain(labels);
    expect(result.code).toContain('const heading = "Zażółć gęślą jaźń 🛒";');
    expect(result.code).toContain('pl: "Koszyk 🛒"');
    expect(result.code).toContain('pl: "Zapisz"');
    expect(result.code).toContain('pl: () => import("./polish")');
    expect(result.code).not.toMatch(/Cart|Save|english/);
    expect(result.code).toMatch(/"en": \w+, pl \}/);
    expect(parseSync("cart.ts", result.code).errors).toEqual([]);
  });

  test("drops default messages but retains params, slots and imported definitions", () => {
    const result = Vite.pruneSource(
      `
      import { Catalog } from "@kutur-kit/i18n";
      import { imported } from "./shared";
      class App extends Catalog.Service<App>()("cart", { locales: ["en", "pl"], default: "en" }) {}
      const title = "Cart";
      const base = App.defineCatalog("cart", {
        title, save: "Save", imported,
        total: { params: { count: Param.integer() }, slots: { bold: Slot.wrap }, message: "Total" },
      });
      App.assembleCatalog(base, { pl: polish });
    `,
      rules,
    );

    expect(result.edits).toBe(3);
    expect(result.code).toMatch(/"title": \w+, save: \w+, imported,/);
    expect(result.code).toContain("params: { count: Param.integer() }, slots: { bold: Slot.wrap }");
    expect(result.code).not.toMatch(/"Save"|"Total"/);
    expect(result.code).toContain("App.assembleCatalog(base, { pl: polish })");

    const english = Vite.pruneSource("App.assembleCatalog(base, { pl: polish })", {
      ...rules,
      locale: "en",
    });

    expect(english.edits).toBe(1);
    expect(english.code).not.toContain("polish");
  });

  test("keeps the shebang and directives first and imports a fresh sentinel binding", () => {
    const prologue = '#!/usr/bin/env node\n"use strict";\n"use client";\n';

    const code =
      prologue + 'const __kitI18nPruned = 1;\nApp.message({}, { en: "Cart", pl: "Koszyk" });';

    const result = Vite.pruneSource(code, rules);
    expect(result.code.startsWith(prologue + "import ")).toBe(true);
    expect(result.code).toMatch(
      /import \{ pruned as (?!__kitI18nPruned )(\w+) \} from "@kutur-kit\/i18n\/Catalog";[\s\S]*"en": \1,/,
    );
    expect(parseSync("cart.ts", result.code).errors).toEqual([]);
  });

  test("keeps inherited texts and prunes quoted regional keys only for other builds", () => {
    const code = 'App.message({}, { en: "Color", "en-GB": "Colour", pl: "Kolor" });';
    const regional = { ...rules, locales: ["en", "en-GB", "pl"], inherits: { "en-GB": "en" } };
    const uk = Vite.pruneSource(code, { ...regional, locale: "en-GB" });
    expect(uk.edits).toBe(1);
    expect(uk.code).toContain('en: "Color", "en-GB": "Colour"');
    expect(uk.code).not.toContain("Kolor");
    const pl = Vite.pruneSource(code, regional);
    expect(pl.edits).toBe(2);
    expect(pl.code).not.toMatch(/Color|Colour/);
  });

  test("leaves source byte-identical if the active locale inherits every other locale", () => {
    const code = 'App.message({}, { en: "Color", "en-GB": "Colour" });';
    expect(
      Vite.pruneSource(code, {
        ...rules,
        locales: ["en", "en-GB"],
        locale: "en-GB",
        inherits: { "en-GB": "en" },
      }),
    ).toEqual({ code, edits: 0, changed: false });
  });

  test.each([
    'App.message({}, { en: "Cart", pl: "Koszyk" }); const =',
    'const labels = { en: "English", pl: "Polski" };',
  ])("returns an untouched module for %s", (code) => {
    expect(Vite.pruneSource(code, rules)).toEqual({ code, edits: 0, changed: false });
  });

  // Each binds `App` to something else around the first call. The second one is the service's.
  test.each([
    ["a parameter", "const log = (App: Logger) => CALL;"],
    ["a destructured parameter", "function log({ logger: App }: Tools) { CALL; }"],
    ["a parameter with a default", "const log = (App = console) => CALL;"],
    ["a rest parameter", "const log = (...App: Array<Logger>) => CALL;"],
    ["a method's parameter", "const tools = { log(App: Logger) { CALL; } };"],
    ["a constructor's property", "class Tool { constructor(private App: Logger) { CALL; } }"],
    ["a caught error", "try { run(); } catch (App) { CALL; }"],
    ["a loop's constant", "for (const [App] of loggers) CALL;"],
    ["a block's constant", "{ const { a: { App } } = tools; CALL; }"],
    ["a var declared after the call", "function log() { CALL; if (ready) { var App = logger; } }"],
    ["a local function", "{ CALL; function App() {} }"],
    ["a local class", "{ class App extends Logger {} CALL; }"],
    ["a class expression's own name", "const Tool = class App { run() { CALL; } };"],
    ["a switch's constant", "switch (kind) { case 1: const App = logger; default: CALL; }"],
  ])("leaves a call alone where %s shadows the service", (_, shadowing) => {
    const code = `
      import { App } from "./app";
      ${shadowing.replace("CALL", 'App.message({ id: 1 }, { en: "LOGGED", pl: "Polski" })')}
      App.message({}, { en: "TRANSLATED", pl: "Polski" });
    `;

    for (const services of [["App"], undefined]) {
      const result = Vite.pruneSource(code, { ...rules, services });
      expect(result.edits).toBe(1);
      expect(result.code).toContain("LOGGED");
      expect(result.code).not.toContain("TRANSLATED");
    }
  });

  test("prunes a service listed by name, at the end of a path or declared in the module", () => {
    const call = '.message({}, { en: "English", pl: "Polski" });';

    const edits = (code: string, services: ReadonlyArray<string>) =>
      Vite.pruneSource(code + call, { ...rules, services }).edits;

    expect(edits('import { App } from "./app"; App', ["App"])).toBe(1);
    expect(edits('import * as i18n from "./app"; i18n.App', ["App"])).toBe(1);
    expect(edits('import * as i18n from "./app"; i18n.App', ["i18n.App"])).toBe(1);
    expect(edits("const App = makeLogger(); App", ["App"])).toBe(0);
    expect(edits("config.App.logger", ["App"])).toBe(0);
    expect(edits("App.logger", ["App"])).toBe(0);
    expect(edits("MyApp", ["App"])).toBe(0);
    expect(
      edits(
        'const Shop = class extends Catalog.Service()("shop", {}) {}; import { Catalog } from "@kutur-kit/i18n"; Shop',
        [],
      ),
    ).toBe(1);
  });

  // The receiver is listed as a service, so the shape of the arguments alone decides.
  test.each([
    'App.message({}, { ...meta, en: "English" })',
    'App.message({}, { [key]: "Any", en: "English" })',
    'App.message({}, { en: "English", extra: 1 })',
    'App.message("info", { en: "English", pl: "Polski" })',
    'App.message(`info ${id}`, { en: "English", pl: "Polski" })',
    'App.message("info", { en: "English", extra: 1 })',
    'App.assembleCatalog(base, { en: english, note: "English" })',
    'App.localizedModule({ en: () => import("./english"), ...rest })',
    'App.catalog("cart", { title: { en: "English", hint: "Hint" } })',
  ])("leaves arguments that are not keyed by locale alone in %s", (code) => {
    for (const services of [["App"], undefined]) {
      expect(Vite.pruneSource(code, { ...rules, services })).toEqual({
        code,
        edits: 0,
        changed: false,
      });
    }
  });

  test("prunes the locale maps of a listed service's catalog beside an entry that is none", () => {
    const result = Vite.pruneSource(
      'App.catalog("cart", { title: { en: "CART", pl: "Koszyk" }, odd: { ...shared, en: "ODD" } })',
      { ...rules, services: ["App"] },
    );

    expect(result.edits).toBe(1);
    expect(result.code).not.toContain("CART");
    expect(result.code).toContain("ODD");
  });

  test.each([
    [
      "an import",
      'import { greeting } from "./shared"; function f() { const greeting = "local"; }',
    ],
    ["a reassigned variable", 'let greeting = "fallback"; greeting = { params, message };'],
    ["a var", 'var greeting = "fallback";'],
    ["a destructured default", 'const { greeting = "fallback" } = shared;'],
    ["a text with a hole", "const greeting = `Hello ${name}`;"],
  ])("keeps a default that %s holds and drops a constant text", (_, binding) => {
    const result = Vite.pruneSource(
      `
      import { App } from "./app";
      ${binding}
      const title = "Cart";
      const base = App.defineCatalog("cart", { greeting, title });
    `,
      { ...rules, services: ["App"] },
    );

    expect(result.edits).toBe(1);
    expect(result.code).toMatch(/\{ greeting, "title": \w+ \}/);
  });

  test("keeps a default that a parameter holds where a constant text has its name", () => {
    const code = `
      import { App } from "./app";
      const greeting = "Hello";
      const make = (greeting) => App.defineCatalog("cart", { greeting });
    `;

    expect(Vite.pruneSource(code, { ...rules, services: ["App"] }).changed).toBe(false);
  });
});

describe("plugin configuration", () => {
  test.each([
    { local: "pl" },
    { locales: ["en", "PL"] },
    { locales: ["en", "en"] },
    { default: "de" },
    { locales: ["en", "pl", "de"], inherits: { pl: "de", de: "pl" } },
    { locale: "de" },
    { locale: { client_en: "en", client_de: "de" } },
  ])("rejects %j before building", (invalid) => {
    expect(() => Vite.i18n({ ...options, ...invalid })).toThrow(TypeError);
  });

  test.each(["{", '{"version":1,"locales":["en"],"default":"en","chunks":{"en":"file.js"}}'])(
    "rejects an invalid manifest %s",
    (raw) => {
      expect(() => Vite.parseManifest(raw)).toThrow(TypeError);
    },
  );

  test("takes a record of locales that leaves an environment out", () => {
    expect(() =>
      Vite.i18n({ ...options, locale: { client_pl: "pl", client: undefined } }),
    ).not.toThrow();
  });

  test.each([
    ["no locale", { locales: [] }],
    ["a path", { locales: ["../evil"] }],
    ["a tag that differs only by case", { locales: ["en-GB", "en-gb"] }],
    ["a repeated locale", { locales: ["en", "en"] }],
    ["a name with a dash", { envName: (locale: string) => `client-${locale}` }],
    ["an empty name", { envName: () => "" }],
    ["one name for two locales", { envName: () => "client" }],
  ])("refuses environments for %s", (_, invalid) => {
    expect(() =>
      Vite.localeEnvironments({ locales: ["en", "pl"], input: "main.js", ...invalid }),
    ).toThrow(TypeError);
  });

  test("names an environment and a directory for each locale", () => {
    const environments = Vite.localeEnvironments({
      locales: ["en-GB", "pl"],
      input: "main.js",
      outDir: "out/",
      envName: (locale) => `$${locale.replace("-", "")}`,
    });

    expect(
      Object.entries(environments).map(([name, { build: built }]) => [name, built?.outDir]),
    ).toEqual([
      ["$enGB", "out/en-GB"],
      ["$pl", "out/pl"],
    ]);
  });
});

const service = `
  import { Catalog } from "@kutur-kit/i18n";
  export class App extends Catalog.Service()("fixture/App", { locales: ["en", "pl"], default: "en" }) {}
`;

const render = "export const render = (locale) => App.forLocale(locale).text(cart.title);";

const colocated = `
  ${service}
  const cart = App.catalog("cart", { title: { en: "CART_EN_ONLY", pl: "KOSZYK_PL_ONLY" } });
  ${render}
`;

const roots: Array<string> = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

const fixture = async (
  entry: string,
  plugin: Vite.I18nViteOptions,
  files: Readonly<Record<string, string>> = {},
  main = "main.js",
) => {
  // The real path, since a module's id has it: macOS links its temporary directory.
  const root = await realpath(await mkdtemp(path.join(tmpdir(), "kit-i18n-vite-")));
  roots.push(root);
  await mkdir(path.join(root, "node_modules/@kutur-kit"), { recursive: true });
  await symlink(
    path.resolve(import.meta.dirname, ".."),
    path.join(root, "node_modules/@kutur-kit/i18n"),
    "dir",
  );

  for (const [name, source] of Object.entries({ ...files, [main]: entry })) {
    await mkdir(path.dirname(path.join(root, name)), { recursive: true });
    await writeFile(path.join(root, name), source);
  }

  return {
    root,
    configFile: false,
    logLevel: "error",
    plugins: [Vite.i18n(plugin)],
    build: {
      minify: false,
      rolldownOptions: {
        input: path.join(root, main),
        preserveEntrySignatures: "allow-extension",
        output: { entryFileNames: "main.mjs" },
      },
    },
  } satisfies InlineConfig;
};

type Fixture = Awaited<ReturnType<typeof fixture>>;

const buildAll = async (config: InlineConfig): Promise<ReadonlyArray<Rolldown.RolldownOutput>> => {
  const result = await build(config);

  if ("close" in result) throw new Error("Expected a build that does not watch");

  return [result].flat();
};

const chunksIn = ({ output }: Rolldown.RolldownOutput): ReadonlyArray<Rolldown.OutputChunk> =>
  output.filter((item) => item.type === "chunk");

const bundle = async (config: InlineConfig) => {
  const [first, ...others] = await buildAll(config);

  if (first === undefined || others.length > 0) throw new Error("Expected one Vite output");

  return chunksIn(first);
};

const execute = async ({ root }: Pick<Fixture, "root">, out = "dist") => {
  const loaded: unknown = await import(path.join(root, out, "main.mjs"));

  // SAFETY: Each executable fixture exports the render function above.
  return (loaded as { readonly render: (locale: string) => string }).render;
};

const manifestPath = ({ root }: Pick<Fixture, "root">) =>
  path.join(root, "dist/.vite/i18n-manifest.json");

const readManifest = async (config: Pick<Fixture, "root">) =>
  Vite.parseManifest(await readFile(manifestPath(config), "utf8"));

// The chunk that holds a module, found by the module's file name.
const chunkOf = (chunks: ReadonlyArray<Rolldown.OutputChunk>, file: string) => {
  const chunk = chunks.find(({ moduleIds }) =>
    moduleIds.some((id) => id.split(/[\\/]/).at(-1) === file),
  );

  if (!chunk) throw new Error(`No chunk holds ${file}`);

  return chunk;
};

// Pages of two locales, loaded on demand. One is named for its locale, the other translates to it.
const lazyEntry = `
  import { App } from "./service.js";
  export const pages = App.localizedModule({
    en: () => import("./page.en.js"),
    pl: () => import("./polish.js"),
  });
`;

const polish = `
  import { App, base } from "./service.js";
  export const page = App.localeTranslations(base, "pl", { title: "DOM_PL_ONLY" });
`;

const lazyFiles = {
  "service.js": service + '\nexport const base = App.defineCatalog("home", { title: "Home" });',
  "page.en.js":
    'import { base } from "./service.js"; export { base }; export const title = "HOME_EN_ONLY";',
  "polish.js": polish,
};

describe("Vite builds", { timeout: 60_000 }, () => {
  test.each([
    ["pl", "KOSZYK_PL_ONLY", "en", "CART_EN_ONLY"],
    ["en", "CART_EN_ONLY", "pl", "KOSZYK_PL_ONLY"],
  ])(
    "ships only %s and refuses to render a discarded translation",
    async (locale, kept, other, dropped) => {
      const config = await fixture(colocated, { ...options, locale });

      for (const chunk of await bundle(config)) expect(chunk.code).not.toContain(dropped);
      const translate = await execute(config);
      expect(translate(locale)).toBe(kept);
      expect(() => translate(other)).toThrow(
        expect.toSatisfy(
          (error) =>
            Predicate.isTagged(error, "I18nFormattingError") &&
            Predicate.hasProperty(error, "locale") &&
            error.locale === other,
        ),
      );
    },
  );

  test("keeps both translations on the server unless pruneServer is set", async () => {
    const config = await fixture(colocated, { ...options, locale: "pl", pruneServer: false });
    const ssr = { ...config, build: { ...config.build, ssr: true } };
    await bundle(ssr);
    const translate = await execute(config);
    expect(translate("en")).toBe("CART_EN_ONLY");
    expect(translate("pl")).toBe("KOSZYK_PL_ONLY");

    const [pruned] = await bundle({
      ...ssr,
      plugins: [Vite.i18n({ ...options, locale: "pl", pruneServer: true })],
    });

    expect(pruned?.code).toContain("KOSZYK_PL_ONLY");
    expect(pruned?.code).not.toContain("CART_EN_ONLY");
  });

  test.each([
    [undefined, true],
    [true, false],
  ])("serves a dev module with pruneInDev %s", async (pruneInDev, hasEnglish) => {
    const config = await fixture(colocated, { ...options, locale: "pl", pruneInDev });

    const server = await createServer({
      ...config,
      appType: "custom",
      optimizeDeps: { noDiscovery: true },
      server: { middlewareMode: true, ws: false, watch: null },
    });

    try {
      const served = await server.environments.client.transformRequest("/main.js");
      expect(served?.code).toContain("KOSZYK_PL_ONLY");
      expect(served?.code.includes("CART_EN_ONLY")).toBe(hasEnglish);
    } finally {
      await server.close();
    }
  });

  test("prunes a TypeScript module after Vite has transformed it", async () => {
    const config = await fixture(
      `
      import { Catalog } from "@kutur-kit/i18n";
      export class App extends Catalog.Service<App>()("fixture/App", {
        locales: ["en", "pl"] as const, default: "en",
      }) {}
      const cart = App.catalog("cart", {
        title: { en: "CART_EN_ONLY", pl: "KOSZYK_PL_ONLY" } as const,
      });
      export const render = (locale: "en" | "pl"): string => App.forLocale(locale).text(cart.title);
    `,
      { ...options, locale: "pl" },
      {},
      "main.ts",
    );

    const [chunk] = await bundle(config);
    expect(chunk?.code).not.toContain("CART_EN_ONLY");
    expect((await execute(config))("pl")).toBe("KOSZYK_PL_ONLY");
  });

  test("prunes client environments independently, retaining the parent of en-GB", async () => {
    const config = await fixture(
      `
      import { Catalog } from "@kutur-kit/i18n";
      class App extends Catalog.Service()("regional", {
        locales: ["en", "en-GB", "pl"], default: "en", inherits: { "en-GB": "en" },
      }) {}
      const cart = App.catalog("cart", {
        title: { en: "CART_EN_ONLY", "en-GB": "BASKET_GB_ONLY", pl: "KOSZYK_PL_ONLY" },
      });
      ${render}
    `,
      {
        locales: ["en", "en-GB", "pl"],
        default: "en",
        inherits: { "en-GB": "en" },
        locale: { client_en_GB: "en-GB", client_pl: "pl" },
      },
    );

    const environments = Vite.localeEnvironments({
      locales: ["en-GB", "pl"],
      input: config.build.rolldownOptions.input,
    });

    const builder = await createBuilder({ ...config, environments });

    for (const name of ["client_en_GB", "client_pl"]) {
      const environment = builder.environments[name];

      if (!environment) throw new Error(`Missing Vite environment ${name}`);
      await builder.build(environment);
    }

    const uk = await execute(config, "dist/client/en-GB");
    expect(uk("en")).toBe("CART_EN_ONLY");
    expect(uk("en-GB")).toBe("BASKET_GB_ONLY");
    expect(
      await readFile(path.join(config.root, "dist/client/en-GB/main.mjs"), "utf8"),
    ).not.toContain("KOSZYK_PL_ONLY");
    const pl = await execute(config, "dist/client/pl");
    expect(pl("pl")).toBe("KOSZYK_PL_ONLY");
    expect(await readFile(path.join(config.root, "dist/client/pl/main.mjs"), "utf8")).not.toMatch(
      /CART_EN_ONLY|BASKET_GB_ONLY/,
    );
  });

  test("splits lazy translations without moving the runtime and emits usable preload links", async () => {
    const config = await fixture(lazyEntry, options, lazyFiles);
    const chunks = await bundle(config);
    const manifest = await readManifest(config);

    expect(manifest).toMatchObject({ version: 1, locales: ["en", "pl"], default: "en" });

    for (const [locale, file, text, other] of [
      ["en", "page.en.js", "HOME_EN_ONLY", "DOM_PL_ONLY"],
      ["pl", "polish.js", "DOM_PL_ONLY", "HOME_EN_ONLY"],
    ] as const) {
      const chunk = chunks.find((item) => item.name === `i18n-${locale}`);

      if (!chunk) throw new Error(`Missing ${locale} chunk`);
      expect(chunk.moduleIds.map((id) => path.basename(id))).toEqual([file]);
      expect(chunk.code).toContain(text);
      expect(chunk.code).not.toContain(other);
      expect(manifest.chunks[locale]).toEqual([chunk.fileName]);
      expect(Vite.preloadPaths(manifest, locale, { base: "/app///" })).toEqual([
        `/app/${chunk.fileName}`,
      ]);
      const unsafe = `&"<>'`;
      const escaped = "&amp;&quot;&lt;&gt;&#39;";
      expect(Vite.preloadHtml(manifest, locale, { base: "/" + unsafe, nonce: unsafe })).toBe(
        `<link rel="modulepreload" href="/${escaped}/${chunk.fileName}" nonce="${escaped}">`,
      );
    }
  });

  test("leaves the chunks as they are without splitChunks and still lists them", async () => {
    const config = await fixture(lazyEntry, { ...options, splitChunks: false }, lazyFiles);
    const chunks = await bundle(config);

    expect(chunks.filter(({ name }) => name.startsWith("i18n-"))).toEqual([]);
    expect((await readManifest(config)).chunks).toEqual({
      en: [chunkOf(chunks, "page.en.js").fileName],
      pl: [chunkOf(chunks, "polish.js").fileName],
    });
  });

  test("writes no manifest if it is turned off", async () => {
    const config = await fixture(lazyEntry, { ...options, manifest: false }, lazyFiles);
    const chunks = await bundle(config);

    expect(chunkOf(chunks, "polish.js").name).toBe("i18n-pl");
    await expect(access(manifestPath(config))).rejects.toThrow("ENOENT");
  });

  test("keeps the app's own groups and each of its outputs", async () => {
    const config = await fixture(
      `import { shared } from "./shared.js"; export { shared };${lazyEntry}`,
      options,
      {
        ...lazyFiles,
        "shared.js": 'export const shared = "SHARED";',
      },
    );

    const withOutput = (output: Rolldown.OutputOptions | Array<Rolldown.OutputOptions>) =>
      buildAll({
        ...config,
        build: { ...config.build, rolldownOptions: { ...config.build.rolldownOptions, output } },
      });

    const codeSplitting = { groups: [{ name: "app-shared", test: /shared\.js$/, minSize: 0 }] };

    const names = (outputs: ReadonlyArray<Rolldown.RolldownOutput>) =>
      outputs.map((output) => {
        const chunks = chunksIn(output);

        return ["main.js", "shared.js", "page.en.js", "polish.js"].map(
          (file) => chunkOf(chunks, file).name,
        );
      });

    const split = ["main", "app-shared", "i18n-en", "i18n-pl"];
    expect(names(await withOutput({ codeSplitting }))).toEqual([split]);
    expect(
      names(
        await withOutput([
          { codeSplitting, entryFileNames: "a.js" },
          { entryFileNames: "b.js", codeSplitting },
        ]),
      ),
    ).toEqual([split, split]);

    const [first, second] = await withOutput([
      { entryFileNames: "a.js" },
      { entryFileNames: "b.js", codeSplitting: false },
    ]);

    expect(first && chunkOf(chunksIn(first), "polish.js").name).toBe("i18n-pl");
    expect(second && chunksIn(second).map(({ fileName }) => fileName)).toEqual(["b.js"]);
  });

  test("leaves a package's module out of the chunk of the locale its name ends in", async () => {
    const windowsId = String.raw`C:\app\node_modules\other\other.es.js`;

    const windows: Plugin = {
      name: "windows-path",
      resolveId: (source) => (source === "windows-lib" ? windowsId : undefined),
      load: (id) => (id === windowsId ? 'export const other = "OTHER_LIB";' : undefined),
    };

    const config = await fixture(
      `
      export { other } from "windows-lib";
      export const load = () => [import("./page.es.js"), import("fake-lib/dist/fake-lib.es.js")];
    `,
      { locales: ["en", "es"], default: "en" },
      {
        "page.es.js": 'export const title = "INICIO_ES_ONLY";',
        "node_modules/fake-lib/package.json": '{"name":"fake-lib","type":"module"}',
        "node_modules/fake-lib/dist/fake-lib.es.js": 'export const fake = "FAKE_LIB";',
      },
    );

    const chunks = await bundle({ ...config, plugins: [windows, ...config.plugins] });
    const spanish = chunkOf(chunks, "page.es.js");
    expect(spanish.name).toBe("i18n-es");

    expect(chunkOf(chunks, "fake-lib.es.js").name).not.toBe("i18n-es");
    expect(chunkOf(chunks, "other.es.js").name).toBe("main");
    expect((await readManifest(config)).chunks["es"]).toEqual([spanish.fileName]);
  });

  test.each([
    'App.catalog("more", { title: { en: "More", pl: "Więcej" } })',
    'App.message({}, { en: "More", pl: "Więcej" })',
    'App.localizedModule({ en: () => import("./page.en.js"), pl: () => import("./page.en.js") })',
  ])("gives no locale to a module that translates and also holds %s", async (definition) => {
    const config = await fixture(lazyEntry, options, {
      ...lazyFiles,
      "polish.js": `${polish} export const more = ${definition};`,
    });

    const chunks = await bundle(config);
    expect(chunkOf(chunks, "polish.js").name).not.toBe("i18n-pl");
    const manifest = await readManifest(config);
    expect(manifest.chunks["pl"]).toEqual([]);
    expect(manifest.chunks["en"]).toHaveLength(1);
  });

  test.each([
    ["en", ["SHOP_EN_ONLY", "PAGE_EN_ONLY"], ["SKLEP_PL_ONLY", "STRONA_PL_ONLY"]],
    ["pl", ["SKLEP_PL_ONLY", "STRONA_PL_ONLY"], ["SHOP_EN_ONLY", "PAGE_EN_ONLY"]],
  ])("prunes a catalog and pages in files of their own to %s", async (locale, kept, dropped) => {
    const config = await fixture(
      `
      import { App } from "./service.js";
      import { cart } from "./shop.all.js";
      export const pages = App.localizedModule({
        en: () => import("./page.en.js"),
        pl: () => import("./page.pl.js"),
      });
      ${render}
    `,
      { ...options, locale, services: ["App"] },
      {
        "service.js": service,
        "shop.js": `
          import { App } from "./service.js";
          const title = "SHOP_EN_ONLY";
          export const base = App.defineCatalog("shop", { title });
        `,
        "shop.pl.js": `
          import { App } from "./service.js";
          import { base } from "./shop.js";
          export const pl = App.localeTranslations(base, "pl", { title: "SKLEP_PL_ONLY" });
        `,
        "shop.all.js": `
          import { App } from "./service.js";
          import { base } from "./shop.js";
          import { pl } from "./shop.pl.js";
          export const cart = App.assembleCatalog(base, { pl });
        `,
        "page.en.js": 'export const title = "PAGE_EN_ONLY";',
        "page.pl.js": 'export const title = "STRONA_PL_ONLY";',
      },
    );

    const code = (await bundle(config)).map((chunk) => chunk.code).join("\n");

    for (const text of kept) expect(code).toContain(text);

    for (const text of dropped) expect(code).not.toContain(text);

    const translate = await execute(config);
    expect(translate(locale)).toBe(kept[0]);
    expect((await readManifest(config)).activeLocale).toBe(locale);
  });

  test("tree-shakes the unused localeTranslations call after pruning an assembled catalog", async () => {
    const config = await fixture(
      `
      ${service}
      const base = App.defineCatalog("cart", { title: "CART_EN_ONLY" });
      const pl = App.localeTranslations(base, "pl", { title: "KOSZYK_PL_ONLY" });
      const cart = App.assembleCatalog(base, { pl });
      ${render}
    `,
      { ...options, locale: "en" },
    );

    for (const chunk of await bundle(config)) expect(chunk.code).not.toContain("KOSZYK_PL_ONLY");
    expect((await execute(config))("en")).toBe("CART_EN_ONLY");
  });
});
