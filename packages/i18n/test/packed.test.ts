// The package as it publishes: packed with pnpm, which applies `publishConfig`, from the build in
// `dist`, and unpacked into apps outside the workspace. What the workspace's own tests cannot see
// is here: an export that points at a file the tarball lacks, a module that imports what the
// package does not declare and a command that does not start.
//
// Nothing is installed from a registry. The apps get their peers as links to the copies the
// workspace has, so the test runs offline. The unpacked package is no link: it resolves what it
// imports from the app alone.
import { execFile } from "node:child_process";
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
import { fileURLToPath } from "node:url";

import { Schema } from "effect";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.setConfig({ testTimeout: 60_000 });

const packageRoot = fileURLToPath(new URL("..", import.meta.url));

const Built = Schema.Struct({ types: Schema.String, default: Schema.String });

const Manifest = Schema.fromJsonString(
  Schema.Struct({
    name: Schema.String,
    version: Schema.String,
    type: Schema.String,
    bin: Schema.Record(Schema.String, Schema.String),
    exports: Schema.Record(Schema.String, Built),
    dependencies: Schema.optional(Schema.Record(Schema.String, Schema.String)),
    peerDependencies: Schema.Record(Schema.String, Schema.String),
    peerDependenciesMeta: Schema.Record(
      Schema.String,
      Schema.Struct({ optional: Schema.optional(Schema.Boolean) }),
    ),
  }),
);

const Packed = Schema.fromJsonString(
  Schema.Struct({
    filename: Schema.String,
    files: Schema.Array(Schema.Struct({ path: Schema.String })),
  }),
);

const Output = Schema.fromJsonString(Schema.Record(Schema.String, Schema.Unknown));

interface Ran {
  readonly code: number;
  readonly stdout: string;
  readonly stderr: string;
}

const run = (command: string, args: ReadonlyArray<string>, cwd: string): Promise<Ran> =>
  new Promise((resolve) => {
    execFile(
      command,
      [...args],
      { cwd, env: { ...process.env, NO_COLOR: "1" }, maxBuffer: 16 * 1024 * 1024 },
      (error, stdout, stderr) => {
        resolve({ code: error === null ? 0 : Number(error.code ?? 1), stdout, stderr });
      },
    );
  });

const subpaths = [
  ".",
  "./Catalog",
  "./I18nError",
  "./Locale",
  "./MessageFormat",
  "./Param",
  "./Slot",
  "./Translator",
  "./effect-ui",
  "./effect-ui/I18nHead",
  "./effect-ui/I18nUi",
  "./effect-ui/LocalizedRoute",
  "./effect-ui/Render",
  "./testing",
  "./vite",
];

// A catalog as an app writes it, which `kit-i18n` loads too.
const catalog = `
import * as Catalog from "@kutur-kit/i18n/Catalog";
import * as Param from "@kutur-kit/i18n/Param";
import * as Slot from "@kutur-kit/i18n/Slot";

export class App extends Catalog.Service()("consumer/App", {
  locales: ["en", "pl"],
  default: "en",
}) {}

export const cart = App.catalog("cart", {
  title: { en: "Cart", pl: "Koszyk" },
  items: App.message(
    { params: { count: Param.integer() }, slots: { strong: Slot.text } },
    {
      en: ({ m, p, s }) =>
        m.plural(p.count, {
          one: m\`\${s.strong(m\`\${p.count}\`)} item\`,
          other: m\`\${s.strong(m\`\${p.count}\`)} items\`,
        }),
      pl: ({ m, p, s }) =>
        m.plural(p.count, {
          one: m\`\${s.strong(m\`\${p.count}\`)} produkt\`,
          few: m\`\${s.strong(m\`\${p.count}\`)} produkty\`,
          many: m\`\${s.strong(m\`\${p.count}\`)} produktów\`,
          other: m\`\${s.strong(m\`\${p.count}\`)} produktu\`,
        }),
    },
  ),
});
`;

