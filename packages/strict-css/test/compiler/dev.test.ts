// `vite dev` with the plugin: a style module is compiled when it is asked for, brings its rules
// to the page, and is compiled again when a file it was made from changes.

import { readFile, writeFile } from "node:fs/promises";
import { get } from "node:http";
import path from "node:path";
import { setTimeout as later } from "node:timers/promises";

import { afterAll, beforeAll, describe, expect, it } from "@effect/vitest";
import { Predicate } from "effect";
import {
  createServer,
  DevEnvironment,
  type HotPayload,
  type Plugin,
  type ViteDevServer,
} from "vite";

import { strictCss } from "../../src/Vite.ts";
import { elements } from "../html.ts";
import { cleared, copied, isServed } from "./app.ts";

let root = "";

let server: ViteDevServer | undefined;

const dev = (): ViteDevServer => server ?? expect.fail("The server did not start.");

// A token group alone. `g69a` and `gxqa`, each of #111111, hash to the same four key letters
// (found by trying labels: a group's letters are a hash of its id, which holds its definition).
const group = (name: string, color: string) =>
  `import * as Token from "@kutur-kit/strict-css/Token";\n\nexport const ${name} = Token.vars("${name}", { c: "${color}" });\n`;

// A look under a `Cond.supports` of one name, whatever its value.
const supported = (value: string) =>
  `import * as Cond from "@kutur-kit/strict-css/Cond";\nimport * as Css from "@kutur-kit/strict-css/Css";\nimport * as Look from "@kutur-kit/strict-css/Look";\n\nconst wide = Cond.supports("color", ${value}, { as: "devWide" });\n\nexport const box = Look.make({ color: { rest: "#000000", [wide]: "#112233" } });\n`;

// A style module of one surface, and text that lies on it.
const surfaced = (label: string, fill: string) =>
  `import * as Look from "@kutur-kit/strict-css/Look";\nimport * as Surface from "@kutur-kit/strict-css/Surface";\n\nexport const badge = Surface.own({ label: "${label}", fill: "${fill}", ink: "#171717" });\n\nexport const note = Look.make({ color: "#404040", on: [badge] });\n`;

// A token group and a look that reads it.
const grouped = (label: string, color: string) =>
  `import * as Look from "@kutur-kit/strict-css/Look";\nimport * as Token from "@kutur-kit/strict-css/Token";\n\nexport const text = Token.vars("${label}", { quiet: "${color}" });\n\nexport const note = Look.make({ borderColor: text.quiet });\n`;

// A contract, its recipe and an override of it, which imports a surface for the override's `on`:
// the import moves the lines of the code the server runs from the source's.
const keyed = [
  `import * as Look from "@kutur-kit/strict-css/Look";`,
  `import * as Part from "@kutur-kit/strict-css/Part";`,
  `import * as Recipe from "@kutur-kit/strict-css/Recipe";`,
  ``,
  `import { paper } from "./keyed-paper.css.ts";`,
  ``,
  `const label = Part.make("dev/Label", Part.noFacts);`,
  ``,
  `export const recipe = Recipe.make(label, { base: Look.make({ display: "inline-block" }) });`,
  ``,
  `export const dark = Part.override(label, Look.make({ color: "#171717" }));`,
  ``,
  `export const paperRef = paper;`,
  ``,
].join("\n");

