// Builds a package's `dist`, run from the package: `node ../../scripts/build-package.ts`, with
// a command to run on the compiled output after it, as `strict-css build {out}`.
//
// The output is made in a directory of the build's own and moved into `dist` a file at a time.
// A build that emptied `dist` and wrote into it took the files from under every task that read
// them: a packed test of another run of the task graph, or a second build. Two builds of
// @kutur-kit/effect-ui at once compiled each other's style modules, and one kept a compiled
// module as the authored one. A rename puts a whole file in place of a whole file, so a reader
// finds each file as one build or the other wrote it, and builds of one source write the same
// bytes.
//
// It imports nothing from the workspace, so it runs before anything is built.
import { spawnSync } from "node:child_process";
import { mkdirSync, readdirSync, renameSync, rmSync } from "node:fs";
import path from "node:path";

// A sibling of `dist`: a source map names its source by a path from the file, and `../src` is
// the same path from both.
const out = `dist.${process.pid}.tmp`;

const run = (command: string, args: ReadonlyArray<string>): void => {
  const { status, error } = spawnSync(command, args, { stdio: "inherit" });

  if (status !== 0) {
    rmSync(out, { recursive: true, force: true });

    if (error !== undefined) console.error(`${command}: ${error.message}`);

    process.exit(status ?? 1);
  }
};

// Every file under a directory, as a path from it.
const filesIn = (directory: string): ReadonlyArray<string> =>
  readdirSync(directory, { recursive: true, withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? [] : [path.relative(directory, path.join(entry.parentPath, entry.name))],
  );

rmSync(out, { recursive: true, force: true });

run("pnpm", ["exec", "tsrs", "-p", "tsconfig.build.json", "--outDir", out]);

const [command, ...args] = process.argv.slice(2);

if (command !== undefined) {
  run("pnpm", ["exec", command, ...args.map((arg) => (arg === "{out}" ? out : arg))]);
}

const built = filesIn(out);

for (const file of built) {
  mkdirSync(path.dirname(path.join("dist", file)), { recursive: true });
  renameSync(path.join(out, file), path.join("dist", file));
}

// What an earlier build wrote and this one did not: a module that was removed or renamed.
const kept = new Set(built);

for (const file of filesIn("dist")) {
  if (!kept.has(file)) rmSync(path.join("dist", file), { force: true });
}

rmSync(out, { recursive: true, force: true });
