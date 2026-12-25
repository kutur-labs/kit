// `kit/strict-css-namespace-import` against the compiler: each case is linted, and built with Vite
// and `strictCss()`. A case holds one import, since a build stops at the first it refuses.
// The compiler's source reads a page's document.
/// <reference lib="dom" />
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { strictCss } from "@kutur-kit/strict-css/vite";
import { build } from "vite";

type Case = readonly [name: string, code: string, file?: string];

const from = (specifier: string) => `import * as looks from "${specifier}";\nexport { looks };\n`;

const query = (text: string): Case => [text, from(`./looks.css.ts${text}`)];

const reading = (code: string) => `import * as looks from "./looks.css.ts";\n${code}\n`;

// A TypeScript module that hands on a type alone.
const typing = (code: string) => reading(`${code}\nexport const x = 1;`);

const glob = (patterns: string, options: string) =>
  `export const all = import.meta.glob(${patterns}, { ${options} });\n`;

// An expression that holds an eager glob of a style module, `GLOB` where it is the whole of it.
const globbing = (expression: string): Case => [
  expression,
  `export const all = ${expression.replace("GLOB", 'import.meta.glob("./looks.css.ts", { eager: true })')};\n`,
];

// The compiler refuses the import, whatever the app's tsconfig.json sets.
const refused: ReadonlyArray<Case> = [
  ["a member read", reading("export const card = String(looks.card);")],
  ["the whole", reading("export const all = { looks };")],
  ["handed on", from("./looks.css.ts")],
  ["a default export", reading("export default looks;")],
  ["satisfies", reading("export const all = looks satisfies object;")],
  ["a base class", reading("export class Held extends looks.Base {}")],
  ["a computed field", reading("export class Held { [looks.name] = 1; }")],
  ["a computed method", reading("export class Held { [looks.name]() {} }")],
  ["a computed accessor", reading("export class Held { accessor [looks.name] = 1; }")],
  [
    "a computed overload",
    reading("export class Held { [looks.name](): void; [looks.name](a?: 1): void {} }"),
  ],
  [
    "a computed name of an abstract accessor",
    reading("export abstract class Held { abstract accessor [looks.name]: 1; }"),
  ],
  [
    "a computed accessor of a declared class",
    typing("declare class Held { accessor [looks.name]: 1; }"),
  ],
  ["a decorator", reading("export class Held { @looks.dec a = 1; }")],
  ["an instantiated function", reading("export const x = looks.make<string>;")],
  ["a member of an enum", reading("export enum E { a = looks.card.length }")],
  ["a member of a declared enum", typing("declare enum E { a = looks.n }")],
  ["a tag", reading("export const draw = () => <looks.card />;"), "tag.tsx"],

  ["import =", reading("import a = looks.card;\nexport const x = a;")],
  ["import = of the whole", reading("import a = looks;\nexport const x = a;")],
  ["import = of a member's member", reading("import a = looks.b.c;\nexport const x = a;")],
  ["import = of a deeper one", reading("import a = looks.b.c.d;\nexport const x = a;")],
  ["import = of an import =", reading("import a = looks.a;\nimport b = a.b;\nexport const x = b;")],
  ["import = handed on", reading("import a = looks.card;\nexport { a };")],
  ["export import =", reading("export import a = looks.card;")],
  ["export import = of a member's member", reading("export import a = looks.b.c;")],
  [
    "import = in a namespace",
    reading("namespace Inner { import a = looks.card; export type A = typeof a; }"),
  ],
  [
    "import = in a declared namespace",
    typing("declare namespace Inner { import a = looks.card; export { a }; }"),
  ],

  ["export * as", 'export * as looks from "./looks.css.ts";\n'],
  ["export * as a text", 'export * as "the looks" from "./looks.css.ts";\n'],
  ["export * as default", 'export * as default from "./looks.css.ts";\n'],
  ["export * as ?raw", 'export * as looks from "./looks.css.ts?raw";\n'],
  ["export * as ?v=2#card", 'export * as looks from "./looks.css.ts?v=2#card";\n'],
  ["beside a default", 'import card, * as looks from "./looks.css.ts";\nexport { card, looks };\n'],
  ["deferred", 'import defer * as looks from "./looks.css.ts";\nexport { looks };\n'],
  ["attributes", 'import * as looks from "./looks.css.ts" with { a: "b" };\nexport { looks };\n'],

  ["a .js file", from("../shared/looks.css.js")],
  ["a .mts file", from("./other.css.mts")],
  [".js for the .ts file", from("./looks.css.js")],
  ["no extension", from("./looks.css")],
  ["no extension and a query", from("./looks.css?v=2")],
  ["from the root", from("/src/looks.css.ts")],
  ["alias @/", from("@/looks.css.ts")],
  ["alias ~/", from("~/looks.css.ts")],
  ["alias $lib/", from("$lib/looks.css.ts")],
  ["alias #", from("#looks.css.ts")],
  ["alias # and a query", from("#looks.css.ts?v=2")],

  // Vite answers each with other than the module, and the compiler reads the file it names.
  ...["?raw", "?url", "?inline", "?no-inline", "?worker", "?sharedworker"].map(query),
  ...["?v=2&url", "?raw#card", "#?raw"].map(query),
  ...["?v=2", "#card", "?v=2#card", "?rawish", "?from=page.ts"].map(query),

  ["in a test", from("./looks.css.ts"), "page.test.ts"],
  ["in a .css.tsx, which is no style module", from("./looks.css.ts"), "page.css.tsx"],
  ["unread in .js", 'import * as looks from "./looks.css.ts";\n', "unread.js"],
  ["unread in .mjs", 'import * as looks from "./looks.css.ts";\n', "unread.mjs"],
  ["unread in .jsx", 'import * as looks from "./looks.css.ts";\n', "unread.jsx"],
  [
    "unread beside a default in .js",
    'import card, * as looks from "./looks.css.ts";\nexport { card };\n',
    "beside.js",
  ],

  ["an eager glob", glob('"./*.css.ts"', "eager: true")],
  ["an eager glob of all", glob('["./plain.ts", "./looks.css.ts"]', 'eager: true, import: "*"')],
  ["an eager glob ?raw", glob('"./looks.css.ts"', 'eager: true, query: "?raw"')],
  ["an eager glob from the root", glob("`/src/looks.css.ts`", '"eager": true')],
  ["an eager glob of an alias", glob('"@/looks.css.ts"', "eager: true")],
  ["an eager glob of a list", glob('"./{plain,looks}.css.{js,ts}"', "eager: true")],
  ["an eager glob from a base", glob('"./looks.css.ts"', 'eager: true, base: "../src"')],
  ["an eager glob of an empty name", glob('"./looks.css.ts"', 'eager: true, import: ""')],
  ["an eager glob of a minifier", glob('"./looks.css.ts"', "eager: !0")],
  ["an eager glob of a constant", glob('["./looks.css.ts"] as const', "eager: true as const")],
  [
    "an eager glob with typed options",
    'export const all = import.meta.glob!<object>("./looks.css.ts" as string, { eager: true } satisfies object);\n',
  ],
  ...[
    'import.meta.glob("./look?.css.ts", { eager: true })',
    'import.meta.glob("./looks.css.t?", { eager: true })',
    'import.meta.glob("./looks.css.[jt]s", { eager: true })',
    'import.meta.glob("./loo[!a]s.css.ts", { eager: true })',
    'import.meta.glob("./looks.css.*", { eager: true })',
    'import.meta.glob("./l*", { eager: true })',
    'import.meta.glob("./{plain,looks}.*", { eager: true })',
    'import.meta.glob("./deep/**", { eager: true })',
    'import.meta.glob("./**/inner*", { eager: true })',
    'import.meta.glob("../shared/look?.css.js", { eager: true })',
    String.raw`import.meta.glob("./\\[id].css.ts", { eager: true })`,
    'import.meta.glob("./.dot.css.ts", { eager: true })',
    'import.meta.glob("./*dot.css.ts", { eager: true, exhaustive: true })',
    'import.meta.glob("./LOOKS.css.ts", { eager: true, caseSensitive: false })',
    'import.meta.glob("./er/inner.*", { eager: true, base: "./deep" })',
    'import.meta.glob("./looks.css.ts", { eager: true, base: "/src" })',
    'import.meta.glob("/src/look?.css.ts", { eager: true })',
    'import.meta.glob("@/look?.css.[jt]s", { eager: true })',
    'import.meta.glob("@/looks.css.*", { eager: true })',
    'import.meta.glob(["./l*", "!./plain.ts"], { eager: true })',

    // A pattern that leaves files out does so below the directory the others share.
    'import.meta.glob(["./deep/er/*.css.ts", "!./**/*.css.ts"], { eager: true })',
    'import.meta.glob(["./deep/er/*.css.ts", "!./deep/**/*.css.ts"], { eager: true })',
    'import.meta.glob(["./deep/**/*.ts", "!./**/inner.css.ts"], { eager: true })',
    'import.meta.glob(["./*", "!./INNER.css.ts"], { eager: true, base: "./deep/er" })',
    'import.meta.glob(["./*.css.ts", "../plain.ts"], { eager: true, base: "./[group]" })',
    'import.meta.glob("./deep/er/../er/*.css.ts", { eager: true })',
    'import.meta.glob("./group/*", { eager: true, exhaustive: true })',
    'import.meta.glob("./group/**", { eager: true, exhaustive: true })',
    // The start of a pattern up to its first wildcard is a directory, in the case the disk has it.
    'import.meta.glob("./d*/ER/I*", { eager: true, caseSensitive: false })',
    'import.meta.glob("../node_modules/library/*.css.js", { eager: true })',
    // The import that Vite writes ends at the `#`, and at the file a link points to.
    'import.meta.glob("./sharp/*#*", { eager: true })',
    'import.meta.glob("./links/looks.ts", { eager: true })',

    // The root's directory, an alias's or a package's, which the file does not tell.
    'import.meta.glob("/src/deep/er/*", { eager: true })',
    'import.meta.glob("@/deep/er/i*", { eager: true })',
    'import.meta.glob("app/looks.css.ts", { eager: true })',
    'import.meta.glob("library/theme.css.js", { eager: true })',
    'import.meta.glob("./deep/er/*", { eager: true, base: "/src" })',
    'import.meta.glob("/src/deep/er/*.CSS.TS", { eager: true, caseSensitive: false })',
    String.raw`import.meta.glob("/src/deep/er/inner\\.css\\.ts", { eager: true })`,
    'import.meta.glob("/src/deep/er/i{nner.css.ts,}", { eager: true })',
    'import.meta.glob(["/src/deep/er/*", "!**/*.css.js"], { eager: true })',
    'import.meta.glob(["/src/deep/er/*", "!/src/**/*.css.ts"], { eager: true })',
    'import.meta.glob(["./deep/er/*", "/src/deep/er/view.ts", "!./**/*.css.ts"], { eager: true })',

    '(import.meta as ImportMeta).glob("./looks.css.ts", { eager: true })',
    '(<any>import.meta).glob("./looks.css.ts", { eager: true })',
    'import.meta!.glob("./looks.css.ts", { eager: true })',
    '(<any>import.meta.glob)("./looks.css.ts", { eager: true })',
    '(import.meta.glob<string>)("./looks.css.ts", { eager: true })',
    'import.meta.glob(<string>"./looks.css.ts", <any>{ eager: true })',
    'import.meta.glob("./looks.css.ts", { eager: <true>true, import: <string>"*" })',

    'import.meta.glob("./looks.css.ts", { eager: true, import: "card", import: "*" })',
    'import.meta.glob("./looks.css.ts", { eager: false, eager: true })',
    'import.meta.glob("./looks.css.ts", { ["eager"]: true })',
    'import.meta.glob("./looks.css.ts", { eager: !!1 })',
    'import.meta.glob("./looks.css.ts", { eager: true, as: "raw", import: "*" })',

    "Object.values(GLOB)",
    "Object.keys({ ...GLOB })",
    "Object.keys(...GLOB)",
    "Object?.keys(GLOB)",
    "Object.keys?.(GLOB)",
    'Object["keys"](GLOB)',
  ].map(globbing),
  [
    "unread in .cts, which Vite leaves to the bundler",
    'import * as looks from "./looks.css.ts";\nexport const x = 1;\n',
    "unread.cts",
  ],
];

