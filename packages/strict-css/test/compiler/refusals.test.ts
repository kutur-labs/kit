// What `vite build` refuses, each with the sentence the author reads. A refusal fails the build:
// none of these apps has output.

import { readFile, writeFile } from "node:fs/promises";

import { afterAll, describe, expect, it } from "@effect/vitest";
import { build } from "vite";
import { vi } from "vitest";

import { strictCss } from "../../src/Vite.ts";
import { cleared, copied, page, refused, sheet } from "./app.ts";

// Building fixture apps can take longer than five seconds alongside the other CI jobs.
vi.setConfig({ testTimeout: 60_000 });

afterAll(cleared);

const look = `import * as Look from "@kutur-kit/strict-css/Look";\n`;

// The import of a module that makes a surface, beside the look's.
const surface = `${look}import * as Surface from "@kutur-kit/strict-css/Surface";\n`;

describe("a style module", () => {
  it("that makes a value its key does not take is refused where the value is written", async () => {
    const root = await copied("invalid", {
      "page.css.ts": `${look}\nexport const card = Look.make({\n  color: "#zz",\n});\n`,
    });

    expect(await refused(() => page(root))).toEqual({
      message: 'SC001 InvalidValue: color: "#zz" is not taken. It takes a color.',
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
      `SC102 MixedExport: ${root}/extra.css.ts: the export theme holds a look at theme.look, which a compiled module keeps, and a token group at theme.vars, which exists while styles are built. Export them apart.`,
    );
  });

  // Round contracts1: a refusal of an override read over a recipe's row was placed at the recipe's
  // field, in another module or a library the author cannot change. It is placed at the override,
  // and its sentence names the recipe's row.
  it("whose override fails over a recipe's row is refused at the override", async () => {
    const root = await copied("joined-place", {
      "field.css.ts": `${surface}import * as Part from "@kutur-kit/strict-css/Part";\nimport * as Recipe from "@kutur-kit/strict-css/Recipe";\n\nexport const fieldPart = Part.make("app/Field", Part.noFacts, { pseudos: ["::placeholder"] });\n\nexport const field = Recipe.make(fieldPart, {\n  base: Look.merge(\n    Surface.own({ label: "field", fill: "#ffffff", ink: "#171717" }),\n    Look.make({ "::placeholder": { color: "#767676" } }),\n  ),\n});\n`,
      "pale.css.ts": `${surface}import * as Part from "@kutur-kit/strict-css/Part";\n\nimport { fieldPart } from "./field.css.ts";\n\nexport const pale = Part.override(\n  fieldPart,\n  Surface.own({ label: "pale", fill: "#eeeeee", ink: "#000000" }),\n);\n`,
      "main.ts": `import "./page.css.ts";\nimport "./field.css.ts";\nimport "./pale.css.ts";\n`,
    });

    const { message, file, line } = await refused(() => page(root));

    expect(message).toMatch(
      /^SC112 LowContrast: pale\.css\.ts pale over field\.css\.ts field, light scheme, at rest: ::placeholder text color #767676 \(#767676\) on its element's backgroundColor #eee \(#eeeeee\)/,
    );
    expect([file, line]).toEqual([`${root}/pale.css.ts`, 9]);
  });

  // One build names every refusal of the whole app's checks, as `strict-css check` does: an author
  // fixing six took seven builds when it named the first alone.
  it("that fails the whole app's checks in two places is refused with both", async () => {
    const root = await copied("two-low", {
      "extra.css.ts": `${surface}\nexport const one = Surface.own({ label: "refusals1", fill: "#ffffff", ink: "#777777" });\nexport const two = Surface.own({ label: "refusals2", fill: "#ffffff", ink: "#888888" });\n`,
      "main.ts": `import "./view.ts";\nimport { one, two } from "./extra.css.ts";\n\ndocument.body.className = String(one) + String(two);\n`,
    });

    const message = await page(root).then(
      () => "nothing was refused",
      (cause: unknown) => String(cause),
    );

    expect(message).toMatch(/SC112 LowContrast: extra\.css\.ts one, /);
    expect(message).toMatch(
      new RegExp(
        `\\n\\nThe whole app's checks refuse 1 more:\\n${root}/extra\\.css\\.ts:\\d+:\\d+ SC112 LowContrast: extra\\.css\\.ts two, `,
      ),
    );
  });

  // Round clash1: the line that names the theme most refusals fail under ends the error, as
  // `strict-css check` prints it first; no test failed with it dropped.
  it("that fails under one theme in two places ends with the theme's line", async () => {
    const root = await copied("shared-theme", {
      "extra.css.ts": `import * as Token from "@kutur-kit/strict-css/Token";\n${surface}\nexport const ink = Token.vars("sharedInk", { text: "#171717" });\n\nexport const one = Surface.own({ label: "refusals5", fill: "#ffffff", ink: ink.text });\n\nexport const two = Surface.own({ label: "refusals6", fill: "#fafafa", ink: ink.text });\n\nexport const faint = Token.theme(ink, { text: "#aaaaaa" });\n`,
      "main.ts": `import "./view.ts";\nimport { faint, one, two } from "./extra.css.ts";\n\ndocument.body.className = String(one) + String(two) + String(faint);\n`,
    });

    const message = await page(root).then(
      () => "nothing was refused",
      (cause: unknown) => String(cause),
    );

    expect(message).toMatch(
      /The whole app's checks refuse 1 more:\n.+\n\n2 of the 2 refusals fail under the theme of sharedInk made at .+extra\.css\.ts:11:\d+: each reads a color that theme sets, so look at its colors first\.(?:\n|$)/,
    );
  });

  // A theme is named where it was made in its source, as the refusal's own place is: the module
  // Vite runs is another text, whose lines are not the source's.
  it("that fails under a theme names the theme's line in its source", async () => {
    const root = await copied("theme-line", {
      "extra.css.ts": `import * as Token from "@kutur-kit/strict-css/Token";\n${surface}\ntype Unused = { readonly a: string };\n\nconst tone = Token.vars("lineTone", { base: "#0050a8", on: "#ffffff" });\n\nexport const button = Surface.own({ label: "refusals3", fill: tone.base, ink: tone.on });\n\nexport const pale = Token.theme(tone, { base: "#9ec5f0" });\n`,
      "main.ts": `import "./view.ts";\nimport { button, pale } from "./extra.css.ts";\n\ndocument.body.className = String(button) + String(pale);\n`,
    });

    const { message } = await refused(() => page(root));

    expect(message).toContain(`under the theme of lineTone made at ${root}/extra.css.ts:11:`);
  });

  // Both marks are one class, so a look that reads one reads the states of the other's element.
  it("that makes a mark of a name another module's mark has is refused, with both places", async () => {
    const root = await copied("mark-twice", {
      "extra.css.ts": `import * as Cond from "@kutur-kit/strict-css/Cond";\n${look}\nconst row = Cond.mark("row");\n\nexport const other = Look.make({ mark: row, display: "block" });\n`,
      "main.ts": `import "./view.ts";\nimport { other } from "./extra.css.ts";\n\ndocument.body.className = String(other);\n`,
    });

    const { message } = await refused(() => page(root));

    expect(message).toMatch(
      new RegExp(
        // Round leftovers1: by the file from the directory both are in.
        `^SC004 Clash: Two marks are named row: in page\\.css\\.ts and in extra\\.css\\.ts\\. Rename one of them\\.$`,
      ),
    );
  });

  it("that reads a mark another module made, and makes none of the name, is built", async () => {
    const root = await copied("mark-shared", {
      "marks.css.ts": `import * as Cond from "@kutur-kit/strict-css/Cond";\n\nexport const pane = Cond.mark("pane");\n`,
      "extra.css.ts": `import * as Cond from "@kutur-kit/strict-css/Cond";\n${surface}import { pane } from "./marks.css.ts";\n\nexport const held = Look.make({ mark: pane, display: "block" });\nexport const inside = Surface.decor({ opacity: { rest: 1, [Cond.within(pane, Cond.hover)]: 0.9 } });\n`,
      "main.ts": `import "./view.ts";\nimport { held, inside } from "./extra.css.ts";\n\ndocument.body.className = String(held) + String(inside);\n`,
    });

    expect(sheet(await page(root))[1]).toMatch(/:where\(\.[A-Z]\d:hover \*\)\{opacity:\.9\}/);
  });

  // The key is what a part allows a theme by and what a merge tells two themes apart by. It is
  // three letters of a hash of the token's id, and these two share theirs in this group (found by
  // trying pairs of names; a change to the hash or to a group's id moves the pair).
  it("that makes two tokens whose keys hash alike is refused", async () => {
    const root = await copied("key-clash", {
      "extra.css.ts": `import * as Token from "@kutur-kit/strict-css/Token";\n\nexport const col = Token.vars("col", { hdza: "#333333", odzn: "#444444" });\n`,
      "main.ts": `import "./extra.css.ts";\nimport "./view.ts";\n`,
    });

    const { message } = await refused(() => page(root, { names: "hash" }));

    expect(message).toBe(
      "SC004 Clash: Two contents are named the key letters Xgpdsbmx: the token col.hdza and the token col.odzn. The name is a hash of the content, and these two hash alike: change either one, by any detail.",
    );
  });

  it("that merges two themes which set tokens in a circle is refused, though each is fine alone", async () => {
    const root = await copied("theme-circle", {
      "extra.css.ts": `${look}import * as Token from "@kutur-kit/strict-css/Token";\n\nconst ring = Token.vars("ring", { a: "#111111", b: "#222222" });\n\nexport const both = Look.merge(Token.theme(ring, { a: ring.b }), Token.theme(ring, { b: ring.a }));\n`,
      "main.ts": `import { both } from "./extra.css.ts";\n\ndocument.body.className = String(both);\n`,
    });

    const { message, file, line } = await refused(() => page(root));

    expect({ message, file, line }).toEqual({
      message:
        "SC003 SelfReference: A theme sets ring.a to a value that reads ring.b, which reads ring.a. A custom property that reads itself has no value.",
      file: `${root}/extra.css.ts`,
      line: 6,
    });
  });

  // A group's id is its label and a hash of its definition: two modules may give one label.
  it("that names a token group as another module does, with other content, is taken", async () => {
    const root = await copied("clash", {
      "extra.css.ts": `${look}import * as Token from "@kutur-kit/strict-css/Token";\n\nexport const ink = Token.vars("ink", { fg: "#ff0000" });\nexport const red = Look.make({ borderColor: ink.fg });\n`,
      "main.ts": `import { red } from "./extra.css.ts";\nimport "./view.ts";\n\ndocument.body.className = String(red);\n`,
    });

    const [, css] = sheet(await page(root));

    // Each group's fg is a custom property of its own, with its own default.
    const fg = [...css.matchAll(/(--[\w-]+):(#f00|#102030)[;}]/g)].map(([, name, value]) => [
      name,
      value,
    ]);

    expect(fg.map(([, value = ""]) => value).sort((a, b) => a.localeCompare(b))).toEqual([
      "#102030",
      "#f00",
    ]);
    expect(new Set(fg.map(([name]) => name)).size).toBe(2);
  });
});

// Vite's runner awaits a module where another imports it, and a promise resolved with a module
// that exports `then` calls it. The build took what the function gave for the module's exports
// and wrote an empty stylesheet, or waited for ever where the function never answered.
describe("a module that exports then", () => {
  it.each([
    {
      what: "a function that resolves with other exports",
      exported: 'export function then(resolve) { resolve({ card: "hijacked" }); }',
    },
    { what: "a function that never resolves", exported: "export function then() {}" },
    {
      what: "another name handed on as then",
      exported: "const later = () => {};\nexport { later as then };",
    },
    { what: "a name bound by a pattern", exported: "export const { a: [then] } = { a: [1] };" },
  ])("is refused before it runs: $what", async ({ exported }) => {
    const root = await copied("then", {
      "page.css.ts": `${look}\nexport const card = Look.make({ display: "block" });\n${exported}\n`,
    });

    expect(await refused(() => page(root))).toMatchObject({
      message: `SC111 NotKept: ${root}/page.css.ts: the export then is not kept: a module that exports then is a promise to whatever imports it whole, which calls it in place of taking the module. A compiled style module holds each export as a literal.`,
    });
  });

  it("is refused where a style module imports it, though it is no style module", async () => {
    const root = await copied("then-helper", {
      "helper.ts": `export const pad = "4px";\nexport const then = (resolve: (given: object) => void) => resolve({ pad: "99px" });\n`,
      "page.css.ts": `${look}import { pad } from "./helper.ts";\n\nexport const card = Look.make({ paddingInline: pad as "4px" });\n`,
    });

    const { message } = await refused(() => page(root));

    expect(message).toContain(`SC111 NotKept: ${root}/helper.ts: the export then is not kept`);
  });

  it("is not met in a module that says then and exports no such name", async () => {
    const root = await copied("then-word", {
      "extra.css.ts": `${look}\nconst then = "and then";\nexport const said = then;\nexport const lit = Look.make({ cursor: "grab" });\n`,
      "main.ts": `import { lit } from "./extra.css.ts";\nimport "./view.ts";\n\ndocument.body.className = String(lit);\n`,
    });

    expect(sheet(await page(root))[1]).toContain("{cursor:grab}");
  });
});

describe("a cascade the types refuse, written past them", () => {
  const authoring = `import * as Cond from "@kutur-kit/strict-css/Cond";\n${look}import * as Part from "@kutur-kit/strict-css/Part";\nimport * as Recipe from "@kutur-kit/strict-css/Recipe";\n`;

  const built = async (name: string, lines: ReadonlyArray<string>) => {
    const root = await copied(name, {
      "extra.css.ts": `${authoring}\n${lines.join("\n")}\n`,
      "main.ts": `import "./extra.css.ts";\n`,
    });

    return { root, ...(await refused(() => page(root))) };
  };

  it("is refused where two branches overlap and neither says more", async () => {
    const { root, message, file, line } = await built("tie-branch", [
      "export const lit = Look.make({",
      '  color: { rest: "#000", [Cond.hover]: "#111", [Cond.focusVisible]: "#222" },',
      "});",
    ]);

    expect(message).toBe(
      'SC005 Ambiguous: Look.make: color: ":hover" and ":focus-visible" can both hold and neither says more. Nest one in the other, or make one exclude the other with Cond.not.',
    );
    expect([file, line]).toEqual([`${root}/extra.css.ts`, 6]);
  });

  it("is refused where a branch holds for no element", async () => {
    const { root, message, file, line } = await built("unreachable", [
      "export const lit = Look.make({",
      "  opacity: 1,",
      '  color: { rest: "#000", [Cond.hover]: { rest: "#111", [Cond.not(Cond.hover)]: "#222" } },',
      "});",
    ]);

    expect(message).toBe(
      'SC002 Unreachable: Look.make: color never draws: the branch ":hover&!:hover" holds for no element: it has ":hover" and its negation.',
    );
    expect([file, line]).toEqual([`${root}/extra.css.ts`, 6]);
  });

  it("is refused where two variants of a recipe set one key", async () => {
    const { root, message, file, line } = await built("tie-rule", [
      "const part = Part.make('part', Part.noFacts, {});",
      "",
      "export const chip = Recipe.make(part, {",
      "  base: Look.empty,",
      "  variants: {",
      "    wide: Recipe.flag(Look.make({ opacity: 0.5 })),",
      "    quiet: Recipe.flag(Look.make({ opacity: 0.25 })),",
      "  },",
      "});",
    ]);

    expect(message).toBe(
      'SC005 Ambiguous: Recipe.make: opacity: the variant "wide" and the variant "quiet" can both hold and neither says more. One rule owns a key: say what the two draw together in a compound that names the variants of both.',
    );
    expect([file, line]).toEqual([`${root}/extra.css.ts`, 8]);
  });

  it("is refused where the variants that decide one key have more combinations than a table holds", async () => {
    const flags = ["a", "b", "c", "d", "e", "f", "g", "h", "i"];

    const { root, message, file, line } = await built("rows", [
      "export const chip = Recipe.make(Part.make('chip', Part.noFacts, {}), {",
      "  base: Look.empty,",
      `  variants: { ${flags.map((flag) => `${flag}: Recipe.flag()`).join(", ")} },`,
      `  compound: { all: { when: { ${flags.map((flag) => `${flag}: true`).join(", ")} }, look: Look.make({ opacity: 0.5 }) } },`,
      "});",
    ]);

    expect(message).toBe(
      "SC006 TooManyRows: The variants a, b, c, d, e, f, g, h, i decide opacity together in 512 combinations, and a table holds 256. A compound that names many variants makes a row for every combination of them: name fewer.",
    );
    expect([file, line]).toEqual([`${root}/extra.css.ts`, 6]);
  });

  it("is refused where a number is not written as JavaScript prints it", async () => {
    const { root, message, file, line } = await built("uncanonical", [
      "export const wide = Look.make({",
      '  inlineSize: "1.rem",',
      "});",
    ]);

    expect(message).toMatch(/^SC001 InvalidValue: inlineSize: "1\.rem" is not taken\. /);
    expect([file, line]).toEqual([`${root}/extra.css.ts`, 6]);
  });
});

describe("an ordinary module", () => {
  it("that imports a build-time export of a style module is refused by name", async () => {
    const root = await copied("build-only", {
      "main.ts": `import { card, quiet } from "./page.css.ts";\n\ndocument.body.className = String(card) + String(quiet);\n`,
    });

    expect(await refused(() => page(root))).toEqual({
      message: `SC103 BuildOnlyImport: ${root}/main.ts imports quiet from ${root}/page.css.ts. quiet is a value, which exists while styles are built: a compiled style module keeps recipes, looks that read no fact, overrides, conditions and plain data. Read it in a style module, and export what is made of it.`,
      file: `${root}/main.ts`,
      line: 1,
    });
  });

  it.each([
    ["tint", "export const tint = () => 1;", "a function"],
    ["Looks", "export class Looks {}", "the class Looks"],
    ["byName", "export const byName = new Map();", "an instance of Map"],
    ["ink", `export { ink } from "./tokens.css.ts";`, "a token group"],
    ["fg", `import { ink } from "./tokens.css.ts";\nexport const fg = ink.fg;`, "a token"],
    ["toggle", `export { toggle } from "./page.css.ts";`, "a contract"],
    [
      "stepped",
      `export { stepped } from "./page.css.ts";`,
      "a look that reads a fact of a part, which a recipe of that part draws",
    ],
    [
      "fills",
      `import { stepped } from "./page.css.ts";\nexport const fills = { on: stepped };`,
      "an object that holds a look that reads a fact of a part, which a recipe of that part draws",
    ],
    [
      "sizes",
      `import * as Recipe from "@kutur-kit/strict-css/Recipe";\nexport const sizes = Recipe.optional({ sm: Look.make({ opacity: 1 }) });`,
      "a variant",
    ],
  ])(
    "that imports %s of a style module is told what the export is",
    async (name, exported, what) => {
      const root = await copied("build-only-kind", {
        "extra.css.ts": `${look}\n${exported}\nexport const plain = Look.make({ opacity: 1 });\n`,
        "main.ts": `import { plain, ${name} } from "./extra.css.ts";\n\ndocument.body.className = String(plain) + String(${name});\n`,
      });

      const { message } = await refused(() => page(root));

      expect(message).toContain(`${name} is ${what}, which exists while styles are built`);
    },
  );

  it("that imports a name a style module does not export is told so, by an extensionless name too", async () => {
    const root = await copied("typo", {
      "main.ts": `import { crad } from "./page.css";\n\ndocument.body.className = String(crad);\n`,
    });

    const { message } = await refused(() => page(root));

    expect(message).toBe(
      `SC103 BuildOnlyImport: ${root}/main.ts imports crad from ${root}/page.css.ts, which exports no such name.`,
    );
  });

  // What a name resolves to is the style module, whatever the name says. Each of these built,
  // and the page had `undefined` where it read the token group.
  it("that imports a build-time export through an alias with no .css in its name is refused", async () => {
    const root = await copied("build-only-alias", {
      "main.ts": `import { ink } from "@ink";\n\ndocument.body.className = String(ink);\n`,
    });

    const { message } = await refused(() =>
      page(root, {}, { alias: { "@ink": `${root}/tokens.css.ts` } }),
    );

    expect(message).toMatch(
      new RegExp(
        `^SC103 BuildOnlyImport: ${root}/main\\.ts imports ink from ${root}/tokens\\.css\\.ts\\. ink is a token group, `,
      ),
    );
  });

  it("that imports a build-time export of a file the include option names is refused, and a look of it is built", async () => {
    const styles = `${surface}import * as Token from "@kutur-kit/strict-css/Token";\n\nexport const pal = Token.vars("includePal", { fg: "#111111" });\nSurface.ground("includeGround", { fill: "#ffffff", ink: pal.fg });\nexport const card = Look.make({ color: pal.fg });\n`;
    const include = /\.styles\.ts$/;

    const refusedRoot = await copied("build-only-include", {
      "card.styles.ts": styles,
      "main.ts": `import { card, pal } from "./card.styles.ts";\n\ndocument.body.className = String(card) + String(pal);\n`,
    });

    const builtRoot = await copied("include", {
      "card.styles.ts": styles,
      "main.ts": `import { card } from "./card.styles.ts";\n\ndocument.body.className = String(card);\n`,
    });

    const { message } = await refused(() => page(refusedRoot, { include }));

    expect(message).toMatch(
      new RegExp(
        `^SC103 BuildOnlyImport: ${refusedRoot}/main\\.ts imports pal from ${refusedRoot}/card\\.styles\\.ts\\. pal is a token group, `,
      ),
    );
    expect(sheet(await page(builtRoot, { include }))[1]).toContain("{color:var(--a)}");
  });

  // What reads a name through an index file, or off the value of an `import()`, is code no build
  // follows. Each of these built, and the page had `undefined` where the view read the name.
  it.each([
    {
      how: "hands on a build-time export by name",
      index: `export { card, toggle } from "./page.css.ts";\n`,
      main: `import { card, toggle } from "./index.ts";\n\ndocument.body.className = String(card) + String(toggle);\n`,
      says: (root: string) =>
        `SC103 BuildOnlyImport: ${root}/index.ts hands on toggle from ${root}/page.css.ts. toggle is a contract, which exists while styles are built: a module that imports it from there would have undefined. Make the index a style module (*.css.ts): a style module hands on anything.`,
      file: "index.ts",
    },
    {
      how: "hands on a style module whole, with export *",
      index: `export * from "./page.css.ts";\n`,
      main: `import { card } from "./index.ts";\n\ndocument.body.className = String(card);\n`,
      says: (root: string) =>
        `SC103 BuildOnlyImport: ${root}/index.ts takes ${root}/page.css.ts whole, with export *. Its export toggle is a contract, which exists while styles are built, and what reads it from there is not checked. Hand on by name what a view draws, or make the index a style module (*.css.ts): a style module hands on anything.`,
      file: "index.ts",
    },
    {
      how: "takes a style module with import()",
      index: "export const nothing = 0;\n",
      main: `const looks = await import("./page.css.ts");\n\ndocument.body.className = String(looks.card);\n`,
      says: (root: string) =>
        `SC103 BuildOnlyImport: ${root}/main.ts takes ${root}/page.css.ts whole, with import(). Its export toggle is a contract, which exists while styles are built, and what reads it from there is not checked. Import by name what a view draws.`,
      file: "main.ts",
    },
  ])("that $how is refused", async ({ index, main, says, file }) => {
    const root = await copied("whole", { "index.ts": index, "main.ts": main });

    expect(await refused(() => page(root))).toEqual({
      message: says(root),
      file: `${root}/${file}`,
      line: 1,
    });
  });

  // Vite writes these as imports of the files they match after a plugin's `transform` has run:
  // a build reads each module's imports again once they are written.
  it.each([
    {
      how: "takes style modules with import() by a computed name",
      main: 'const name = "page";\nconst looks = await import(`./${name}.css.ts`);\n\ndocument.body.className = String(looks.card);\n',
      says: (root: string) =>
        `SC103 BuildOnlyImport: ${root}/main.ts takes ${root}/page.css.ts whole, with import(). Its export toggle is a contract, which exists while styles are built, and what reads it from there is not checked. Import by name what a view draws.`,
    },
    {
      how: "takes style modules with import.meta.glob",
      main: 'const looks = import.meta.glob("./pag*.css.ts");\n\ndocument.body.className = String(Object.keys(looks));\n',
      says: (root: string) =>
        `SC103 BuildOnlyImport: ${root}/main.ts takes ${root}/page.css.ts whole, with import(). Its export toggle is a contract, which exists while styles are built, and what reads it from there is not checked. Import by name what a view draws.`,
    },
    {
      how: "takes style modules with an eager import.meta.glob",
      main: 'const looks = import.meta.glob("./pag*.css.ts", { eager: true });\n\ndocument.body.className = String(Object.keys(looks));\n',
      says: (root: string) =>
        `SC103 BuildOnlyImport: ${root}/main.ts imports ${root}/page.css.ts as a namespace. A compiled style module holds its recipes, looks, overrides and data alone, so import them by name.`,
    },
  ])("that $how is refused", async ({ main, says }) => {
    const root = await copied("whole-computed", { "main.ts": main });
    // The name is no text of the importer's, so the refusal has the file and no line.
    const { message } = await refused(() => page(root));

    expect(message).toBe(says(root));
  });

  it("that takes with import.meta.glob style modules that keep every export is built", async () => {
    const root = await copied("whole-computed-kept", {
      "plain.css.ts": `${look}\nexport const lifted = Look.make({ zIndex: 7 });\n`,
      "main.ts":
        'const looks = import.meta.glob("./pla*.css.ts");\n\ndocument.body.className = String(Object.keys(looks));\n',
    });

    const [, css] = sheet(await page(root, { names: "hash", always: ["plain.css.ts"] }));

    expect(css).toContain("{z-index:7}");
  });

  it("that hands on what a compiled module keeps, or takes such a module whole, is built", async () => {
    const root = await copied("whole-kept", {
      "plain.css.ts": `${look}\nexport const lifted = Look.make({ zIndex: 7 });\nexport const columns = 3;\n`,
      "index.ts": `export { card } from "./page.css.ts";\nexport * from "./plain.css.ts";\n`,
      "main.ts": `import { card, lifted } from "./index.ts";\n\nconst plain = await import("./plain.css.ts");\n\ndocument.body.className = String(card) + String(lifted) + String(plain.columns);\n`,
    });

    const [, css] = sheet(await page(root, { names: "hash" }));

    expect(css).toContain("{z-index:7}");
  });

  it("is told the same of an index that is a style module, where a view imports from it", async () => {
    const files = {
      // A style module hands on anything: another style module imports the contract from here.
      "index.css.ts": `export { card, toggle } from "./page.css.ts";\n`,
      "extra.css.ts": `${look}import * as Part from "@kutur-kit/strict-css/Part";\nimport { toggle } from "./index.css.ts";\n\nexport const tinted = Part.override(toggle, Look.make({ color: "#010203" }));\n`,
    };

    const built = await copied("index-style", {
      ...files,
      "main.ts": `import { card } from "./index.css.ts";\nimport { tinted } from "./extra.css.ts";\n\ndocument.body.className = String(card) + String(tinted);\n`,
    });

    expect(sheet(await page(built, { names: "hash" }))[1]).toContain("{color:#010203}");

    const root = await copied("index-style-refused", {
      ...files,
      "main.ts": `import { toggle } from "./index.css.ts";\n\ndocument.body.className = String(toggle);\n`,
    });

    const { message } = await refused(() => page(root));

    expect(message).toContain(
      `${root}/main.ts imports toggle from ${root}/index.css.ts. toggle is a contract, which exists while styles are built`,
    );
  });

  it("that imports a style module as a namespace is refused", async () => {
    const root = await copied("namespace", {
      "main.ts": `import * as looks from "./page.css.ts";\n\ndocument.body.className = String(looks.card);\n`,
    });

    const { message } = await refused(() => page(root));

    expect(message).toBe(
      `SC103 BuildOnlyImport: ${root}/main.ts imports ${root}/page.css.ts as a namespace. A compiled style module holds its recipes, looks, overrides and data alone, so import them by name.`,
    );
  });

  it("that makes a look is refused, and the same call in a style module is not", async () => {
    const made = `${look}\nexport const loud = Look.make({ opacity: 1 });\n`;

    const main = (from: string) =>
      `import { loud } from "${from}";\n\ndocument.body.className = String(loud);\n`;

    const inPlace = await copied("authoring", { "loud.ts": made, "main.ts": main("./loud.ts") });
    const moved = await copied("moved", { "loud.css.ts": made, "main.ts": main("./loud.css.ts") });

    expect(await refused(() => page(inPlace))).toEqual({
      message: `SC104 AuthoringInBundle: ${inPlace}/loud.ts imports Look. Looks and recipes are made in style modules (*.css.ts): move the call to one and import what it exports. A module that makes looks for tests alone is named by the plugin's authoring option. (import type is fine.)`,
      file: `${inPlace}/loud.ts`,
      line: 1,
    });
    expect((await page(moved)).get("index.html")).toContain('<link rel="stylesheet"');
  });

  it.each(["Recipe", "Part", "Token", "Cond", "Css", "Geometry"])(
    "that imports %s as a value is refused, as one that imports Look is",
    async (name) => {
      const root = await copied("authoring-module", {
        "made.ts": `import * as ${name} from "@kutur-kit/strict-css/${name}";\n\nexport const made = Object.keys(${name});\n`,
        "main.ts": `import { made } from "./made.ts";\n\ndocument.title = String(made);\n`,
      });

      const { message, line } = await refused(() => page(root));

      expect(message).toMatch(
        new RegExp(`^SC104 AuthoringInBundle: ${root}/made\\.ts imports ${name}\\. `),
      );
      expect(line).toBe(1);
    },
  );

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
    expect(script).toMatch(/\["[a-z]\d(?: [a-z]+\d[\da-z]*)+"\]/);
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
      `SC105 NotScanned: ${root}/loud.css.ts was not reached from an entry before classes were named: the module that imports it is one the scan could not read, or is written by another plugin. The scan could not read virtual:late: Failed to load url virtual:late (resolved id: virtual:late) in ${root}/main.ts. Does the file exist? Add it to the plugin's always option.`,
    );
    expect(sheet(listed)[1]).toBe(
      "@layer sc{:where(:root){color-scheme:light dark}.a0{opacity:1}}",
    );
  });

  // Vite's own scan of imports does not read a default beside a name that is a string: the
  // module is one the walk cannot follow, and the refusal says which and what Vite said of it.
  it("says which module the walk could not read, and why", async () => {
    const root = await copied("unread", {
      "loud.css.ts": `${look}\nconst loud = Look.make({ opacity: 1 });\n\nexport default Look.make({ opacity: 0.5 });\nexport { loud as "loud-look" };\n`,
      "main.ts": `import quiet, { "loud-look" as loud } from "./loud.css.ts";\n\ndocument.body.className = String(loud) + String(quiet);\n`,
    });

    const { message } = await refused(() => page(root));

    expect(message).toBe(
      `SC105 NotScanned: ${root}/loud.css.ts was not reached from an entry before classes were named: the module that imports it is one the scan could not read, or is written by another plugin. The scan could not read ${root}/main.ts: Failed to parse source for import analysis because the content contains invalid JS syntax. If you are using JSX, make sure to name the file with the .jsx or .tsx extension. Add it to the plugin's always option.`,
    );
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

  // `@layer so, sc;` in the app's CSS, which the page loads first, put a caller's override
  // under the recipe it is over; `@layer sc, components;` put the app's layer over every look.
  it.each([
    { css: "@layer so, sc;\n", layer: "so", names: {} },
    {
      css: "@layer sc, components;\n@layer components { div { margin: 0 } }\n",
      layer: "sc",
      names: {},
    },
    { css: "@layer sc.inner { div { margin: 0 } }\n", layer: "sc.inner", names: {} },
    { css: "@layer so { div { margin: 0 } }\n", layer: "so", names: { names: "hash" } as const },
  ])(
    "refuses a stylesheet of the build that names the layer $layer",
    async ({ css, layer, names }) => {
      const root = await copied("layered", {
        "plain.css": css,
        "main.ts": `import "./plain.css";\nimport "./view.ts";\n`,
      });

      const { message } = await refused(() => page(root, names));

      expect(message).toMatch(
        new RegExp(
          String.raw`^SC107 NameTaken: The cascade layer ${layer.replace(".", String.raw`\.`)} is named in assets/index-[\w-]+\.css\. sc and so are the layers of this package's stylesheet, and the first stylesheet to name them orders them: a caller's override could be put under the recipe it is over\. Give the layer another name\.$`,
        ),
      );
    },
  );

  // An at-rule's name is read in any case, a comment is white space and an escape is the
  // character it stands for: each of these named the layer as a browser reads it, and built.
  it.each([
    ["in capitals", "@LAYER sc {}\n"],
    ["after a comment", "@layer/* first */sc {}\n"],
    ["with an escape", String.raw`@layer s\63 {}` + "\n"],
  ])("refuses a stylesheet of the build that names the layer sc %s", async (_, css) => {
    const root = await copied("layered-spelt", {
      "plain.css": css,
      "main.ts": `import "./plain.css";\nimport "./view.ts";\n`,
    });

    const { message } = await refused(() => page(root, { names: "hash" }));

    expect(message).toMatch(/^SC107 NameTaken: The cascade layer sc is named in assets\/index-/);
  });

  it.each([
    {
      what: "custom property",
      css: ".note { --a: 1 }\n",
      said: /^SC107 NameTaken: The short custom property --a of this build is also declared in assets\/index-[\w-]+\.css: each would be read as the other\. Set names\.prefix, or give the other another name\.$/,
    },
    {
      what: "custom property, registered",
      css: '@property --a { syntax: "*"; inherits: false }\n',
      said: /^SC107 NameTaken: The short custom property --a of this build is also declared in /,
    },
    {
      what: "keyframes",
      css: "@keyframes k0 { to { opacity: 0 } }\n",
      said: /^SC107 NameTaken: The short keyframes k0 of this build are also declared in /,
    },
  ])(
    "refuses a short $what that another stylesheet of the build declares, until a prefix parts them",
    async ({ css, said }) => {
      const root = await copied("taken-custom", {
        "plain.css": css,
        "main.ts": `import "./plain.css";\nimport "./view.ts";\n`,
      });

      const { message } = await refused(() => page(root));
      const [, prefixed] = sheet(await page(root, { names: { prefix: "app" } }));

      expect(message).toMatch(said);
      expect(prefixed).toContain("--appa:");
      expect(prefixed).toContain("@keyframes appk0{");
    },
  );

  // One style module with a rule of each kind a value names; the names are the first of each
  // kind's sequence. Each line of another stylesheet below declares one of them again.
  const rules = [
    'import * as CounterStyle from "@kutur-kit/strict-css/CounterStyle";',
    'import * as Css from "@kutur-kit/strict-css/Css";',
    'import * as FontFace from "@kutur-kit/strict-css/FontFace";',
    'import * as Look from "@kutur-kit/strict-css/Look";',
    'import * as Page from "@kutur-kit/strict-css/Page";',
    'import * as PositionTry from "@kutur-kit/strict-css/PositionTry";',
    'import * as ViewTransition from "@kutur-kit/strict-css/ViewTransition";',
    "",
    'const inter = FontFace.family(FontFace.make({ sources: [FontFace.source(Css.url("/inter.woff2"), { format: "woff2" })] }));',
    'const dagger = CounterStyle.make({ system: "cyclic", symbols: ["†", "‡"] });',
    'const above = PositionTry.make({ positionArea: "block-start" });',
    'const sheet = Page.make({ size: "a4" });',
    'const hero = ViewTransition.make("hero", { navigation: "auto", group: { animationName: "none" } });',
    "",
    "export const ruled = Look.make({",
    '  fontFamily: Css.fontStack(inter, "sans-serif"),',
    "  listStyleType: dagger,",
    "  positionTryFallbacks: above,",
    "  page: sheet,",
    "  viewTransitionName: hero,",
    "});",
    "",
  ].join("\n");

  it.each([
    { what: "page", css: "@page g0 { margin: 1cm }\n", name: "g0" },
    {
      what: "counter style",
      css: "@counter-style c0 { system: cyclic; symbols: a }\n",
      name: "c0",
    },
    { what: "fallback of a position", css: "@position-try --p0 { inset: 0 }\n", name: "--p0" },
    {
      what: "font family",
      css: '@font-face { font-family: "f0"; src: url(/a.woff2) }\n',
      name: "f0",
    },
    {
      what: "view transition, by its pseudo-element",
      css: "::view-transition-group(v0) { animation: none }\n",
      name: "v0",
    },
    {
      what: "view transition, by the element another stylesheet names",
      css: ".hero { view-transition-name: v0 }\n",
      name: "v0",
    },
  ])(
    "refuses a short $what that another stylesheet of the build declares",
    async ({ css, name }) => {
      const root = await copied("taken-rule", {
        "plain.css": css,
        "rules.css.ts": rules,
        "main.ts": `import "./plain.css";\nimport { ruled } from "./rules.css.ts";\n\ndocument.body.className = String(ruled);\n`,
      });

      const { message } = await refused(() => page(root));

      expect(message).toMatch(
        new RegExp(
          String.raw`^SC107 NameTaken: The short rule ${name} of this build is also declared in assets/index-[\w-]+\.css: each would be read as the other\.`,
        ),
      );
    },
  );

  it("builds beside a stylesheet that names another view transition, page and family", async () => {
    const root = await copied("taken-rule-not", {
      "plain.css":
        '.hero { view-transition-name: hero-own }\n@page wide { margin: 1cm }\n@font-face { font-family: "own"; src: url(/a.woff2) }\n',
      "rules.css.ts": rules,
      "main.ts": `import "./plain.css";\nimport { ruled } from "./rules.css.ts";\n\ndocument.body.className = String(ruled);\n`,
    });

    const [, css] = sheet(await page(root));

    expect(css).toContain("@page g0{");
    expect(css).toContain("view-transition-name:v0");
  });

  // An exposed transition keeps its name, which another stylesheet may name; a class of
  // transitions is a short name of the build, which none may.
  const exposed = [
    'import * as Css from "@kutur-kit/strict-css/Css";',
    'import * as Look from "@kutur-kit/strict-css/Look";',
    'import * as ViewTransition from "@kutur-kit/strict-css/ViewTransition";',
    "",
    'const card = ViewTransition.exposed("v0", { group: { animationName: "none" }, old: { opacity: 0 } });',
    'const hero = ViewTransition.make("hero", { group: { animationName: "none" }, old: { opacity: 1 } });',
    'const slow = ViewTransition.makeClass("slow", { group: { animationDuration: "1s" } });',
    'const tip = Css.anchorName("tip");',
    "",
    "export const ruled = Look.make({ viewTransitionName: card, viewTransitionClass: slow, anchorName: tip });",
    "export const other = Look.make({ viewTransitionName: hero, positionAnchor: tip });",
    "",
  ].join("\n");

  it("builds an exposed transition under its own name, beside a stylesheet that names it", async () => {
    const root = await copied("exposed-rule", {
      "plain.css": "::view-transition-new(v0) { animation: none }\n",
      "rules.css.ts": exposed,
      "main.ts": `import "./plain.css";\nimport { other, ruled } from "./rules.css.ts";\n\ndocument.body.className = String(ruled) + String(other);\n`,
    });

    const [, css] = sheet(await page(root));

    expect(css).toContain("view-transition-name:v0");
    expect(css).toContain("::view-transition-old(v0){opacity:0}");
    // The first short name of a transition is the exposed one's, so the hashed one has the next.
    expect(css).toContain("::view-transition-old(v1){opacity:1}");
    expect(css).toContain("view-transition-class:w0");
    expect(css).toContain("::view-transition-group(*.w0){animation-duration:1s}");
    expect(css).toMatch(/anchor-name:--a[\da-z]{6}/);
  });

  it.each([
    { what: "by its pseudo-element", css: "::view-transition-group(*.w0) { animation: none }\n" },
    { what: "on an element", css: ".x { view-transition-class: a w0 }\n" },
  ])(
    "refuses a short class of transitions that another stylesheet names $what",
    async ({ css }) => {
      const root = await copied("taken-class", {
        "plain.css": css,
        "rules.css.ts": exposed,
        "main.ts": `import "./plain.css";\nimport { other, ruled } from "./rules.css.ts";\n\ndocument.body.className = String(ruled) + String(other);\n`,
      });

      const { message } = await refused(() => page(root));

      expect(message).toMatch(
        /^SC107 NameTaken: The short rule w0 of this build is also declared in/,
      );
    },
  );

  it("builds beside a stylesheet that reads a short custom property and declares others", async () => {
    const root = await copied("taken-read", {
      "plain.css":
        ".note { --note: 1; color: var(--a); animation-name: fade }\n@keyframes fade { to { opacity: 0 } }\n",
      "main.ts": `import "./plain.css";\nimport "./view.ts";\n`,
    });

    expect(sheet(await page(root))[1]).toContain("@keyframes k0{");
  });

  it("builds beside a stylesheet with layers of its own, and one whose text names ours in a string", async () => {
    const root = await copied("layered-own", {
      "plain.css": `@layer reset, score;\n@layer reset { div { margin: 0 } }\n.note::before { content: "@layer sc" }\n`,
      "main.ts": `import "./plain.css";\nimport "./view.ts";\n`,
    });

    expect(sheet(await page(root))[1]).toContain("@layer sc{");
  });

  it("refuses the layer in the page's own <style>", async () => {
    const root = await copied("layered-inline");
    const file = `${root}/index.html`;

    await writeFile(
      file,
      (await readFile(file, "utf8")).replace("</head>", "<style>@layer so, sc;</style></head>"),
    );

    const { message } = await refused(() => page(root));

    expect(message).toMatch(/^SC107 NameTaken: The cascade layer so is named in /);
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
      [`${second}.css.ts`]: `${look}import { early } from "./${first}.css.ts";\n\nexport const late = Look.merge(early(), Look.make({ display: "block" }));\n`,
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
        `^SC110 LookAsText: ${root}/extra\\.css\\.ts: glued is text that holds the class op\\d\\w{5}, and is no look: a build would not name it again, and no element is drawn with text\\. Export the look, or join looks with Look\\.merge\\.$`,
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

    expect(script).toMatch(
      /\(\["op\d\w{5}"\]\),\s*(?:void 0|undefined),\s*(?:\/\* @__PURE__ \*\/ )?\w+\(\["cu\d\w{5}"\]\)/,
    );
  });

  it("that another style module adds a member to is compiled with the member", async () => {
    const root = await copied("added", {
      "base.css.ts": `${look}\nexport const set: Record<string, unknown> = { one: Look.make({ opacity: 1 }) };\n`,
      "more.css.ts": `${look}import { set } from "./base.css.ts";\n\nset["two"] = Look.make({ cursor: "grab" });\n\nexport const done = true;\n`,
      "main.ts": `import { set } from "./base.css.ts";\nimport { done } from "./more.css.ts";\n\ndocument.body.className = String(set["two"]) + String(done);\n`,
    });

    const built = await page(root, { names: "hash" });
    const script = [...built].find(([name]) => /^assets\/index-[\w-]+\.js$/.test(name))?.[1] ?? "";

    expect(script).toMatch(/two: (?:\/\* @__PURE__ \*\/ )?\w+\(\["cu\d\w{5}"\]\)/);
  });
});

// A bundle made with `build.lib` is read outside its build. With short names an app that
// imported it gave its own looks the same names and drew the library's elements with its rules.
describe("a build of a library, with build.lib", () => {
  const bundled = (root: string, options: Parameters<typeof strictCss>[0]) =>
    build({
      configFile: false,
      root,
      logLevel: "silent",
      plugins: [strictCss(options)],
      build: {
        write: false,
        minify: false,
        lib: { entry: "view.ts", formats: ["es"] },
        rolldownOptions: { external: [/^effect/, /^@kutur-kit\//] },
      },
    });

  it("is refused with short names, which mean nothing outside the build", async () => {
    const root = await copied("lib-short");

    await expect(bundled(root, {})).rejects.toThrow(
      'strict-css: build.lib makes a bundle that is read outside this build, and a short class name means nothing there. Set names: "hash" for a bundle a page links with its stylesheet. A library of style modules for an app that has this plugin is not made by the plugin: build it as it is written, then run `strict-css build dist`.',
    );
  });

  it("is built with hashed names, which are a function of each rule", async () => {
    const root = await copied("lib-hash");
    const result = await bundled(root, { names: "hash" });
    const files = [result].flat().flatMap((each) => ("output" in each ? each.output : []));
    const css = files.find((file) => file.fileName.endsWith(".css"));

    const text = css?.type === "asset" ? String(css.source) : "";

    // A hashed class is its key, a digit and five more characters; a short one is `a0`.
    expect(text).toMatch(/\.[a-z]{2,3}\d[\da-z]{5}\{/);
    expect(text).not.toMatch(/\.[a-z]\d+\{/);
  });
});
