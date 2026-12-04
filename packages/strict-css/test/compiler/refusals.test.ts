// What `vite build` refuses, each with the sentence the author reads. A refusal fails the build:
// none of these apps has output.

import { readFile, writeFile } from "node:fs/promises";

import { afterAll, describe, expect, it } from "@effect/vitest";

import { cleared, copied, page, refused, sheet } from "./app.ts";

afterAll(cleared);

const look = `import * as Look from "@kutur-kit/strict-css/Look";\n`;

describe("a style module", () => {
  it("that makes a value its key does not take is refused where the value is written", async () => {
    const root = await copied("invalid", {
      "page.css.ts": `${look}\nexport const card = Look.make({\n  color: "#zz",\n});\n`,
    });

    expect(await refused(() => page(root))).toEqual({
      message: 'SC001 InvalidValue: color: "#zz" is not taken. It takes a color, "inherit".',
      file: `${root}/page.css.ts`,
      line: 3,
    });
  });

  it("that reads a browser global is refused, with the module and the place", async () => {
    const root = await copied("threw", {
      "page.css.ts": `${look}\nexport const wide = document.body.clientWidth > 600;\nexport const card = Look.make({ display: "block" });\n`,
    });

    const { message } = await refused(() => page(root));

    expect(message).toBe(
      `SC101 ModuleThrew: ${root}/page.css.ts threw when it ran at ${root}/page.css.ts:3:21: ReferenceError: document is not defined. A style module runs at build time, in Node: it reads no browser global and nothing a page computes.`,
    );
  });

  it("whose export holds a look and a token is refused, with a member of each kind", async () => {
    const root = await copied("mixed", {
      "extra.css.ts": `${look}import { ink } from "./tokens.css.ts";\n\nexport const theme = { vars: ink, look: Look.make({ color: ink.fg }) };\n`,
      "main.ts": `import { theme } from "./extra.css.ts";\n\ndocument.body.className = String(theme.look);\n`,
    });

    const { message } = await refused(() => page(root));

    expect(message).toBe(
      `SC102 MixedExport: ${root}/extra.css.ts: the export theme holds a look at theme.look, which a compiled module keeps, and a token or a value at theme.vars.fg, which exists while styles are built. Export them apart.`,
    );
  });

  it("that names a token group as another module does, with other content, is refused", async () => {
    const root = await copied("clash", {
      "extra.css.ts": `import * as Token from "@kutur-kit/strict-css/Token";\n\nexport const ink = Token.vars("ink", { fg: "#ff0000" });\n`,
      "main.ts": `import "./extra.css.ts";\nimport "./view.ts";\n`,
    });

    const { message } = await refused(() => page(root));

    expect(message).toMatch(/^SC004 Clash: Two contents are named the token ink\.fg: /);
  });
});

