// What the `style` option's types, and the components drawn with them, lean on in StyleX's
// compiler, held on fixtures so that a StyleX release that changes one of them fails here and
// not in an app. It uses the Babel and the plugin
// that @stylexjs/unplugin runs, so it adds no dependency.
import type { Lowest } from "../src/mechanism/style.ts";

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

import { describe, expect, it } from "vitest";

/** A rule the plugin collects: its class, its CSS and its priority in the stylesheet. */
type Rule = readonly [name: string, css: Readonly<{ ltr: string }>, priority: number];

/** The options of StyleX's plugin these fixtures compile with. */
type StylexOptions = Readonly<{
  dev: false;
  runtimeInjection: false;
  unstable_moduleResolution: Readonly<{ type: "commonJS"; rootDir: string }>;
}>;

type Options = Readonly<{
  filename: string;
  babelrc: false;
  configFile: false;
  parserOpts: Readonly<{ plugins: ReadonlyArray<string> }>;
  plugins: ReadonlyArray<readonly [string, StylexOptions]>;
}>;

const require = createRequire(import.meta.resolve("@stylexjs/unplugin"));

// SAFETY: require returns any; @babel/core 7 exports transformSync with this signature, and
// StyleX's plugin adds the rules it collects to the metadata.
const babel = require("@babel/core") as Readonly<{
  transformSync: (
    code: string,
    options: Options,
  ) => Readonly<{ code: string; metadata: Readonly<{ stylex?: ReadonlyArray<Rule> }> }> | null;
}>;

const plugin = require.resolve("@stylexjs/babel-plugin");

// As @stylexjs/unplugin compiles a production build. The file name ends in `.stylex.ts` so that
// a fixture may define variables.
const compile = (source: string) => {
  const result = babel.transformSync(`import * as stylex from "@stylexjs/stylex";\n${source}`, {
    filename: "/fixture/styles.stylex.ts",
    babelrc: false,
    configFile: false,
    parserOpts: { plugins: ["typescript"] },
    plugins: [
      [
        plugin,
        {
          dev: false,
          runtimeInjection: false,
          unstable_moduleResolution: { type: "commonJS", rootDir: "/fixture" },
        },
      ],
    ],
  });

  if (result === null) throw new Error("Babel returned no result for the fixture.");

  return { code: result.code, rules: result.metadata.stylex ?? [] };
};

// The value a compiled `export const name = …;` holds, as source.
const exported = (code: string, name: string) => {
  const found = new RegExp(`export const ${name} = ([^;]+);`).exec(code);

  if (found?.[1] === undefined) throw new Error(`The compiled fixture exports no ${name}.`);

  return found[1].replaceAll(/\s+/g, " ");
};

// Exactly the properties `Lowest` names: a missing or an extra key fails the typecheck.
const lowest: Record<keyof Lowest, null> = {
  padding: null,
  margin: null,
  inset: null,
  border: null,
  borderBlock: null,
  borderInline: null,
  font: null,
  background: null,
  animation: null,
  grid: null,
  gridTemplate: null,
  gridArea: null,
  scrollMargin: null,
  scrollPadding: null,
};

const camelCase = (property: string) =>
  property.replaceAll(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());

