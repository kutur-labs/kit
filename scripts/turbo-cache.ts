// What CI decides about Turbo's cache of a job: whether a browser suite can do without browsers,
// which restored entries are too old to reuse, and which entries the job saves for the runs after
// it.
import { execFileSync } from "node:child_process";
import { mkdir, readdir, readFile, rm, stat } from "node:fs/promises";
import { join } from "node:path";
import { text } from "node:stream/consumers";

import * as DateTime from "effect/DateTime";
import * as Schema from "effect/Schema";

// What a leg of ci.yml's `browser` job needs to end up with the browsers its suite drives: the
// steps, what installs pnpm and the packages, and the Playwright that the browsers action runs,
// which is the gallery's. A name that ends in a slash is a directory.
export const browserSetup = [
  ".github/actions/browsers/",
  ".github/actions/setup/",
  ".github/workflows/ci.yml",
  ".node-version",
  "apps/effect-ui-gallery/package.json",
  "package.json",
  "pnpm-lock.yaml",
  "pnpm-workspace.yaml",
  "scripts/turbo-cache.ts",
];

const status = Schema.Literals(["HIT", "MISS"]);

const readDryRun = Schema.decodeUnknownSync(
  Schema.fromJsonString(
    Schema.Struct({
      tasks: Schema.Array(
        Schema.Struct({
          taskId: Schema.String,
          task: Schema.String,
          command: Schema.String,
          cache: Schema.Struct({ status }),
        }),
      ),
    }),
  ),
);

const readSummary = Schema.decodeUnknownSync(
  Schema.fromJsonString(
    Schema.Struct({
      tasks: Schema.Array(
        Schema.Struct({
          taskId: Schema.String,
          hash: Schema.String,
          command: Schema.String,
          cache: Schema.Struct({ status }),
          resolvedTaskDefinition: Schema.Struct({ cache: Schema.Boolean }),
        }),
      ),
    }),
  ),
);

// A package without a task's script still has a node in the graph: it runs nothing, has no cache
// entry and always reports a miss.
const runsSomething = ({ command }: { readonly command: string }) => command !== "<NONEXISTENT>";

// The files a pull request changes, from the merge commit that GitHub makes of it and CI checks
// out. Its first parent is the commit of the base branch the merge was made with, so a change that
// reached the base branch since the pull request was opened is not among them: the base branch's
// own runs test it. Needs two commits of history. Throws where HEAD is not the merge of `head`.
export function changedFiles(head: string, directory = ".") {
  const git = (...args: ReadonlyArray<string>) =>
    execFileSync("git", args, { cwd: directory, encoding: "utf8" });

  const [, base, merged, ...others] = git("rev-list", "--parents", "--max-count=1", "HEAD")
    .trim()
    .split(" ");

  if (base === undefined || merged !== head || others.length > 0) {
    throw new Error(`HEAD is not the merge of the pull request's ${head} into its base`);
  }

  return git("diff", "--name-only", "--no-renames", "-z", base, "HEAD").split("\0").filter(Boolean);
}

// Whether a leg installs browsers for a pull request that changes the files `changed`. `dryRun` is
// what `turbo run <tasks> --dry=json` printed. A suite that Turbo restores whole starts no browser.
// The suites' hashes leave out most of the files above, though, so a pull request that breaks the
// install could find every suite cached and pass: one that changes any of them installs, whatever
// is cached. The files are not Turbo inputs instead, since an edit to one would run every suite.
export function needsBrowsers(dryRun: string, changed: ReadonlyArray<string>) {
  const setup = changed.filter((file) =>
    browserSetup.some((path) => (path.endsWith("/") ? file.startsWith(path) : file === path)),
  );

  if (setup.length > 0) {
    return { needed: true, reason: `the pull request changes ${setup.join(", ")}` };
  }

  const tasks = readDryRun(dryRun).tasks.filter(runsSomething);
  const missed = tasks.filter(({ cache }) => cache.status === "MISS").map(({ taskId }) => taskId);

  if (missed.length > 0) {
    return {
      needed: true,
      reason: `Turbo's cache lacks ${missed.length} of ${tasks.length} tasks: ${missed.join(", ")}`,
    };
  }

  if (!tasks.some(({ task }) => task.startsWith("test"))) {
    return { needed: true, reason: "Turbo's dry run lists no test" };
  }

  return { needed: false, reason: `Turbo's cache holds every task (${tasks.length})` };
}