describe("an ordinary module", () => {
  it("that imports a build-time export of a style module is refused by name", async () => {
    const root = await copied("build-only", {
      "main.ts": `import { card, quiet } from "./page.css.ts";\n\ndocument.body.className = String(card) + String(quiet);\n`,
    });

    expect(await refused(() => page(root))).toEqual({
      message: `SC103 BuildOnlyImport: ${root}/main.ts imports quiet from ${root}/page.css.ts. quiet is a token or a value, which exists while styles are built: a compiled style module keeps looks, parts, dynamic properties and plain data. Read it in a style module, and export what is made of it.`,
      file: `${root}/main.ts`,
      line: 1,
    });
  });

  it.each([
    ["a function", "export const tint = () => 1;", "a function"],
    ["a class", "export class Looks {}", "the class Looks"],
    ["a Map", "export const byName = new Map();", "an instance of Map"],
    ["a condition", `export { hover } from "@kutur-kit/strict-css/Cond";`, "a condition"],
  ])("that imports %s of a style module is told what the export is", async (_, exported, what) => {
    const name = /(?:const|class) (\w+)|\{ (\w+) \}/.exec(exported)?.slice(1).find(Boolean) ?? "";

    const root = await copied("build-only-kind", {
      "extra.css.ts": `${look}\n${exported}\nexport const plain = Look.make({ opacity: 1 });\n`,
      "main.ts": `import { plain, ${name} } from "./extra.css.ts";\n\ndocument.body.className = String(plain) + String(${name});\n`,
    });

    const { message } = await refused(() => page(root));

    expect(message).toContain(`${name} is ${what}, which exists while styles are built`);
  });

  it("that imports a name a style module does not export is told so, by an extensionless name too", async () => {
    const root = await copied("typo", {
      "main.ts": `import { crad } from "./page.css";\n\ndocument.body.className = String(crad);\n`,
    });

    const { message } = await refused(() => page(root));

    expect(message).toBe(
      `SC103 BuildOnlyImport: ${root}/main.ts imports crad from ${root}/page.css.ts, which exports no such name.`,
    );
  });

  it("that imports a style module as a namespace is refused", async () => {
    const root = await copied("namespace", {
      "main.ts": `import * as looks from "./page.css.ts";\n\ndocument.body.className = String(looks.card);\n`,
    });

    const { message } = await refused(() => page(root));

    expect(message).toBe(
      `SC103 BuildOnlyImport: ${root}/main.ts imports ${root}/page.css.ts as a namespace. A compiled style module holds its looks, parts and data alone, so import them by name.`,
    );
  });

  it("that makes a look is refused, and the same call in a style module is not", async () => {
    const made = `${look}\nexport const loud = Look.make({ opacity: 1 });\n`;

    const main = (from: string) =>
      `import { loud } from "${from}";\n\ndocument.body.className = String(loud);\n`;

    const inPlace = await copied("authoring", { "loud.ts": made, "main.ts": main("./loud.ts") });
    const moved = await copied("moved", { "loud.css.ts": made, "main.ts": main("./loud.css.ts") });

    expect(await refused(() => page(inPlace))).toEqual({
      message: `SC104 AuthoringInBundle: ${inPlace}/loud.ts imports Look. Looks are made in style modules (*.css.ts): move the call to one and import what it exports. A module that makes looks for tests alone is named by the plugin's authoring option. (import type is fine.)`,
      file: `${inPlace}/loud.ts`,
      line: 1,
    });
    expect((await page(moved)).get("index.html")).toContain('<link rel="stylesheet"');
  });

  it("that takes an authoring module with import() is refused as with an import", async () => {
    const root = await copied("dynamic", {
      "main.ts": `import "./view.ts";\n\nconst Look = await import("@kutur-kit/strict-css/Look");\n\ndocument.title = String(Look.make({ opacity: 1 }));\n`,
    });

    const { message, line } = await refused(() => page(root));

    expect(message).toMatch(/^SC104 AuthoringInBundle: \S+main\.ts imports Look\. /);
    expect(line).toBe(3);
  });

  it("that holds an import's text in a string, and no import, is built", async () => {
    const root = await copied("sample", {
      "main.ts": `import "./view.ts";\n\ndocument.title = 'import * as Look from "@kutur-kit/strict-css/Look"';\n`,
    });

    expect((await page(root)).get("index.html")).toContain('<link rel="stylesheet"');
  });

  it("that imports a style module under a query gets the compiled module, not its source", async () => {
    const root = await copied("query", {
      "main.ts": `import { card } from "./page.css.ts?v=2";\n\ndocument.body.className = String(card);\n`,
    });

    const built = await page(root);
    const script = [...built].find(([name]) => /^assets\/index-[\w-]+\.js$/.test(name))?.[1] ?? "";

    // The bundle holds the look as short classes, and nothing of the module that made it.
    expect(script).toMatch(/"[a-z]\d(?: [a-z]+[\d!][\da-z]*)+"/);
    expect(script).not.toContain("InvalidValue");
    expect(script).not.toContain("padding-inline");
  });

  it("in a dependency that brings its own copy of the package is refused, with the option that takes it", async () => {
    const copy = "node_modules/dup-lib/node_modules/@kutur-kit/strict-css";

    const root = await copied("second-copy", {
      "node_modules/dup-lib/package.json": JSON.stringify({
        name: "dup-lib",
        version: "1.0.0",
        type: "module",
        exports: "./index.js",
      }),
      "node_modules/dup-lib/index.js": `import * as Look from "@kutur-kit/strict-css/Look";\n\nexport const loud = Look.make({ opacity: 1 });\n`,
      // A second copy: another directory with the package's name and the module's.
      [`${copy}/package.json`]: JSON.stringify({
        name: "@kutur-kit/strict-css",
        version: "0.0.1",
        type: "module",
        exports: { "./Look": "./dist/Look.js" },
      }),
      [`${copy}/dist/Look.js`]: `export const make = () => "op1aaaaa";\n`,
      "main.ts": `import { loud } from "dup-lib";\n\ndocument.body.className = String(loud);\n`,
    });

    const { message } = await refused(() => page(root));

    expect(message).toBe(
      `SC104 AuthoringInBundle: ${root}/node_modules/dup-lib/index.js imports Look: its package makes looks when it runs. List the package in the plugin's libraries option, so its style modules are compiled with the app's.`,
    );
  });
});

