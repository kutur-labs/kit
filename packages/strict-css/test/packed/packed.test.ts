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

const Catalogs = Schema.fromJsonString(
  Schema.Struct({ runtime: Versions, tooling: Versions, testing: Versions, peers: Versions }),
);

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

  // Exercise the minimum advertised peer versions in a real consumer install.
  const minimum = (name: string) => {
    const version = /^(?:>=|\^)?(\d+\.\d+\.\d+)/.exec(catalogs.peers[name] ?? "")?.[1];

    if (!version) throw new Error("Missing peer floor for " + name);

    return version;
  };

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
      include: ["*.ts", "declared/*.ts", "audit/*.ts"],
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
        effect: minimum("effect"),
        "@effect/platform-node": minimum("@effect/platform-node"),
        "@kutur-kit/strict-css": `file:${filename}`,
      },
      devDependencies: {
        vite: minimum("vite"),
        ...pinned(catalogs.tooling, ["tsrs"]),
        // The audit's examples: Vitest browser mode and Playwright.
        ...pinned(catalogs.testing, [
          "@effect/vitest",
          "@vitest/browser-playwright",
          "playwright",
          "vitest",
        ]),
      },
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
      "overrides:",
      '  "@effect/platform-node>redis:peer": "-"',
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

  it("detects an uneven row using the installed browser audit", async () => {
    const checked = await run(
      "node",
      [
        "--input-type=module",
        "-e",
        `
      import { chromium } from "playwright";
      import { Effect } from "effect";
      import * as Audit from "@kutur-kit/strict-css/Audit";
      const browser = await chromium.launch();
      try {
        const page = await browser.newPage();
        await page.setContent('<main style="display:flex;align-items:center"><input style="box-sizing:border-box;height:32px"><button style="height:24px">Go</button></main>');
        const result = await Effect.runPromise(Audit.checkControls({ root: "main" }).pipe(
          Effect.provide(Audit.layerPlaywright(page)),
          Effect.match({ onSuccess: () => "missed", onFailure: error => error.message })
        ));
        console.log(result);
      } finally {
        await browser.close();
      }
    `,
      ],
      app,
    );

    expect(checked.code, checked.output).toBe(0);
    expect(checked.output).toContain("height expected 32px, measured 24px");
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

    const geometry = await readFile(path.join(app, "types/declared/geometry.d.ts"), "utf8");
    expect(geometry).toContain("Geometry.Group<");
    expect(geometry).not.toMatch(/internal\/|dist\//);
    // A member of the host under a symbol that the package does not export was TS4023 here.
    const audit = await readFile(path.join(app, "types/declared/audit.d.ts"), "utf8");
    expect(audit).toContain('export declare const wrap: (host: Audit.Host["Service"]) =>');
    expect(audit).toContain("readonly page?: Audit.PlaywrightPage;");
    expect(audit).not.toMatch(/internal\/|dist\//);
    const styles = await readFile(path.join(app, "types/declared/declared.css.d.ts"), "utf8");
    const views = await readFile(path.join(app, "types/declared/declared.d.ts"), "utf8");

    expect(styles).toContain(
      'export declare const allowTwo: Part.Part<"allowTwo", never, never, Part.Only<"alignItems" | "justifyContent", never>>;',
    );
    // A contract's grant holds the groups it lists, by the public name of a group's type.
    expect(styles).toContain(
      'Part.Only<"--declaredTone" | "::before" | "color" | "paddingInlineEnd" | "paddingInlineStart", Token.Group<"declaredTone", {',
    );
    expect(views).toContain("Style.SealedElement<Msg, Style.Drawn, Html.Events, HTMLDivElement,");
    expect(views).toContain("export declare const drawn: Drawing.Drawing;");
    expect(`${styles}${views}`).not.toMatch(/internal\/|dist\//);
  });

  // The type of an export can name a declaration that `Audit` does not export. A call works, and a
  // library that exports the value again emits no declarations.
  it("names no declaration of Audit that a library cannot, apart from five schemas", async () => {
    await mkdir(path.join(app, "every"));
    await writeFile(
      path.join(app, "every/every.ts"),
      'import * as Audit from "@kutur-kit/strict-css/Audit";\n\nexport const every = { ...Audit };\n',
    );
    await writeFile(
      path.join(app, "every/tsconfig.json"),
      JSON.stringify({
        extends: "../tsconfig.json",
        compilerOptions: { noEmit: false, declaration: true, emitDeclarationOnly: true },
        include: ["every.ts"],
      }),
    );

    const emitted = await run("pnpm", ["exec", "tsrs", "-p", "every"], app);

    // The schemas behind the audit's diffs. Take a name out once `Audit` exports it.
    const schemas = new Set([
      "ContextChangeSchema",
      "CoverageChangeSchema",
      "ObservationSchema",
      "OptionChangeSchema",
      "StatementDiffSchema",
    ]);

    // An error that names none of the five stays a whole line: the compiler has more ways to
    // refuse a declaration than a pattern lists, and some name a path or nothing.
    const refused = emitted.output
      .split("\n")
      .filter((line) => /error TS\d+:/.test(line))
      .map((line) => {
        const name = / (?:using name|reference to) '([^']+)'/.exec(line)?.[1];

        return name !== undefined && schemas.has(name) ? name : line;
      });

    expect(new Set(refused), emitted.output).toEqual(schemas);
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
    expect(checked.code, checked.output).toBe(0);
    expect(checked.output).toMatch(
      /^strict-css: 11 style modules, nothing refused\nstrict-css: Motion\.noFlash at file:\/\/\S+\/meter\.css\.ts:\d+:\d+: twelve spokes turn in place; no area changes luminance\n$/,
    );
  });
});

