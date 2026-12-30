// Type-checking cost budgets for representative fixtures, counted as instantiations minus the
// package's own declaration floor (test/cost/floor.ts).
import { spawnSync } from "node:child_process";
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
    // Each checker thread re-instantiates shared declarations non-deterministically.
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

describe("what the types cost to check", { timeout: 60_000 }, () => {
  it("is counted from the package's own declarations up", () => {
    expect(floor.errors).toEqual([]);
    expect(floor.instantiations).toBeGreaterThan(0);
  });

  // Budgets hold ~25% headroom over measured counts to catch quadratic blow-ups without churn.
  it.each([
    { name: "looks", budget: 65_000 },
    { name: "recipe", budget: 135_000 },
    { name: "app", budget: 850_000 },
  ])("of $name is within $budget instantiations", ({ name, budget }) => {
    const counted = fixture(name);

    // A fixture that does not compile is cut short, and would be cheap.
    expect(counted.errors).toEqual([]);
    expect(counted.instantiations - floor.instantiations).toBeGreaterThan(0);
    expect(counted.instantiations - floor.instantiations).toBeLessThanOrEqual(budget);
  });
});
