// What CI runs of the browser suite: each part on a runner of its own, then the report's test on
// the joined report. Vitest lists the files that the scripts in package.json would run.
import { globSync, readFileSync } from "node:fs";
import { relative } from "node:path";
import { fileURLToPath } from "node:url";

import { Schema } from "effect";
import { expect, it } from "vitest";

import { parts } from "./parts.ts";
import { succeed } from "./run.ts";

const root = fileURLToPath(new URL("..", import.meta.url));

const { scripts } = Schema.decodeSync(
  Schema.fromJsonString(Schema.Struct({ scripts: Schema.Record(Schema.String, Schema.String) })),
)(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

const readFiles = Schema.decodeSync(
  Schema.fromJsonString(Schema.Array(Schema.Struct({ file: Schema.String }))),
);

// The files of each command of a script, in the package.
const filesOf = async (script: string) => {
  const commands = (scripts[script] ?? "").split(" && ");

  const lists = await Promise.all(
    commands.map(async (command) => {
      const [vitest, run, ...args] = command.split(" ");

      expect([vitest, run], script).toEqual(["vitest", "run"]);

      return readFiles(
        await succeed("node_modules/.bin/vitest", ["list", "--filesOnly", "--json", ...args], root),
      );
    }),
  );

  return lists.flat().map(({ file }) => relative(root, file));
};

// Five starts of Vitest, which take a CI runner more than the default five seconds while it also
// lints and tests the other packages.
it(
  "runs each file of the browser suite whole once, and in one part, or on the joined report",
  { timeout: 60_000 },
  async () => {
    // The files of the test directory itself are `pnpm test`'s.
    const files = globSync("test/*/**/*.test.ts", { cwd: root }).sort();

    const [suite = [], ...divided] = await Promise.all(
      ["test:browser", ...parts.map(({ name }) => `test:browser:${name}`)].map(filesOf),
    );

    expect(suite.sort()).toEqual(files);
    expect([...divided.flat(), "test/built/report.test.ts"].sort()).toEqual(files);
  },
);