// The README's audit examples, run from the packed package: its Playwright program against the
// app's build, served here, and its Vitest config in browser mode. Each passes the guide's page
// and finds a seeded failure.
describe("the audit, from the packed package", () => {
  const faint = `<div style="background: #fff; forced-color-adjust: none"><button role="checkbox" aria-checked="false" aria-label="Terms" id="terms" style="border: 2px solid #c8c8c8; background: #fff; min-width: 44px; min-height: 44px"></button></div>`;

  it("runs the Playwright example on the built app, and finds a seeded failure", async () => {
    // The build the test above made.
    await writeFile(
      path.join(app, "dist/faint.html"),
      `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Faint</title></head><body>${faint}</body></html>`,
    );
    await writeFile(
      path.join(app, "audit/run.ts"),
      [
        'import { createServer } from "node:http";',
        'import { readFile } from "node:fs/promises";',
        'import { Effect } from "effect";',
        'import { audited } from "./playwright.ts";',
        "",
        "const server = createServer((request, response) => {",
        '  const file = request.url === "/" ? "/index.html" : (request.url ?? "/");',
        '  readFile(`dist${file}`).then((body) => { response.setHeader("Content-Type", file.endsWith(".js") ? "text/javascript" : file.endsWith(".css") ? "text/css" : "text/html"); response.end(body); }, () => { response.statusCode = 404; response.end(); });',
        "});",
        'await new Promise((done) => server.listen(0, "127.0.0.1", done));',
        "const address = server.address();",
        'const origin = `http://127.0.0.1:${typeof address === "object" && address !== null ? address.port : 0}`;',
        'const statements = "dist/.vite/strict-css-statements.json";',
        "await Effect.runPromise(audited(`${origin}/`, statements));",
        'console.log("passed");',
        "const failed = await Effect.runPromise(Effect.flip(audited(`${origin}/faint.html`, statements)));",
        "// The first line names the page, whose port changes.",
        'console.log(failed._tag, failed.message.replace(origin, "ORIGIN"));',
        "server.close();",
        "",
      ].join("\n"),
    );

    const ran = await run("node", ["audit/run.ts"], app);

    expect(ran.code, ran.output).toBe(0);
    expect(ran.output).toBe(
      'passed\nAuditFailed ORIGIN/faint.html (light, fine pointer, 1280×720px):\nbutton#terms "Terms" has an edge of 1.67:1 against what is behind it (#c8c8c8 on #ffffff). A control\'s edge needs 3:1 so people can find it (WCAG 1.4.11). Darken its border, or its fill where it has no border.\n',
    );
  });

  it("runs the Vitest example in browser mode, and finds a seeded failure", async () => {
    await writeFile(
      path.join(app, "audit/faint.test.ts"),
      [
        'import { layer } from "@effect/vitest";',
        'import * as Audit from "@kutur-kit/strict-css/Audit";',
        'import { Effect, Layer } from "effect";',
        'import { expect } from "vitest";',
        'import { page } from "vitest/browser";',
        "",
        "const audited = Layer.mergeAll(Audit.layerVitest(page), Audit.layerStatementsServer());",
        "",
        'layer(audited, { buildPerTest: true })("a faint checkbox", (it) => {',
        '  it.effect("is found", () =>',
        "    Effect.gen(function* () {",
        `      document.body.insertAdjacentHTML("beforeend", ${JSON.stringify(`<div id="faint">${faint}</div>`)});`,
        '      const findings = yield* Audit.run({ root: "#faint", rules: ["Edge"] });',
        '      document.querySelector("#faint")?.remove();',
        "      expect(findings.map(({ _tag, at }) => `${_tag} ${at}`)).toEqual(['Edge button#terms \"Terms\"']);",
        "    }),",
        "  );",
        "});",
        "",
      ].join("\n"),
    );

    const ran = await run(
      "pnpm",
      ["exec", "vitest", "run", "--config", "audit/vitest.browser.config.ts"],
      app,
    );

    expect(ran.code, ran.output).toBe(0);
    // Two files of three tests between them, in seven variations.
    expect(ran.output).toMatch(/Test Files {2}14 passed \(14\)/);
    expect(ran.output).toMatch(/Tests {2}21 passed \(21\)/);
  });
});