// The files of each entry in Turbo's cache, by the hash of the task it is of.
async function readEntries(cache: string) {
  const entries = new Map<string, Array<string>>();

  for (const file of await readdir(cache)) {
    const hash = /^([\da-f]{16})(?:-manifest\.json|-meta\.json|\.tar\.zst)$/u.exec(file)?.[1];

    if (hash === undefined) {
      throw new Error(
        `${join(cache, file)} is not named as Turbo 2.11 names its files. If Turbo was upgraded, read its new names here and change the prefix of the key in the setup action.`,
      );
    }

    entries.set(hash, [...(entries.get(hash) ?? []), join(cache, file)]);
  }

  return entries;
}

const remove = (files: ReadonlyArray<string>) => Promise.all(files.map((file) => rm(file)));

// Deletes the entries written more than a week before `now` from Turbo's directory, and returns
// their hashes. Restoring an archive keeps the time a file was written, and Turbo does not touch an
// entry it reuses. Turbo can delete them itself, by TURBO_CACHE_MAX_AGE, but does so in the
// background of each run, so a dry run could find an entry that the run after it does not.
export async function expireEntries(directory: string, now: number) {
  const week = 7 * 24 * 60 * 60 * 1000;
  const cache = join(directory, "cache");
  await mkdir(cache, { recursive: true });

  const expired = await Promise.all(
    [...(await readEntries(cache))].map(async ([hash, files]) => {
      const written = await Promise.all(files.map(async (file) => (await stat(file)).mtimeMs));

      if (Math.min(...written) >= now - week) return [];

      await remove(files);

      return [hash];
    }),
  );

  return expired.flat();
}

// Deletes from Turbo's directory the entries that none of this job's runs used, and says whether
// those runs wrote one. Each run of Turbo leaves a summary with the hash of each of its tasks, and
// whether the task was restored (HIT) or run (MISS). A task that ran wrote its entry anew even
// where one of the same hash was restored and had expired, or was ignored by a forced run.
//
// A summary that is missing would cost the entries it names, and so would files under other names
// than Turbo's of today: the jobs after this one would find less and say nothing. So `runs` is the
// number of summaries to expect, and each hash must have its files.
export async function pruneCache(directory: string, runs: number) {
  const summaries = await readdir(join(directory, "runs"));

  if (summaries.length !== runs) {
    throw new Error(
      `Turbo left ${summaries.length} run summaries where the job was to run it ${runs} times. Give the save-turbo-cache action the number of the job's Turbo commands.`,
    );
  }

  const tasks = await Promise.all(
    summaries.map(async (file) => {
      const summary = readSummary(await readFile(join(directory, "runs", file), "utf8"));

      return summary.tasks.filter(
        (task) => runsSomething(task) && task.resolvedTaskDefinition.cache,
      );
    }),
  ).then((lists) => lists.flat());

  const entries = await readEntries(join(directory, "cache"));
  const absent = tasks.filter(({ hash }) => !entries.has(hash));

  if (absent.length > 0) {
    throw new Error(
      `Turbo's cache has no files of ${absent.map(({ taskId, hash }) => `${taskId} (${hash})`).join(", ")}`,
    );
  }

  const used = new Set(tasks.map(({ hash }) => hash));
  await remove([...entries].flatMap(([hash, files]) => (used.has(hash) ? [] : files)));

  return { changed: tasks.some(({ cache }) => cache.status === "MISS") };
}

if (import.meta.main) {
  const [command, argument] = process.argv.slice(2);

  if (command === "needs-browsers" && argument !== undefined) {
    const { needed, reason } = needsBrowsers(await text(process.stdin), changedFiles(argument));
    console.error(`${needed ? "Installing" : "Not installing"} the browsers: ${reason}`);
    console.log(String(needed));
  } else if (command === "expire") {
    const expired = await expireEntries(".turbo", DateTime.nowUnsafe().epochMilliseconds);
    console.log(`Deleted ${expired.length} entries of Turbo's cache older than a week`);
  } else if (command === "prune" && argument !== undefined) {
    const { changed } = await pruneCache(".turbo", Number(argument));
    console.log(`changed=${String(changed)}`);
  } else {
    throw new Error(
      "Expected needs-browsers with the pull request's head commit, expire, or prune with the number of Turbo runs",
    );
  }
}
