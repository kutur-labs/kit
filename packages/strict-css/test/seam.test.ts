// The types and the run agree. Each case of test/seam/cases.ts says whether it is refused, and
// is held to that twice: the compiler must refuse its statement where it says so and nowhere
// else, and running it must throw where it says so and nowhere else. A case of literals the run
// refuses and the types let through, or the other way round, fails one of the two. A computed
// number is the one exception, and cases.ts says why.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { fresh } from "./fresh.ts";
import { thrown } from "./thrown.ts";

const here = path.join(import.meta.dirname, "seam");

const run = spawnSync(
  "pnpm",
  ["exec", "tsrs", "--noEmit", "--pretty", "false", "-p", path.join(here, "tsconfig.json")],
  { cwd: path.join(import.meta.dirname, ".."), encoding: "utf8" },
);

const source = readFileSync(path.join(here, "cases.ts"), "utf8").split("\n");

// Imported by its path, so the main project does not compile it: its refusals are the point.
const loaded: unknown = await import(path.join(here, "cases.ts"));

// A case as cases.ts declares it, which this file does not import as a type: the main project
// would then compile it.
type Case = readonly [refused: boolean | "types" | "run", run: () => object | number];

// SAFETY: the file exports its cases as that record, held to it by `satisfies`.
const { cases } = loaded as { readonly cases: Readonly<Record<string, Case>> };

// The case a line is of: the nearest name above it, as `  "name": [` or `  'name': [`.
const caseAt = (line: number): string | undefined => {
  for (let index = line - 1; index >= 0; index -= 1) {
    // The formatter quotes a name that holds `"` with `'`.
    const named = /^ {2}(["'])((?:(?!\1)[^\\]|\\.)+)\1: \[/.exec(source[index] ?? "");

    // A name is a string literal whose escapes are `\"` and `\\`.
    if (named !== null) return (named[2] ?? "").replaceAll(/\\(.)/g, "$1");

    if (source[index]?.startsWith("export const cases")) return undefined;
  }

  return undefined;
};

const typed = new Set<string>();

const outside: Array<string> = [];

for (const line of `${run.stdout}${run.stderr}`.split("\n")) {
  const at = /cases\.ts\((\d+),\d+\): error (TS\d+: .*)$/.exec(line);

  if (at === null) continue;

  const name = caseAt(Number(at[1]));

  if (name === undefined) outside.push(line);
  else typed.add(name);
}

const table = Object.entries(cases).map(([name, [refused, made]]) => ({ name, refused, made }));

describe("the types and the run", () => {
  it("compile the file of cases with no error outside a case", () => {
    expect(table.length).toBeGreaterThan(0);
    expect(outside).toEqual([]);
  });

  it.each(table)("$name: refused $refused, by the types", ({ name, refused }) => {
    expect(typed.has(name)).toBe(refused === true || refused === "types");
  });

  it.each(table)("$name: refused $refused, when it runs", ({ refused, made }) => {
    fresh();

    expect(thrown(made) !== "nothing").toBe(refused === true || refused === "run");
  });

  // Of literals the two agree: a case refused by one alone is of a value computed in the case.
  it.each(table.filter(({ refused }) => refused === "types" || refused === "run"))(
    "$name: is refused by one alone for a computed value",
    ({ made }) => {
      expect(String(made)).toMatch(/computed\(|oneOf\(/);
    },
  );
});
