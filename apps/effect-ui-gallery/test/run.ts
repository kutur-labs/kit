import { spawn } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import { Schema } from "effect";
import { request } from "playwright";

/** What a finished command exited with and printed, stdout and stderr together. */
export type Ran = Readonly<{ code: number | null; output: string }>;

/** Runs a command to its end. Resolves whatever it exits with; the caller asserts. */
export const run = (command: string, args: ReadonlyArray<string>, cwd: string) =>
  new Promise<Ran>((resolve, reject) => {
    const child = spawn(command, args, { cwd, env: { ...process.env, NO_COLOR: "1" } });
    let output = "";
    child.stdout.on("data", (chunk: Buffer) => (output += chunk.toString()));
    child.stderr.on("data", (chunk: Buffer) => (output += chunk.toString()));
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, output }));
  });

/** Runs a command and rejects with its output unless it exits with 0. */
export const succeed = async (command: string, args: ReadonlyArray<string>, cwd: string) => {
  const ran = await run(command, args, cwd);

  if (ran.code !== 0) {
    throw new Error(
      `${command} ${args.join(" ")} exited with ${ran.code} in ${cwd}:\n${ran.output}`,
    );
  }

  return ran.output;
};

const Listening = Schema.Struct({ port: Schema.Int });

const freePort = () =>
  new Promise<number>((resolve) => {
    const server = createServer().listen(0, "127.0.0.1", () => {
      const { port } = Schema.decodeUnknownSync(Listening)(server.address());
      server.close(() => resolve(port));
    });
  });

/**
 * Text that only the authoring modules of @kutur-kit/strict-css hold: the stylesheet's two
 * layers, which its writer declares, and the key a part's facts are held under. A bundle the
 * plugin compiled holds neither: a look is its classes there.
 */
export const authoring = ["@layer sc,so", "~strict-css/Part/Facts"];

/** A Vite dev server, running until `stop`. */
export type DevServer = Readonly<{ url: string; output: () => string; stop: () => Promise<void> }>;

/** What `startVite` may change about how the server starts. */
export type StartOptions = Readonly<{
  /**
   * `"rebuilt"`, the default, starts with `--force`, as a first `vite dev` after an install.
   * `"kept"` starts on the dependency cache the server before it left.
   */
  dependencyCache?: "rebuilt" | "kept";
}>;

/**
 * Starts `vite` with `args` in `cwd` on a free port and resolves once it answers. A server that
 * never answers rejects with its output.
 */
export const startVite = async (
  vite: string,
  args: ReadonlyArray<string>,
  cwd: string,
  { dependencyCache = "rebuilt" }: StartOptions = {},
): Promise<DevServer> => {
  const port = await freePort();
  // A dependency cache of this process's servers, which no other run of the tests shares. A
  // server started with `--force` empties the cache, and one started in this directory while
  // another ran, as two runs of the tests do, emptied it under the first, which then answered
  // 500. The app's config is given through one that names the cache: Vite's command has no
  // flag for it. A server started `"kept"` finds what the one before it left.
  const cache = join(cwd, `node_modules/.vite-test-${process.pid}`);
  const config = join(cache, "vite.config.ts");

  mkdirSync(cache, { recursive: true });
  writeFileSync(
    config,
    `import { mergeConfig } from "vite";\n\nimport app from ${JSON.stringify(join(cwd, "vite.config.ts"))};\n\nexport default mergeConfig(app, { cacheDir: ${JSON.stringify(join(cache, "cache"))} });\n`,
  );

  const child = spawn(
    process.execPath,
    [
      vite,
      ...args,
      ...(dependencyCache === "rebuilt" ? ["--force"] : []),
      "--config",
      config,
      "--host",
      "127.0.0.1",
      "--port",
      String(port),
      "--strictPort",
    ],
    { cwd, env: { ...process.env, NO_COLOR: "1" } },
  );

  let output = "";
  child.stdout.on("data", (chunk: Buffer) => (output += chunk.toString()));
  child.stderr.on("data", (chunk: Buffer) => (output += chunk.toString()));
  const exited = new Promise<void>((resolve) => child.on("close", () => resolve()));
  const url = `http://127.0.0.1:${port}/`;

  // A server that does not stop when asked is killed, so that a test which failed for another
  // reason reports that reason and not a timeout.
  const stop = async () => {
    child.kill();

    if (await Promise.race([exited.then(() => true), delay(5000, false)])) return;

    child.kill("SIGKILL");
    await exited;
  };

  // Left for a server this process starts after, and gone with the process.
  process.once("exit", () => rmSync(cache, { recursive: true, force: true }));

  const api = await request.newContext();

  for (let attempt = 0; attempt < 100; attempt += 1) {
    const isAnswering = await api.head(url).then(
      () => true,
      () => false,
    );

    if (isAnswering) {
      await api.dispose();

      return { url, output: () => output, stop };
    }

    await delay(100);
  }

  await api.dispose();
  await stop();
  throw new Error(`vite ${args.join(" ")} did not answer on ${url}:\n${output}`);
};
