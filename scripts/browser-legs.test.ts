// The legs of ci.yml's `browser` job: what each runs of its package's scripts. Turbo passes over a
// task that the package has no script for, so a leg that names one would pass having run nothing.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { existsSync, statSync } from "node:fs";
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

// Vitest of the package, from its directory, resolves the command's config, projects and file
// filters as the command would, and lists the files of each project, without starting a browser.
// A project in browser mode runs its files in the engine of its `browser.name`; any other runs
// them in Node. With `projects` in place of `files` it lists the projects alone: their files are
// those of the app that a packed test runs the config in, not the package's.
const listing = `
import { createVitest, parseCLI } from "vitest/node";

const [command, listed] = process.argv.slice(1);
const { filter, options } = parseCLI(command);
const vitest = await createVitest("test", { ...options, watch: false });

try {
  const specifications = listed === "files" ? await vitest.globTestSpecifications(filter) : [];

  console.log(JSON.stringify(vitest.projects.map((project) => ({
    browser: project.config.browser.enabled ? project.config.browser.name : null,
    files: specifications.filter((each) => each.project === project).map((each) => each.moduleId),
  }))));
} finally {
  await vitest.close();
}
`;

const projectsOf = async (directory: string, command: string, listed: "files" | "projects") => {
  const { stdout } = await promisify(execFile)(
    process.execPath,
    ["--input-type=module", "--eval", listing, command, listed],
    { cwd: directory, maxBuffer: 16 * 1024 * 1024 },
  );

  return Schema.decodeSync(Projects)(stdout.trim().split("\n").at(-1) ?? "");
};

const engines = new Set(["chromium", "firefox", "webkit"]);

// Playwright, its core and its test runner, which each export the engines.
const playwright = String.raw`["'](?:playwright(?:-core)?|@playwright\/test)["']`;

// Names taken from Playwright, or passed on from it.
const named = new RegExp(
  String.raw`\b(?:import|export)\s+(type\s+)?\{([^}]*)\}\s*from\s*${playwright}`,
  "g",
);

// Playwright taken whole, which leaves what is launched to code that this does not read.
const whole = new RegExp(
  [
    String.raw`\bimport\s*\(\s*${playwright}`,
    String.raw`\brequire\s*\(\s*${playwright}`,
    String.raw`\b(?:import|export)\s+\*[^;]*?from\s*${playwright}`,
    String.raw`\bimport\s+\w+\s*(?:,\s*\{[^}]*\}\s*)?from\s*${playwright}`,
  ].join("|"),
);

const code = /\.[cm]?[jt]sx?$/;

const vitestConfig = /(?:^|\/)vitest(?:\.[\w-]+)?\.config\.[cm]?[jt]s$/;

// The engines a file's text takes from Playwright by name, or passes on.
const enginesNamed = (text: string): ReadonlyArray<string> =>
  Array.from(text.matchAll(named), ([, type, names = ""]) =>
    type === undefined ? names.split(",") : [],
  )
    .flat()
    .map((name) => name.trim().split(/\s+as\s+/)[0] ?? "")
    .filter((name) => engines.has(name));