// It refuses the import where `verbatimModuleSyntax` keeps what nothing or only types read.
const refusedIfKept: ReadonlyArray<Case> = [
  ["unread", typing("")],
  ["unread ?raw", 'import * as looks from "./looks.css.ts?raw";\nexport const x = 1;\n'],
  ["unread beside a default", 'import card, * as looks from "./looks.css.ts";\nexport { card };\n'],
  ["shadowed", reading("export const own = (looks: string) => looks;")],
  ["export type", typing("export type { looks };")],
  ["export { type }", typing("export { type looks };")],
  ["typeof", typing("export type Card = typeof looks.card;")],
  ["typeof the whole", typing("export type Card = keyof typeof looks;")],
  ["typeof a member's member", typing("export type Card = typeof looks.a.b;")],
  ["an indexed typeof", typing('export type Card = typeof looks["card"];')],
  ["a type", typing("export type Case = looks.Case;")],
  ["a type of a member's", typing("export type Case = looks.a.b.Case;")],
  ["a type by its name alone", reading("export let x: looks;")],
  ["a type argument", reading("export const x = new Set<looks.Case>();")],
  ["a type assertion", reading("export const x = 1 as unknown as typeof looks;")],
  ["a type predicate", reading("export const is = (x: unknown): x is looks.Case => true;")],
  ["an interface's base", typing("export interface Wide extends looks.Case {}")],
  ["an implemented type", reading("export class Held implements looks.Case {}")],
  ["a computed name of a type", typing("export type Keyed = { [looks.name]: 1 };")],
  [
    "a computed name of an interface",
    typing("export interface Keyed { [looks.name]: 1; [looks.other](): void; }"),
  ],
  [
    "a computed name of an abstract member",
    reading(
      "export abstract class Held { declare [looks.a]: 1; abstract [looks.b]: 1; abstract [looks.c](): void; abstract get [looks.d](): 1; }",
    ),
  ],

  ["a declared constant", typing("declare const own: typeof looks;")],
  ["a declared base class", typing("declare class Held extends looks.Base {}")],
  ["a declared computed name", typing("declare class Held { [looks.a]: 1; [looks.b](): void; }")],
  [
    "a class of a declared namespace",
    typing("declare namespace N { class Held extends looks.Base { [looks.a]: 1; } }"),
  ],
  [
    "a class of a declared module",
    typing('declare module "acme" { class Held extends looks.Base {} export { Held }; }'),
  ],
  ["a declared global class", typing("declare global { class Held extends looks.Base {} }")],

  ["import = unread", typing("import a = looks.card;")],
  ["import = of a type", typing("import a = looks.b.c;\nexport type X = typeof a;")],
  ["import = handed on as a type", typing("import a = looks.card;\nexport type { a };")],
  [
    "import = of an import = of a type",
    typing("import a = looks.a;\nimport b = a.b;\nexport type X = b;"),
  ],
  [
    "import = of a declared base class",
    typing("import Base = looks.Base;\ndeclare class Held extends Base {}"),
  ],
];

