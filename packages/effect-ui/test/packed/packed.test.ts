// The package as it publishes: packed with pnpm, which applies `publishConfig`, from the build
// the task graph made, and installed with @kutur-kit/strict-css, packed the same way, into an app
// outside the workspace. The app uses the Vite preset and draws a Button and a Dialog. What the
// workspace's own tests cannot see is here: an export that points at a file the tarball lacks, a
// declaration that does not resolve, a peer that is not declared, a compiled module that draws a
// class its stylesheet has no rule for.
import { execFile, execFileSync, spawn } from "node:child_process";
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

import { Schema } from "effect";
import { chromium, request } from "playwright";
import { afterAll, beforeAll, describe, expect, it, onTestFinished } from "vitest";

import { elements, type Rendered } from "../html.ts";

const packageRoot = fileURLToPath(new URL("../..", import.meta.url));

const kit = path.join(packageRoot, "../..");

const Versions = Schema.Record(Schema.String, Schema.String);

const Catalogs = Schema.fromJsonString(
  Schema.Struct({ runtime: Versions, tooling: Versions, testing: Versions, peers: Versions }),
);

const Built = Schema.Struct({ types: Schema.String, default: Schema.String });

const Exports = Schema.Record(Schema.String, Schema.Union([Schema.String, Built]));

const Manifest = Schema.fromJsonString(
  Schema.Struct({
    packageManager: Schema.optional(Schema.String),
    version: Schema.optional(Schema.String),
    peerDependencies: Schema.optional(Schema.Record(Schema.String, Schema.String)),
    exports: Schema.optional(Exports),
    publishConfig: Schema.optional(Schema.Struct({ exports: Schema.optional(Exports) })),
  }),
);

const Packed = Schema.fromJsonString(Schema.Struct({ filename: Schema.String }));

interface Ran {
  readonly code: number;
  /** What it printed to standard output. */
  readonly output: string;
  readonly errors: string;
}

