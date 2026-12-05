// `vite dev` with the plugin: a style module is compiled when it is asked for, brings its rules
// to the page, and is compiled again when a file it was made from changes.

import { readFile, writeFile } from "node:fs/promises";
import { get } from "node:http";
import path from "node:path";
import { setTimeout as later } from "node:timers/promises";

import { afterAll, beforeAll, describe, expect, it } from "@effect/vitest";
import { createServer, type ViteDevServer } from "vite";

import { strictCss } from "../../src/Vite.ts";
import { elements } from "../html.ts";
import { cleared, copied, isServed } from "./app.ts";

let root = "";

let server: ViteDevServer | undefined;

const dev = (): ViteDevServer => server ?? expect.fail("The server did not start.");

beforeAll(async () => {
  root = await copied("dev", {
    // A package that makes a token. Node loads it once: it does not run again after an edit.
    "node_modules/shade-tokens/package.json": JSON.stringify({
      name: "shade-tokens",
      version: "1.0.0",
      type: "module",
      exports: "./index.js",
    }),
    "node_modules/shade-tokens/index.js": `import * as Token from "@kutur-kit/strict-css/Token";\n\nexport const shade = Token.vars("devShade", { edge: "#0a0b0c" });\n`,
    "width.ts": `export const width = "1px";\n`,
    "edge.css.ts": `import * as Look from "@kutur-kit/strict-css/Look";\nimport { shade } from "shade-tokens";\n\nimport { width } from "./width.ts";\n\nexport const edged = Look.make({ outlineColor: shade.edge, outlineWidth: width as "1px" });\n`,
  });

  server = await createServer({
    configFile: false,
    root,
    logLevel: "silent",
    plugins: [strictCss()],
    server: { port: 0, host: "127.0.0.1", ws: false },
    optimizeDeps: { noDiscovery: true },
  });

  await server.listen();
}, 60_000);

afterAll(async () => {
  await server?.close();
  await cleared();
});

// A style module as the server sends it to a browser.
const sent = async (file: string): Promise<string> => {
  const result = await dev().environments.client.transformRequest(`/${file}`);

  return result?.code ?? "";
};

// Writes a file and tells the server, as its watcher would.
const edited = async (file: string, change: (text: string) => string): Promise<void> => {
  const whole = path.join(root, file);

  await writeFile(whole, change(await readFile(whole, "utf8")));
  dev().watcher.emit("change", whole);
  // The server handles a change in a task of its own.
  await later(50);
};

// What the server answers at an address of its own.
const fetched = (address: string): Promise<string> =>
  new Promise((done, failed) => {
    get(new URL(address, dev().resolvedUrls?.local[0]), (response) => {
      let text = "";

      response.setEncoding("utf8");
      response.on("data", (chunk: string) => (text += chunk));
      response.on("end", () => done(text));
    }).on("error", failed);
  });

// The text that tells one set of exports from another: the module's importers update when it
// changes.
const exportsMark = (code: string): string => /data\.strictCss = "(\w+)"/.exec(code)?.[1] ?? "";

describe("a style module in dev", () => {
  it("is sent as its exports under hashed names, with its own rules and no authoring import", async () => {
    const code = await sent("page.css.ts");
    const card = /export const card = \["([^"]+)"\]/.exec(code)?.[1] ?? "";
    const padding = card.split(" ").find((token) => token.startsWith("pin")) ?? "none";

    expect(card).toMatch(/^bg\d\w{5} co\d\w{5} /);
    expect(code).toContain(`.${padding}{padding-inline:32px}`);
    // The module has an override, so its rules name both layers, in their order.
    expect(code).toContain('__strictCss("page.css.ts", "@layer sc,so;@layer sc{');
    expect(code).not.toMatch(/strict-css\/(?:Look|Token|Css|Cond|Part|Recipe)|src\/Look/);
  });

  it("renders on the server with classes the served stylesheet has rules for", async () => {
    const module: unknown = await dev().ssrLoadModule("/server.ts");

    if (!isServed(module)) expect.fail("The module is not the fixture's server entry.");

    const css = await fetched(module.href);
    const classes = elements(await module.render()).flatMap((element) => element.classes);

    expect(module.href).toBe("/@strict-css/sheet.css");
    expect(classes.length).toBeGreaterThan(10);
    expect(classes.filter((name) => !css.includes(`.${name}`) && !name.startsWith("M"))).toEqual(
      [],
    );
  });

  it("keeps its exports and changes its rules when a token's default is edited", async () => {
    const before = await sent("page.css.ts");

    await edited("tokens.css.ts", (text) => text.replace('bg: "#f0f0f0"', 'bg: "#e0e0e0"'));

    const after = await sent("page.css.ts");

    expect(before).toContain(":#f0f0f0");
    expect(after).toContain(":#e0e0e0");
    expect(after).not.toContain(":#f0f0f0");
    // The exports are what they were: the page's module takes the update, and no importer runs.
    expect(exportsMark(after)).toBe(exportsMark(before));
    expect(exportsMark(after)).not.toBe("");
  });

  it("keeps the default of a dependency's token after an edit of a file the module imports", async () => {
    const before = await sent("edge.css.ts");

    await edited("width.ts", (text) => text.replace("1px", "2px"));

    const after = await sent("edge.css.ts");

    expect(before).toContain("{outline-width:1px}");
    expect(before).toMatch(/:root\{--x\w{6}:#0a0b0c\}/);
    expect(after).toContain("{outline-width:2px}");
    expect(after).toMatch(/:root\{--x\w{6}:#0a0b0c\}/);
  });

  it("changes a look's class when the look is edited, so its importers update", async () => {
    const before = await sent("page.css.ts");

    await edited("page.css.ts", (text) =>
      text.replace('paddingInline: "32px"', 'paddingInline: "40px"'),
    );

    const after = await sent("page.css.ts");

    expect(after).toContain("{padding-inline:40px}");
    expect(after).not.toContain("{padding-inline:32px}");
    expect(exportsMark(after)).not.toBe(exportsMark(before));
  });

  it("refuses a value while it is wrong, and compiles the module once it is fixed", async () => {
    await edited("page.css.ts", (text) =>
      text.replace('borderRadius: "6px"', 'borderRadius: "6pt"'),
    );

    await expect(sent("page.css.ts")).rejects.toThrow(
      /SC001 InvalidValue: borderRadius: "6pt" is not taken\./,
    );

    await edited("page.css.ts", (text) =>
      text.replace('borderRadius: "6pt"', 'borderRadius: "8px"'),
    );

    expect(await sent("page.css.ts")).toContain("{border-radius:8px}");
  });
});