// The core and UI entry points must work with Effect alone.
const consumer = `
import { Cause, Effect, Exit } from "effect";
import * as Root from "@kutur-kit/i18n";
import * as Catalog from "@kutur-kit/i18n/Catalog";
import * as I18nError from "@kutur-kit/i18n/I18nError";
import * as Locale from "@kutur-kit/i18n/Locale";
import * as MessageFormat from "@kutur-kit/i18n/MessageFormat";
import * as Param from "@kutur-kit/i18n/Param";
import * as Slot from "@kutur-kit/i18n/Slot";
import * as Translator from "@kutur-kit/i18n/Translator";
import { I18nHead, I18nUi, LocalizedRoute, Render } from "@kutur-kit/i18n/effect-ui";
import { CatalogContract, PseudoLocale, TestI18n } from "@kutur-kit/i18n/testing";

import { App, cart } from "./catalog.mjs";

const ui = I18nUi.make(App);
const routes = LocalizedRoute.union(App, {
  Cart: LocalizedRoute.route({ en: "/cart", pl: "/koszyk" }),
});
const slots = { strong: (label) => "<b>" + label + "</b>" };
const file = MessageFormat.exportCatalog(cart, { locale: "pl" });

const imported = await Effect.runPromise(MessageFormat.importCatalog(cart, "pl", file));

const contract = await Effect.runPromise(
  Effect.forEach(CatalogContract.cases(cart), ({ run }) => Effect.exit(run)),
);

const echoed = await Effect.runPromise(
  App.text(cart.title).pipe(Effect.provide(TestI18n.keyEcho(App, "pl"))),
);

// The error a message raises reaches Render, which knows it by the class of the same build.
const unformatted = await Effect.runPromise(
  App.renderText(cart.items, { params: {}, slots }).pipe(
    Effect.provide(App.layer("pl")),
    Effect.flip,
  ),
);

const strict = await Effect.runPromise(
  Render.strict(Effect.succeed({ failures: [{ cause: Cause.die(unformatted) }] })).pipe(Effect.flip),
);

const refused = (() => {
  try {
    App.catalog("broken", { title: { en: "Cart" } });
  } catch (error) {
    return error instanceof I18nError.CatalogDefinitionError ? error.reason : "another error";
  }

  return "accepted";
})();

console.log(
  JSON.stringify({
    title: ui.translator("pl").text(cart.title),
    href: routes.Cart.href("pl"),
    ogLocale: I18nHead.ogLocale("pl"),
    root: Object.keys(Root).sort(),
    sameModules: [
      Root.Catalog.Service === Catalog.Service,
      Root.I18nError.FormattingError === I18nError.FormattingError,
      Root.Locale.negotiate === Locale.negotiate,
      Root.MessageFormat.parseMessage === MessageFormat.parseMessage,
      Root.Param.integer === Param.integer,
      Root.Slot.text === Slot.text,
      Root.Translator.makeTranslator === Translator.makeTranslator,
    ],
    isCatalog: Catalog.isCatalog(cart),
    rendered: App.forLocale("pl").renderText(cart.items, { params: { count: 22 }, slots }),
    refused,
    negotiated: Locale.negotiate("pl-PL, en;q=0.5", App.locales, { default: "en" }),
    exported: file,
    imported: Object.keys(imported).sort(),
    formatted: Translator.makeTranslator("pl").format.list(["a", "b"]),
    pseudo: PseudoLocale.pseudoText("Save"),
    contract: contract.filter(Exit.isFailure).length + " of " + contract.length + " cases fail",
    echoed,
    strict: strict === unformatted && strict._tag,
  }),
);
`;

let root = "";

let manifest: typeof Manifest.Type | undefined;

let files: ReadonlyArray<string> = [];

