// The package as it publishes: packed with pnpm, which applies `publishConfig`, from the build
// the task graph made, and installed with its peers into an app outside the workspace. The app is the
// README's examples. What the workspace's own tests cannot see is here: an export that points at
// a file the tarball lacks, a declaration that does not resolve, a peer that is not declared.
import { execFile, execFileSync } from "node:child_process";
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { Schema } from "effect";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const packageRoot = fileURLToPath(new URL("../..", import.meta.url));

const kit = path.join(packageRoot, "../..");

const Versions = Schema.Record(Schema.String, Schema.String);

const Catalogs = Schema.fromJsonString(Schema.Struct({ runtime: Versions, tooling: Versions }));

const Manifest = Schema.fromJsonString(
  Schema.Struct({
    packageManager: Schema.optional(Schema.String),
    exports: Schema.optional(Schema.Record(Schema.String, Schema.String)),
  }),
);

const Packed = Schema.fromJsonString(Schema.Struct({ filename: Schema.String }));

interface Ran {
  readonly code: number;
  /** What it printed, stdout then stderr. */
  readonly output: string;
}

const run = (command: string, args: ReadonlyArray<string>, cwd: string): Promise<Ran> =>
  new Promise((resolve) => {
    execFile(
      command,
      [...args],
      { cwd, env: { ...process.env, NO_COLOR: "1" }, maxBuffer: 64 * 1024 * 1024 },
      (error, stdout, stderr) => {
        resolve({ code: error === null ? 0 : Number(error.code ?? 1), output: stdout + stderr });
      },
    );
  });

const pinned = (from: typeof Versions.Type, names: ReadonlyArray<string>) =>
  Object.fromEntries(
    names.map((name) => {
      const version = from[name];

      if (version === undefined) throw new Error(`Kit's catalogs pin no version of ${name}.`);

      return [name, version];
    }),
  );

let root = "";

let app = "";

let installed: Ran = { code: -1, output: "not run" };

beforeAll(async () => {
  root = await mkdtemp(path.join(tmpdir(), "strict-css-packed-"));
  app = path.join(root, "app");

  // Packed without its scripts: `prepack` builds, and a build deletes `dist` first. The task
  // `test:packed` depends on `build`, so `dist` is built, and a second build here would take
  // it from under the tasks that run beside this one and read it (the build of a package that
  // runs this one's command). A publish runs `prepack`, with nothing beside it.
  //
  // pnpm prints the JSON last and indents it, and closes with a brace at the start of a line.
  const packed = execFileSync(
    "pnpm",
    ["pack", "--pack-destination", root, "--json", "--config.ignore-scripts=true"],
    { cwd: packageRoot, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
  );

  const { filename } = Schema.decodeSync(Packed)(
    packed.slice(packed.search(/^\{$/m), packed.lastIndexOf("\n}") + 2),
  );

  const catalogs = Schema.decodeSync(Catalogs)(
    execFileSync("pnpm", ["config", "get", "catalogs", "--json"], { cwd: kit, encoding: "utf8" }),
  );

  const { packageManager } = Schema.decodeSync(Manifest)(
    await readFile(path.join(kit, "package.json"), "utf8"),
  );

  // The README's examples, as an app: its style modules, its view and its Vite config.
  await mkdir(app, { recursive: true });
  await cp(path.join(packageRoot, "test/guide"), app, { recursive: true });
  await rm(path.join(app, "rejected.ts"));
  // Two configs of tools this app does not install: Oxlint with the preset, and Vitest. The
  // plugin under Vitest is test/compiler/vitest.test.ts, and the preset is packages/oxc's own.
  await rm(path.join(app, "lint.ts"));
  await rm(path.join(app, "vitest.config.ts"));
  // A library's style modules and views, for the declarations a library emits.
  await cp(path.join(packageRoot, "test/packed/declared"), path.join(app, "declared"), {
    recursive: true,
  });
  await writeFile(
    path.join(app, "main.ts"),
    [
      'import { Effect, Layer, Schema } from "effect";',
      'import { BrowserHost, Html } from "effect/ui/html";',
      "",
      'import { view } from "./page.ts";',
      "",
      "const Page = Html.component({",
      '  name: "Page",',
      "  model: Schema.Struct({}),",
      "  message: Schema.Never,",
      "}).make({ init: () => ({}), update: ($) => $.model, view: (h) => view(h) });",
      "",
      'const target = document.querySelector("#root");',
      "",
      "if (target !== null) Effect.runFork(Layer.launch(BrowserHost.mount(Page, {}, target)));",
      "",
    ].join("\n"),
  );
  await writeFile(
    path.join(app, "index.html"),
    '<!doctype html><html><head></head><body><div id="root"></div><script type="module" src="/main.ts"></script></body></html>\n',
  );
  await writeFile(
    path.join(app, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        target: "ES2022",
        module: "ESNext",
        moduleResolution: "Bundler",
        lib: ["ES2022", "DOM", "DOM.Iterable"],
        strict: true,
        exactOptionalPropertyTypes: true,
        noEmit: true,
        allowImportingTsExtensions: true,
        skipLibCheck: false,
        types: ["@kutur-kit/strict-css/client"],
      },
      include: ["*.ts", "declared/*.ts"],
    }),
  );
  await writeFile(
    path.join(app, "package.json"),
    JSON.stringify({
      name: "consumer",
      private: true,
      type: "module",
      packageManager,
      dependencies: {
        ...pinned(catalogs.runtime, ["effect", "@effect/platform-node"]),
        "@kutur-kit/strict-css": `file:${filename}`,
      },
      devDependencies: pinned(catalogs.tooling, ["tsrs", "vite"]),
    }),
  );
  // An app's own settings: no peer installed for it, and a missing or mismatched peer fails.
  // @effect/platform-node asks for redis, for its NodeRedis module alone: the command line does
  // not load it, and kit's own workspace leaves it out the same way.
  await writeFile(
    path.join(app, "pnpm-workspace.yaml"),
    [
      "autoInstallPeers: false",
      "strictPeerDependencies: true",
      "peerDependencyRules:",
      "  ignoreMissing:",
      "    - redis",
      "",
    ].join("\n"),
  );

  installed = await run("pnpm", ["install", "--prefer-offline"], app);
});

