import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const source = fileURLToPath(new URL("../src/i18n.ts", import.meta.url));

type Case = Readonly<{
  name: string;
  code: string;
  // The line of each report.
  lines: ReadonlyArray<number>;
}>;

type Diagnostic = Readonly<{
  code: string;
  message: string;
  filename: string;
  labels: ReadonlyArray<Readonly<{ span: Readonly<{ line: number }> }>>;
}>;

const service = `import { Catalog } from "@kutur-kit/i18n";
class AppI18n extends Catalog.Service<AppI18n>()("app", { locales: ["en"], default: "en" }) {}
`;

const rawIntl: ReadonlyArray<Case> = [
  {
    name: "formatters of the global Intl",
    code: `export const a = new Intl.NumberFormat("pl");
export const b = Intl.NumberFormat("pl");
export const c = globalThis.Intl.DateTimeFormat("pl");
export const d = new globalThis.Intl.DateTimeFormat("pl");
export const e = new Intl.PluralRules("pl");
export const f = new Intl.RelativeTimeFormat("pl");
export const g = new Intl.ListFormat("pl");
export const h = new Intl.DisplayNames("pl", { type: "region" });
export const i = new Intl.Collator("pl");
export const j = new globalThis["Intl"]["NumberFormat"]("pl");
`,
    lines: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  },
  {
    name: "a shadowed Intl or globalThis",
    code: `export function parameter(Intl) { return new Intl.NumberFormat(); }
export function declared(custom) { const Intl = custom; return Intl.NumberFormat(); }
export const root = (globalThis) => new globalThis.Intl.NumberFormat();
export const outside = new Intl.NumberFormat();
`,
    // The global in the same file is still reported.
    lines: [4],
  },
  {
    name: "an imported Intl",
    code: `import { Intl } from "./intl.ts";
export const format = new Intl.NumberFormat("pl");
`,
    lines: [],
  },
  {
    name: "locale methods",
    code: `export const a = (d) => d.toLocaleDateString();
export const b = (d, locale) => d.toLocaleTimeString(locale);
export const c = (n) => n.toLocaleString();
export const d = (n) => n.toLocaleString("pl");
export const e = (n) => n.toLocaleString(["pl", "en"], { style: "percent" });
export const f = (d) => d?.toLocaleDateString("pl");
export const g = (n) => n.toLocaleString(\`pl\`);
export const h = (n) => n.toLocaleString(undefined, { style: "currency", currency: "USD" });
export const i = (n) => n.toLocaleString("en" as const);
export const j = (d) => (d.toLocaleDateString as any)("pl");
`,
    lines: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  },
  {
    name: "window, self and aliased Intl constructors",
    code: `export const a = new window.Intl.NumberFormat("pl");
export const b = new self.Intl.DateTimeFormat("pl");
const { NumberFormat } = Intl;
export const c = new NumberFormat("pl");
const NF = Intl.NumberFormat;
export const d = new NF("pl");
const I = Intl;
export const e = new I.PluralRules("pl");
export function shadowed(window, self, Intl) {
  const { NumberFormat: Local } = Intl;
  return [new window.Intl.NumberFormat(), new self.Intl.DateTimeFormat(), new Local()];
}
`,
    lines: [1, 2, 4, 6, 8],
  },
  {
    name: "other members and an ambiguous toLocaleString",
    code: `export const a = (foo) => foo.format();
export const b = (n, locale) => n.toLocaleString(locale);
export const c = (n, locale) => n.toLocaleString([locale, "en"]);
export const d = (n, args) => n.toLocaleString(...args);
export const e = (money) => money.toLocaleString({ compact: true });
export const f = (money) => money.toLocaleString(2);
export const g = (n) => n.toLocaleString;
export const h = Intl.getCanonicalLocales("pl");
export const i = Intl.NumberFormat.supportedLocalesOf("pl");
export type Options = Intl.NumberFormatOptions;
export const j = (other) => new other.Intl.NumberFormat();
export const k = (custom) => custom.toLocaleString([]);
`,
    lines: [],
  },
];

