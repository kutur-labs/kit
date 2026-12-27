// The legs of ci.yml's `browser` job: what each runs of its package's scripts. Turbo passes over a
// task that the package has no script for, so a leg that names one would pass having run nothing.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { glob, readFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";

import * as Schema from "effect/Schema";

import { readWorkflow } from "./workflow-yaml.ts";

const Leg = Schema.Struct({
  suite: Schema.String,
  filter: Schema.String,
  tasks: Schema.String,
  browsers: Schema.String,
});

const Workflow = Schema.Struct({
  jobs: Schema.Struct({
    browser: Schema.Struct({
      strategy: Schema.Struct({ matrix: Schema.Struct({ include: Schema.Array(Leg) }) }),
    }),
  }),
});

const Manifest = Schema.fromJsonString(
  Schema.Struct({
    name: Schema.String,
    scripts: Schema.optional(Schema.Record(Schema.String, Schema.String)),
  }),
);

const legs = (await readWorkflow(".github/workflows/ci.yml", Workflow)).jobs.browser.strategy.matrix
  .include;

// The directory and the scripts of each package of the workspace, by the filter that names it.
const packages = new Map<
  string,
  Readonly<{ directory: string; scripts: Record<string, string> }>
>();

for await (const file of glob("{packages,apps}/*/package.json")) {
  const { name, scripts = {} } = Schema.decodeSync(Manifest)(await readFile(file, "utf8"));

  packages.set(`--filter=${name}`, { directory: path.resolve(path.dirname(file)), scripts });
}

const runs = legs.flatMap(({ suite, filter, tasks }) =>
  tasks.split(" ").map((task) => ({ suite, filter, task })),
);

await test("each leg runs scripts of its package, and no two legs run one", () => {
  assert.ok(runs.length > 0);
  assert.deepEqual(
    runs.filter(({ filter, task }) => packages.get(filter)?.scripts[task] === undefined),
    [],
  );

  const named = runs.map(({ filter, task }) => `${filter} ${task}`);

  assert.deepEqual(
    named.filter((run, index) => named.indexOf(run) !== index),
    [],
  );
});

// A leg's suite names its Turbo cache, and the cache of one leg must not be another's.
await test("no two legs have one suite", () => {
  const suites = legs.map(({ suite }) => suite);

  assert.deepEqual(
    suites.filter((suite, index) => suites.indexOf(suite) !== index),
    [],
  );
});

// packages/effect-ui/test/parts.test.ts holds that the parts and the dev-server tests are the
// package's whole `test:browser`.
await test("ui's legs run each part of its browser suite, its dev-server tests and its packed test", () => {
  const filter = "--filter=@kutur-kit/ui";
  const own = Object.keys(packages.get(filter)?.scripts ?? {});

  assert.deepEqual(
    runs
      .filter((run) => run.filter === filter)
      .map(({ task }) => task)
      .sort(),
    [
      ...own.filter((script) => /^test:browser:part-\d+$/.test(script)),
      "test:browser:dev",
      "test:packed",
    ].sort(),
  );
});

// The commands a script runs, with those of the scripts it runs with `pnpm run`.
const commandsOf = (scripts: Record<string, string>, script: string): ReadonlyArray<string> =>
  (scripts[script] ?? "").split(" && ").flatMap((command) => {
    const [program, run, name, ...rest] = command.split(" ");

    return program === "pnpm" && run === "run" && name !== undefined && rest.length === 0
      ? commandsOf(scripts, name)
      : [command];
  });

const Projects = Schema.fromJsonString(
  Schema.Array(
    Schema.Struct({ browser: Schema.NullOr(Schema.String), files: Schema.Array(Schema.String) }),
  ),
);

// Vitest of the package, from its directory, resolves the command's config and projects as the
// command would, and lists the files of each project, without starting a browser. A project in
// browser mode runs its files in the engine of its `browser.name`; any other runs them in Node.
const listing = `
import { createVitest, parseCLI } from "vitest/node";

const vitest = await createVitest("test", { ...parseCLI(process.argv[1]).options, watch: false });

try {
  const specifications = await vitest.globTestSpecifications();

  console.log(JSON.stringify(vitest.projects.map((project) => ({
    browser: project.config.browser.enabled ? project.config.browser.name : null,
    files: specifications.filter((each) => each.project === project).map((each) => each.moduleId),
  }))));
} finally {
  await vitest.close();
}
`;

