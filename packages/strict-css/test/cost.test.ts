// What the types cost to check. The checker counts the types it instantiates, and for one file
// with one checker the count is the same on every run and every machine, where a time is the
// machine's as much as the code's. Each fixture of test/cost is counted, less what the
// package's own declarations cost (test/cost/floor.ts), and held to a budget about 15% above
// what was measured: a check that became quadratic, or a signature whose argument is checked
// once for each time it is inferred, passes every other test and fails here.
//
// Measured, with what the same fixture cost at the stage before and before the types were made
// cheaper at all:
// - looks.ts: 112,574 (114,151; 10,179,529), of which 28,000 are three piped calls
// - recipe.ts: 166,136 (166,317; 2,858,958)
// - test/app: 677,812 (673,067; 9,535,163)
//
// Of test/app, 162,000 are effect/ui's own: the first call of one component by another infers
// `Msg` through `Html.H<Msg>`, once a program.
//
// The package itself is held too: its sources and tests as `typecheck` compiles them
// (2,478,393), and the bytes of the declarations a build emits (238,587), which a
// consumer's checker reads whole.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

interface Counted {
  readonly instantiations: number;
  readonly errors: ReadonlyArray<string>;
}

const root = path.join(import.meta.dirname, "..");

const tsrs = (...args: ReadonlyArray<string>): string => {
  const run = spawnSync("pnpm", ["exec", "tsrs", ...args], { cwd: root, encoding: "utf8" });

  return `${run.stdout}${run.stderr}`;
};

const count = (project: string): Counted => {
  const output = tsrs(
    "--noEmit",
    "--extendedDiagnostics",
    // Each checker of several instantiates the declarations it meets again, and which file
    // goes to which is not fixed.
    "--singleThreaded",
    "-p",
    project,
  );

  return {
    instantiations: Number(/^Instantiations:\s+(\d+)$/m.exec(output)?.[1]),
    errors: output.split("\n").filter((line) => line.includes("error TS")),
  };
};

const fixture = (name: string): Counted =>
  count(path.join(import.meta.dirname, "cost", `tsconfig.${name}.json`));

const floor = fixture("floor");

describe("what the types cost to check", () => {
  it("is counted from the package's own declarations up", () => {
    expect(floor.errors).toEqual([]);
    expect(floor.instantiations).toBeGreaterThan(0);
  });

  it.each([
    { name: "looks", budget: 131_000 },
    { name: "recipe", budget: 191_000 },
    { name: "app", budget: 774_000 },
  ])("of $name is within $budget instantiations", ({ name, budget }) => {
    const counted = fixture(name);

    // A fixture that does not compile is cut short, and would be cheap.
    expect(counted.errors).toEqual([]);
    expect(counted.instantiations - floor.instantiations).toBeGreaterThan(0);
    expect(counted.instantiations - floor.instantiations).toBeLessThanOrEqual(budget);
  });

  // Every test of the package is in the count, so a test that is dear to check is found here:
  // one line that gave a piped combinator to another function cost more than all the rest.
  it("of the package's sources and tests is within 2,725,000 instantiations", () => {
    const counted = count("tsconfig.json");

    expect(counted.errors).toEqual([]);
    expect(counted.instantiations).toBeGreaterThan(floor.instantiations);
    expect(counted.instantiations).toBeLessThanOrEqual(2_725_000);
  });
});

describe("what the package declares", () => {
  // A type an alias no module exports, or a check written out in a signature, is printed in
  // full in every declaration that uses it.
  it("is within 268,000 bytes of declarations", () => {
    const out = mkdtempSync(path.join(tmpdir(), "strict-css-declared-"));

    try {
      const output = tsrs(
        "-p",
        "tsconfig.build.json",
        "--emitDeclarationOnly",
        "--declarationMap",
        "false",
        "--outDir",
        out,
      );

      const bytes = readdirSync(out, { recursive: true, encoding: "utf8" })
        .filter((file) => file.endsWith(".d.ts"))
        .reduce((sum, file) => sum + statSync(path.join(out, file)).size, 0);

      expect(output.split("\n").filter((line) => line.includes("error TS"))).toEqual([]);
      expect(bytes).toBeGreaterThan(0);
      expect(bytes).toBeLessThanOrEqual(268_000);
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  });
});