const dynamicCatalog: ReadonlyArray<Case> = [
  {
    name: "constructors by each import",
    code: `import * as I18n from "@kutur-kit/i18n";
import { Catalog, Catalog as Aliased } from "@kutur-kit/i18n";
import * as Module from "@kutur-kit/i18n/Catalog";
import { Service, Service as MakeService } from "@kutur-kit/i18n/Catalog";
class A extends Catalog.Service()("a", { locales: ["en"], default: "en" }) {}
class B extends Aliased.Service()("b", { locales: ["en"], default: "en" }) {}
class C extends I18n.Catalog.Service()("c", { locales: ["en"], default: "en" }) {}
class D extends Module.Service()("d", { locales: ["en"], default: "en" }) {}
class E extends Service()("e", { locales: ["en"], default: "en" }) {}
class F extends MakeService()("f", { locales: ["en"], default: "en" }) {}
export const a = A.catalog("x", { ...base });
export const b = B.catalog("x", { ...base });
export const c = C.catalog("x", { ...base });
export const d = D.catalog("x", { ...base });
export const e = E.catalog("x", { ...base });
export const f = F.message({}, { [locale]: "hi" });
export const g = A.message({ params: {} }, { [locale]: "hi" });
`,
    lines: [11, 12, 13, 14, 15, 16, 17],
  },
  {
    name: "constructors under a local name",
    code: `${service}const cat = AppI18n.catalog;
const again = cat;
const { message: make, ...rest } = AppI18n;
export const a = cat("x", { ...base });
export const b = again("x", { ...base });
export const c = make({}, { ...base });
`,
    lines: [6, 7, 8],
  },
  {
    name: "each constructor of a service",
    code: `${service}export const a = AppI18n.catalog("x", { ...base });
export const b = AppI18n.message({}, { [locale]: "hi" });
export const c = AppI18n.defineCatalog("x", { ...base });
export const d = AppI18n.localeTranslations(c, "pl", { ...base });
export const e = AppI18n.assembleCatalog(c, { [locale]: d });
export const f = AppI18n.localizedModule({ ...loaders });
const Constant = Catalog.Service()("app", {});
export const g = Constant.catalog("x", { ...base });
const Expression = class extends Catalog.Service()("app", {}) {};
export const h = Expression.catalog("x", { ...base });
export const i = AppI18n["catalog"]("x", { ...base });
const makeSvc = Catalog.Service();
class Split extends makeSvc("split", {}) {}
export const j = Split.catalog("x", { ...base });
export const k = AppI18n.message({ params: { n: 1 } }, {
  en: ({ m, p }) => m.match([p.n], [...cases, [["*"], "x"]]),
});
`,
    lines: [3, 4, 5, 6, 7, 8, 10, 12, 13, 16, 18],
  },
  {
    name: "objects at any depth and inside a builder",
    code: `${service}export const nested = AppI18n.catalog("x", {
  greeting: { params: { ...shared }, message: "Hi" },
  items: AppI18n.message({ params: {} }, {
    en: ({ m, count }) => m.plural(count, { ...base }),
    pl: (b) => {
      return b.m.plural(b.count, { [category]: "x", other: b.m.select(b.kind, { ...base }) });
    },
  }),
  cast: { [key]: "x" } as const,
});
`,
    lines: [4, 6, 8, 8, 11],
  },
  {
    name: "literal keys and written entries",
    code: `${service}export const a = Catalog.catalog("x", { title: "Title", "other key": "Other" });
export const b = AppI18n.message({ params: { count } }, {
  en: ({ m, count }) => m.plural(count, { ["=0"]: "none", [0]: "none", [\`other\`]: "many" }),
});
export const c = { ...a, [key]: b };
`,
    lines: [],
  },
  {
    name: "what other functions are given",
    code: `${service}export const a = other.message({ ...base });
export const b = other.catalog({ [k]: v });
export const c = catalog("x", { ...base });
export const d = AppI18n.text(message, { ...params });
export const e = AppI18n.catalog("x", { title: helper({ ...base }) });
export const f = AppI18n.catalog("x", { title: helper((m) => m.plural({ ...base })) });
export const g = AppI18n.message({}, { en: ({ m }) => m.text(format({ ...base })) });
export const h = AppI18n.localizedModule({ en: (load) => load.all({ ...base }) });
`,
    lines: [],
  },
  {
    name: "shadowed and reassigned names",
    code: `${service}export const a = (AppI18n) => AppI18n.catalog("x", { ...base });
let make = AppI18n.catalog;
make = other;
export const b = make("x", { ...base });
const first = second;
const second = first;
export const c = first.catalog("x", { ...base });
export const d = AppI18n.catalog("x", { ...base });
`,
    lines: [10],
  },
  {
    name: "a module of another package",
    code: `import { Catalog } from "@acme/i18n";
import { catalog } from "./catalog.ts";
export const a = Catalog.catalog("x", { ...base });
export const b = catalog("x", { [key]: "x" });
`,
    lines: [],
  },
];

const groups = [
  { rule: "kit(i18n-no-raw-intl)", cases: rawIntl },
  { rule: "kit(i18n-no-dynamic-catalog-spread)", cases: dynamicCatalog },
];

