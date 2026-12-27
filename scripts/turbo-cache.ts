// What CI decides about Turbo's cache of a job: whether it holds a whole suite, and which of its
// entries the job saves for the runs after it.
import { readdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { text } from "node:stream/consumers";

import * as Schema from "effect/Schema";

const readDryRun = Schema.decodeUnknownSync(
  Schema.fromJsonString(
    Schema.Struct({
      tasks: Schema.Array(
        Schema.Struct({
          taskId: Schema.String,
          task: Schema.String,
          command: Schema.String,
          cache: Schema.Struct({ status: Schema.Literals(["HIT", "MISS"]) }),
        }),
      ),
    }),
  ),
);

const readSummary = Schema.decodeUnknownSync(
  Schema.fromJsonString(
    Schema.Struct({ tasks: Schema.Array(Schema.Struct({ hash: Schema.String })) }),
  ),
);

// Reads what `turbo run <tasks> --dry=json` printed. A package without a task's script still has
// a node in the graph: it runs nothing, has no cache entry and always reports a miss.
export function restoresSuite(dryRun: string) {
  const tasks = readDryRun(dryRun).tasks.filter(({ command }) => command !== "<NONEXISTENT>");
  const missed = tasks.filter(({ cache }) => cache.status !== "HIT").map(({ taskId }) => taskId);

  return {
    cached: missed.length === 0 && tasks.some(({ task }) => task.startsWith("test")),
    tasks: tasks.length,
    missed,
  };
}

// Deletes from Turbo's directory the entries that no run of this job used, and says whether the
// job wrote one that is not among the files `restored` names. A run's summary names the hash of
// each of its tasks, whether the task ran or was restored, and an entry's files start with it.
export async function pruneCache(directory: string, restored: ReadonlySet<string>) {
  const runs = await readdir(join(directory, "runs"));

  const summaries = await Promise.all(
    runs.map(async (file) => readSummary(await readFile(join(directory, "runs", file), "utf8"))),
  );

  const used = new Set(summaries.flatMap(({ tasks }) => tasks.map(({ hash }) => hash)));

  if (used.size === 0) throw new Error(`No run summary in ${directory} names a task`);
  const cache = join(directory, "cache");
  const files = await readdir(cache);
  const kept = files.filter((file) => used.has(file.replace(/[-.].*$/u, "")));

  await Promise.all(
    files.filter((file) => !kept.includes(file)).map((file) => rm(join(cache, file))),
  );

  return { changed: kept.some((file) => !restored.has(file)), kept: kept.length };
}

if (import.meta.main) {
  const [command, list] = process.argv.slice(2);

  if (command === "restores-suite") {
    const { cached, tasks, missed } = restoresSuite(await text(process.stdin));
    console.error(
      cached
        ? `Turbo's cache holds all ${tasks} tasks`
        : `Turbo's cache lacks ${missed.length} of ${tasks} tasks: ${missed.join(", ")}`,
    );
    console.log(String(cached));
  } else if (command === "prune" && list !== undefined) {
    const restored = new Set((await readFile(list, "utf8")).split("\n"));
    const { changed } = await pruneCache(".turbo", restored);
    console.log(`changed=${String(changed)}`);
  } else throw new Error("Expected restores-suite, or prune and a list of the restored files");
}