describe("a build", () => {
  // A module another plugin writes is not in the runner's server when the build has no config
  // file, so the walk cannot follow it.
  const late = {
    name: "late",
    resolveId: (id: string) => (id === "virtual:late" ? "\0virtual:late" : undefined),
    load: (id: string) =>
      id === "\0virtual:late" ? `export { loud } from "/loud.css.ts";\n` : undefined,
  };

  const files = {
    "loud.css.ts": `${look}\nexport const loud = Look.make({ opacity: 1 });\n`,
    "main.ts": `import { loud } from "virtual:late";\n\ndocument.body.className = String(loud);\n`,
  };

  it("refuses a style module the walk did not reach, and compiles it once it is listed", async () => {
    const root = await copied("late", files);
    const { message } = await refused(() => page(root, {}, { plugins: [late] }));
    const listed = await page(root, { always: ["loud.css.ts"] }, { plugins: [late] });

    expect(message).toBe(
      `SC105 NotScanned: ${root}/loud.css.ts was not reached from an entry before classes were named: the module that imports it is one the scan could not read, or is written by another plugin. Add it to the plugin's always option.`,
    );
    expect(sheet(listed)[1]).toBe("@layer sc{.a0{opacity:1}}");
  });

  it("refuses a short class that another stylesheet of the build has, until it is avoided", async () => {
    const root = await copied("taken", {
      "plain.css": ".a0 { color: red }\n",
      "main.ts": `import "./plain.css";\nimport "./view.ts";\n`,
    });

    const { message } = await refused(() => page(root));
    const avoided = await page(root, { names: { avoid: ["a0"] } });
    const [, css] = sheet(avoided);

    expect(message).toMatch(
      /^SC107 NameTaken: The short class a0 is also a class of assets\/index-[\w-]+\.css\. List it in names\.avoid, or set names\.prefix\.$/,
    );
    expect(css).toContain(".a1{");
    expect(css).not.toContain(".a0{");
  });

  it("refuses a short class that the page's own <style> has a rule for", async () => {
    const root = await copied("taken-inline");
    const file = `${root}/index.html`;

    await writeFile(
      file,
      (await readFile(file, "utf8")).replace("</head>", "<style>.a0 { color: red }</style></head>"),
    );

    const { message } = await refused(() => page(root));

    expect(message).toBe(
      `SC107 NameTaken: The short class a0 is also a class of ${file}. List it in names.avoid, or set names.prefix.`,
    );
  });

  it.each([
    ["an inline module script", `<script type="module">import "/main.ts";</script>`],
    ["a script with unquoted attributes", `<script type=module src=/main.ts></script>`],
  ])("reaches the style modules of a page whose entry is %s", async (_, script) => {
    const root = await copied("entry");
    const file = `${root}/index.html`;

    await writeFile(
      file,
      (await readFile(file, "utf8")).replace(/<script\b[^>]*>[\s\S]*?<\/script>/, script),
    );

    expect(sheet(await page(root))[1]).toContain("{padding-inline:32px}");
  });

  it("runs style modules that import each other from the one the page enters first", async () => {
    // z needs y to have run; the page imports y first. Sorted by name they would run as they
    // are here, but from the other end of the circle the walk must not start at y because of
    // its name: the entry's order decides.
    const circle = (first: string, second: string) => ({
      [`${first}.css.ts`]: `${look}import { late } from "./${second}.css.ts";\n\nexport const early = () => Look.make({ opacity: 1 });\nexport const ${first} = Look.make({ cursor: "grab" });\nexport const used = late;\n`,
      [`${second}.css.ts`]: `${look}import { early } from "./${first}.css.ts";\n\nexport const late = Look.all(early(), Look.make({ display: "block" }));\n`,
      "main.ts": `import { late } from "./${second}.css.ts";\nimport { ${first} } from "./${first}.css.ts";\n\ndocument.body.className = String(late) + String(${first});\n`,
    });

    // Entered at the module that is second by name, and at the one that is first.
    const css = await Promise.all(
      [circle("y", "z"), circle("z", "y")].map(
        async (files) => sheet(await page(await copied("circle", files), { names: "hash" }))[1],
      ),
    );

    expect(css[0]).toContain("{display:block}");
    expect(css[1]).toBe(css[0]);
  });
});