const taken: ReadonlyArray<Case> = [
  ["by name", 'import { card } from "./looks.css.ts";\nexport { card };\n'],
  ["the default", 'import card from "./looks.css.ts";\nexport { card };\n'],
  [
    "import type",
    'import type * as looks from "./looks.css.ts";\nexport type Card = typeof looks.card;\n',
  ],
  ["export type * as", 'export type * as looks from "./looks.css.ts";\nexport const x = 1;\n'],
  [
    "in a declared module",
    'declare module "acme" { import * as looks from "./looks.css.ts"; export { looks }; export * as named from "./looks.css.ts"; }\nexport const x = 1;\n',
  ],
  [
    "in a style module",
    'import * as own from "./looks.css.ts";\nexport * as looks from "./looks.css.ts";\nexport const card = own.card;\n',
    "page.css.ts",
  ],
  // Each passes where every export of the module does.
  ["export *", 'export * from "./looks.css.ts";\n'],
  ["export * ?raw", 'export * from "./looks.css.ts?raw";\n'],
  ["import()", 'export const later = () => import("./looks.css.ts");\n'],
  ["a glob", glob('"./looks.css.ts"', "eager: false")],
  ["an eager glob by name", glob('"./looks.css.ts"', 'eager: true, import: "card"')],
  [
    "an eager glob by a name in a template",
    glob('"./looks.css.ts"', "eager: true, import: `card`"),
  ],
  [
    "a glob Vite does not read",
    'export const all = [import.meta?.glob("./looks.css.ts", { eager: true }), import.meta.glob?.("./looks.css.ts", { eager: true })];\n',
  ],

  ["a stylesheet", from("./plain.css")],
  ["a stylesheet beside a style module of its name", from("./both.css")],
  ["another module", from("./plain.ts")],
  ["another module's query", from("./plain.ts?from=page.css.ts")],
  ["an eager glob of other modules", glob('"./plain*.ts"', "eager: true")],
  ...[
    // A `?` is a wildcard in a pattern, not the start of a query.
    'import.meta.glob("./looks.css.ts?raw", { eager: true })',
    'import.meta.glob("./none*.css.ts", { eager: true })',
    'import.meta.glob("./loo[^k]s.css.ts", { eager: true })',
    'import.meta.glob("./*dot.css.ts", { eager: true })',
    'import.meta.glob("./looks.css.ts", { eager: true, base: "./deep" })',
    'import.meta.glob("./**/theme.css.ts", { eager: true })',
    'import.meta.glob(["./l*", "!./*.css.ts"], { eager: true })',
    'import.meta.glob(["!./looks.css.ts", "./looks.css.ts"], { eager: true })',
    'import.meta.glob(["../shared/*", "!**/*.css.js"], { eager: true })',
    'import.meta.glob(["./deep/er/*.css.ts", "!./deep/er/inner.css.ts"], { eager: true })',
    'import.meta.glob(["./deep/er/*.css.ts", "!../src/deep/er/inner.css.ts"], { eager: true })',
    'import.meta.glob(["./deep/er/*.ts", "!**/*.css.ts"], { eager: true })',
    'import.meta.glob(["./deep/er/*", "./plain.ts", "!./deep/**/*.css.ts"], { eager: true })',
    'import.meta.glob(["./deep/er/*", "./plain.ts", "!./deep/"], { eager: true })',
    'import.meta.glob(["./*", "!./INNER.css.ts"], { eager: true, base: "./deep/er", caseSensitive: false })',
    'import.meta.glob("./l@(ook)s.css.ts", { eager: true })',
    'import.meta.glob("./[id].css.ts", { eager: true })',
    'import.meta.glob("./LOOKS*.css.ts", { eager: true })',
    'import.meta.glob("./group/*", { eager: true })',
    'import.meta.glob(["./group/*", "!./group/*"], { eager: true, exhaustive: true })',
    'import.meta.glob(["./group/.secret.css.ts", "!./group/*"], { eager: true })',
    'import.meta.glob("./deep/er/", { eager: true })',
    'import.meta.glob(["./deep/er/", "./plain.ts"], { eager: true })',
    'import.meta.glob("./missing/*.css.ts", { eager: true })',
    'import.meta.glob("./a*b.css.ts", { eager: true })',
    'import.meta.glob("./links/plain.css.ts", { eager: true })',

    // No style module's name ends so, whatever the root is.
    'import.meta.glob("/src/deep/er/*.{tsx,jsx}", { eager: true })',
    'import.meta.glob("/src/plain.ts", { eager: true })',
    'import.meta.glob("/src/deep/er/", { eager: true })',
    'import.meta.glob(["/src/deep/er/*", "!**/*.css.*"], { eager: true })',
    'import.meta.glob(["/src/deep/er/*", "./plain.ts", "!**/*.css.{ts,mts,cts,js,mjs,cjs}"], { eager: true })',

    'import.meta.glob("./looks.css.ts", { eager: true, import: <string>"card" })',
    'import.meta.glob("./looks.css.ts", { eager: true, import: "*", import: "card" })',
    'import.meta.glob("./looks.css.ts", { eager: true, eager: false })',
    'import.meta.glob("./looks.css.ts", { eager: !1 })',
    'import.meta.glob("./looks.css.ts", { eager: true, as: "raw" })',

    // Vite writes the paths and no import.
    "Object.keys(GLOB)",
    "Object.keys(GLOB).length",
    "Object.keys(<object>GLOB as object)",
    "(Object as any).keys!(GLOB!)",
  ].map(globbing),
  ["a file with a # in its name", from("./a#b.css.ts")],
  ["a package's module", from("acme/theme.css.js")],
  ["a path into a package", from("../node_modules/acme/theme.css.js")],
];

