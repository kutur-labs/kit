// `import.meta.glob` in an app the plugin builds: the build ends, and takes the files the same
// pattern takes in a build without the plugin.
//
// Vite reads a pattern that starts with `**` from the root of the file system where it serves
// modules, as the plugin's own server does to find the style modules, and from the app's root
// where it bundles them. A build that waits on the first does not end, and holds the process it
// runs in: each build here is a process of its own, ended when it takes too long.

import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";

import { afterAll, describe, expect, it } from "@effect/vitest";
import { vi } from "vitest";

import { cleared, copied } from "./app.ts";

const script = fileURLToPath(new URL("glob-build.ts", import.meta.url));

// A build of the fixture takes a few seconds, and more beside other suites. One that reads the
// whole file system takes minutes where it ends at all.
const bound = 45_000;

vi.setConfig({ testTimeout: bound + 15_000 });

afterAll(cleared);

/** The text of a build's files, or what ended it. */
const built = (mode: "page" | "server" | "both" | "config", root: string): Promise<string> =>
  new Promise((done) => {
    execFile(
      process.execPath,
      [script, mode, root],
      { timeout: bound, killSignal: "SIGKILL", maxBuffer: 64 * 1024 * 1024 },
      (error, stdout, stderr) => {
        if (error === null) done(stdout);
        else if (error.killed === true) done(`The build did not end in ${bound} ms.`);
        else done(`The build failed: ${stderr}`);
      },
    );
  });

const look = `import * as Look from "@kutur-kit/strict-css/Look";\n`;

// A module a pattern takes, and one it leaves: each is in the bundle by its own text.
const data = {
  "nested/deep/taken.data.ts": 'export const name = "glob-taken-deep";\n',
  "taken.data.ts": 'export const name = "glob-taken-root";\n',
  "nested/left.other.ts": 'export const name = "glob-left";\n',
};

const reading = (pattern: string | ReadonlyArray<string>, options = ""): string =>
  `export const all = import.meta.glob(${JSON.stringify(pattern)}${options});\n`;

const main = (from: string): string =>
  `import { all } from ${JSON.stringify(from)};\n\ndocument.body.className = String(Object.keys(all));\n`;

describe("a build of an app that reads files with import.meta.glob", () => {
  it.each([
    { how: "an eager pattern that starts with **/", pattern: "**/*.data.ts", eager: true },
    { how: "a pattern that starts with **/", pattern: "**/*.data.ts", eager: false },
    { how: "an eager pattern that starts with ./**/", pattern: "./**/*.data.ts", eager: true },
    { how: "an eager pattern that starts with ../", pattern: "../**/*.data.ts", eager: true },
    {
      how: "eager patterns of which one starts with **/",
      pattern: ["./taken.data.ts", "**/deep/*.data.ts"],
      eager: true,
    },
  ])("ends and takes the files of $how", async ({ pattern, eager }) => {
    const text = reading(pattern, eager ? ", { eager: true }" : "");

    const root = await copied("glob", {
      ...data,
      // `../` is read from the importer's folder; `**/` and `./` are read here from the root.
      ...(String(pattern).startsWith("../")
        ? { "nested/all.ts": text, "main.ts": main("./nested/all.ts") }
        : { "all.ts": text, "main.ts": main("./all.ts") }),
    });

    const output = await built("page", root);

    expect(output).toContain("glob-taken-deep");
    expect(output).toContain("glob-taken-root");
    expect(output).not.toContain("glob-left");
  });

  it("ends where the pattern takes the module that reads it", async () => {
    const root = await copied("glob-self", {
      ...data,
      "all.data.ts": reading("**/*.data.ts", ", { eager: true }"),
      "main.ts": main("./all.data.ts"),
    });

    const output = await built("page", root);

    expect(output).toContain("glob-taken-deep");
    expect(output).not.toContain("glob-left");
  });

  // A module a plugin of the app makes has no folder: its pattern is read from the app's root
  // too, and the plugin's own server runs the app's plugins from its config file.
  it("ends where a module a plugin makes has a pattern that starts with **/", async () => {
    const root = await copied("glob-virtual", {
      ...data,
      "main.ts": main("virtual:files"),
      "vite.config.ts": [
        'import { strictCss } from "@kutur-kit/strict-css/vite";',
        'import { defineConfig } from "vite";',
        "",
        "const files = {",
        '  name: "files",',
        '  resolveId: (id: string) => (id === "virtual:files" ? "\\0virtual:files" : undefined),',
        "  load: (id: string) =>",
        '    id === "\\0virtual:files"',
        `      ? ${JSON.stringify(reading("**/*.data.ts", ", { eager: true }"))}`,
        "      : undefined,",
        "};",
        "",
        'export default defineConfig({ plugins: [strictCss({ names: "hash" }), files] });',
        "",
      ].join("\n"),
    });

    const output = await built("config", root);

    expect(output).toContain("glob-taken-deep");
    expect(output).toContain("glob-taken-root");
    expect(output).not.toContain("glob-left");
  });

  it("draws the style modules a pattern that starts with **/ takes", async () => {
    const root = await copied("glob-style", {
      "nested/plain.css.ts": `${look}\nexport const lifted = Look.make({ zIndex: 7 });\n`,
      // From a folder beside the style module's: the pattern is read from the root.
      "views/all.ts": reading("**/pla*.css.ts"),
      "main.ts": main("./views/all.ts"),
    });

    // No entry imports the style module by name: the pattern alone brings its rule.
    expect(await built("page", root)).toContain("{z-index:7}");
  });

  it("ends for a server entry built apart, and for a page and its server built as one", async () => {
    const files = {
      ...data,
      "all.ts": reading("**/*.data.ts", ", { eager: true }"),
      "main.ts": main("./all.ts"),
    };

    const apart = await copied("glob-server", {
      ...files,
      "server.ts": `import { all } from "./all.ts";\n\nexport const render = (): string => String(Object.keys(all));\n`,
    });

    expect(await built("server", apart)).toContain("glob-taken-deep");
    expect(await built("both", await copied("glob-both", files))).toContain("glob-taken-deep");
  });
});
