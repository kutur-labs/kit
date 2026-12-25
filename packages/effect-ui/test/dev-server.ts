// `vite dev` over the app in server-app/, copied out of this package with its dependencies linked,
// as in a workspace: Effect's plugin renders its page and effectUi() compiles its styles.
import type { ServerOptions } from "vite";

import { cp, mkdir, mkdtemp, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { plugin as htmlServer } from "effect/ui/html/HtmlServerVite";
import { createServer } from "vite";
import { onTestFinished } from "vitest";

import { effectUi } from "../src/vite.ts";

export const serverApp = async (options: {
  readonly base: string;
  /** Files written over the app's, by name. */
  readonly files?: Readonly<Record<string, string>>;
  readonly server?: ServerOptions;
}) => {
  const root = await realpath(await mkdtemp(join(tmpdir(), "effect-ui-server-")));
  onTestFinished(() => rm(root, { recursive: true, force: true }));
  await cp(join(import.meta.dirname, "server-app"), root, { recursive: true });
  await mkdir(join(root, "node_modules/@kutur-kit"), { recursive: true });
  await symlink(join(import.meta.dirname, ".."), join(root, "node_modules/@kutur-kit/ui"));

  for (const name of ["@kutur-kit/strict-css", "effect"]) {
    await symlink(
      join(import.meta.dirname, "../node_modules", name),
      join(root, "node_modules", name),
    );
  }

  const write = (name: string, code: string) => writeFile(join(root, name), code);

  const remove = (name: string) => rm(join(root, name));

  for (const [name, code] of Object.entries(options.files ?? {})) await write(name, code);

  const server = await createServer({
    configFile: false,
    logLevel: "silent",
    root,
    base: options.base,
    plugins: [effectUi(), htmlServer({ entry: "/entry.server.ts" })],
    server: { host: "127.0.0.1", port: 0, ...options.server },
  });

  onTestFinished(() => server.close());
  await server.listen();

  const [origin = ""] = server.resolvedUrls?.local ?? [];

  return { origin, server, write, remove };
};