// It refuses each, and nothing written in the file tells the rule that a style module is named.
const unseen: ReadonlyArray<Case> = [
  ["an alias that may be a package", from("app/looks.css.ts")],
  ["an alias with no extension", from("@/looks.css")],
  ["no extension, from the root", from("/src/looks.css")],
  ["a module of a library", from("library/theme.css.js")],
];

// It passes each, where the rule cannot tell which files the root or an alias holds, or whether a
// package is one of the compiler's `libraries`.
const conservative: ReadonlyArray<Case> = [
  'import.meta.glob("/src/none.css.ts", { eager: true })',
  'import.meta.glob("@/none*.css.ts", { eager: true })',
  'import.meta.glob(["./l*", "!/src/looks.css.ts"], { eager: true })',
  'import.meta.glob(["./l*", "!@/looks.css.ts"], { eager: true })',
  'import.meta.glob("/src/plain*.ts", { eager: true })',
  'import.meta.glob(["/src/deep/er/*", "!/src/deep/er/*.css.ts"], { eager: true })',
  'import.meta.glob(["/src/deep/er/*", "!**/*.css.ts"], { eager: true })',
  'import.meta.glob(["./deep/er/*", "/src/plain.ts", "!./deep/er/*.css.ts"], { eager: true })',
  'import.meta.glob("../node_modules/acme/theme.css.js", { eager: true })',
  'import.meta.glob("acme/theme.css.js", { eager: true })',
].map(globbing);

