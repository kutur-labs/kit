// `vite build` of the fixture app with the plugin: what the bundle holds, that the page and its
// stylesheet are of one build, and that the same source builds the same bytes.

import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "@effect/vitest";
import { build, createBuilder } from "vite";

import * as Sheet from "../../src/Sheet.ts";
import { strictCss } from "../../src/Vite.ts";
import { fresh } from "../fresh.ts";
import { elements } from "../html.ts";
import {
  appRoot,
  both,
  cleared,
  copied,
  named,
  page,
  pointed,
  refused,
  served,
  server,
  sheet,
  type App,
} from "./app.ts";

afterAll(cleared);

// Every class a stylesheet has a rule for.
const ruled = (css: string): ReadonlySet<string> =>
  new Set(Array.from(css.matchAll(/\.([A-Za-z]+\d[\da-z]*)/g), ([, name = ""]) => name));

describe("an app built as one", () => {
  let root = "";
  let first: App | undefined;

  const app = (): App => first ?? expect.fail("The app was not built.");

  beforeAll(async () => {
    root = await copied("app");
    first = await both(root);
  }, 60_000);

  it("links a stylesheet named by the hash of its own bytes from the page and from the server", async () => {
    const [name, css] = sheet(app().client);
    const { href } = await served(app().server);

    expect(name).toBe(
      `assets/strict-${createHash("sha256").update(css).digest("hex").slice(0, 8)}.css`,
    );
    expect(app().client.get("index.html")).toContain(`<link rel="stylesheet" href="/${name}">`);
    expect(href).toBe(`/${name}`);
  });

  it("renders on the server only classes its stylesheet has a rule for", async () => {
    const [, css] = sheet(app().client);
    const html = await (await served(app().server)).render();
    const classes = elements(html).flatMap((element) => element.classes);

    expect(classes).toContain("a0");
    // A mark is a class with no rule of its own: it is in a selector of the cell's.
    expect(classes.filter((name) => !ruled(css).has(name))).toEqual([]);
    expect(html).toContain('style="--c:40%"');
    expect(css).toContain("@property --c{");
  });

  it("puts in the bundle the looks as text and nothing of the authoring modules", () => {
    const [, script] = named(app().client, /^assets\/index-.*\.js$/);

    expect(script).toMatch(/var card = "[a-z]\d( [a-z]+[\d!]\w*)+";/);
    expect(script).toContain("StyleViolation");
    // The registry, the stylesheet's writer and the value checks are authoring code.
    expect(script).not.toMatch(/strict-css\/registry|@layer|is not taken/);
  });

  it("writes the names beside Vite's manifest, and a server build run apart takes them", async () => {
    const apart = await copied("apart");
    const names = `${root}/dist/client/.vite/strict-css.json`;
    const alone = await served(await server(apart, { names: { from: names } }));
    const whole = await served(app().server);

    expect(await alone.render()).toBe(await whole.render());
    expect(alone.href).toBe(whole.href);
  }, 60_000);

  it("builds the same bytes from the same source", async () => {
    const again = await both(root);

    expect(again.client).toEqual(app().client);
  }, 60_000);
});

describe("an app built from its config file", () => {
  // Vite resolves the config once for each environment, and a config file makes the plugin anew
  // each time: the page is given to an instance that was never given a config.
  it("links the stylesheet from the page and from the server", async () => {
    const root = await copied("config", {
      "vite.config.ts": [
        'import { strictCss } from "@kutur-kit/strict-css/vite";',
        'import { defineConfig } from "vite";',
        "",
        "export default defineConfig({",
        "  plugins: [strictCss()],",
        "  builder: {},",
        "  environments: {",
        '    client: { build: { outDir: "dist/client", minify: false } },',
        '    ssr: { build: { outDir: "dist/server", ssr: "server.ts", minify: false } },',
        "  },",
        "});",
        "",
      ].join("\n"),
    });

    const builder = await createBuilder({
      root,
      configFile: `${root}/vite.config.ts`,
      logLevel: "silent",
    });

    await builder.buildApp();

    const html = await readFile(`${root}/dist/client/index.html`, "utf8");
    const { href } = await served(`${root}/dist/server/server.js`);

    expect(href).toMatch(/^\/assets\/strict-\w+\.css$/);
    expect(html).toContain(`<link rel="stylesheet" href="${href}">`);
  }, 60_000);
});

describe("a stylesheet of another build", () => {
  it("has another address once a look changes, so a page never links rules it was not built with", async () => {
    const root = await copied("changed");
    const before = sheet(await page(root));
    const source = await readFile(`${root}/page.css.ts`, "utf8");

    // One value changes: every class keeps its short name, and one means something else.
    await writeFile(
      `${root}/page.css.ts`,
      source.replace('paddingInlineStart: "16px"', 'paddingInlineStart: "17px"'),
    );

    const after = await page(root);
    const [name, css] = sheet(after);

    expect(css.replace("17px", "16px")).toBe(before[1]);
    expect(name).not.toBe(before[0]);
    expect(after.get("index.html")).toContain(`href="/${name}"`);
    expect(after.get("index.html")).not.toContain(before[0]);
  });
});

describe("a server build run apart from its client build", () => {
  it("is refused with short names and no names file", async () => {
    const { message } = await refused(() => server(appRoot));

    expect(message).toBe(
      'SC106 NamesMissing: A server build run apart from its client build has no short name from the build that wrote the stylesheet. Build both with vite build --app, pass names.from the client build\'s .vite/strict-css.json, or set names: "hash".',
    );
  });

  it("is refused when the names file is of a build that lacks one of its classes", async () => {
    const { client } = await both(await copied("fresh"));
    const [, names] = named(client, /strict-css\.json$/);

    const stale = await copied("stale", {
      "names.json": names.replace(/"di\w+":"\w+",?/, ""),
    });

    const { message } = await refused(() =>
      server(stale, { names: { from: `${stale}/names.json` } }),
    );

    expect(message).toMatch(
      /^SC106 NamesMissing: The class di\w+ has no short name from the build that wrote the stylesheet\./,
    );
  }, 60_000);
});

