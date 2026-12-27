// The legs of ci.yml's `browser` job and the parts of its `gallery` job: what each runs of its
// package's scripts, and how the engines a leg installs reach the hash of the tasks it runs. Turbo
// passes over a task that the package has no script for, so a leg that names one would pass having
// run nothing.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { glob, mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import path from "node:path";
import { after, test } from "node:test";
import { promisify } from "node:util";

import * as Schema from "effect/Schema";

import { readWorkflow } from "./workflow-yaml.ts";

const Leg = Schema.Struct({
  suite: Schema.String,
  filter: Schema.String,
  tasks: Schema.String,
  browsers: Schema.String,
});

const Variables = Schema.Record(Schema.String, Schema.String);

const Step = Schema.Struct({
  uses: Schema.optional(Schema.String),
  run: Schema.optional(Schema.String),
  env: Schema.optional(Variables),
  with: Schema.optional(Schema.Record(Schema.String, Schema.Unknown)),
  shell: Schema.optional(Schema.String),
  "working-directory": Schema.optional(Schema.String),
});

// What a job or the workflow gives each `run` step that sets none of its own.
const Defaults = Schema.Struct({
  run: Schema.optional(
    Schema.Struct({
      shell: Schema.optional(Schema.String),
      "working-directory": Schema.optional(Schema.String),
    }),
  ),
});

const Job = <Matrix extends Schema.Top>(matrix: Matrix) =>
  Schema.Struct({
    env: Schema.optional(Variables),
    defaults: Schema.optional(Defaults),
    strategy: Schema.Struct({ matrix }),
    steps: Schema.Array(Step),
  });

const Workflow = Schema.Struct({
  defaults: Schema.optional(Defaults),
  jobs: Schema.Struct({
    browser: Job(Schema.Struct({ include: Schema.Array(Leg) })),
    gallery: Job(Schema.Struct({ part: Schema.Array(Schema.String) })),
  }),
});

const Manifest = Schema.fromJsonString(
  Schema.Struct({
    name: Schema.String,
    scripts: Schema.optional(Schema.Record(Schema.String, Schema.String)),
  }),
);

const workflow = await readWorkflow(".github/workflows/ci.yml", Workflow);
const { browser, gallery } = workflow.jobs;

const legs = browser.strategy.matrix.include;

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

// Each leg of `browser` and part of `gallery`, with the values its matrix gives it.
const combinations = [
  ...legs.map((leg) => ({ name: `browser ${leg.suite}`, job: browser, matrix: leg })),
  ...gallery.strategy.matrix.part.map((part) => ({
    name: `gallery ${part}`,
    job: gallery,
    matrix: { part },
  })),
];

// A value of the workflow with the matrix's values and the environment's in place of their
// expressions. Any other expression stays, and compares equal to no list of engines.
const resolve = (
  text: string,
  matrix: Readonly<Record<string, string>>,
  env: Readonly<Record<string, string>> = {},
) =>
  text.replaceAll(
    /\$\{\{\s*(matrix|env)\.([\w-]+)\s*\}\}/g,
    (expression, context: string, key: string) =>
      (context === "matrix" ? matrix : env)[key] ?? expression,
  );

type Environment = Readonly<{ env?: Readonly<Record<string, string>> | undefined }>;

// The environment a step runs in: the job's, then its own.
const environmentOf = (
  job: Environment,
  step: Environment,
  matrix: Readonly<Record<string, string>>,
) =>
  Object.fromEntries(
    Object.entries({ ...job.env, ...step.env }).map(([key, value]) => [
      key,
      resolve(value, matrix),
    ]),
  );

// Each place a step's script names Turbo, and each command of the one shape this reads:
// `pnpm exec turbo run`, its arguments to the end of the line or to a pipe.
const turboNamedIn = (script: string) => script.match(/(?<![\w./-])turbo(?![\w./-])/g)?.length ?? 0;