describe("an export", () => {
  it("that is text made of looks' classes, and no look, is refused", async () => {
    const root = await copied("glued", {
      "extra.css.ts": `${look}\nconst a = Look.make({ opacity: 1 });\nconst b = Look.make({ cursor: "grab" });\n\nexport const glued = \`\${a} \${b}\`;\n`,
      "main.ts": `import { glued } from "./extra.css.ts";\n\ndocument.body.className = glued;\n`,
    });

    const { message } = await refused(() => page(root));

    expect(message).toMatch(
      new RegExp(
        `^SC110 LookAsText: ${root}/extra\\.css\\.ts: glued is text that holds the class op\\d\\w{5}, and is no look: `,
      ),
    );
  });

  it("that is a list of looks with a hole keeps the hole", async () => {
    const root = await copied("sparse", {
      "extra.css.ts": `${look}\nexport const list = [Look.make({ opacity: 1 }), undefined, Look.make({ cursor: "grab" })];\n`,
      "main.ts": `import { list } from "./extra.css.ts";\n\ndocument.body.className = list.join("|");\n`,
    });

    const built = await page(root, { names: "hash" });
    const script = [...built].find(([name]) => /^assets\/index-[\w-]+\.js$/.test(name))?.[1] ?? "";

    expect(script).toMatch(/"op\d\w{5}",\s*(?:void 0|undefined),\s*"cu\d\w{5}"/);
  });

  it("that another style module adds a member to is compiled with the member", async () => {
    const root = await copied("added", {
      "base.css.ts": `${look}\nexport const set: Record<string, unknown> = { one: Look.make({ opacity: 1 }) };\n`,
      "more.css.ts": `${look}import { set } from "./base.css.ts";\n\nset["two"] = Look.make({ cursor: "grab" });\n\nexport const done = true;\n`,
      "main.ts": `import { set } from "./base.css.ts";\nimport { done } from "./more.css.ts";\n\ndocument.body.className = String(set["two"]) + String(done);\n`,
    });

    const built = await page(root, { names: "hash" });
    const script = [...built].find(([name]) => /^assets\/index-[\w-]+\.js$/.test(name))?.[1] ?? "";

    expect(script).toMatch(/two: "cu\d\w{5}"/);
  });
});
