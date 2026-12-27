// `vite dev` over the app in server-app/, copied out of this package with its dependencies linked,
// as in a workspace: Effect's plugin renders its page and effectUi() compiles its styles.
import type { ServerOptions } from "vite";

import { cp, mkdir, mkdtemp, realpath, rename, rm, symlink, writeFile } from "node:fs/promises";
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
  const directory = await realpath(await mkdtemp(join(tmpdir(), "effect-ui-server-")));
  onTestFinished(() => rm(directory, { recursive: true, force: true }));
  const draft = join(directory, "draft");
  const root = join(directory, "app");
  await cp(join(import.meta.dirname, "server-app"), draft, { recursive: true });
  await mkdir(join(draft, "node_modules/@kutur-kit"), { recursive: true });
  await symlink(join(import.meta.dirname, ".."), join(draft, "node_modules/@kutur-kit/ui"));

  for (const name of ["@kutur-kit/strict-css", "effect"]) {
    await symlink(
      join(import.meta.dirname, "../node_modules", name),
      join(draft, "node_modules", name),
    );
  }

  for (const [name, code] of Object.entries(options.files ?? {})) {
    await writeFile(join(draft, name), code);
  }

  // macOS reports a write about a tenth of a second late, to a watcher that started after it too,
  // and Vite answers it by reloading a page that is open by then. Those above are of the draft,
  // which the server does not watch.
  await rename(draft, root);

  const write = (name: string, code: string) => writeFile(join(root, name), code);

  const remove = (name: string) => rm(join(root, name));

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