const turboRunsOf = (script: string) =>
  Array.from(
    script.matchAll(/\bpnpm exec turbo run ([\w@/:.=\- ]+?) *(?=\||$)/gm),
    ([, args = ""]) => args.trim().split(/ +/),
  );

const dry = (arg: string) => /^--dry(?:=|$)/.test(arg);

const variable = "INSTALLED_BROWSERS";

// What each leg installs and the Turbo commands its steps run, each with the engines its
// environment gives `variable`.
const plans = combinations.map(({ name, job, matrix }) => {
  const installs = job.steps.filter(({ uses }) => uses === "./.github/actions/browsers");

  return {
    name,
    matrix,
    installed: installs.map((step) =>
      resolve(String(step.with?.["browsers"]), matrix, environmentOf(job, step, matrix)),
    ),
    scripts: job.steps.map((step) => resolve(step.run ?? "", matrix)),
    commands: job.steps.flatMap((step) =>
      turboRunsOf(resolve(step.run ?? "", matrix)).map((args) => ({
        args: args.filter((arg) => !dry(arg)),
        dry: args.some(dry),
        // The suite's step is its command and nothing beside it.
        alone: resolve(step.run ?? "", matrix).trim() === `pnpm exec turbo run ${args.join(" ")}`,
        // The dry run's command starts the line that keeps its answer: nothing wraps it.
        kept: resolve(step.run ?? "", matrix)
          .split("\n")
          .some(
            (line) =>
              /^browsers="?\$\(pnpm exec turbo run /.test(line.trim()) &&
              line.includes(`$(pnpm exec turbo run ${args.join(" ")} |`),
          ),
        // A shell other than Bash, or a directory, of the step, the job or the workflow could change
        // what Turbo is given.
        plain: [step, job.defaults?.run, workflow.defaults?.run].every(
          (each) =>
            (each?.shell === undefined || each.shell === "bash") &&
            each?.["working-directory"] === undefined,
        ),
        engines: environmentOf(job, step, matrix)[variable],
      })),
    ),
  };
});

// A leg whose tasks Turbo restores starts none of them, so a pull request that changed only what
// the leg installs would pass and leave main to fail. With the engines in the tasks' hash, Turbo
// restores none of them for that pull request, and they run with what the leg installs. The dry
// run that decides whether the leg installs browsers must see the hashes of the suite's command.
await test("each Turbo command of a leg is given the engines that the leg installs", async (t) => {
  for (const { name, matrix, installed, scripts, commands } of plans) {
    await t.test(name, () => {
      assert.equal(installed.length, 1, "the leg installs browsers in one step");
      assert.equal(
        scripts.reduce((count, script) => count + turboNamedIn(script), 0),
        commands.length,
        "each script names Turbo only as `pnpm exec turbo run`, which this reads",
      );
      assert.deepEqual(
        scripts.filter((script) => script.includes(variable)),
        [],
        `no script sets ${variable} itself`,
      );
      // One dry run decides whether the leg installs browsers, and one command runs the suite.
      assert.deepEqual(
        commands.map(({ dry, alone, kept, plain }) => ({ dry, alone, kept, plain })),
        [
          { dry: true, alone: false, kept: true, plain: true },
          { dry: false, alone: true, kept: false, plain: true },
        ],
      );

      if ("browsers" in matrix) assert.equal(installed[0], matrix.browsers);

      for (const { args, engines } of commands) {
        assert.deepEqual(args, commands[0]?.args, "each Turbo command runs the suite's tasks");
        assert.equal(engines, installed[0], `each Turbo command has ${variable} as installed`);
      }
    });
  }
});

await test("no two legs run the same Turbo command", () => {
  const run = plans.map(({ commands }) => commands[0]?.args.join(" "));

  assert.deepEqual(
    run.filter((args, index) => run.indexOf(args) !== index),
    [],
  );
});