// It cannot read the types in a .cts file. It passes the file where `verbatimModuleSyntax` is off,
// and otherwise refuses the style module as `SC105`.
const unscanned: ReadonlyArray<Case> = [
  ["read by types in .cts", typing("export type Card = typeof looks;"), "typed.cts"],
];

const style = `import * as Look from "@kutur-kit/strict-css/Look";
export const card = Look.make({ letterSpacing: "3px" });
export default card;
`;

// What the cases import.
const files = {
  "package.json": JSON.stringify({
    type: "module",
    imports: { "#looks.css.ts": "./src/looks.css.ts" },
  }),
  "src/looks.css.ts": style,
  "src/other.css.mts": style,
  "src/a#b.css.ts": style,
  "src/both.css.ts": style,
  "src/both.css": ".both { color: red; }\n",
  "src/plain.css": ".plain { color: red; }\n",
  "src/plain.ts": "export const plain = 1;\n",
  "src/[id].css.ts": style,
  "src/.dot.css.ts": style,
  "src/deep/er/inner.css.ts": style,
  "src/deep/er/view.ts": "export const view = 1;\n",
  "src/group/.secret.css.ts": style,
  "src/[group]/held.css.ts": style,
  "src/sharp/looks.css.ts": style,
  "src/sharp/looks.css.ts#copy.ts": "export const copy = 1;\n",
  "src/deep/node_modules/acme/theme.css.ts": style,
  "shared/looks.css.js": style,
  "node_modules/library/package.json": JSON.stringify({ name: "library", type: "module" }),
  "node_modules/library/theme.css.js": style,
  "node_modules/acme/package.json": JSON.stringify({ name: "acme", type: "module" }),
  "node_modules/acme/theme.css.js": "export const theme = 1;\n",
};