afterAll(async () => {
  if (root !== "") await rm(root, { recursive: true, force: true });
});

describe("the packed package, installed outside the workspace", () => {
  it("installs with the peers it declares", () => {
    expect(installed.code, installed.output).toBe(0);
  });

  it("has a built module and its declarations for every export, and no test", async () => {
    const { exports = {} } = Schema.decodeSync(Manifest)(
      await readFile(path.join(packageRoot, "package.json"), "utf8"),
    );

    const inside = path.join(app, "node_modules/@kutur-kit/strict-css");
    const files = new Set(await readdir(inside, { recursive: true }));

    const expected = Object.values(exports).flatMap((source) =>
      source.startsWith("./src/")
        ? [
            source.replace("./src/", "dist/").replace(/\.ts$/, ".js"),
            source.replace("./src/", "dist/").replace(/\.ts$/, ".d.ts"),
          ]
        : [source.slice(2)],
    );

    expect(expected.filter((file) => !files.has(file))).toEqual([]);
    expect([...files].filter((file) => /^(?:test|scratchpad)(?:\/|$)/.test(file))).toEqual([]);
  });

  it("type-checks the README's examples against the published declarations", async () => {
    const checked = await run("pnpm", ["exec", "tsrs", "--noEmit", "-p", "tsconfig.json"], app);

    expect(checked).toEqual({ code: 0, output: "" });
  });

  // A library, or a project with `composite`, writes the type of every export to a declaration
  // file. A contract that allowed two keys had a type that named `Sets` of
  // `dist/internal/table`, a file the package's exports do not reach: TS2883, in a consumer alone.
  it("emits declarations for a library's style modules and views, naming no internal module", async () => {
    const emitted = await run(
      "pnpm",
      [
        "exec",
        "tsrs",
        "-p",
        "tsconfig.json",
        "--declaration",
        "--emitDeclarationOnly",
        "--noEmit",
        "false",
        "--outDir",
        "types",
      ],
      app,
    );

    expect(emitted).toEqual({ code: 0, output: "" });

    const styles = await readFile(path.join(app, "types/declared/declared.css.d.ts"), "utf8");
    const views = await readFile(path.join(app, "types/declared/declared.d.ts"), "utf8");

    expect(styles).toContain(
      'export declare const allowTwo: Part.Part<never, never, Part.Only<"alignItems" | "justifyContent">>;',
    );
    expect(views).toContain("Style.SealedElement<Msg, Style.Drawn, Html.Events, HTMLDivElement,");
    expect(views).toContain("export declare const drawn: Drawing.Drawing;");
    expect(`${styles}${views}`).not.toMatch(/internal\/|dist\//);
  });

  it("builds the app with the plugin: a stylesheet, and a bundle with no authoring module", async () => {
    const built = await run("pnpm", ["exec", "vite", "build"], app);

    expect(built.code, built.output).toBe(0);

    const assets = await readdir(path.join(app, "dist/assets"));
    const sheet = assets.find((name) => /^strict-\w+\.css$/.test(name)) ?? "";
    const script = assets.find((name) => name.endsWith(".js")) ?? "";
    const css = await readFile(path.join(app, "dist/assets", sheet), "utf8");
    const js = await readFile(path.join(app, "dist/assets", script), "utf8");

    expect(css).toMatch(/^@layer sc,so;@layer sc\{/);
    expect(css).toContain("{display:inline-flex}");
    expect(await readFile(path.join(app, "dist/index.html"), "utf8")).toContain(
      `<link rel="stylesheet" href="/assets/${sheet}">`,
    );
    // The stylesheet's writer and the registry of what style modules made are authoring code.
    expect(js).toContain("StyleError");
    expect(js).not.toContain("@layer sc");
    expect(js).not.toContain("@kutur-kit/strict-css/registry");
  });

  it("runs the strict-css command on the app's style modules", async () => {
    const checked = await run("pnpm", ["exec", "strict-css", "check", "."], app);

    // The guide's spinner states `Motion.noFlash`, which the command lists with its place.
    expect(checked.code).toBe(0);
    expect(checked.output).toMatch(
      /^strict-css: 9 style modules, nothing refused\nstrict-css: Motion\.noFlash at file:\/\/\S+\/meter\.css\.ts:\d+:\d+: twelve spokes turn in place; no area changes luminance\n$/,
    );
  });
});