beforeAll(async () => {
  root = await copied("dev", {
    // A contract and an override, moved and edited, and a second module of the contract's key.
    "keyed.css.ts": keyed,
    "keyed-paper.css.ts": `import * as Surface from "@kutur-kit/strict-css/Surface";\n\nexport const paper = Surface.own({ label: "devPaper", fill: "#fdfdfd", ink: "#171717" });\n`,
    "keyed-copy.css.ts": `import * as Look from "@kutur-kit/strict-css/Look";\nimport * as Part from "@kutur-kit/strict-css/Part";\nimport * as Recipe from "@kutur-kit/strict-css/Recipe";\n\n// Given the key of keyed.css.ts by an edit.\n\n\nconst label = Part.make("dev/Copy", Part.noFacts);\n\nexport const copy = Recipe.make(label, { base: Look.make({ display: "block" }) });\n`,
    // Two surfaces of one label, and a copy of the first under another.
    "badge-a.css.ts": surfaced("badge", "#ffffff"),
    // Two token groups of one label, and a copy of the first under that label.
    "text-a.css.ts": grouped("text", "#a1a1a1"),
    "text-b.css.ts": grouped("text", "#b2b2b2"),
    "tone-copy.css.ts": grouped("text", "#a1a1a1"),
    "badge-b.css.ts": surfaced("badge", "#eeeeee"),
    "copy.css.ts": surfaced("panel", "#ffffff"),
    // Two surfaces apart, until an edit makes the second a copy of the first.
    "late.css.ts": surfaced("late", "#fafafa"),
    // Moved by an edit after a second copy of the plugin is loaded.
    "moved.css.ts": surfaced("moved", "#f6f6f6"),
    "later.css.ts": surfaced("later", "#f0f0f0"),
    // There before the server starts: its watcher reports a file made later as a change of it.
    "first.css.ts": group("g69a", "#111111"),
    "second.css.ts": group("gxqa", "#111111"),
    "supported.css.ts": supported("Css.oklch(0.7, 0.2, 240)"),
    // A package that makes a token. Node loads it once: it does not run again after an edit.
    "node_modules/shade-tokens/package.json": JSON.stringify({
      name: "shade-tokens",
      version: "1.0.0",
      type: "module",
      exports: "./index.js",
    }),
    "node_modules/shade-tokens/index.js": `import * as Token from "@kutur-kit/strict-css/Token";\n\nexport const shade = Token.vars("devShade", { edge: "#0a0b0c" });\n`,
    "width.ts": `export const width = "1px";\n`,
    "edge.css.ts": `import * as Look from "@kutur-kit/strict-css/Look";\nimport { shade } from "shade-tokens";\n\nimport { width } from "./width.ts";\n\nexport const edged = Look.make({ columnRuleColor: shade.edge, columnRuleWidth: width as "1px" });\n`,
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
    const card = /export const card = \/\* @__PURE__ \*\/ f\(\["([^"]+)"\]\)/.exec(code)?.[1] ?? "";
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

  // A token's id holds its group's definition: an edited default is another token, so a look
  // that reads it is another class, and the page's importers update.
  it("changes its rules and its exports when a token's default is edited", async () => {
    const before = await sent("page.css.ts");

    await edited("tokens.css.ts", (text) => text.replace('bg: "#f0f0f0"', 'bg: "#e0e0e0"'));

    const after = await sent("page.css.ts");

    expect(before).toContain(":#f0f0f0");
    expect(after).toContain(":#e0e0e0");
    expect(after).not.toContain(":#f0f0f0");
    expect(exportsMark(before)).not.toBe("");
    expect(exportsMark(after)).not.toBe(exportsMark(before));
  });

  it("keeps the default of a dependency's token after an edit of a file the module imports", async () => {
    const before = await sent("edge.css.ts");

    await edited("width.ts", (text) => text.replace("1px", "2px"));

    const after = await sent("edge.css.ts");

    expect(before).toContain("{column-rule-width:1px}");
    expect(before).toMatch(/:where\(:root\)\{--x\w{6}:#0a0b0c\}/);
    expect(after).toContain("{column-rule-width:2px}");
    expect(after).toMatch(/:where\(:root\)\{--x\w{6}:#0a0b0c\}/);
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
      text.replace('borderRadius: "6px"', 'borderRadius: "6fathom"'),
    );

    await expect(sent("page.css.ts")).rejects.toThrow(
      /SC001 InvalidValue: borderRadius: "6fathom" is not taken\./,
    );

    await edited("page.css.ts", (text) =>
      text.replace('borderRadius: "6fathom"', 'borderRadius: "8px"'),
    );

    expect(await sent("page.css.ts")).toContain("{border-radius:8px}");
  });
});

// What a module made stays in the server's store until a file the module reads changes. The
// store was emptied on every edit: a name two modules gave two contents was refused once, and
// not again after an edit of a third file.
describe("the schemes the app draws, in dev", () => {
  it("are stated on the root before any module's rules, to the page and to the server", async () => {
    const client = await dev().environments.client.pluginContainer.load("\0virtual:strict-css/dev");
    const module: unknown = await dev().ssrLoadModule("/server.ts");

    if (!isServed(module)) expect.fail("The module is not the fixture's server entry.");

    expect(Predicate.isString(client) ? client : client?.code).toContain(
      'adopt("strict-css:schemes", "@layer sc{:where(:root){color-scheme:light dark}}");',
    );
    expect(await fetched(module.href)).toMatch(
      /^@layer sc\{:where\(:root\)\{color-scheme:light dark\}\}\n@layer sc/,
    );
  });

  it("are the option's where it is given", async () => {
    const dark = await createServer({
      configFile: false,
      root,
      logLevel: "silent",
      plugins: [strictCss({ schemes: ["dark"] })],
      server: { middlewareMode: true, ws: false },
      optimizeDeps: { noDiscovery: true },
    });

    try {
      const client = await dark.environments.client.pluginContainer.load(
        "\0virtual:strict-css/dev",
      );

      expect(Predicate.isString(client) ? client : client?.code).toContain(
        'adopt("strict-css:schemes", "@layer sc{:where(:root){color-scheme:dark}}");',
      );
    } finally {
      await dark.close();
    }
  });
});

describe("what the modules of a dev server made, after an edit", () => {
  it("still refuses a module whose token group's key meets that of a module not edited", async () => {
    const clash =
      /SC004 Clash: Two contents are named the key letters cxgy: the token group g69a and the token group gxqa\./;

    expect(await sent("first.css.ts")).toContain("export");
    await expect(sent("second.css.ts")).rejects.toThrow(clash);

    // A file another compiled module reads: neither of the two.
    await edited("width.ts", (text) => text.replace(/"\d+px"/, '"3px"'));

    await expect(sent("second.css.ts")).rejects.toThrow(clash);

    // Once the first module no longer makes the group, the second is compiled.
    await edited("first.css.ts", () => group("g69b", "#111111"));

    expect(await sent("second.css.ts")).toContain("export const gxqa");
  });

  it("compiles a module again after its mark moved to another line", async () => {
    await edited("page.css.ts", (text) =>
      text.replace('const row = Cond.mark("row");', '\n\nconst row = Cond.mark("row");'),
    );

    expect(await sent("page.css.ts")).toContain("{row-gap:8px}");
  });

  it("gives a Cond.supports name the value it was edited to", async () => {
    expect(await sent("supported.css.ts")).toContain("@supports (color:oklch(.7 .2 240))");

    await edited("supported.css.ts", () => supported("Css.oklch(0.6, 0.2, 240)"));

    expect(await sent("supported.css.ts")).toContain("@supports (color:oklch(.6 .2 240))");
  });
});

describe("a surface's id in dev", () => {
  it("compiles two surfaces of one label in two modules, each its own", async () => {
    const [a, b] = await Promise.all([sent("badge-a.css.ts"), sent("badge-b.css.ts")]);

    expect(a).toContain("{background-color:#fff}");
    expect(b).toContain("{background-color:#eee}");
  });

  it("refuses a module whose surface is written as another module's, whatever its label", async () => {
    expect(await sent("badge-a.css.ts")).toContain("export const badge");

    const refused =
      /SC123 DuplicateSurface: The surfaces badge in badge-a\.css\.ts and panel in copy\.css\.ts are written alike: the same fill, ink, states and themes\. Keep one, and import it where the other is drawn\./;

    await expect(sent("copy.css.ts")).rejects.toThrow(refused);

    // Asked for again with no edit: the server's runner keeps the module it ran, and does not
    // run it again, so the copy is refused from what the store holds.
    await expect(sent("copy.css.ts")).rejects.toThrow(refused);
    await expect(sent("copy.css.ts")).rejects.toThrow(refused);
  });

  it("refuses a copy made while the module it copies waits to run again after an edit", async () => {
    expect(await sent("late.css.ts")).toContain("{background-color:#fafafa}");
    expect(await sent("later.css.ts")).toContain("{background-color:#f0f0f0}");

    // An edit takes late.css.ts's surface out of the store; no page asks for it again.
    await edited("late.css.ts", (text) => `// Edited.\n${text}`);
    await edited("later.css.ts", () => surfaced("later", "#fafafa"));

    await expect(sent("later.css.ts")).rejects.toThrow(
      /SC123 DuplicateSurface: The surfaces late in late\.css\.ts and later in later\.css\.ts are written alike/,
    );
  });

  it("takes a surface made again where it is written, after an edit moved it", async () => {
    await edited("badge-a.css.ts", (text) =>
      text.replace("export const badge", "// Moved down a line.\nexport const badge"),
    );

    // Either module of the pair is refused while the copy stands, as a build refuses the app;
    // the edited module is named once, not as a copy of its earlier self.
    const refused =
      /^SC123 DuplicateSurface: The surfaces badge in badge-a\.css\.ts and panel in copy\.css\.ts are written alike/m;

    await expect(sent("badge-a.css.ts")).rejects.toThrow(refused);
    await expect(sent("copy.css.ts")).rejects.toThrow(refused);

    // Once the copy draws its own fill, both are compiled.
    await edited("copy.css.ts", () => surfaced("panel", "#f5f5f5"));

    expect(await sent("copy.css.ts")).toContain("{background-color:#f5f5f5}");
    expect(await sent("badge-a.css.ts")).toContain("{background-color:#fff}");
  });
});

describe("a token group's id in dev", () => {
  it("compiles two groups of one label in two modules, each its own", async () => {
    const [a, b] = await Promise.all([sent("text-a.css.ts"), sent("text-b.css.ts")]);

    expect(a).toMatch(/\{--x\w{6}:#a1a1a1\}/);
    expect(b).toMatch(/\{--x\w{6}:#b2b2b2\}/);
  });

  it("refuses a module whose group is written as another module's under its label", async () => {
    expect(await sent("text-a.css.ts")).toContain("export const text");

    const refused =
      /SC124 DuplicateGroup: The token groups text in text-a\.css\.ts and text in tone-copy\.css\.ts are written alike under one label, so they are one group: a theme of either sets both\. Keep one and import it where the other is read, or give one another label to theme the two apart\./;

    await expect(sent("tone-copy.css.ts")).rejects.toThrow(refused);
    // Asked for again with no edit: refused from what the store holds.
    await expect(sent("tone-copy.css.ts")).rejects.toThrow(refused);
  });

  it("takes a group made again where it is written, after an edit moved it", async () => {
    await edited("text-a.css.ts", (text) =>
      text.replace("export const text", "// Moved down a line.\nexport const text"),
    );

    // Either module of the pair is refused while the copy stands; the edited module is not a
    // copy of its earlier self.
    const refused =
      /^SC124 DuplicateGroup: The token groups text in text-a\.css\.ts and text in tone-copy\.css\.ts are written alike/m;

    await expect(sent("text-a.css.ts")).rejects.toThrow(refused);
    await expect(sent("tone-copy.css.ts")).rejects.toThrow(refused);

    // Once the copy has a default of its own, both are compiled.
    await edited("tone-copy.css.ts", () => grouped("text", "#c3c3c3"));

    expect(await sent("tone-copy.css.ts")).toMatch(/\{--x\w{6}:#c3c3c3\}/);
    expect(await sent("text-a.css.ts")).toMatch(/\{--x\w{6}:#a1a1a1\}/);
  });
});

// Round contracts2: a module run again after an edit met its earlier self, where the store kept
// the earlier module's keys and overrides: SC125 for a `Part.make` moved down a line, SC126 for an
// override moved and then given an `on`. A dev server's places named lines of the running code.
describe("a contract's key and its overrides in dev", () => {
  it("takes a contract and an override an edit moved, then gave an on", async () => {
    expect(await sent("keyed.css.ts")).toContain("export const dark");

    await edited("keyed.css.ts", (text) =>
      text
        .replace("const label", "// Moved down a line.\nconst label")
        .replace("export const dark", "// Moved down a line.\nexport const dark"),
    );

    expect(await sent("keyed.css.ts")).toContain("export const dark");

    await edited("keyed.css.ts", (text) =>
      text.replace('{ color: "#171717" }', '{ color: "#171717", on: [paper] }'),
    );

    expect(await sent("keyed.css.ts")).toContain("export const dark");
  });

  it("refuses one key at two places, each named at its line in the source", async () => {
    await edited("keyed.css.ts", () => keyed);
    expect(await sent("keyed.css.ts")).toContain("export const dark");
    expect(await sent("keyed-copy.css.ts")).toContain("export const copy");

    // An edit gives the second module the first's key: the first, which did not run again, is
    // named at its line in the source, not in the code the server ran.
    await edited("keyed-copy.css.ts", (text) => text.replace('"dev/Copy"', '"dev/Label"'));

    await expect(sent("keyed-copy.css.ts")).rejects.toThrow(
      /SC125 DuplicateKey: The contract key "dev\/Label" is given to Part\.make at keyed-copy\.css\.ts:8 and at keyed\.css\.ts:7: /,
    );

    // Back to one key, for the tests after.
    await edited("keyed-copy.css.ts", (text) => text.replace('"dev/Label"', '"dev/Copy"'));
    expect(await sent("keyed-copy.css.ts")).toContain("export const copy");
  });
});

// Round ids2: the realm held one reader of the running module, and the copy of the plugin loaded
// last replaced it, so a module this server ran was made by no module, was never withdrawn, and
// after an edit met its earlier self as a copy. A process loads two copies where an app's config
// is loaded twice, or the package's build beside its source.
describe("a surface's id in dev, with a second copy of the plugin loaded", () => {
  it("takes a module whose surface an edit moved down a line, and relabelled", async () => {
    // A copy of the module that runs style modules, as a second plugin brings: its own reader.
    // The query makes it a module of its own, which the types know by no name.
    const copy = "../../src/internal/evaluator-vite.ts?copy";

    await import(/* @vite-ignore */ copy);

    expect(await sent("moved.css.ts")).toContain("{background-color:#f6f6f6}");

    await edited("moved.css.ts", (text) =>
      text.replace("export const badge", "// Moved down a line.\nexport const badge"),
    );

    expect(await sent("moved.css.ts")).toContain("{background-color:#f6f6f6}");

    await edited("moved.css.ts", (text) => text.replace('label: "moved"', 'label: "shifted"'));

    expect(await sent("moved.css.ts")).toContain("{background-color:#f6f6f6}");
  });
});

// A promise settled from outside it.
const gate = () => {
  let open = (): void => undefined;

  const opened = new Promise<void>((done) => {
    open = done;
  });

  return { opened, open: () => open() };
};

// A framework can serve pages from an environment of its own beside Vite's `client`, with its
// own channel to them.
describe("a second environment that pages are served from, in dev", () => {
  const look = (rowGap: string, imports = ""): string =>
    `import * as Look from "@kutur-kit/strict-css/Look";\n\n${imports}export const gapped = Look.make({ rowGap: ${rowGap} });\n`;

  const wears = `import { gapped } from "./gapped.css.ts";\n\nexport const worn = gapped;\n`;

  const opened = async (
    files: Readonly<Record<string, string>>,
    plugins: ReadonlyArray<Plugin> = [],
  ) => {
    const app = await copied("dev-environments", files);
    const sent: Array<HotPayload> = [];

    const started = await createServer({
      configFile: false,
      root: app,
      logLevel: "silent",
      plugins: [...plugins, strictCss()],
      // Told of each change by the test alone, once.
      server: { port: 0, host: "127.0.0.1", ws: false, watch: null },
      optimizeDeps: { noDiscovery: true },
      environments: {
        pages: {
          consumer: "client",
          dev: {
            createEnvironment: (name, config) =>
              new DevEnvironment(name, config, {
                hot: true,
                transport: { send: (payload) => void sent.push(payload) },
              }),
          },
        },
      },
    });

    await started.listen();

    const pages = started.environments["pages"] ?? expect.fail("No environment.");

    return {
      close: () => started.close(),
      sent: async (url: string) => (await pages.transformRequest(url))?.code,
      // Edits files, and tells the server of all of them at once.
      changed: async (edits: Readonly<Record<string, string>>): Promise<void> => {
        const all = Object.entries(edits).map(
          ([file, text]) => [path.join(app, file), text] as const,
        );

        await Promise.all(all.map(([file, text]) => writeFile(file, text)));

        for (const [file] of all) started.watcher.emit("change", file);
      },
      // What the environment's pages were told to run again, and to take away.
      told: (): ReadonlyArray<string> =>
        sent.flatMap((payload) => {
          if (payload.type === "update") {
            return payload.updates.map((each) => `update ${each.path}`);
          }

          if (payload.type === "prune") {
            return payload.paths.length === 0
              ? ["prune nothing"]
              : payload.paths.map((each) => `prune ${each}`);
          }

          return payload.type === "custom" ? [] : [payload.type];
        }),
    };
  };

  it("is sent the edits of a file a style module is made from, and none of the addresses the file is watched under", async () => {
    const { close, sent, changed, told } = await opened({
      "gap.ts": `export const gap = "1px";\n`,
      "gapped.css.ts": look("gap", `import { gap } from "./gap.ts";\n\n`),
      "wears.ts": wears,
    });

    try {
      await sent("/wears.ts");
      await sent("/gapped.css.ts");

      await changed({ "gap.ts": `export const gap = "2px";\n` });
      await expect.poll(told, { timeout: 10_000 }).toEqual(["update /gapped.css.ts"]);
      expect(await sent("/gapped.css.ts")).toContain("{row-gap:2px}");

      // Made from the file no more: the address it was watched under is all Vite prunes.
      await changed({ "gapped.css.ts": look(`"3px"`) });
      await expect
        .poll(told, { timeout: 10_000 })
        .toEqual(["update /gapped.css.ts", "update /gapped.css.ts"]);
      expect(await sent("/gapped.css.ts")).toContain("{row-gap:3px}");
      await changed({ "gap.ts": `export const gap = "4px";\n` });

      // Imported no more. The module that imported it has no importer and takes no update, so
      // its pages load again.
      await changed({ "wears.ts": `export const worn = "";\n` });
      await expect.poll(told, { timeout: 10_000 }).toContain("full-reload");
      await sent("/wears.ts");

      expect(told()).toEqual([
        "update /gapped.css.ts",
        "update /gapped.css.ts",
        "full-reload",
        "prune /gapped.css.ts",
      ]);
    } finally {
      await close();
    }
  });

  it("is sent the update of each style module when a file of each is edited at once", async () => {
    const { close, sent, changed, told } = await opened({
      "one.ts": `export const gap = "1px";\n`,
      "two.ts": `export const gap = "2px";\n`,
      "one.css.ts": look("gap", `import { gap } from "./one.ts";\n\n`),
      "two.css.ts": look("gap", `import { gap } from "./two.ts";\n\n`),
      "wears.ts": `export { gapped as one } from "./one.css.ts";\nexport { gapped as two } from "./two.css.ts";\n`,
    });

    try {
      await sent("/wears.ts");
      await sent("/one.css.ts");
      await sent("/two.css.ts");
      await changed({
        "one.ts": `export const gap = "3px";\n`,
        "two.ts": `export const gap = "4px";\n`,
      });

      await expect
        .poll(() => [...told()].sort(), { timeout: 10_000 })
        .toEqual(["update /one.css.ts", "update /two.css.ts"]);
      expect(await sent("/one.css.ts")).toContain("{row-gap:3px}");
      expect(await sent("/two.css.ts")).toContain("{row-gap:4px}");
    } finally {
      await close();
    }
  });

  it("is told to keep a style module that a module still being made imports", async () => {
    // Vite's own search for the module `later.ts` imports, held back. The plugin reads a
    // module's imports first; Vite reads them next, as it writes their addresses into it.
    let searches = 0;
    const reached = gate();
    const freed = gate();

    const { close, sent, changed, told } = await opened(
      {
        "gapped.css.ts": look(`"1px"`),
        "wears.ts": wears,
        "slow.ts": "export {};\n",
        "later.ts": `import "./slow.ts";\n${wears}`,
      },
      [
        {
          name: "slow",
          enforce: "pre",
          async resolveId(source) {
            if (source !== "./slow.ts") return;

            searches += 1;

            if (searches !== 2) return;

            reached.open();
            await freed.opened;
          },
        },
      ],
    );

    try {
      await sent("/wears.ts");
      await sent("/gapped.css.ts");

      const later = sent("/later.ts");

      await reached.opened;
      await changed({ "wears.ts": `export const worn = "";\n` });
      await expect.poll(told, { timeout: 10_000 }).toEqual(["full-reload"]);
      await sent("/wears.ts");
      freed.open();
      await later;

      expect(told()).toEqual(["full-reload"]);

      await changed({ "later.ts": `export const worn = "";\n` });
      await expect.poll(told, { timeout: 10_000 }).toEqual(["full-reload", "full-reload"]);
      await sent("/later.ts");

      expect(told()).toEqual([
        "full-reload",
        "full-reload",
        "prune /slow.ts",
        "prune /gapped.css.ts",
      ]);
    } finally {
      freed.open();
      await close();
    }
  });
});

// The plugin runs style modules in a Vite server of its own, which loads the app's config file
// again and so runs the app's plugins. One that names packages to pre-bundle, as
// @kutur-kit/ui's preset does for an installed package, has that server pre-bundle them
// too.
describe("the app's pre-bundled dependencies in dev", () => {
  it("are left as the app's server wrote them once a style module is compiled", async () => {
    const app = await copied("dev-deps", {
      "edge.css.ts": `import * as Look from "@kutur-kit/strict-css/Look";\n\nexport const edged = Look.make({ columnRuleWidth: "1px" });\n`,
      "vite.config.ts": [
        'import { strictCss } from "@kutur-kit/strict-css/vite";',
        "",
        "export default {",
        "  plugins: [",
        "    strictCss(),",
        '    { name: "names-a-dependency", config: () => ({ optimizeDeps: { include: ["effect/Function"] } }) },',
        "  ],",
        "  optimizeDeps: { noDiscovery: true },",
        "};",
        "",
      ].join("\n"),
    });

    const cacheDir = path.join(app, "node_modules/.vite");

    const started = await createServer({
      configFile: path.join(app, "vite.config.ts"),
      root: app,
      cacheDir,
      logLevel: "silent",
      server: { port: 0, host: "127.0.0.1", ws: false },
    });

    try {
      await started.listen();
      await started.environments.client.depsOptimizer?.scanProcessing;

      const metadata = () => readFile(path.join(cacheDir, "deps/_metadata.json"), "utf8");

      // The app's server writes its pre-bundle as it starts.
      await expect
        .poll(() => metadata().catch(() => ""), { timeout: 10_000 })
        .toContain("effect/Function");

      const before = await metadata();

      // Compiling a style module starts the plugin's own server. The app's server answers no
      // request while it writes its first pre-bundle, so the module is asked for until it does.
      await expect
        .poll(
          () =>
            started.environments.client.transformRequest("/edge.css.ts").then(
              (sentModule) => sentModule?.code ?? "",
              () => "",
            ),
          { timeout: 20_000 },
        )
        .toContain("edged");
      await later(1000);
      expect(await metadata()).toBe(before);
    } finally {
      await started.close();
    }
  });
});