// The modules of its package that a packed test copies into an app outside the workspace, each
// `path.join(packageRoot, ...)`, and runs there: Playwright modules with Node, and Vitest configs
// in browser mode. A directory is copied whole, and every project of a copied config counts.
// `packageRoot` joined with `../..` is the workspace, which the test packs from, and not a copy. A
// file copied by another name is not read: a task that reads nothing else then launches no engine
// that this finds, and fails below.
const copiedBy = async (directory: string, file: string, text: string) => {
  const copied: Array<string> = [];

  for (const [, name = ""] of text.matchAll(/path\.join\(\s*packageRoot\s*,\s*["']([^"']+)["']/g)) {
    const from = path.resolve(directory, name);

    if (path.relative(directory, from).startsWith("..")) continue;

    assert.ok(existsSync(from), `${file} copies ${name}, which the package lacks`);

    if (!statSync(from).isDirectory()) copied.push(from);
    else for await (const each of glob("**/*", { cwd: from })) copied.push(path.join(from, each));
  }

  return copied.filter((each) => code.test(each));
};

// The modules a file imports by a relative path. One that is not there is a file that a test
// writes into an app, whose text is the test's and is read with it; the package's files that it
// imports there are copies, read as those.
const importedBy = (file: string, text: string) =>
  Array.from(
    text.matchAll(/\b(?:from|import)\s*\(?\s*["'](\.{1,2}\/[^"']+)["']/g),
    ([, relative = ""]) => path.resolve(path.dirname(file), relative),
  ).filter((imported) => code.test(imported) && existsSync(imported));

// What the files that Node runs launch, with the modules they import by a relative path and those
// they copy: the engines they take from Playwright by name, and the Vitest configs among the
// copies. Playwright launches no engine that is not imported by its name, so a file that takes it
// whole is refused.
const readFiles = async (directory: string, files: ReadonlyArray<string>) => {
  const found = new Set<string>();
  const configs = new Set<string>();
  const seen = new Set<string>();

  const visit = async (file: string): Promise<void> => {
    if (seen.has(file)) return;

    seen.add(file);

    const text = await readFile(file, "utf8");

    assert.doesNotMatch(text, whole, `${file} takes Playwright other than by its engines' names`);

    for (const engine of enginesNamed(text)) found.add(engine);

    const copied = await copiedBy(directory, file, text);

    for (const config of copied.filter((each) => vitestConfig.test(each))) configs.add(config);

    for (const each of [...copied, ...importedBy(file, text)]) await visit(each);
  };

  for (const file of files) await visit(file);

  return { found, configs };
};

// The engines that a `vitest run` command of the package in `directory` launches.
const launchedBy = async (directory: string, command: string): Promise<ReadonlyArray<string>> => {
  const projects = (await projectsOf(directory, command, "files")).filter(
    ({ files }) => files.length > 0,
  );

  const { found, configs } = await readFiles(
    directory,
    projects.flatMap(({ browser, files }) => (browser === null ? files : [])),
  );

  const copied = await Promise.all(
    [...configs].map((config) =>
      projectsOf(directory, `vitest run --config ${path.relative(directory, config)}`, "projects"),
    ),
  );

  return [...projects, ...copied.flat()]
    .flatMap(({ browser }) => (browser === null ? [] : [browser]))
    .concat([...found]);
};

const isRead = (command: string) => command.startsWith("vitest run");

// A leg installs the browsers its `browsers` names, and a pull request whose suites are cached may
// skip the install, so a leg that lacks one its tasks launch could fail first on main. A task whose
// engines cannot be read fails on its own, by its leg and its name.
await test(
  "each leg installs every engine that its tasks launch",
  { concurrency: true },
  async (t) => {
    const installed = new Map(legs.map(({ suite, browsers }) => [suite, browsers.split(" ")]));

    await Promise.all(
      runs.map(({ suite, filter, task }) => {
        const { directory = "", scripts = {} } = packages.get(filter) ?? {};
        const read = commandsOf(scripts, task).filter(isRead);

        return t.test(`${suite} ${task}`, { skip: read.length === 0 && "not read" }, async () => {
          const launched = new Set(
            (await Promise.all(read.map((command) => launchedBy(directory, command)))).flat(),
          );

          // The reading found what it looks for: a task that it reads launches an engine.
          assert.notEqual(launched.size, 0, `${task} launches no engine that this reads`);
          assert.deepEqual(
            [...launched].filter((engine) => !installed.get(suite)?.includes(engine)).sort(),
            [],
          );
        });
      }),
    );
  },
);

// The mutations are a script that runs the built suite's Chromium tests by a name filter, and
// which engines that starts is not read here.
await test("the mutations' script is the one command whose engines are not read", () => {
  assert.deepEqual(
    runs.flatMap(({ suite, filter, task }) =>
      commandsOf(packages.get(filter)?.scripts ?? {}, task)
        .filter((command) => !isRead(command))
        .map((command) => `${suite} ${task}: ${command}`),
    ),
    ["strict-css-mutation test:mutation: node scripts/mutations.ts"],
  );
});