const TurboDryRun = Schema.fromJsonString(
  Schema.Struct({
    tasks: Schema.Array(
      Schema.Struct({
        taskId: Schema.String,
        task: Schema.String,
        command: Schema.String,
        environmentVariables: Schema.Struct({ configured: Schema.Array(Schema.String) }),
      }),
    ),
  }),
);

await mkdir("scratchpad", { recursive: true });

// Turbo reads no cache here: a dry run in a linked worktree would otherwise look in the main one's.
const cacheDirectory = await mkdtemp("scratchpad/browser-legs-");

after(() => rm(cacheDirectory, { recursive: true, force: true }));

// Turbo's dry run of each leg's command, given the engines as the leg gives them, resolves the
// tasks' configuration and names each variable that reaches a task's hash with its value's digest.
await test(
  "each task that a leg names has the engines it installs in its hash",
  { concurrency: true },
  async (t) => {
    await Promise.all(
      plans.map(({ name, installed, commands }) =>
        t.test(name, async () => {
          const [engines = "", args = []] = [installed[0], commands[0]?.args];

          const { stdout } = await promisify(execFile)(
            path.resolve("node_modules/.bin/turbo"),
            ["run", ...args, "--dry=json", `--cache-dir=${cacheDirectory}`],
            { env: { ...process.env, [variable]: engines }, maxBuffer: 64 * 1024 * 1024 },
          );

          const asked = new Set(args.filter((arg) => !arg.startsWith("-")));

          const tasks = Schema.decodeSync(TurboDryRun)(stdout).tasks.filter(
            ({ command }) => command !== "<NONEXISTENT>",
          );

          const digest = createHash("sha256").update(engines).digest("hex");

          assert.deepEqual(
            [...asked].filter((task) => !tasks.some((each) => each.task === task)),
            [],
            "each task it names runs something",
          );
          assert.deepEqual(
            tasks
              .filter(({ task }) => asked.has(task))
              .filter(
                ({ environmentVariables }) =>
                  !environmentVariables.configured.includes(`${variable}=${digest}`),
              )
              .map(({ taskId }) => taskId),
            [],
            `each task it names declares ${variable} in its turbo.json \`env\``,
          );
          // A task that one of them depends on runs in the leg too: a build launches no engine.
          assert.deepEqual(
            tasks
              .filter(({ task }) => !asked.has(task) && task !== "build")
              .map(({ taskId }) => taskId),
            [],
          );
        }),
      ),
    );
  },
);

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
// them in Node.
const listing = `
import { createVitest, parseCLI } from "vitest/node";

const { filter, options } = parseCLI(process.argv[1]);
const vitest = await createVitest("test", { ...options, watch: false });

try {
  const specifications = await vitest.globTestSpecifications(filter);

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

// Playwright, its core and its test runner, and any module of theirs, which each can export the
// engines.
const playwright = String.raw`["'](?:playwright(?:-core)?|@playwright\/test)(?:\/[^"']*)?["']`;

// Names taken from Playwright, or passed on from it. A comment between the braces may hold a brace
// of its own. A slash that starts a comment is read as the comment alone, so that a list of many
// comments that turns out to be from another module is not read again in every other way.
const named = new RegExp(
  String.raw`\b(?:import|export)\s+(type\s+)?\{((?:\/\/[^\n]*(?=\n|$)|\/\*(?:[^*]|\*(?!\/))*\*\/|\/(?![/*])|[^}/])*)\}\s*from\s*${playwright}`,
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

// The names a file takes from Playwright, or passes on, without those taken as types alone.
const namesTaken = (text: string): ReadonlyArray<string> =>
  Array.from(text.matchAll(named), ([, type, names = ""]) =>
    type === undefined ? names.replaceAll(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, "").split(",") : [],
  )
    .flat()
    .map((name) => name.trim())
    .filter((name) => !name.startsWith("type "))
    .map((name) => name.split(/\s+as\s+/)[0] ?? "");

const code = /\.[cm]?[jt]sx?$/;

// The modules a file imports by a relative path. One that is not there is in text that a test
// writes into a file, and is no import of the test's own.
const importedBy = (file: string, text: string) =>
  Array.from(
    text.matchAll(/\b(?:from|import)\s*\(?\s*["'](\.{1,2}\/[^"']+)["']/g),
    ([, relative = ""]) => path.resolve(path.dirname(file), relative),
  ).filter((imported) => code.test(imported) && existsSync(imported));

// The engines that files Node runs take from Playwright by name, with the modules they import by a
// relative path. Playwright launches no engine that is not imported by its name, so a file that
// takes it whole, or takes its default export, is refused.
const enginesImportedBy = async (files: ReadonlyArray<string>) => {
  const found = new Set<string>();
  const seen = new Set<string>();

  const visit = async (file: string): Promise<void> => {
    if (seen.has(file)) return;

    seen.add(file);

    const text = await readFile(file, "utf8");
    const names = namesTaken(text);

    assert.doesNotMatch(text, whole, `${file} takes Playwright other than by its engines' names`);
    assert.ok(!names.includes("default"), `${file} takes Playwright's default export`);

    for (const name of names) if (engines.has(name)) found.add(name);

    for (const each of importedBy(file, text)) await visit(each);
  };

  for (const file of files) await visit(file);

  return found;
};

// The engines that a `vitest run` command of the package in `directory` launches: those of its
// projects in browser mode that have files, and those that the files of the others import.
const launchedBy = async (directory: string, command: string): Promise<ReadonlyArray<string>> => {
  const projects = (await projectsOf(directory, command)).filter(({ files }) => files.length > 0);

  const imported = await enginesImportedBy(
    projects.flatMap(({ browser, files }) => (browser === null ? files : [])),
  );

  return projects
    .flatMap(({ browser }) => (browser === null ? [] : [browser]))
    .concat([...imported]);
};

// A packed test copies files of its package into an app outside the workspace and runs them there,
// which no reading of the package's files follows, and the mutations are a script. Their engines
// are held by the hash alone.
const isRead = (task: string, commands: ReadonlyArray<string>) =>
  task !== "test:packed" && commands.every((command) => command.startsWith("vitest run"));

// A leg installs the browsers its `browsers` names, which the hash test above ties to what its
// tasks run with. This finds a leg that lacks an engine its tasks launch before a run does: in
// `pnpm check`, and on a pull request whose suites Turbo would restore had the leg not changed.
await test(
  "each leg installs every engine that its tasks launch",
  { concurrency: true },
  async (t) => {
    const installed = new Map(legs.map(({ suite, browsers }) => [suite, browsers.split(" ")]));

    await Promise.all(
      runs.map(({ suite, filter, task }) => {
        const { directory = "", scripts = {} } = packages.get(filter) ?? {};
        const commands = commandsOf(scripts, task);

        return t.test(
          `${suite} ${task}`,
          { skip: !isRead(task, commands) && "not read: held by the hash alone" },
          async () => {
            const launched = new Set(
              (await Promise.all(commands.map((command) => launchedBy(directory, command)))).flat(),
            );

            // The reading found what it looks for: a task that it reads launches an engine.
            assert.notEqual(launched.size, 0, `${task} launches no engine that this reads`);
            assert.deepEqual(
              [...launched].filter((engine) => !installed.get(suite)?.includes(engine)).sort(),
              [],
            );
          },
        );
      }),
    );
  },
);

await test("the packed tests and the mutations are the tasks whose engines are not read", () => {
  assert.deepEqual(
    runs
      .filter(
        ({ filter, task }) => !isRead(task, commandsOf(packages.get(filter)?.scripts ?? {}, task)),
      )
      .map(({ suite, task }) => `${suite} ${task}`)
      .sort(),
    [
      "effect-ui-part-1 test:packed",
      "strict-css-mutation test:mutation",
      "strict-css-mutation test:packed",
    ],
  );
});