const run = (command: string, args: ReadonlyArray<string>, cwd: string): Promise<Ran> =>
  new Promise((resolve) => {
    execFile(
      command,
      [...args],
      { cwd, env: { ...process.env, NO_COLOR: "1" }, maxBuffer: 64 * 1024 * 1024 },
      (error, stdout, stderr) => {
        resolve({
          code: error === null ? 0 : Number(error.code ?? 1),
          output: stdout,
          errors: stderr,
        });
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

// The tarball of a workspace package, as `pnpm publish` would upload it.
const pack = (directory: string, into: string): string => {
  // Packed without its scripts: `prepack` builds, and a build deletes `dist` first. The task
  // `test:packed` depends on `build`, here and in @kutur-kit/strict-css, so both are built, and
  // a second build here would take `dist` from under the tasks that run beside this one and
  // read it. A publish runs `prepack`, with nothing beside it.
  //
  // pnpm prints the JSON last and indents it, and closes with a brace at the start of a line.
  const packed = execFileSync(
    "pnpm",
    ["pack", "--pack-destination", into, "--json", "--config.ignore-scripts=true"],
    { cwd: directory, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
  );

  return Schema.decodeSync(Packed)(
    packed.slice(packed.search(/^\{$/m), packed.lastIndexOf("\n}") + 2),
  ).filename;
};

// A checkbox whose edge is 1.67:1 against the page, kept from forced colors.
const faint = `<div style="background: #fff; forced-color-adjust: none"><button role="checkbox" aria-checked="false" aria-label="Terms" id="terms" style="border: 2px solid #c8c8c8; background: #fff; min-width: 44px; min-height: 44px"></button></div>`;

const Listening = Schema.Struct({ port: Schema.Int });

const freePort = () =>
  new Promise<number>((resolve) => {
    const server = createServer().listen(0, "127.0.0.1", () => {
      const { port } = Schema.decodeUnknownSync(Listening)(server.address());

      server.close(() => resolve(port));
    });
  });

// Vite in the app, as `vite dev` or `vite preview`, on a free port, until the test ends. It
// resolves once the server answers, or rejects with what the server printed.
const serving = async (
  command: "dev" | "preview",
  cwd: string,
  ...flags: ReadonlyArray<string>
) => {
  const port = await freePort();

  const child = spawn(
    "pnpm",
    [
      "exec",
      "vite",
      command,
      ...flags,
      "--host",
      "127.0.0.1",
      "--port",
      String(port),
      "--strictPort",
    ],
    { cwd, env: { ...process.env, NO_COLOR: "1" } },
  );

  let output = "";

  child.stdout.on("data", (chunk: Buffer) => (output += chunk.toString()));
  child.stderr.on("data", (chunk: Buffer) => (output += chunk.toString()));

  const exited = new Promise<void>((resolve) => child.on("close", () => resolve()));

  onTestFinished(async () => {
    child.kill();

    // A server that does not stop when asked is killed, so a failed test reports its reason.
    if (!(await Promise.race([exited.then(() => true), delay(5000, false)]))) {
      child.kill("SIGKILL");
      await exited;
    }
  });

  const url = `http://127.0.0.1:${port}/`;
  const api = await request.newContext();

  onTestFinished(() => api.dispose());

  for (let attempt = 0; attempt < 200; attempt += 1) {
    const answers = await api.head(url).then(
      () => true,
      () => false,
    );

    if (answers) return { url, output: () => output };

    await delay(100);
  }

  throw new Error(`vite ${command} did not answer on ${url}:\n${output}`);
};

// A page of the app in Chromium, with what it logged as an error, once it drew the dialog.
const opened = async (url: string) => {
  const browser = await chromium.launch();

  onTestFinished(() => browser.close());

  const page = await (await browser.newContext({ reducedMotion: "reduce" })).newPage();
  const errors: Array<string> = [];

  // Effect UI logs a view that failed with `console.log`, and draws nothing of the component.
  page.on("console", (message) => {
    if (message.type() === "error" || /^\[[\d:.]+\] (?:WARN|ERROR|FATAL) /.test(message.text())) {
      errors.push(message.text());
    }
  });
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(url);

  // An app that draws nothing is reported with what it logged, not as a timeout.
  const drew = await page
    .getByRole("heading", { name: "Rename the project" })
    .waitFor({ timeout: 30_000 })
    .then(
      () => true,
      () => false,
    );

  return { page, errors: drew ? errors : [...errors, "The app drew no dialog."] };
};

// The classes of the elements drawn that no rule of the stylesheet names.
const unruled = (drawn: ReadonlyArray<Rendered>, css: string): ReadonlyArray<string> => {
  const ruled = new Set(Array.from(css.matchAll(/\.([\w-]+)/g), ([, name = ""]) => name));

  return [...new Set(drawn.flatMap(({ classes }) => classes))].filter((name) => !ruled.has(name));
};

const buttonNamed = (drawn: ReadonlyArray<Rendered>, text: string) =>
  drawn.find((element) => element.tag === "button" && element.text.includes(text));

let root = "";

// The project: its manifest and what is installed for it.
let app = "";

// The Vite root inside it, beside the examples it draws.
let site = "";

// The Vite root of an app whose pages Effect's Vite plugin renders on the server.
let rendered = "";

let installed: Ran = { code: -1, output: "not run", errors: "" };

beforeAll(async () => {
  root = await mkdtemp(path.join(tmpdir(), "effect-ui-packed-"));
  app = path.join(root, "app");
  site = path.join(app, "packed-app");
  rendered = path.join(app, "server-app");

  const strictCss = pack(path.join(kit, "packages/strict-css"), root);
  const effectUi = pack(packageRoot, root);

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

  await mkdir(path.join(app, "usage"), { recursive: true });
  await cp(path.join(packageRoot, "test/packed-app"), site, { recursive: true });
  await cp(path.join(packageRoot, "test/server-app"), rendered, { recursive: true });
  // The examples the documentation shows, as the app's own views.
  await cp(path.join(packageRoot, "test/usage/button.ts"), path.join(app, "usage/button.ts"));
  await cp(path.join(packageRoot, "test/usage/dialog.ts"), path.join(app, "usage/dialog.ts"));
  // The README's audit from Playwright, type-checked with the examples and run below.
  await cp(
    path.join(packageRoot, "test/guide/playwright.ts"),
    path.join(app, "usage/playwright.ts"),
  );

  // The README's Vitest config and its welcome test, with the guide's page it draws, run below.
  await mkdir(path.join(app, "test/browser"), { recursive: true });
  await mkdir(path.join(app, "test/guide"), { recursive: true });
  await cp(
    path.join(packageRoot, "test/guide/vitest.browser.config.ts"),
    path.join(app, "vitest.browser.config.ts"),
  );
  await cp(
    path.join(packageRoot, "test/browser/welcome.test.ts"),
    path.join(app, "test/browser/welcome.test.ts"),
  );

  for (const file of ["welcome.ts", "welcome.css.ts", "page.ts"]) {
    await cp(path.join(packageRoot, "test/guide", file), path.join(app, "test/guide", file));
  }

  // Every module the package exports, so the app's typecheck compiles each one's declarations
  // and what they import: a declaration that does not resolve fails there.
  const { publishConfig } = Schema.decodeSync(Manifest)(
    await readFile(path.join(packageRoot, "package.json"), "utf8"),
  );

  await writeFile(
    path.join(app, "usage/every-module.ts"),
    Object.entries(publishConfig?.exports ?? {})
      .flatMap(([name, entry]) =>
        Schema.is(Built)(entry) ? [`import type {} from "@kutur-kit/ui${name.slice(1)}";`] : [],
      )
      .join("\n"),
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
        types: ["node"],
      },
      include: ["packed-app/*.ts", "server-app/*.ts", "usage/*.ts"],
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
        "@kutur-kit/ui": `file:${effectUi}`,
        "@kutur-kit/strict-css": `file:${strictCss}`,
      },
      devDependencies: {
        vite: minimum("vite"),
        ...pinned(catalogs.tooling, ["tsrs", "@types/node"]),
        ...pinned(catalogs.testing, [
          "playwright",
          "vitest",
          "@vitest/browser-playwright",
          "@effect/vitest",
        ]),
      },
    }),
  );
  // An app's own settings: no peer installed for it, and a missing or mismatched peer fails.
  // @effect/platform-node asks for redis, for its NodeRedis module alone, which nothing here
  // loads: kit's own workspace leaves it out the same way.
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
    expect(installed.code, installed.output + installed.errors).toBe(0);
  });

  it("has every file its exports name, types first, and no test", async () => {
    const { publishConfig } = Schema.decodeSync(Manifest)(
      await readFile(path.join(packageRoot, "package.json"), "utf8"),
    );

    const inside = path.join(app, "node_modules/@kutur-kit/ui");
    const files = new Set(await readdir(inside, { recursive: true }));

    const published = Schema.decodeSync(Manifest)(
      await readFile(path.join(inside, "package.json"), "utf8"),
    );

    const css = Schema.decodeSync(Schema.fromJsonString(Schema.Struct({ version: Schema.String })))(
      await readFile(path.join(inside, "../strict-css/package.json"), "utf8"),
    );

    expect(published.peerDependencies?.["@kutur-kit/strict-css"]).toBe("^" + css.version);
    const audit = await run("node", ["--eval", 'await import("@kutur-kit/ui/audit")'], app);
    expect(audit.code, audit.errors).toBe(0);

    const named = Object.values(publishConfig?.exports ?? {}).flatMap((entry) =>
      (Schema.is(Built)(entry) ? [entry.types, entry.default] : [entry]).map((file) =>
        file.slice(2),
      ),
    );

    expect(named.length).toBeGreaterThan(180);
    expect(named.filter((file) => !files.has(file))).toEqual([]);
    // pnpm applied `publishConfig`: the installed manifest exports the build.
    expect(published.exports).toEqual(publishConfig?.exports);
    expect([...files].filter((file) => /^(?:test|scratchpad)(?:\/|$)/.test(file))).toEqual([]);
  });

  it("type-checks the app against the published declarations", async () => {
    const checked = await run("pnpm", ["exec", "tsrs", "--noEmit", "-p", "tsconfig.json"], app);

    expect(checked).toEqual({ code: 0, output: "", errors: "" });
  });

  it("builds the app with the preset, and draws a Button and a Dialog with the build's classes", async () => {
    const built = await run("pnpm", ["exec", "vite", "build"], site);

    expect(built.code, built.output + built.errors).toBe(0);

    const server = await run(
      "pnpm",
      ["exec", "vite", "build", "-c", "vite.server.config.ts"],
      site,
    );

    expect(server.code, server.output + server.errors).toBe(0);

    const assets = await readdir(path.join(site, "dist/assets"));
    const sheet = assets.find((name) => /^strict-\w+\.css$/.test(name)) ?? "";
    const css = await readFile(path.join(site, "dist/assets", sheet), "utf8");
    const page = await run("node", ["dist-server/render.js"], site);

    expect(page.code, page.errors).toBe(0);
    expect(await readFile(path.join(site, "dist/index.html"), "utf8")).toContain(
      `<link rel="stylesheet" href="/assets/${sheet}">`,
    );

    const drawn = elements(page.output);
    const save = buttonNamed(drawn, "Save changes");
    const dialog = drawn.find((element) => element.attributes.get("role") === "dialog");

    expect(save?.classes.length).toBeGreaterThan(5);
    expect(dialog?.classes.length).toBeGreaterThan(5);
    expect(
      drawn.some(
        (element) =>
          element.text.includes("Rename the project") &&
          element.ancestors.some((around) => around === dialog),
      ),
    ).toBe(true);
    // Every class of the page is one of this build's stylesheet.
    expect(unruled(drawn, css)).toEqual([]);
    // The app compiled the package's style modules with its own: short names, and only the
    // looks the page draws. The package's own stylesheet has every component's.
    expect(css.length).toBeLessThan(
      (await readFile(path.join(app, "node_modules/@kutur-kit/ui/dist/strict.css"), "utf8"))
        .length / 2,
    );
  });

  it("type-checks the app under NodeNext resolution", async () => {
    await writeFile(
      path.join(app, "tsconfig.node.json"),
      JSON.stringify({
        extends: "./tsconfig.json",
        compilerOptions: { module: "NodeNext", moduleResolution: "NodeNext" },
      }),
    );

    const checked = await run(
      "pnpm",
      ["exec", "tsrs", "--noEmit", "-p", "tsconfig.node.json"],
      app,
    );

    expect(checked).toEqual({ code: 0, output: "", errors: "" });
  });

  // Vite serves an installed package as it is, and what it imports from node_modules as it is
  // too: effect/ui/kit's modules, with a second copy of effect/ui beside the one the app's own
  // imports get, whose parts reject the app's builders. The preset pre-bundles them, and the
  // page draws.
  it("serves the app in vite dev, compiled and styled, with one copy of effect/ui", async () => {
    const server = await serving("dev", site, "--force");
    const { page, errors } = await opened(server.url);
    // The open dialog hides the page behind it from assistive technology.
    const save = page.getByRole("button", { name: "Save changes", includeHidden: true });

    expect(errors, server.output()).toEqual([]);
    // A drawn button's edge is a shadow, so it has no border; a bare one has the browser's 2px.
    expect(await save.evaluate((element) => getComputedStyle(element).borderTopWidth)).toBe("0px");
    expect(await save.evaluate((element) => getComputedStyle(element).display)).toBe("inline-flex");
  });

  // A compiled style module is a script in dev that adds its rules. With no script run, the page
  // has the rules its document links, and no other.
  it("paints a page Effect's Vite plugin rendered in vite dev before any script runs", async () => {
    const server = await serving("dev", rendered, "--force");
    const browser = await chromium.launch();

    onTestFinished(() => browser.close());

    const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();

    await page.goto(server.url);

    const title = page.getByRole("heading", { name: "Title" });
    const save = page.getByRole("button", { name: "Save changes" });

    // The app's own look, and the component's.
    expect(
      await title.evaluate((element) => getComputedStyle(element).letterSpacing),
      server.output(),
    ).toBe("3px");
    expect(await save.evaluate((element) => getComputedStyle(element).display)).toBe("inline-flex");
  });

  // The preset serves a script of its own from the installed package, which takes the rules out of the
  // document's link as the modules that add them run.
  it("leaves no rule in the document's link once every style module runs in vite dev", async () => {
    const server = await serving("dev", rendered, "--force");
    const browser = await chromium.launch();

    onTestFinished(() => browser.close());

    const page = await browser.newPage();

    // The document has one link, so a page with none fails.
    const left = () =>
      page
        .locator('link[href*="@strict-css/sheet.css"]')
        .evaluate((link) => link instanceof HTMLLinkElement && link.sheet?.cssRules.length);

    await page.goto(server.url);
    await page.locator('style[data-strict-css="page.css.ts"]').waitFor({ state: "attached" });

    await expect.poll(left, { message: server.output(), timeout: 10_000 }).toBe(0);
    expect(
      await page
        .getByRole("button", { name: "Save changes" })
        .evaluate((element) => getComputedStyle(element).display),
    ).toBe("inline-flex");
  });

  // The README's Playwright example, from the packed packages, on the built app in each
  // variation: the page with its dialog open passes with the preset, and a seeded faint edge
  // fails.
  it("audits the built app with the README's Playwright example, and finds a seeded failure", async () => {
    await writeFile(
      path.join(site, "dist/faint.html"),
      `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Faint</title></head><body>${faint}</body></html>`,
    );
    await writeFile(
      path.join(app, "audit.ts"),
      [
        'import { Effect } from "effect";',
        'import { audited } from "./usage/playwright.ts";',
        "",
        'const [origin = "", statements = ""] = process.argv.slice(2);',
        "await Effect.runPromise(audited(origin, statements));",
        'console.log("passed");',
        "const failed = await Effect.runPromise(Effect.flip(audited(`${origin}faint.html`, statements)));",
        "// The first line names the page, whose port changes.",
        'console.log(failed._tag, failed.message.replace(origin, "ORIGIN/"));',
        "",
      ].join("\n"),
    );

    const server = await serving("preview", site);

    const ran = await run(
      "node",
      ["audit.ts", server.url, path.join(site, "dist/.vite/strict-css-statements.json")],
      app,
    );

    expect(ran.code, ran.output + ran.errors + server.output()).toBe(0);
    expect(ran.output).toBe(
      'passed\nAuditFailed ORIGIN/faint.html (light, fine pointer, 1280×720px):\nbutton#terms "Terms" has an edge of 1.67:1 against what is behind it (#c8c8c8 on #ffffff). A control\'s edge needs 3:1 so people can find it (WCAG 1.4.11). Darken its border, or its fill where it has no border.\n',
    );
  });

  // The README's Vitest config and welcome test, on an empty cache of Vite's pre-bundling: a
  // module the page finds only as it loads, pre-bundled then, reloads the page under the test,
  // which then fails. The plugins name what the components and compiled style modules import.
  it("runs the README's Vitest example on an empty cache, with no reload", async () => {
    await rm(path.join(app, "node_modules/.vite"), { recursive: true, force: true });

    const ran = await run(
      "pnpm",
      ["exec", "vitest", "run", "--config", "vitest.browser.config.ts"],
      app,
    );

    expect(ran.code, ran.output + ran.errors).toBe(0);
    expect(ran.output + ran.errors).not.toMatch(/optimized dependencies changed|reloading/);
    expect(ran.output).toMatch(/Tests {2}7 passed \(7\)/);
  });

  it("draws a Button with no plugin, from the compiled modules and the package's stylesheet", async () => {
    const page = await run("node", ["plain.ts"], site);

    expect(page.code, page.errors).toBe(0);

    const drawn = elements(page.output);
    const save = buttonNamed(drawn, "Save changes");

    const css = await readFile(
      path.join(app, "node_modules/@kutur-kit/ui/dist/strict.css"),
      "utf8",
    );

    expect(save?.classes.length).toBeGreaterThan(5);
    expect(unruled(drawn, css)).toEqual([]);
  });
});
