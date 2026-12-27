// What CI runs of the browser suite: the components' tests in two parts, each with the dev-server
// tests or the packed test on a runner of its own. The parts divide the suite by the projects that
// run each file, a variation of Chromium or another engine, so a file is in both parts. Vitest
// lists what the scripts in package.json would run, without a browser.
import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";

import { Schema } from "effect";
import { expect, it } from "vitest";

const root = path.join(import.meta.dirname, "..");

const { scripts } = Schema.decodeSync(
  Schema.fromJsonString(Schema.Struct({ scripts: Schema.Record(Schema.String, Schema.String) })),
)(readFileSync(path.join(root, "package.json"), "utf8"));

const readListed = Schema.decodeSync(
  Schema.fromJsonString(
    // A run of no projects names none.
    Schema.Array(
      Schema.Struct({ file: Schema.String, projectName: Schema.optional(Schema.String) }),
    ),
  ),
);

// Each file that a script runs, after the project that runs it, in each command of the script and
// of the scripts it runs with `pnpm run`.
const runsOf = async (script: string): Promise<ReadonlyArray<string>> => {
  const commands = (scripts[script] ?? "").split(" && ");

  expect(commands, script).not.toEqual([""]);

  const lists = await Promise.all(
    commands.map(async (command) => {
      const [program, run, ...args] = command.split(" ");

      if (program === "pnpm" && run === "run" && args.length === 1) return runsOf(args[0] ?? "");

      expect([program, run], script).toEqual(["vitest", "run"]);

      const { stdout } = await promisify(execFile)(
        "node_modules/.bin/vitest",
        ["list", "--filesOnly", "--json", ...args],
        { cwd: root, maxBuffer: 16 * 1024 * 1024 },
      );

      return readListed(stdout).map(
        ({ projectName = "", file }) => `${projectName} ${path.relative(root, file)}`,
      );
    }),
  );

  return lists.flat();
};

const parts = Object.keys(scripts).filter((script) => /^test:browser:part-\d+$/.test(script));

// Five starts of Vitest, which take a CI runner more than the default five seconds while it also
// lints and tests the other packages.
it(
  "runs each file of the browser suite in each of its projects once, in one part",
  { timeout: 60_000 },
  async () => {
    const [suite = [], dev = [], ...divided] = await Promise.all(
      ["test:browser", "test:browser:dev", ...parts].map(runsOf),
    );

    expect(parts).toEqual(["test:browser:part-1", "test:browser:part-2"]);
    expect(new Set(suite).size).toBe(suite.length);
    expect(dev.length).toBeGreaterThan(0);

    for (const part of divided) expect(part.length).toBeGreaterThan(0);

    expect([...dev, ...divided.flat()].sort()).toEqual([...suite].sort());
  },
);
