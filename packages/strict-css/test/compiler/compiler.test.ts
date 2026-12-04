// The compiler, run on a table of modules: what a compiled module holds, what is left out, what
// is refused, and that a pass leaves the realm as it found it.

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import * as Cond from "../../src/Cond.ts";
import * as Css from "../../src/Css.ts";
import {
  assemble,
  compile,
  diagnose,
  printed,
  sheetMap,
  type Compiled,
} from "../../src/internal/compiler.ts";
import { render } from "../../src/internal/emit.ts";
import { printed as line } from "../../src/internal/errors.ts";
import * as Look from "../../src/Look.ts";
import * as Part from "../../src/Part.ts";
import * as Sheet from "../../src/Sheet.ts";
import * as Token from "../../src/Token.ts";
import { fresh } from "../fresh.ts";
import { pointed } from "./app.ts";
import { table } from "./table.ts";

const hashed = { names: "hash" } as const;

// The one module of a pass.
const only = (compiled: Compiled) => {
  const [module] = compiled.modules;

  return module === undefined ? Effect.die("The pass compiled no module.") : Effect.succeed(module);
};

const card = () => {
  const ink = Token.vars("compilerInk", { fg: "#102030" });
  const size = Token.dynamic("compilerSize", "px", 0);

  return {
    ink,
    wash: Css.mix(ink.fg, 8, "transparent"),
    helper: (share: number) => Css.mix(ink.fg, share, "transparent"),
    look: Look.make({ color: ink.fg, inlineSize: size }),
    variants: { quiet: Look.make({ opacity: 0.5 }), loud: Look.make({ opacity: 1 }) },
    part: Part.allow(Part.plain, ["color"]),
    size,
    columns: 3,
    labels: ["a", null, true],
    default: Look.make({ display: "grid" }),
  };
};

describe("a compiled module", () => {
  it.effect("holds looks, parts, dynamic properties and data as literals, and nothing else", () =>
    Effect.gen(function* () {
      const compiled = yield* compile(["card"]);
      const { rename } = yield* assemble(compiled, hashed);
      const { code } = yield* printed(yield* only(compiled), { rename });
      const exported = card();

      expect(code).toBe(
        [
          `export const look = ${JSON.stringify(exported.look)};`,
          `export const variants = { quiet: ${JSON.stringify(exported.variants.quiet)}, loud: ${JSON.stringify(exported.variants.loud)} };`,
          `export const part = ${JSON.stringify(exported.part)};`,
          // The custom property the stylesheet registers, and the unit `Style.set` writes.
          `export const size = { "~set": "${/@property (--[\w-]+)/.exec(render(compiled.store))?.[1] ?? ""}|px" };`,
          "export const columns = 3;",
          'export const labels = ["a", null, true];',
          `export default ${JSON.stringify(exported.default)};`,
          "",
        ].join("\n"),
      );
      // The token, the value and the function exist while styles are built.
      expect(code).not.toMatch(/ink|wash|helper|import/);
    }).pipe(Effect.provide(table({ card }))),
  );

  it.effect("maps each export to the line that declares it", () =>
    Effect.gen(function* () {
      const compiled = yield* compile(["m"]);
      const { rename } = yield* assemble(compiled, hashed);
      const { code, map } = yield* printed(yield* only(compiled), { rename });

      expect(code).toBe("export const quiet = 1;\nexport default 2;\n");
      expect(pointed(map, 0, 0)).toEqual({ source: "m", line: 2 });
      expect(pointed(map, 1, 0)).toEqual({ source: "m", line: 3 });
    }).pipe(
      Effect.provide(
        table(
          { m: () => ({ quiet: 1, default: 2 }) },
          { m: "import x from 'y';\n\nexport const quiet = 1;\n  export default 2;\n" },
        ),
      ),
    ),
  );
});