describe("a build with hashed names", () => {
  it("writes the stylesheet the same modules write when they are interpreted", async () => {
    const output = await page(appRoot, { names: "hash" });
    const [, css] = sheet(output);

    fresh();
    await import("../app/page.css.ts");

    expect(css).toBe(Sheet.css());
    expect(css).toContain("{padding-inline:32px}");
    expect([...output.keys()].filter((name) => name.endsWith(".json"))).toEqual([]);
  });
});

describe("a stylesheet's source map", () => {
  it("is written beside it and points a rule to the look's export", async () => {
    const output = await page(appRoot, {}, { sourcemap: true });
    const [name, css] = sheet(output);
    const rule = css.indexOf("{padding-inline-start:16px}");
    const at = pointed(output.get(`${name}.map`) ?? "", 0, css.lastIndexOf(".", rule));
    const source = await readFile(`${appRoot}/page.css.ts`, "utf8");

    expect(css).toContain(`/*# sourceMappingURL=${name.replace("assets/", "")}.map */`);
    expect(at?.source).toMatch(/page\.css\.ts$/);
    expect(source.split("\n")[at?.line ?? -1]).toBe(
      'export const indented = Look.make({ paddingInlineStart: "16px" });',
    );
  });
});

describe("vite build --watch", () => {
  it("compiles the style modules again after an edit, and refuses a value that is wrong", async () => {
    const root = await copied("watch");
    const out = path.join(root, "dist");

    const written = async () => {
      const names = await readdir(path.join(out, "assets")).catch(() => []);
      const sheets = names.filter((name) => name.endsWith(".css"));

      return (
        await Promise.all(sheets.map((name) => readFile(path.join(out, "assets", name), "utf8")))
      ).join("");
    };

    const ended: Array<string> = [];
    let wake = (): void => undefined;

    const watcher = await build({
      configFile: false,
      root,
      logLevel: "silent",
      plugins: [strictCss()],
      build: { outDir: "dist", emptyOutDir: true, minify: false, watch: {} },
    });

    if (!("on" in watcher)) throw new Error("The build does not watch.");

    watcher.on("event", (event) => {
      if (event.code === "BUNDLE_END") void event.result.close();

      if (event.code === "END" || event.code === "ERROR") {
        ended.push(event.code === "ERROR" ? String(event.error) : "END");
        wake();
      }
    });

    // The next end of a build, or its error.
    const next = () =>
      new Promise<void>((done) => {
        wake = done;
      });

    const edit = async (from: string, to: string) => {
      const file = path.join(root, "page.css.ts");
      const text = await readFile(file, "utf8");
      const built = next();

      if (!text.includes(from)) throw new Error(`page.css.ts has no ${from}.`);

      await writeFile(file, text.replace(from, to));
      await built;
    };

    try {
      if (ended.length === 0) await next();

      const first = await written();

      await edit('paddingInline: "32px"', 'paddingInline: "33px"');

      const second = await written();

      await edit('paddingInline: "33px"', 'paddingInline: "wide"');

      expect(first).toContain("{padding-inline:32px}");
      expect(second).toContain("{padding-inline:33px}");
      expect(second).not.toContain("{padding-inline:32px}");
      expect(ended.at(-1)).toContain('SC001 InvalidValue: paddingInline: "wide" is not taken.');
    } finally {
      await watcher.close();
    }
  }, 60_000);
});

describe("two builds in one process", () => {
  it("both read a token a dependency made, though the dependency ran once", async () => {
    // Node loads the package once: its module does not run again for the second build, whose
    // store is its own.
    const root = await copied("twice", {
      "node_modules/shade-tokens/package.json": JSON.stringify({
        name: "shade-tokens",
        version: "1.0.0",
        type: "module",
        exports: "./index.js",
      }),
      "node_modules/shade-tokens/index.js": `import * as Token from "@kutur-kit/strict-css/Token";\n\nexport const shade = Token.vars("twiceShade", { edge: "#0a0b0c" });\n`,
      "edge.css.ts": `import * as Look from "@kutur-kit/strict-css/Look";\nimport { shade } from "shade-tokens";\n\nexport const edged = Look.make({ outlineColor: shade.edge });\n`,
      "main.ts": `import { edged } from "./edge.css.ts";\n\ndocument.body.className = String(edged);\n`,
    });

    const first = sheet(await page(root, { names: "hash" }))[1];
    const second = sheet(await page(root, { names: "hash" }))[1];

    expect(first).toMatch(/:root\{--x\w{6}:#0a0b0c\}/);
    expect(second).toBe(first);
  });
});

describe("a stylesheet's source map, from another working directory", () => {
  it("names its sources from the stylesheet's own directory", async () => {
    const root = await copied("map-cwd");
    const before = process.cwd();

    process.chdir(path.dirname(root));

    try {
      await build({
        configFile: false,
        root,
        logLevel: "silent",
        plugins: [strictCss()],
        build: { outDir: "dist", sourcemap: true, minify: false },
      });
    } finally {
      process.chdir(before);
    }

    const assets = path.join(root, "dist/assets");
    const maps = (await readdir(assets)).filter((name) => /^strict-\w+\.css\.map$/.test(name));
    const parsed: unknown = JSON.parse(await readFile(path.join(assets, maps[0] ?? ""), "utf8"));

    expect(parsed).toMatchObject({ sources: ["../../page.css.ts", "../../tokens.css.ts"] });
  });
});