// An app with the unpacked package and links to the peers it has.
const app = async (name: string, peers: ReadonlyArray<string>): Promise<string> => {
  const directory = path.join(root, name);
  const installed = path.join(directory, "node_modules/@kutur-kit/i18n");

  await mkdir(installed, { recursive: true });
  await mkdir(path.join(directory, "node_modules/@effect"), { recursive: true });

  const unpacked = await run(
    "tar",
    ["-xzf", path.join(root, "package.tgz"), "-C", installed, "--strip-components=1"],
    root,
  );

  if (unpacked.code !== 0) throw new Error(`The tarball does not unpack. ${unpacked.stderr}`);

  for (const peer of peers) {
    await symlink(
      await realpath(path.join(packageRoot, "node_modules", peer)),
      path.join(directory, "node_modules", peer),
      "dir",
    );
  }

  await writeFile(
    path.join(directory, "package.json"),
    JSON.stringify({ name: "consumer", private: true, type: "module" }),
  );
  await writeFile(path.join(directory, "catalog.mjs"), catalog);
  await writeFile(path.join(directory, "consumer.mjs"), consumer);

  return directory;
};

let core = "";

let withCommand = "";
let withVite = "";

beforeAll(async () => {
  await access(path.join(packageRoot, "dist/index.js")).catch(() => {
    throw new Error("dist is not built. Run the package's build before its tests.");
  });

  // Outside the workspace, so that nothing resolves from the workspace's own node_modules.
  root = await mkdtemp(path.join(tmpdir(), "kit-i18n-packed-"));

  // Packed without its scripts: `prepack` builds, and the build this test reads is there.
  //
  // pnpm prints the JSON last and indents it, and closes with a brace at the start of a line.
  const packed = await run(
    "pnpm",
    ["pack", "--pack-destination", root, "--json", "--config.ignore-scripts=true"],
    packageRoot,
  );

  if (packed.code !== 0) throw new Error(`pnpm pack failed. ${packed.stderr}`);

  const tarball = Schema.decodeSync(Packed)(
    packed.stdout.slice(packed.stdout.search(/^\{$/m), packed.stdout.lastIndexOf("\n}") + 2),
  );

  files = tarball.files.map((file) => file.path);

  await writeFile(path.join(root, "package.tgz"), await readFile(tarball.filename));

  // Each optional peer is installed in isolation.
  core = await app("core", ["effect"]);
  withVite = await app("build", ["effect", "vite"]);
  withCommand = await app("command", ["effect", "@effect/platform-node"]);

  manifest = Schema.decodeSync(Manifest)(
    await readFile(path.join(core, "node_modules/@kutur-kit/i18n/package.json"), "utf8"),
  );
}, 120_000);

afterAll(async () => {
  if (root !== "") await rm(root, { recursive: true, force: true });
});

describe("the packed package", () => {
  it("publishes a built module and its declarations for every export, types first", () => {
    expect(Object.keys(manifest?.exports ?? {})).toEqual(subpaths);

    for (const [subpath, built] of Object.entries(manifest?.exports ?? {})) {
      expect(Object.keys(built), subpath).toEqual(["types", "default"]);
      expect(files, subpath).toContain(built.types.slice(2));
      expect(files, subpath).toContain(built.default.slice(2));
      expect(built.default, subpath).toMatch(/^\.\/dist\/.+\.js$/);
      expect(built.types, subpath).toMatch(/^\.\/dist\/.+\.d\.ts$/);
    }
  });

  it("publishes ESM with the versions pnpm resolved, and no test", () => {
    expect(manifest?.name).toBe("@kutur-kit/i18n");
    expect(manifest?.type).toBe("module");
    expect(manifest?.dependencies).toBeUndefined();
    expect(Object.keys(manifest?.peerDependencies ?? {}).sort()).toEqual([
      "@effect/platform-node",
      "effect",
      "vite",
    ]);

    // A range a consumer's package manager reads, not the workspace's `catalog:` protocol.
    for (const [peer, range] of Object.entries(manifest?.peerDependencies ?? {})) {
      expect(range, peer).toMatch(/^[\^~>=\d]/);
    }

    expect(manifest?.peerDependenciesMeta).toEqual({
      "@effect/platform-node": { optional: true },
      vite: { optional: true },
    });
    expect(files.filter((file) => /^(?:test|scratchpad)\//.test(file))).toEqual([]);
    expect(files).toContain("README.md");
  });

  it("names a command that is in the tarball and starts with node", async () => {
    expect(manifest?.bin).toEqual({ "kit-i18n": "./dist/bin.js" });
    expect(files).toContain("dist/bin.js");

    const bin = await readFile(path.join(core, "node_modules/@kutur-kit/i18n/dist/bin.js"), "utf8");

    expect(bin.startsWith("#!/usr/bin/env node\n")).toBe(true);
  });
});

describe("the packed package, in an app outside the workspace", () => {
  it("runs core and effect-ui without Vite or platform-node", async () => {
    const ran = await run(process.execPath, ["consumer.mjs"], core);

    expect(ran.code, ran.stderr).toBe(0);
    expect(Schema.decodeSync(Output)(ran.stdout)).toEqual({
      title: "Koszyk",
      href: "/pl/koszyk",
      ogLocale: "pl_PL",
      root: ["Catalog", "I18nError", "Locale", "MessageFormat", "Param", "Slot", "Translator"],
      sameModules: [true, true, true, true, true, true, true],
      isCatalog: true,
      rendered: "<b>22</b> produkty",
      refused: "Missing key pl",
      negotiated: "pl",
      exported: [
        "# @kutur-kit/i18n mf2 v1",
        "# catalog: cart",
        "# locale: pl",
        "",
        "@message items",
        ".input {$count :number select=plural}",
        ".match $count",
        "one {{{#strong}{$count}{/strong} produkt}}",
        "few {{{#strong}{$count}{/strong} produkty}}",
        "many {{{#strong}{$count}{/strong} produktów}}",
        "* {{{#strong}{$count}{/strong} produktu}}",
        "@end",
        "",
        "@message title",
        "Koszyk",
        "@end",
        "",
      ].join("\n"),
      imported: ["items", "title"],
      formatted: "a i b",
      pseudo: "[Šàvé~~]",
      contract: "0 of 8 cases fail",
      echoed: "[cart.title]",
      strict: "I18nFormattingError",
    });
  });

  it("resolves each export on its own, from the paths the manifest names", async () => {
    for (let index = 0; index < subpaths.length; index += 4) {
      await Promise.all(
        subpaths.slice(index, index + 4).map(async (subpath) => {
          const specifier = path.posix.join("@kutur-kit/i18n", subpath);

          const ran = await run(
            process.execPath,
            [
              "--input-type=module",
              "-e",
              `const module = await import(${JSON.stringify(specifier)}); console.log(Object.keys(module).length);`,
            ],
            subpath === "./vite" ? withVite : core,
          );

          expect(ran.code, `${specifier}: ${ran.stderr}`).toBe(0);
          expect(Number(ran.stdout), specifier).toBeGreaterThan(0);
        }),
      );
    }

    // What the package does not export stays inside it.
    const inside = await run(
      process.execPath,
      ["--input-type=module", "-e", 'await import("@kutur-kit/i18n/internal/ast");'],
      core,
    );

    expect(inside.code).not.toBe(0);
    expect(inside.stderr).toContain("ERR_PACKAGE_PATH_NOT_EXPORTED");
  });

  it("prunes source and builds preload links with only the Vite peer added", async () => {
    const script = `
      import { pruneSource, parseManifest, preloadHtml } from "@kutur-kit/i18n/vite";
      const result = pruneSource('App.message({}, { en: "Cart", pl: "Koszyk" })', {
        fileName: "cart.ts", locales: ["en", "pl"], defaultLocale: "en", locale: "pl"
      });
      const manifest = parseManifest(JSON.stringify({
        version: 1, locales: ["en", "pl"], default: "en", chunks: { pl: ["pl.js"] }
      }));
      console.log(JSON.stringify({ code: result.code, link: preloadHtml(manifest, "pl") }));
    `;

    const ran = await run(process.execPath, ["--input-type=module", "-e", script], withVite);
    expect(ran.code, ran.stderr).toBe(0);
    const output = Schema.decodeSync(Output)(ran.stdout);
    expect(output["code"]).toContain("Koszyk");
    expect(output["code"]).not.toContain("Cart");
    expect(output["link"]).toBe('<link rel="modulepreload" href="/pl.js">');
  });

  it("builds an app with the plugin and prunes it to one locale", async () => {
    await writeFile(
      path.join(withVite, "build.mjs"),
      `
      import { readFile } from "node:fs/promises";
      import { i18n, parseManifest } from "@kutur-kit/i18n/vite";
      import { build } from "vite";

      const { output } = await build({
        configFile: false,
        logLevel: "silent",
        plugins: [i18n({ locales: ["en", "pl"], default: "en", locale: "pl" })],
        build: {
          minify: false,
          rolldownOptions: {
            input: "entry.mjs",
            preserveEntrySignatures: "allow-extension",
            output: { entryFileNames: "entry.mjs" },
          },
        },
      });

      const { title } = await import("./dist/entry.mjs");
      const code = output.map((item) => (item.type === "chunk" ? item.code : "")).join("");
      const manifest = parseManifest(await readFile("dist/.vite/i18n-manifest.json", "utf8"));

      console.log(
        JSON.stringify({
          title,
          polish: code.includes("produktów"),
          english: code.includes('"Cart"'),
          activeLocale: manifest.activeLocale,
        }),
      );
    `,
    );
    await writeFile(
      path.join(withVite, "entry.mjs"),
      'import { App, cart } from "./catalog.mjs";\nexport const title = App.forLocale("pl").text(cart.title);\n',
    );

    const ran = await run(process.execPath, ["build.mjs"], withVite);

    expect(ran.code, ran.stderr).toBe(0);
    expect(Schema.decodeSync(Output)(ran.stdout)).toEqual({
      title: "Koszyk",
      polish: true,
      english: false,
      activeLocale: "pl",
    });
  });

  it("emits declarations for a catalog service, UI binding, routes, head, render and plugin in a consumer", async () => {
    const dtsFile = path.join(withVite, "consumer-service.ts");

    await writeFile(
      dtsFile,
      [
        'import { Catalog, Param, Slot } from "@kutur-kit/i18n";',
        "",
        'import { I18nHead, I18nUi, LocalizedRoute, Render } from "@kutur-kit/i18n/effect-ui";',
        'import * as Vite from "@kutur-kit/i18n/vite";',
        'export class App extends Catalog.Service<App>()("app/App", {',
        '  locales: ["en", "pl"],',
        '  default: "en",',
        "}) {}",
        "",
        "export const AppUi = I18nUi.make(App);",
        "export const AppRoutes = LocalizedRoute.union(App, {",
        '  Cart: LocalizedRoute.route({ en: "/cart", pl: "/koszyk" }),',
        "});",
        "export const head = I18nHead.route({",
        '  routes: AppRoutes, route: AppRoutes.Cart(), origin: "https://shop.test", locale: "pl",',
        "});",
        "export const strict = Render.strict;",
        "export const reporting = Render.layer();",
        "export const plugin = Vite.i18n({ locales: App.locales, default: App.defaultLocale });",
        'export const cart = App.catalog("cart", {',
        '  title: { en: "Cart", pl: "Koszyk" },',
        "  count: App.message(",
        "    { params: { count: Param.integer() }, slots: { strong: Slot.text } },",
        "    {",
        "      en: ({ m, p, s }) =>",
        "        m.plural(p.count, {",
        "          one: m`${s.strong(m`${p.count}`)} item`,",
        "          other: m`${s.strong(m`${p.count}`)} items`,",
        "        }),",
        "      pl: ({ m, p, s }) =>",
        "        m.plural(p.count, {",
        "          one: m`${s.strong(m`${p.count}`)} produkt`,",
        "          few: m`${s.strong(m`${p.count}`)} produkty`,",
        "          many: m`${s.strong(m`${p.count}`)} produktów`,",
        "          other: m`${s.strong(m`${p.count}`)} produktu`,",
        "        }),",
        "    },",
        "  ),",
        "});",
        "",
      ].join("\n"),
    );

    await writeFile(
      path.join(withVite, "tsconfig.json"),
      JSON.stringify({
        compilerOptions: {
          target: "ES2024",
          module: "NodeNext",
          moduleResolution: "NodeNext",
          strict: true,
          exactOptionalPropertyTypes: true,
          declaration: true,
          emitDeclarationOnly: true,
          skipLibCheck: true,
          outDir: "./types-out",
        },
        include: ["consumer-service.ts"],
      }),
    );

    const emitted = await run(
      path.join(packageRoot, "node_modules/.bin/tsrs"),
      ["-p", "tsconfig.json"],
      withVite,
    );

    expect(emitted.code, `${emitted.stdout}\n${emitted.stderr}`).toBe(0);
    const dts = await readFile(path.join(withVite, "types-out/consumer-service.d.ts"), "utf8");
    expect(dts).toContain("export declare class App");

    for (const name of ["AppUi", "AppRoutes", "head", "strict", "reporting", "plugin"]) {
      expect(dts).toContain(`export declare const ${name}:`);
    }

    expect(dts).not.toContain("/internal/");
  });

  describe("kit-i18n", () => {
    const command = (...args: ReadonlyArray<string>): Promise<Ran> =>
      run(
        process.execPath,
        [
          path.join(
            withCommand,
            "node_modules/@kutur-kit/i18n",
            manifest?.bin["kit-i18n"] ?? "no-bin",
          ),
          ...args,
        ],
        withCommand,
      );

    it("prints its help and the version of the package", async () => {
      const help = await command("--help");

      expect(help.code, help.stderr).toBe(0);
      expect(help.stdout).toContain("kit-i18n <subcommand> [flags]");
      expect(help.stdout).toContain(
        "Check @kutur-kit/i18n catalogs and carry them to translators and back",
      );
      expect(await command("--version")).toEqual({
        code: 0,
        stdout: `kit-i18n v${manifest?.version}\n`,
        stderr: "",
      });
    });

    it("checks a catalog that imports the package by its name", async () => {
      expect(await command("check", "catalog.mjs")).toEqual({
        code: 0,
        stdout: "kit-i18n: 1 catalog, 2 messages, nothing refused\n",
        stderr: "",
      });
    });

    it("exports a locale and takes the file back", async () => {
      const exported = await command("export", "catalog.mjs", "--locale", "pl", "--out", "pl.mf2");

      expect(exported, exported.stderr).toEqual({ code: 0, stdout: "", stderr: "" });
      expect(await command("import", "catalog.mjs", "--locale", "pl", "--from", "pl.mf2")).toEqual({
        code: 0,
        stdout: "kit-i18n: pl.mf2: 2 valid messages, 0 errors\n",
        stderr: "",
      });
    });

    it("names the message of a module that fails to define one", async () => {
      await writeFile(
        path.join(withCommand, "broken.mjs"),
        [
          'import { App } from "./catalog.mjs";',
          'export const broken = App.catalog("broken", { title: { en: "Cart" } });',
          "",
        ].join("\n"),
      );

      expect(await command("check", "broken.mjs")).toEqual({
        code: 1,
        stdout: "",
        stderr: "kit-i18n: broken.mjs does not load. broken: Missing key pl\n",
      });
    });
  });
});