const projectsOf = async (directory: string, command: string) => {
  const { stdout } = await promisify(execFile)(
    process.execPath,
    ["--input-type=module", "--eval", listing, command],
    { cwd: directory, maxBuffer: 16 * 1024 * 1024 },
  );

  return Schema.decodeSync(Projects)(stdout.trim().split("\n").at(-1) ?? "");
};

const engines = new Set(["chromium", "firefox", "webkit"]);

// The engines a file that Node runs takes from Playwright, with the files it imports by a relative
// path, and any that a file it writes for another process takes: Playwright launches no engine
// that is not imported by its name. A file that imports Playwright another way is refused, since
// what it launches cannot be read off its imports.
const importedEngines = async (file: string, seen = new Set<string>()): Promise<Set<string>> => {
  // A file that is not there is one that a test writes, whose text the test holds.
  if (seen.has(file) || !existsSync(file)) return new Set();

  seen.add(file);

  const code = await readFile(file, "utf8");

  assert.doesNotMatch(
    code,
    /import\s*\(\s*["']playwright|import\s+(?:\*\s+as\s+)?\w+\s*(?:,\s*\{[^}]*\}\s*)?from\s+["']playwright/,
    `${file} imports Playwright other than by the names it takes`,
  );

  const found = new Set(
    Array.from(
      code.matchAll(/import\s+(type\s+)?\{([^}]*)\}\s+from\s+["']playwright["']/g),
      ([, type, names = ""]) =>
        type === undefined
          ? names
              .split(",")
              .map((name) => name.trim())
              .filter((name) => !name.startsWith("type "))
              .map((name) => name.split(/\s+as\s+/)[0] ?? "")
          : [],
    )
      .flat()
      .filter((name) => engines.has(name)),
  );

  for (const [, relative = ""] of code.matchAll(/from\s+["'](\.{1,2}\/[^"']+\.tsx?)["']/g)) {
    for (const engine of await importedEngines(path.resolve(path.dirname(file), relative), seen))
      found.add(engine);
  }

  return found;
};

// The engines that a `vitest run` command of the package in `directory` launches.
const launchedBy = async (directory: string, command: string): Promise<ReadonlyArray<string>> => {
  const projects = (await projectsOf(directory, command)).filter(({ files }) => files.length > 0);

  const inBrowsers = projects.flatMap(({ browser }) => (browser === null ? [] : [browser]));

  const inNode = await Promise.all(
    projects
      .flatMap(({ browser, files }) => (browser === null ? files : []))
      .map((file) => importedEngines(file)),
  );

  return [...inBrowsers, ...inNode.flatMap((found) => [...found])];
};

const needed = await Promise.all(
  runs.map(async ({ suite, filter, task }) => {
    const { directory = "", scripts = {} } = packages.get(filter) ?? {};
    const commands = commandsOf(scripts, task);
    const read = commands.filter((command) => command.startsWith("vitest run"));
    const launched = await Promise.all(read.map((command) => launchedBy(directory, command)));

    return {
      suite,
      task,
      launched: [...new Set(launched.flat())].sort(),
      unread: commands.filter((command) => !read.includes(command)),
    };
  }),
);

// A leg installs the browsers its `browsers` names, and a pull request whose suites are cached may
// skip the install, so a leg that lacks one its tasks launch could fail first on main.
await test("each leg installs every engine that its tasks launch", () => {
  const installed = new Map(legs.map(({ suite, browsers }) => [suite, browsers.split(" ")]));

  assert.deepEqual(
    needed.flatMap(({ suite, task, launched }) =>
      launched
        .filter((engine) => !installed.get(suite)?.includes(engine))
        .map((engine) => `${suite} ${task} launches ${engine}`),
    ),
    [],
  );

  // Each leg's tasks launch an engine: the reading above found what it looks for.
  assert.deepEqual(
    legs
      .map(({ suite }) => suite)
      .filter((suite) => needed.every((run) => run.suite !== suite || run.launched.length === 0)),
    [],
  );

  // The mutations are a script that runs the built suite's Chromium tests by a name filter, and
  // which engines that starts is not read here.
  assert.deepEqual(
    needed.flatMap(({ suite, task, unread }) =>
      unread.map((command) => `${suite} ${task}: ${command}`),
    ),
    ["strict-css-mutation test:mutation: node scripts/mutations.ts"],
  );
});
