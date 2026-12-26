// One build of an app, in a process of its own: test/compiler/glob.test.ts runs it and ends it
// when it does not finish. Prints the text of every file of the build.
import { readFile } from "node:fs/promises";

import { build } from "vite";

import { both, outputOf, page, server } from "./app.ts";

const [mode = "", root = ""] = process.argv.slice(2);

const built = async (): Promise<ReadonlyArray<string>> => {
  // From the app's config file, whose plugins the plugin's own server runs too.
  if (mode === "config") {
    const result = await build({
      root,
      configFile: `${root}/vite.config.ts`,
      logLevel: "silent",
      build: { write: false, minify: false },
    });

    if (!Array.isArray(result) && !("output" in result)) throw new Error("The build watches.");

    return [...outputOf(result).values()];
  }

  if (mode === "server") return [await readFile(await server(root, { names: "hash" }), "utf8")];

  if (mode === "both") {
    const app = await both(root);

    return [...app.client.values(), await readFile(app.server, "utf8")];
  }

  return [...(await page(root, { names: "hash" })).values()];
};

process.stdout.write(JSON.stringify(await built()));