// Links the cases import, from the path of each to the file it points to.
const links = {
  "src/links/looks.ts": "../looks.css.ts",
  "src/links/plain.css.ts": "../plain.ts",
};

// The code of what the compiler refuses. A build that fails for another reason says nothing about the
// import.
const refusalOf = async (root: string, entry: string) => {
  try {
    await build({
      configFile: false,
      logLevel: "silent",
      root,
      plugins: [strictCss({ libraries: ["library"] })],
      resolve: {
        alias: Object.fromEntries(
          ["@/", "~/", "$lib/", "app/"].map((alias) => [alias, `${root}/src/`]),
        ),
      },
      build: { write: false, rolldownOptions: { input: entry } },
    });

    return undefined;
  } catch (error) {
    const [, namespace, unread] =
      error instanceof Error
        ? (/(SC103) BuildOnlyImport.* as a namespace|(SC105) NotScanned/.exec(error.message) ?? [])
        : [];

    const code = namespace ?? unread;

    if (code !== undefined) return code;

    throw new Error(`The build of ${entry} fails.`, { cause: error });
  }
};

const preset = fileURLToPath(new URL("../src/strict-css.ts", import.meta.url));

type Diagnostic = Readonly<{ code?: string; message: string; filename: string }>;

// The files that the rule reports: with the preset as it is, which takes the setting of
// @kutur-kit/tsconfig, or with the option off.
const reportedIn = (root: string, verbatimModuleSyntax: boolean) => {
  const config = path.join(root, "oxlint.config.ts");

  const rules = verbatimModuleSyntax
    ? "preset.rules"
    : '{ ...preset.rules, "kit/strict-css-namespace-import": ["error", { verbatimModuleSyntax: false }] }';

  writeFileSync(
    config,
    `import preset from ${JSON.stringify(preset)};\nexport default { ...preset, rules: ${rules} };\n`,
  );

  const { stdout, stderr } = spawnSync(
    "pnpm",
    ["exec", "oxlint", "--config", config, "--format", "json", path.join(root, "src")],
    { encoding: "utf8" },
  );

  assert.match(stdout, /^\{/, stderr);

  // SAFETY: Oxlint's JSON format writes an object with a `diagnostics` array of this shape.
  const { diagnostics } = JSON.parse(stdout) as { diagnostics: ReadonlyArray<Diagnostic> };

  // A file Oxlint does not parse, or on which a rule throws, is left without the rule's reports.
  assert.deepEqual(
    diagnostics.filter(
      ({ code, message }) => code === undefined || message.startsWith("Error running JS plugin"),
    ),
    [],
  );

  return new Set(
    diagnostics
      .filter(({ code }) => code === "kit(strict-css-namespace-import)")
      .map(({ filename }) => filename),
  );
};

const compiler = path.dirname(
  fileURLToPath(new URL("../package.json", import.meta.resolve("@kutur-kit/strict-css/vite"))),
);

for (const verbatimModuleSyntax of [true, false]) {
  await test(`the namespace rule reports what the compiler refuses, where verbatimModuleSyntax is ${verbatimModuleSyntax}`, async (context) => {
    const root = realpathSync(mkdtempSync(path.join(tmpdir(), "kit-namespace-import-")));
    context.after(() => rmSync(root, { recursive: true, force: true }));

    const write = (name: string, code: string) => {
      const file = path.join(root, name);

      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, code);

      return file;
    };

    for (const [name, code] of Object.entries(files)) write(name, code);

    mkdirSync(path.join(root, "src/links"));

    for (const [name, target] of Object.entries(links)) symlinkSync(target, path.join(root, name));

    write("tsconfig.json", JSON.stringify({ compilerOptions: { verbatimModuleSyntax } }));
    mkdirSync(path.join(root, "node_modules/@kutur-kit"), { recursive: true });
    symlinkSync(compiler, path.join(root, "node_modules/@kutur-kit/strict-css"));

    const ifKept = (code: string) => (verbatimModuleSyntax ? code : undefined);

    const table = [
      { cases: refused, expected: { compiler: "SC103", rule: true } },
      {
        cases: refusedIfKept,
        expected: { compiler: ifKept("SC103"), rule: verbatimModuleSyntax },
      },
      { cases: taken, expected: { compiler: undefined, rule: false } },
      { cases: unseen, expected: { compiler: "SC103", rule: false } },
      { cases: conservative, expected: { compiler: undefined, rule: true } },
      { cases: unscanned, expected: { compiler: ifKept("SC105"), rule: true } },
    ].flatMap(({ cases, expected }, group) =>
      cases.map(([name, code, file = "case.ts"], index) => ({
        name,
        entry: write(`src/${group}-${index}-${file}`, code),
        expected,
      })),
    );

    const reported = reportedIn(root, verbatimModuleSyntax);

    const found: Array<unknown> = [];

    for (const { name, entry } of table) {
      found.push({ name, compiler: await refusalOf(root, entry), rule: reported.has(entry) });
    }

    assert.deepEqual(
      found,
      table.map(({ name, expected }) => ({ name, ...expected })),
    );
  });
}