await test("the i18n preset", async (context) => {
  // Oxlint names a file by its real path.
  const directory = realpathSync(mkdtempSync(join(tmpdir(), "kit-i18n-")));
  context.after(() => rmSync(directory, { recursive: true, force: true }));

  const config = join(directory, "oxlint.config.ts");

  writeFileSync(config, `export { default } from ${JSON.stringify(source)};\n`);

  const files = groups.flatMap(({ rule, cases }, group) =>
    cases.map((entry, index) => ({
      ...entry,
      rule,
      file: join(directory, `case-${group}-${index}.ts`),
    })),
  );

  for (const { file, code } of files) writeFileSync(file, code);

  const result = spawnSync(
    "pnpm",
    [
      "exec",
      "effect-tsgo",
      "--tsrs-lint",
      "oxlint",
      "--config",
      config,
      "--format",
      "json",
      directory,
    ],
    { encoding: "utf8" },
  );

  assert.equal(result.status, 1, result.stdout + result.stderr);

  // SAFETY: Oxlint's JSON format writes an object with a `diagnostics` array of this shape.
  const { diagnostics } = JSON.parse(result.stdout) as { diagnostics: ReadonlyArray<Diagnostic> };

  // A rule that throws or a file that does not parse reports none of the rule's problems, which a
  // case that expects none would pass.
  assert.deepEqual(
    diagnostics.filter(
      ({ code, message }) => code === undefined || message.startsWith("Error running JS plugin"),
    ),
    [],
  );

  for (const { rule, name, file, lines } of files) {
    await context.test(`${rule}: ${name}`, () => {
      // A case reads both rules, so neither reports in the other's files.
      const found = diagnostics
        .filter(({ filename, code }) => filename === file && code.startsWith("kit("))
        .map(({ code, labels }) => `${code}:${labels[0]?.span.line}`);

      assert.deepEqual(found.sort(), lines.map((line) => `${rule}:${line}`).sort());
    });
  }

  await context.test("checks imported services listed in rule options", () => {
    const importedDir = realpathSync(mkdtempSync(join(tmpdir(), "kit-i18n-services-")));

    try {
      const cfg = join(importedDir, "oxlint.config.ts");
      const target = join(importedDir, "cart.ts");
      writeFileSync(
        cfg,
        [
          `import i18n from ${JSON.stringify(source)};`,
          `export default { ...i18n, rules: { ...i18n.rules, "kit/i18n-no-dynamic-catalog-spread": ["error", { services: ["AppI18n"] }] } };`,
          "",
        ].join("\n"),
      );
      writeFileSync(
        target,
        [
          `import { AppI18n } from "./app-i18n.ts";`,
          `export const a = AppI18n.catalog("cart", { ...base, [locale]: "x" });`,
          `export const b = AppI18n.message({}, { en: "Hi" });`,
          "",
        ].join("\n"),
      );

      const res = spawnSync(
        "pnpm",
        [
          "exec",
          "effect-tsgo",
          "--tsrs-lint",
          "oxlint",
          "--config",
          cfg,
          "--format",
          "json",
          importedDir,
        ],
        { encoding: "utf8" },
      );

      assert.equal(res.status, 1, res.stdout + res.stderr);
      // SAFETY: Oxlint's JSON format writes a diagnostics array.
      const parsed = JSON.parse(res.stdout) as { diagnostics: ReadonlyArray<Diagnostic> };

      const hits = parsed.diagnostics
        .filter(
          ({ filename, code }) =>
            filename === target && code === "kit(i18n-no-dynamic-catalog-spread)",
        )
        .map(({ labels }) => labels[0]?.span.line)
        .sort((a, b) => (a ?? 0) - (b ?? 0));

      assert.deepEqual(hits, [2, 2]);
    } finally {
      rmSync(importedDir, { recursive: true, force: true });
    }
  });

  await context.test("a report names the value and its replacement", () => {
    const messageAt = (name: string, line: number) => {
      const file = files.find((entry) => entry.name === name)?.file;

      return diagnostics.find(
        ({ filename, labels }) => filename === file && labels[0]?.span.line === line,
      )?.message;
    };

    assert.match(
      messageAt("formatters of the global Intl", 3) ?? "",
      /`Intl\.DateTimeFormat`.*`Translator\.format\.date`.*`Param\.date`/,
    );
    assert.match(messageAt("constructors by each import", 11) ?? "", /`base`/);
    assert.match(messageAt("constructors by each import", 16) ?? "", /`\[locale\]`/);
  });
});
