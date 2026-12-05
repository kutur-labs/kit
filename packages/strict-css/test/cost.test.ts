// What the types cost to check. The checker counts the types it instantiates, and for one file
// with one checker the count is the same on every run and every machine, where a time is the
// machine's as much as the code's. Each fixture of test/cost is counted, less what the
// package's own declarations cost (test/cost/floor.ts), and held to a budget about 15% above
// what was measured: a check that became quadratic, or a signature whose argument is checked
// once for each time it is inferred, passes every other test and fails here.
//
// Measured, with what the same fixture cost before the types were made cheaper:
// - looks.ts: 122,242 (10,179,529)
// - recipe.ts: 204,126 (2,858,958)
// - test/app: 701,486 (9,535,163)
//
// The budgets are what they were when the three measured 116,248, 194,718 and 631,913. What was
// added since is paid for inside them: the element a part is given is typed as sealed, a name
// is held to its spelling, and a condition to what it implies.
import { spawnSync } from "node:child_process";
import path from "node:path";

import { describe, expect, it } from "vitest";

interface Counted {
  readonly instantiations: number;
  readonly errors: ReadonlyArray<string>;
}

const count = (fixture: string): Counted => {
  const run = spawnSync(
    "pnpm",
    [
      "exec",
      "tsrs",
      "--noEmit",
      "--extendedDiagnostics",
      // Each checker of several instantiates the declarations it meets again, and which file
      // goes to which is not fixed.
      "--singleThreaded",
      "-p",
      path.join(import.meta.dirname, "cost", `tsconfig.${fixture}.json`),
    ],
    { cwd: path.join(import.meta.dirname, ".."), encoding: "utf8" },
  );

  const output = `${run.stdout}${run.stderr}`;

  return {
    instantiations: Number(/^Instantiations:\s+(\d+)$/m.exec(output)?.[1]),
    errors: output.split("\n").filter((line) => line.includes("error TS")),
  };
};

const floor = count("floor");

describe("what the types cost to check", () => {
  it("is counted from the package's own declarations up", () => {
    expect(floor.errors).toEqual([]);
    expect(floor.instantiations).toBeGreaterThan(0);
  });

  it.each([
    { fixture: "looks", budget: 135_000 },
    { fixture: "recipe", budget: 225_000 },
    { fixture: "app", budget: 730_000 },
  ])("of $fixture is within $budget instantiations", ({ fixture, budget }) => {
    const counted = count(fixture);

    // A fixture that does not compile is cut short, and would be cheap.
    expect(counted.errors).toEqual([]);
    expect(counted.instantiations - floor.instantiations).toBeGreaterThan(0);
    expect(counted.instantiations - floor.instantiations).toBeLessThanOrEqual(budget);
  });
});
