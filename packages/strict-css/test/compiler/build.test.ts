// `vite build` of the fixture app with the plugin: what the bundle holds, that the page and its
// stylesheet are of one build, and that the same source builds the same bytes.

import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "@effect/vitest";
import { Predicate, Schema } from "effect";
import { build, createBuilder } from "vite";

import * as Audit from "../../src/Audit.ts";
import * as Sheet from "../../src/Sheet.ts";
import { strictCss } from "../../src/Vite.ts";
import { fresh } from "../fresh.ts";
import { elements, withAttribute } from "../html.ts";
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
    const all = elements(html);
    const classes = all.flatMap((element) => element.classes);

    expect(classes).toContain("a0");
    // A mark is a class with no rule of its own: it is in a selector of the cell's.
    expect(classes.filter((name) => !ruled(css).has(name))).toEqual([]);
    // The recipe's row for `lg` and `quiet`, with the caller's override after it.
    expect(
      all.find((element) => element.attributes.get("data-probe") === "large")?.classes.slice(-2),
    ).toEqual(["OA0", "Oc0"]);
  });

  it("writes a dynamic prop's number under the short name the stylesheet registers", async () => {
    const [, css] = sheet(app().client);
    const html = await (await served(app().server)).render();
    const bar = elements(html).find((element) => element.attributes.get("data-probe") === "bar");
    const written = /^(--[a-z]+):40%$/.exec(bar?.attributes.get("style") ?? "")?.[1] ?? "none";

    expect(css).toContain(`@property ${written}{syntax:"<percentage>"`);
    expect(css).toContain(`{inline-size:var(${written})}`);
  });

  it("puts in the bundle the recipes as tables and nothing of the authoring modules", () => {
    const [, script] = named(app().client, /^assets\/index-.*\.js$/);

    // Marked as drawn, by the one function of `Drawing` every module imports.
    expect(script).toMatch(
      /var card = (?:\/\* @__PURE__ \*\/ )?\w+\(\["[a-z]\d( [a-z]+\d\w*)+"\]\);/,
    );
    expect(script.match(/Symbol\.for\(["`]strict-css["`]\)/g)).toHaveLength(1);
    // The contract of the toggle, for the two keys an override of this build sets.
    expect(script).toContain(String.raw`/^(?:O(?:A|c)\d[\da-z]*(?: (?!$)|$))+$/`);
    expect(script).toContain("/^data-(?:on)$/i");
    expect(script).toContain("StyleError");
    // The registry, the stylesheet's writer and the value checks are authoring code.
    expect(script).not.toMatch(/strict-css\/registry|@layer|is not taken/);
    // A look that reads a fact, a contract and a token are in no compiled module.
    expect(script).not.toMatch(/\b(?:stepped|toggle|quiet)\b =/);
  });

  it("shares variant tables and override checks across modules without shadowing exports", async () => {
    const recipe = (name: string) => `
      import * as Part from "@kutur-kit/strict-css/Part";
      import * as Recipe from "@kutur-kit/strict-css/Recipe";
      import * as Look from "@kutur-kit/strict-css/Look";
      const part = Part.make("${name}", Part.noFacts);
      export const c0 = Recipe.make(part, {
        base: Look.make({ display: "grid" }),
        variants: { compactRow: Recipe.flag(Look.make({ gap: "1rem" })) },
      });
      export const change = Part.override(part, Look.make({ paddingBlockStart: "1rem" }));
    `;

    const root = await copied("contracts", {
      "a.css.ts": recipe("first"),
      "b.css.ts": recipe("second"),
      "server.ts": `
        import { make } from "@kutur-kit/strict-css/Drawing";
        import { c0 as first, change } from "./a.css.ts";
        import { c0 as second } from "./b.css.ts";
        export { href } from "virtual:strict-css";
        export const render = async () => [first, second].map(r =>
          make(r, { props: { compactRow: true }, override: change })[0]).join("|");
      `,
    });

    const { server: file } = await both(root);
    const code = await readFile(file, "utf8");
    const html = await (await served(file)).render();

    expect(html).toMatch(/^(\w+ \w+ O\w+)\|\1$/);
    expect(code.match(/\/\^\(\?:O/g)).toHaveLength(1);
    expect(code.match(/\[["'`]compactRow["'`]\]/g)).toHaveLength(1);
  });

  it("writes no rule for a look that no export holds", () => {
    const [, css] = sheet(app().client);

    expect(css).not.toContain("#abcdef");
    expect(css).toContain("{padding-inline:32px}");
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

  // The runner's server is a dev server. Left to load the config itself it would ask it with
  // `command: "serve"`, and a style module would be built with the dev server's values.
  it("gives a style module the values and the plugins of the command that builds", async () => {
    const source = await readFile(`${appRoot}/page.css.ts`, "utf8");

    const root = await copied("command", {
      "page.css.ts": [
        'import lead from "virtual:lead";',
        "declare const __PAD__: string;",
        source
          .replace('paddingInlineStart: "16px"', "paddingInlineStart: __PAD__ as never")
          .replace('paddingInlineStart: "4px"', "paddingInlineStart: lead as never"),
      ].join("\n"),
      "lead.d.ts": 'declare module "virtual:lead" { const lead: string; export default lead; }\n',
      "vite.config.ts": [
        'import { strictCss } from "@kutur-kit/strict-css/vite";',
        'import { defineConfig } from "vite";',
        "",
        "const lead = (value: string, apply: 'build' | 'serve') => ({",
        "  name: `lead-${apply}`,",
        "  apply,",
        '  resolveId: (id: string) => (id === "virtual:lead" ? "\\0lead" : undefined),',
        '  load: (id: string) => (id === "\\0lead" ? `export default "${value}";` : undefined),',
        "});",
        "",
        "export default defineConfig(({ command }) => ({",
        '  define: { __PAD__: JSON.stringify(command === "build" ? "24px" : "1px") },',
        '  plugins: [strictCss(), lead("7px", "build"), lead("9px", "serve")],',
        "  build: { minify: false },",
        "}));",
        "",
      ].join("\n"),
    });

    await build({ root, configFile: `${root}/vite.config.ts`, logLevel: "silent" });

    const assets = await readdir(`${root}/dist/assets`);
    const name = assets.find((file) => /^strict-\w+\.css$/.test(file)) ?? "";
    const css = await readFile(`${root}/dist/assets/${name}`, "utf8");

    expect(css).toContain("{padding-inline-start:24px}");
    expect(css).toContain("{padding-inline-start:7px}");
    expect(css).not.toMatch(/padding-inline-start:(?:1|9)px/);
  }, 60_000);
});

describe("a stylesheet of another build", () => {
  it("has another address once a look changes, so a page never links rules it was not built with", async () => {
    const root = await copied("changed");
    const before = sheet(await page(root));
    const source = await readFile(`${root}/page.css.ts`, "utf8");

    // One value changes: the build has as many classes, with the same short names, and one of
    // them means something else.
    await writeFile(
      `${root}/page.css.ts`,
      source.replace('paddingInlineStart: "16px"', 'paddingInlineStart: "17px"'),
    );

    const after = await page(root);
    const [name, css] = sheet(after);

    expect([...ruled(css)].sort()).toEqual([...ruled(before[1])].sort());
    expect(css).toContain("{padding-inline-start:17px}");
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

  // A dynamic property keeps its name when its initial value changes, so the names alone would
  // take a server build whose pages link a stylesheet with the old value. A token's id holds its
  // group's definition, so a changed default is a token, and a class that reads it, the names
  // lack.
  it.each([
    {
      what: "a token",
      was: 'gap: "8px"',
      now: 'gap: "80px"',
      says: /^SC106 NamesMissing: The class \w+ has no short name from the build that wrote the stylesheet\./,
    },
    {
      what: "a dynamic property",
      was: "initial: 0",
      now: "initial: 50",
      says: /^SC106 NamesMissing: The dynamic property --\w+ has another default in this build than in the build that wrote the stylesheet/,
    },
  ])(
    "is refused when $what has another default than its names file's stylesheet",
    async (each) => {
      const { client } = await both(await copied("defaults"));
      const tokens = await readFile(`${appRoot}/tokens.css.ts`, "utf8");

      expect(tokens).toContain(each.was);

      const changed = await copied("defaults-changed", {
        "names.json": named(client, /strict-css\.json$/)[1],
        "tokens.css.ts": tokens.replace(each.was, each.now),
      });

      const { message } = await refused(() =>
        server(changed, { names: { from: `${changed}/names.json` } }),
      );

      expect(message).toEqual(
        Predicate.isString(each.says) ? each.says : expect.stringMatching(each.says),
      );

      // The same names with the same defaults are taken.
      const same = await copied("defaults-same", {
        "names.json": named(client, /strict-css\.json$/)[1],
      });

      const alone = await served(await server(same, { names: { from: `${same}/names.json` } }));

      expect(alone.href).toMatch(/^\/assets\/strict-\w+\.css$/);
    },
    60_000,
  );

  it("names a dynamic property that no look reads, as its client build does", async () => {
    // The recipe lists the property and its base does not read it: a view still writes it.
    const files = {
      "page.css.ts": (await readFile(`${appRoot}/page.css.ts`, "utf8")).replace(
        "inlineSize: progress, ",
        "",
      ),
    };

    const { client, server: whole } = await both(await copied("unread", files));

    const apart = await copied("unread-apart", {
      ...files,
      "names.json": named(client, /strict-css\.json$/)[1],
    });

    const alone = await served(await server(apart, { names: { from: `${apart}/names.json` } }));
    const html = await alone.render();

    expect(withAttribute(elements(html), "style").attributes.get("style")).toMatch(
      /^--[a-z]+:40%$/,
    );
    expect(html).toBe(await (await served(whole)).render());
    expect(sheet(client)[1]).toMatch(/@property --[a-z]+\{syntax:"<percentage>"/);
  }, 60_000);
});

describe("a build with hashed names", () => {
  it("writes the stylesheet the same exports give when the modules run as they are", async () => {
    const output = await page(appRoot, { names: "hash" });
    const [, css] = sheet(output);

    fresh();

    const made = await import("../site/page.css.ts");

    // The build states the app's schemes on the root, which no build told `Sheet.css` of.
    expect(css).toBe(
      Sheet.css(
        made.card,
        made.switcher,
        made.brand,
        made.meter,
        made.quoted,
        made.dimmed,
        made.rowLook,
        made.cell,
      ).replace(":where(:root){", ":where(:root){color-scheme:light dark;"),
    );
    expect(css).toContain("{padding-inline:32px}");
    // No names file with hashed names: the one file of JSON is the audit's manifest.
    expect([...output.keys()].filter((name) => name.endsWith(".json"))).toEqual([
      ".vite/strict-css-statements.json",
    ]);
  });
});

describe("a stylesheet's source map", () => {
  it("is written beside it and points a rule to the export that holds its class", async () => {
    const output = await page(appRoot, {}, { sourcemap: true });
    const [name, css] = sheet(output);
    const rule = css.indexOf("{block-size:4px}");
    const at = pointed(output.get(`${name}.map`) ?? "", 0, css.lastIndexOf(".", rule));
    const source = await readFile(`${appRoot}/page.css.ts`, "utf8");

    expect(css).toContain(`/*# sourceMappingURL=${name.replace("assets/", "")}.map */`);
    expect(at?.source).toMatch(/page\.css\.ts$/);
    expect(source.split("\n")[at?.line ?? -1]).toBe(
      'export const meter = Recipe.make(Part.make("meter", Part.noFacts, { allow: ["backgroundColor"] }), {',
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
  it("both read a token and draw a look a dependency made, though the dependency ran once", async () => {
    // Node loads the package once: its module does not run again for the second build, whose
    // store is its own.
    const root = await copied("twice", {
      "node_modules/shade-tokens/package.json": JSON.stringify({
        name: "shade-tokens",
        version: "1.0.0",
        type: "module",
        exports: "./index.js",
      }),
      "node_modules/shade-tokens/index.js": `import * as Look from "@kutur-kit/strict-css/Look";\nimport * as Token from "@kutur-kit/strict-css/Token";\n\nexport const shade = Token.vars("twiceShade", { edge: "#0a0b0c" });\nexport const lifted = Look.make({ zIndex: 7 });\n`,
      "edge.css.ts": `import * as Look from "@kutur-kit/strict-css/Look";\nimport { lifted, shade } from "shade-tokens";\n\nexport const edged = Look.merge(lifted, Look.make({ borderColor: shade.edge }));\nexport { lifted };\n`,
      "main.ts": `import { edged, lifted } from "./edge.css.ts";\n\ndocument.body.className = String(edged) + String(lifted);\n`,
    });

    const first = sheet(await page(root, { names: "hash" }))[1];
    const second = sheet(await page(root, { names: "hash" }))[1];

    expect(first).toMatch(/:where\(:root\)\{color-scheme:light dark;--x\w{6}:#0a0b0c\}/);
    expect(first).toContain("{z-index:7}");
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

    expect(parsed).toMatchObject({ sources: ["../../page.css.ts"] });
  });
});

// Round c2: the report named the line of the module Vite's runner ran, transformed, and no test
// read it. A statement's place is read through the module's map back to its source.
describe("the build's report of statements", () => {
  it("names each statement with its reason and the line of its source it is on", async () => {
    const source = await readFile(path.join(appRoot, "page.css.ts"), "utf8");

    const stated = `${source}
// A statement, on a line of its own after the module's own text.
export const unringed = Look.merge(
  Look.make({ color: "#171717" }),
  Focus.waived({ because: "the report test states it" }),
);
`.replace(
      'import * as Look from "@kutur-kit/strict-css/Look";',
      'import * as Focus from "@kutur-kit/strict-css/Focus";\nimport * as Look from "@kutur-kit/strict-css/Look";',
    );

    const root = await copied("statements", { "page.css.ts": stated });
    const built = await both(root);

    const lines = stated.split("\n");
    const line = lines.findIndex((each) => each.includes("Focus.waived(")) + 1;
    // The place of the call, as the command's stack gives it: the function called.
    const column = (lines[line - 1] ?? "").indexOf("waived(") + 1;

    const manifest = Schema.decodeSync(Schema.fromJsonString(Audit.Manifest))(
      built.client.get(".vite/strict-css-statements.json") ?? "",
    );

    expect(manifest.report).toEqual([
      {
        by: "Focus.waived",
        because: "the report test states it",
        at: `page.css.ts:${line}:${column}`,
      },
    ]);
    // The audit's manifest names the look, and its statement.
    expect(
      manifest.drawings
        .filter(({ name }) => name === "page.css.ts unringed")
        .map(({ rows }) => rows.map(({ statements }) => statements)),
    ).toEqual([[[{ kind: "focus", branches: ["waived"], probe: null }]]]);
  }, 60_000);
});

describe("a surface written alike in two packages, or in a module no entry is", () => {
  // A library as it was written, which makes a surface and text on it.
  const chips = (extra = "") => ({
    "package.json": JSON.stringify({
      name: "chips",
      version: "1.0.0",
      type: "module",
      exports: { "./chip.css": "./chip.css.js" },
    }),
    "chip.css.js": `import * as Look from "@kutur-kit/strict-css/Look";\nimport * as Surface from "@kutur-kit/strict-css/Surface";\n\nexport const chip = Surface.own({ label: "chip", fill: "#eef2ff", ink: "#171717" });\nexport const chipText = Look.make({ color: "#404040", on: [chip] });\n${extra}`,
  });

  const installed = (extra = "") =>
    Object.fromEntries(
      Object.entries(chips(extra)).map(([file, text]) => [`node_modules/chips/${file}`, text]),
    );

  // An app that imports the library's text, and writes the library's surface as its own.
  const app = {
    "main.ts": `import { held } from "./tag.css.ts";\n\nconsole.log(held);\n`,
    "server.ts": `export { href } from "virtual:strict-css";\nexport { held } from "./tag.css.ts";\n`,
    "tag.css.ts": `import * as Look from "@kutur-kit/strict-css/Look";\nimport * as Surface from "@kutur-kit/strict-css/Surface";\nimport { chipText } from "chips/chip.css";\n\nexport const tag = Surface.own({ label: "tag", fill: "#eef2ff", ink: "#171717" });\nexport const tagText = Look.make({ color: "#404040", on: [tag] });\nexport const held = { chipText, tag, tagText };\n`,
  };

  it("takes an app's surface written as a library's, and a library a package manager installs twice", async () => {
    const root = await copied("surface-packages", {
      ...installed(),
      // npm nests a second copy of the library under the package that depends on it.
      ...Object.fromEntries(
        Object.entries(chips()).map(([file, text]) => [
          `node_modules/widgets/node_modules/chips/${file}`,
          text,
        ]),
      ),
      "node_modules/widgets/package.json": JSON.stringify({
        name: "widgets",
        version: "1.0.0",
        type: "module",
        exports: { "./panel.css": "./panel.css.js" },
      }),
      "node_modules/widgets/panel.css.js": `import * as Look from "@kutur-kit/strict-css/Look";\nimport { chipText } from "chips/chip.css";\n\nexport const panelChip = Look.merge(chipText, Look.make({ marginBlock: "1rem" }));\n`,
      ...app,
      "tag.css.ts": app["tag.css.ts"].replace(
        "export const held = { chipText, tag, tagText };",
        `import { panelChip } from "widgets/panel.css";\n\nexport const held = { chipText, panelChip, tag, tagText };`,
      ),
    });

    const built = await both(root, { libraries: ["chips", "widgets"] });

    expect(sheet(built.client)[1]).toContain("{background-color:#eef2ff}");
  }, 60_000);

  // The page's tokens and ground in a package of their own, installed once, as an app has
  // effect-ui's.
  const tones = {
    "node_modules/tones/package.json": JSON.stringify({
      name: "tones",
      version: "1.0.0",
      type: "module",
      exports: { "./tones.css": "./tones.css.js" },
    }),
    "node_modules/tones/tones.css.js": `import * as Surface from "@kutur-kit/strict-css/Surface";\nimport * as Token from "@kutur-kit/strict-css/Token";\n\nexport const palette = Token.vars("tones", { bg: "#ffffff", fg: "#171717", raised: "#f4f4f5" });\nexport const ground = Surface.ground("tonesGround", { fill: palette.bg, ink: palette.fg });\nexport const page = Surface.page(ground);\n`,
  };

  // A region of the page's ground, written inline in a drawing that no module exports alone, as
  // effect-ui writes its drawer's indent. `name` is what the region is called where it is made.
  const region = (name: string, extra = "") =>
    `Look.merge(Surface.make(ground, { label: "${name}", fill: palette.raised, ink: palette.fg }), Look.make({ ${extra} }))`;

  // A library that draws the region, installed at the root and again under a package that
  // depends on it, and draws it from each copy.
  const wells = {
    ...tones,
    ...Object.fromEntries(
      ["node_modules/wells", "node_modules/panels/node_modules/wells"].flatMap((at) => [
        [
          `${at}/package.json`,
          JSON.stringify({
            name: "wells",
            version: "1.0.0",
            type: "module",
            exports: { "./well.css": "./well.css.js" },
          }),
        ],
        [
          `${at}/well.css.js`,
          `import * as Look from "@kutur-kit/strict-css/Look";\nimport * as Surface from "@kutur-kit/strict-css/Surface";\nimport { ground, palette } from "tones/tones.css";\n\nexport const well = ${region("well", 'paddingBlock: "1rem"')};\nexport const wellText = Look.make({ color: palette.fg });\n`,
        ],
      ]),
    ),
    "node_modules/panels/package.json": JSON.stringify({
      name: "panels",
      version: "1.0.0",
      type: "module",
      exports: { "./panel.css": "./panel.css.js" },
    }),
    "node_modules/panels/panel.css.js": `import * as Look from "@kutur-kit/strict-css/Look";\nimport { well } from "wells/well.css";\n\nexport const panelWell = Look.merge(well, Look.make({ marginBlock: "1rem" }));\n`,
  };

  // An app that draws the library's region from both copies, and its own drawing of it, in
  // `file`; `panels` draws the second copy's.
  const drawn = (app: string, file = "header.css.ts", from = ["panels", "wells"]) => ({
    ...wells,
    "main.ts": `import { held } from "./${file}";\n\nconsole.log(held);\n`,
    "server.ts": `export { href } from "virtual:strict-css";\nexport { held } from "./${file}";\n`,
    [file]: `import * as Look from "@kutur-kit/strict-css/Look";\nimport * as Surface from "@kutur-kit/strict-css/Surface";\nimport { page, ground, palette } from "tones/tones.css";\n${from.includes("panels") ? `import { panelWell } from "panels/panel.css";\n` : ""}import { well, wellText } from "wells/well.css";\n\n${app}\nexport const held = { page, ${from.includes("panels") ? "panelWell, " : ""}well, wellText, header };\n`,
  });

  // Round ids2: the region was held once, by its first definition, and the other's drawing was
  // compared with it by object: an app's region written as a library's, and a library's region
  // drawn from its second copy, were refused SC115 as painting another color.
  it("takes a region written alike in two packages where each is drawn", async () => {
    const root = await copied(
      "surface-region-packages",
      drawn(
        `export const header = ${region("header", 'position: "sticky", insetBlockStart: "0px"')};`,
      ),
    );

    const built = await both(root, { libraries: ["tones", "wells", "panels"], schemes: ["light"] });

    expect(sheet(built.client)[1]).toContain("{position:sticky}");
  }, 60_000);

  // The same lookup that took the region drawn above must not skip a drawing that replaces its
  // fill: the element keeps the region's theme of the ground's fill and paints another.
  it("refuses a region whose fill is replaced, though a library writes the region alike", async () => {
    // The app's module is named after the library's, so the library's region is the one held,
    // and the library's region is drawn from one copy alone: nothing else is refused.
    const root = await copied(
      "surface-region-replaced",
      drawn(
        `export const header = Look.replace(${region("header")}, Surface.own({ label: "dark", fill: "#111111", ink: "#ffffff" }));`,
        "src/header.css.ts",
        ["wells"],
      ),
    );

    const { message } = await refused(() =>
      both(root, { libraries: ["tones", "wells"], schemes: ["light"] }),
    );

    expect(message).toMatch(
      /^SC115 SurfaceMisdrawn: the surface well in node_modules\/wells\/well\.css\.js or header in src\/header\.css\.ts, drawn by src\/header\.css\.ts header: this element is the surface and paints #111 or another color in place of the surface's fill or ink\./,
    );
  }, 60_000);

  it("refuses a library's own copy, named in the library", async () => {
    const root = await copied("surface-library-copy", {
      ...installed(
        `export const pill = Surface.own({ label: "pill", fill: "#eef2ff", ink: "#171717" });\n`,
      ),
      ...app,
    });

    const { message } = await refused(() => both(root, { libraries: ["chips"] }));

    expect(message).toBe(
      "SC123 DuplicateSurface: The surfaces chip in chip.css.js and pill in chip.css.js are written alike: the same fill, ink, states and themes. Keep one, and import it where the other is drawn.",
    );
  }, 60_000);

  // An own surface in a module, and text on it.
  const own = (name: string) =>
    `import * as Look from "@kutur-kit/strict-css/Look";\nimport * as Surface from "@kutur-kit/strict-css/Surface";\n\nexport const ${name} = Surface.own({ label: "${name}", fill: "#eef2ff", ink: "#171717" });\nexport const ${name}Text = Look.make({ color: "#404040", on: [${name}] });\n`;

  // Two modules of the app, `a` and `b`, built from one entry.
  const pair = (a: string, b: string) => ({
    "main.ts": `import * as a from "./${a}";\nimport * as b from "./${b}";\n\nconsole.log(a, b);\n`,
    "server.ts": `export { href } from "virtual:strict-css";\nexport * as a from "./${a}";\nexport * as b from "./${b}";\n`,
  });

  // A package.json that only sets the module kind of a folder is no package (round ids2: a copy
  // beside one was taken as another package's).
  it("refuses a copy in a folder whose package.json names no package", async () => {
    const root = await copied("surface-nameless-package", {
      "badge.css.ts": own("badge"),
      "sub/tag.css.ts": own("tag"),
      "sub/package.json": JSON.stringify({ type: "module" }),
      ...pair("badge.css.ts", "sub/tag.css.ts"),
    });

    const { message } = await refused(() => both(root));

    expect(message).toBe(
      "SC123 DuplicateSurface: The surfaces badge in badge.css.ts and tag in sub/tag.css.ts are written alike: the same fill, ink, states and themes. Keep one, and import it where the other is drawn.",
    );
  }, 60_000);

  // The package's own frames are read from where it is, not from folder names: an app in a
  // checkout named strict-css had every author frame skipped, so two places were one (round
  // ids2), and two marks of one name at two places were one mark.
  it("reads where an app in a folder named strict-css/src writes a surface and a mark", async () => {
    const surfaces = await copied("surface-named-folder", {
      "strict-css/src/x.css.ts": own("card"),
      "strict-css/src/y.css.ts": own("card"),
      ...pair("strict-css/src/x.css.ts", "strict-css/src/y.css.ts"),
    });

    expect((await refused(() => both(surfaces))).message).toMatch(
      /^SC123 DuplicateSurface: The surfaces card in x\.css\.ts and card in y\.css\.ts are written alike/,
    );

    const mark = `import * as Cond from "@kutur-kit/strict-css/Cond";\n\nexport const row = Cond.mark("folderRow");\n`;

    const marks = await copied("mark-named-folder", {
      "strict-css/src/x.css.ts": mark,
      "strict-css/src/y.css.ts": mark,
      ...pair("strict-css/src/x.css.ts", "strict-css/src/y.css.ts"),
    });

    expect((await refused(() => both(marks))).message).toMatch(
      /^SC004 Clash: Two marks are named folderRow: in x\.css\.ts and in y\.css\.ts\. Rename one of them\.$/,
    );
  }, 60_000);

  it("names a surface a helper makes by the file the helper is written in", async () => {
    const root = await copied("surface-helper", {
      "src/shared/tone.ts": `import * as Surface from "@kutur-kit/strict-css/Surface";\n\nexport const chip = () => Surface.own({ label: "chip", fill: "#ffffff", ink: "#171717" });\n`,
      "src/features/profile/styles.css.ts": `import * as Look from "@kutur-kit/strict-css/Look";\n\nimport { chip } from "../../shared/tone.ts";\n\nexport const own = chip();\nexport const name = Look.make({ color: "#bbbbbb", on: [own] });\n`,
      "main.ts": `import { name } from "./src/features/profile/styles.css.ts";\n\nconsole.log(name);\n`,
      "server.ts": `export { href } from "virtual:strict-css";\nexport { name } from "./src/features/profile/styles.css.ts";\n`,
    });

    const { message } = await refused(() => both(root, { schemes: ["light"] }));

    expect(message).toMatch(
      /^SC112 LowContrast: features\/profile\/styles\.css\.ts name, light scheme, at rest, on the surface chip in shared\/tone\.ts, #ffffff: /,
    );
  }, 60_000);

  it("names a surface in a shared module an entry's module imports from the style modules' folder", async () => {
    const root = await copied("surface-shared", {
      "src/shared/surfaces.css.ts": `import * as Surface from "@kutur-kit/strict-css/Surface";\n\nexport const card = Surface.own({ label: "card", fill: "#ffffff", ink: "#171717" });\n`,
      "src/features/search/styles.css.ts": `import * as Look from "@kutur-kit/strict-css/Look";\n\nimport { card } from "../../shared/surfaces.css.ts";\n\nexport const title = Look.make({ color: "#bbbbbb", on: [card] });\n`,
      "main.ts": `import { title } from "./src/features/search/styles.css.ts";\n\nconsole.log(title);\n`,
      "server.ts": `export { href } from "virtual:strict-css";\nexport { title } from "./src/features/search/styles.css.ts";\n`,
    });

    const { message } = await refused(() => both(root, { schemes: ["light"] }));

    expect(message).toMatch(
      /^SC112 LowContrast: features\/search\/styles\.css\.ts title, light scheme, at rest, on the surface card in shared\/surfaces\.css\.ts, #ffffff: /,
    );
  }, 60_000);
});

// A token group's id is its label and a hash of its definition (scratchpad/design/token-ids/
// SPEC.md): a library and an app may each make a group of one label, as effect-ui's `palette` and
// an app's.
describe("a token group of one label in two packages", () => {
  // A library that makes a group and draws with it.
  const hues = (extra = "") => ({
    "package.json": JSON.stringify({
      name: "hues",
      version: "1.0.0",
      type: "module",
      exports: { "./hue.css": "./hue.css.js" },
    }),
    "hue.css.js": `import * as Look from "@kutur-kit/strict-css/Look";\nimport * as Token from "@kutur-kit/strict-css/Token";\n\nexport const palette = Token.vars("palette", { fg: "#404040" });\nexport const hueText = Look.make({ color: palette.fg });\n${extra}`,
  });

  const under = (folder: string, files: Readonly<Record<string, string>>) =>
    Object.fromEntries(Object.entries(files).map(([file, text]) => [`${folder}/${file}`, text]));

  // An app that draws the library's text on the fixture's page, makes a group of the library's
  // label with another default and themes it, and writes the library's group as its own.
  const app = {
    "main.ts": `import { held } from "./tone.css.ts";\n\nconsole.log(held);\n`,
    "server.ts": `export { href } from "virtual:strict-css";\nexport { held } from "./tone.css.ts";\n`,
    "tone.css.ts": `import * as Look from "@kutur-kit/strict-css/Look";\nimport * as Surface from "@kutur-kit/strict-css/Surface";\nimport * as Token from "@kutur-kit/strict-css/Token";\nimport { hueText } from "hues/hue.css";\n\nimport { ground } from "./tokens.css.ts";\n\nexport const palette = Token.vars("palette", { fg: "#505050" });\nexport const same = Token.vars("palette", { fg: "#404040" });\nexport const held = {\n  hueText,\n  toneText: Look.make({ color: palette.fg }),\n  loud: Token.theme(palette, { fg: "#111111" }),\n  sameEdge: Look.make({ borderColor: same.fg }),\n  page: Surface.page(ground),\n};\n`,
  };

  it("takes an app's group of a library's label, its copy of the library's, and a library installed twice", async () => {
    const root = await copied("group-packages", {
      ...under("node_modules/hues", hues()),
      // npm nests a second copy of the library under the package that depends on it.
      ...under("node_modules/widgets/node_modules/hues", hues()),
      "node_modules/widgets/package.json": JSON.stringify({
        name: "widgets",
        version: "1.0.0",
        type: "module",
        exports: { "./panel.css": "./panel.css.js" },
      }),
      "node_modules/widgets/panel.css.js": `import * as Look from "@kutur-kit/strict-css/Look";\nimport { hueText } from "hues/hue.css";\n\nexport const panelText = Look.merge(hueText, Look.make({ marginBlock: "1rem" }));\n`,
      ...app,
      "tone.css.ts": app["tone.css.ts"]
        .replace(
          'import { hueText } from "hues/hue.css";',
          'import { hueText } from "hues/hue.css";\nimport { panelText } from "widgets/panel.css";',
        )
        .replace("  hueText,\n", "  hueText,\n  panelText,\n"),
    });

    const [, css] = sheet((await both(root, { libraries: ["hues", "widgets"] })).client);

    // The library's palette, which the app's copy is, and the app's own: two custom properties.
    const library = /(--[\w-]+):#404040[;}]/.exec(css)?.[1];
    const own = /(--[\w-]+):#505050[;}]/.exec(css)?.[1];

    expect(library).toBeDefined();
    expect(own).toBeDefined();
    expect(own).not.toBe(library);
    // The app's theme sets its own palette's fg alone.
    expect(css).toContain(`${own}:#111}`);
    expect(css).not.toContain(`${library}:#111}`);
  }, 60_000);

  it("refuses a library's own copy under one label, named in the library", async () => {
    const root = await copied("group-library-copy", {
      ...under("node_modules/hues", {
        ...hues(`export { palette as again } from "./again.css.js";\n`),
        "again.css.js": `import * as Token from "@kutur-kit/strict-css/Token";\n\nexport const palette = Token.vars("palette", { fg: "#404040" });\n`,
      }),
      ...app,
    });

    const { message } = await refused(() => both(root, { libraries: ["hues"] }));

    expect(message).toBe(
      "SC124 DuplicateGroup: The token groups palette in again.css.js and palette in hue.css.js are written alike under one label, so they are one group: a theme of either sets both. Keep one and import it where the other is read, or give one another label to theme the two apart.",
    );
  }, 60_000);

  // A library's token whose default is a step of a type scale, and an app's group of its label
  // with the same length as a literal: two groups, so the app's theme of 0px, which a theme of
  // the library's step refuses, sets the app's token alone (round tokens1: one id, and the
  // library's text was drawn at 0px).
  it("reads a library's step of a type scale and an app's literal of its label apart", async () => {
    const root = await copied("group-sized", {
      ...under("node_modules/sizes", {
        "package.json": JSON.stringify({
          name: "sizes",
          version: "1.0.0",
          type: "module",
          exports: { "./text.css": "./text.css.js" },
        }),
        "text.css.js": `import * as Look from "@kutur-kit/strict-css/Look";\nimport * as Token from "@kutur-kit/strict-css/Token";\nimport * as TypeScale from "@kutur-kit/strict-css/TypeScale";\n\nconst scale = TypeScale.make({ body: "1rem" });\nexport const type = Token.vars("type", { body: scale.body });\nexport const libText = Look.make({ fontSize: type.body, color: "#171717" });\n`,
      }),
      ...app,
      "tone.css.ts": `import * as Surface from "@kutur-kit/strict-css/Surface";\nimport * as Token from "@kutur-kit/strict-css/Token";\nimport { libText } from "sizes/text.css";\n\nimport { ground } from "./tokens.css.ts";\n\nexport const mine = Token.vars("type", { body: "1rem" });\nexport const held = { libText, tiny: Token.theme(mine, { body: "0px" }), page: Surface.page(ground) };\n`,
    });

    const [, css] = sheet((await both(root, { libraries: ["sizes"] })).client);

    const read = /font-size:var\((--[\w-]+)\)/.exec(css)?.[1];
    const themed = /\{(--[\w-]+):0px\}/.exec(css)?.[1];

    expect(read).toBeDefined();
    expect(themed).toBeDefined();
    expect(themed).not.toBe(read);
  }, 60_000);

  // A library's ground, and an app's Token.vars group of its label and colors: two groups, so
  // the app's theme of its ink does not reach the library's text (round tokens1: one id, and the
  // ground, which takes no theme, was themed to #f5f5f5 on #ffffff).
  it("reads a library's ground and an app's Token.vars group of its label and colors apart", async () => {
    const root = await copied("group-ground", {
      ...under("node_modules/grounds", {
        "package.json": JSON.stringify({
          name: "grounds",
          version: "1.0.0",
          type: "module",
          exports: { "./page.css": "./page.css.js" },
        }),
        "page.css.js": `import * as Look from "@kutur-kit/strict-css/Look";\nimport * as Surface from "@kutur-kit/strict-css/Surface";\n\nexport const ground = Surface.ground("ground", { fill: "#ffffff", ink: "#171717" });\nexport const libPage = Surface.page(ground);\nexport const libText = Look.make({ color: ground.ink });\n`,
      }),
      ...app,
      "tone.css.ts": `import * as Token from "@kutur-kit/strict-css/Token";\nimport { libPage, libText } from "grounds/page.css";\n\nexport const same = Token.vars("ground", { fill: "#ffffff", ink: "#171717" });\nexport const held = { libText, libPage, light: Token.theme(same, { ink: "#f5f5f5" }) };\n`,
    });

    const [, css] = sheet((await both(root, { libraries: ["grounds"] })).client);

    const read = /[{;]color:var\((--[\w-]+)\)/.exec(css)?.[1];
    const themed = /\{(--[\w-]+):#f5f5f5\}/.exec(css)?.[1];

    expect(read).toBeDefined();
    expect(themed).toBeDefined();
    expect(themed).not.toBe(read);
  }, 60_000);
});
