// Decides which entries of Turbo's cache a CI job saves for the runs after it.
import { readdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";

import * as Schema from "effect/Schema";

const status = Schema.Literals(["HIT", "MISS"]);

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

  if (command === "prune" && argument !== undefined) {
    const { changed } = await pruneCache(".turbo", Number(argument));
    console.log(`changed=${String(changed)}`);
  } else {
    throw new Error("Expected prune with the number of Turbo runs");
  }
}