describe("a pass", () => {
  it.effect("writes the stylesheet of its own modules and leaves the realm's as it was", () =>
    Effect.gen(function* () {
      fresh();
      Look.make({ cursor: "pointer" });

      const before = Sheet.css();
      const compiled = yield* compile(["card"]);
      const { css } = yield* assemble(compiled, hashed);

      expect(before).toContain("cursor:pointer");
      expect(Sheet.css()).toBe(before);
      expect(css).toContain("opacity:.5");
      expect(css).not.toContain("cursor:pointer");
    }).pipe(Effect.provide(table({ card }))),
  );

  it.effect("leaves the realm as it was when a module throws", () =>
    Effect.gen(function* () {
      fresh();

      const refusal = yield* Effect.flip(compile(["bad"]));

      expect(Sheet.css()).toBe("");
      expect(refusal._tag).toBe("ModuleThrew");
      expect(refusal.message).toMatch(
        /^bad threw when it ran at .*compiler\.test\.ts:\d+:\d+: ReferenceError: document is not defined\. A style module runs at build time, in Node: it reads no browser global and nothing a page computes\.$/,
      );
    }).pipe(
      Effect.provide(
        table({
          bad: () => {
            Look.make({ cursor: "pointer" });

            throw new ReferenceError("document is not defined");
          },
        }),
      ),
    ),
  );

  it.effect("gives one stylesheet and one set of short names whatever order modules ran in", () =>
    Effect.gen(function* () {
      const short = { names: "short", prefix: "", avoid: [], from: undefined } as const;
      const forward = yield* assemble(yield* compile(["card", "other"]), short);
      const backward = yield* assemble(yield* compile(["other", "card"]), short);

      expect(backward.css).toBe(forward.css);
      expect(backward.names).toEqual(forward.names);
    }).pipe(
      Effect.provide(
        table({
          card,
          other: () => ({
            look: Look.make({ opacity: [1, Cond.hover(0.5)], display: "grid" }),
          }),
        }),
      ),
    ),
  );
});

describe("a refusal", () => {
  it.effect("names the member of each kind in an export that mixes them", () =>
    Effect.gen(function* () {
      const refusal = yield* Effect.flip(compile(["mixed"]));

      expect(line(diagnose(refusal))).toBe(
        "mixed SC102 MixedExport: mixed: the export theme holds a look at theme.look, which a compiled module keeps, and a token or a value at theme.vars.fg, which exists while styles are built. Export them apart.",
      );
    }).pipe(
      Effect.provide(
        table({
          mixed: () => {
            const vars = Token.vars("compilerMixed", { fg: "#102030" });

            return { theme: { vars, look: Look.make({ color: vars.fg }) } };
          },
        }),
      ),
    ),
  );

  it.effect("is the style module's own, with the place it was thrown", () =>
    Effect.gen(function* () {
      const refusal = yield* Effect.flip(compile(["invalid"]));
      const diagnostic = diagnose(refusal);

      expect(diagnostic).toMatchObject({
        code: "SC001",
        tag: "InvalidValue",
        message: 'color: "#zz" is not taken. It takes a color, "inherit".',
      });
      expect(diagnostic.file).toMatch(/compiler\.test\.ts$/);
      expect(diagnostic.line).toBeGreaterThan(0);
    }).pipe(
      Effect.provide(
        table({
          // SAFETY: the value a type refuses, as a cast or JavaScript gives it.
          invalid: () => ({ look: Look.make({ color: "#zz" as "#000" }) }),
        }),
      ),
    ),
  );
});

describe("a stylesheet's source map", () => {
  it.effect("points each rule to the export that holds its class", () =>
    Effect.gen(function* () {
      const compiled = yield* compile(["a.css.ts"]);
      const assembled = yield* assemble(compiled, hashed);
      const map = sheetMap("s.css", assembled.css, compiled, assembled);
      const rule = assembled.css.indexOf("{opacity:.5}");
      const selector = assembled.css.lastIndexOf(".", rule);

      expect(rule).toBeGreaterThan(0);
      expect(pointed(map, 0, selector)).toEqual({ source: "a.css.ts", line: 1 });
    }).pipe(
      Effect.provide(
        table(
          {
            "a.css.ts": () => ({
              first: Look.make({ display: "grid" }),
              second: Look.make({ opacity: 0.5 }),
            }),
          },
          { "a.css.ts": "export const first = 1;\nexport const second = 2;\n" },
        ),
      ),
    ),
  );
});