describe("StyleX, as this package relies on it", () => {
  it("compiles a stylex.attrs call over local styles to a constant", () => {
    const { code } = compile(`
      const s = stylex.create({ row: { display: "flex" } });
      export const row = stylex.attrs(s.row);
    `);

    expect(exported(code, "row")).toMatch(/^\{ class: "[\w ]+" \}$/);
  });

  it("replaces a property together with its conditions, so a state look drops a hover", () => {
    const { code } = compile(`
      const s = stylex.create({
        resting: { backgroundColor: { default: "white", ":hover": "gray" }, color: "black" },
        held: { backgroundColor: "silver" },
      });
      export const held = stylex.attrs(s.held);
      export const both = stylex.attrs(s.resting, s.held);
      export const resting = stylex.attrs(s.resting);
    `);

    const classes = (name: string) => /"([\w ]+)"/.exec(exported(code, name))?.[1]?.split(" ");

    // The resting look alone has a class for the fill, one for its hover and one for the text.
    expect(classes("resting")).toHaveLength(3);
    // With the held look after it, the fill is the held look's alone: the hover's class is gone.
    expect(classes("both")).toHaveLength(2);
    expect(classes("both")).toEqual(expect.arrayContaining(classes("held") ?? []));
  });

  it("ranks :focus-visible below :hover, so the focus ring sets outline properties alone", () => {
    const { rules } = compile(`
      export const s = stylex.create({
        ring: { outlineStyle: { default: "none", ":hover": "dashed", ":focus-visible": "solid" } },
      });
    `);

    const priorityOf = (selector: string) =>
      rules.find(([, { ltr }]) => ltr.includes(selector))?.[2] ?? Number.NaN;

    expect(priorityOf(":focus-visible")).toBeLessThan(priorityOf(":hover"));
  });

  it("ranks a property by how much it sets: four ranks from padding to paddingRight", () => {
    const { rules } = compile(`
      export const s = stylex.create({
        box: { padding: 0, paddingInline: 0, paddingInlineEnd: 0, paddingRight: 0 },
      });
    `);

    const priorityOf = (property: string) =>
      rules.find(([, { ltr }]) => ltr.includes(`{${property}:`))?.[2];

    expect(
      ["padding", "padding-inline", "padding-inline-end", "padding-right"].map(priorityOf),
    ).toEqual([1000, 2000, 3000, 4000]);
  });

  it("puts in its lowest rank exactly the properties the style option excludes", () => {
    const source = readFileSync(plugin, "utf8");

    const ranked = Array.from(
      source.matchAll(/shorthandsOfShorthands\.add\('([a-z-]+)'\)/g),
      ([, property = ""]) => camelCase(property),
    );

    // `all` is in the rank too, and StyleX's types take it from no style.
    expect(ranked.filter((property) => property !== "all").sort()).toEqual(
      Object.keys(lowest).sort(),
    );

    // The list is the one the compiler ranks by, not a leftover in its source. It compiles nine
    // of them to a rule of the lowest rank, and the other five to no rule at all: `border`,
    // `borderBlock`, `borderInline`, `background` and `animation` vanish without a word, which
    // is one more reason a style may not pass them.
    const { rules } = compile(`
      export const s = stylex.create({ box: { ${Object.keys(lowest)
        .map((property) => `${property}: "inherit"`)
        .join(", ")} } });
    `);

    const compiled = rules.map(([, { ltr }, priority]) => ({
      property: camelCase(/\{([a-z-]+):/.exec(ltr)?.[1] ?? ""),
      priority,
    }));

    expect(compiled.every(({ priority }) => priority === 1000)).toBe(true);
    expect(
      Object.keys(lowest).filter(
        (property) => !compiled.some((rule) => rule.property === property),
      ),
    ).toEqual(["border", "borderBlock", "borderInline", "background", "animation"]);
  });

  it("gives a theme its group's class too, so it re-declares the whole group where applied", () => {
    const { code, rules } = compile(`
      export const corners = stylex.defineVars({ radius: "8px", gap: "4px" });
      export const round = stylex.createTheme(corners, { radius: "16px" });
    `);

    const group = /__varGroupHash__: "(\w+)"/.exec(exported(code, "corners"))?.[1] ?? "";
    const [theme = "", defaults] = /"(\w+) (\w+)"/.exec(exported(code, "round"))?.slice(1) ?? [];

    expect(group).not.toBe("");
    expect(defaults).toBe(group);
    // The group's rule declares both variables for the class, and the theme's the one it changes.
    expect(rules.find(([name]) => name === group)?.[1].ltr).toMatch(
      new RegExp(`\\.${group}\\{--\\w+:8px;--\\w+:4px;\\}`),
    );
    expect(rules.find(([name]) => name === theme)?.[1].ltr).toMatch(/\{--\w+:16px;\}/);
  });
});
