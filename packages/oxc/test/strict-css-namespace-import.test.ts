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
  ["an eager glob of any extension", glob('"./looks.css.*"', "eager: true")],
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
  "shared/looks.css.js": style,
  "node_modules/library/package.json": JSON.stringify({ name: "library", type: "module" }),
  "node_modules/library/theme.css.js": style,
  "node_modules/acme/package.json": JSON.stringify({ name: "acme", type: "module" }),
  "node_modules/acme/theme.css.js": "export const theme = 1;\n",
};

// A build that fails for another reason says nothing about the import.
const isRefused = async (root: string, entry: string) => {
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

    return false;
  } catch (error) {
    if (error instanceof Error && /BuildOnlyImport.* as a namespace/.test(error.message)) {
      return true;
    }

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

    write("tsconfig.json", JSON.stringify({ compilerOptions: { verbatimModuleSyntax } }));
    mkdirSync(path.join(root, "node_modules/@kutur-kit"), { recursive: true });
    symlinkSync(compiler, path.join(root, "node_modules/@kutur-kit/strict-css"));

    const table = [
      { cases: refused, expected: { compiler: true, rule: true } },
      {
        cases: refusedIfKept,
        expected: { compiler: verbatimModuleSyntax, rule: verbatimModuleSyntax },
      },
      { cases: taken, expected: { compiler: false, rule: false } },
      { cases: unseen, expected: { compiler: true, rule: false } },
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
      found.push({ name, compiler: await isRefused(root, entry), rule: reported.has(entry) });
    }

    assert.deepEqual(
      found,
      table.map(({ name, expected }) => ({ name, ...expected })),
    );
  });
}
