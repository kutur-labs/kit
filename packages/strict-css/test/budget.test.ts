// The runtime's budget. `Style` is all of the package a compiled bundle holds, so its size is
// what an app pays: 1,751 bytes and 997 gzipped. The limits are a few bytes above that, so
// growth is a decision. Measured the same way (a Vite lib build, then Vite's minify), StyleX
// 0.19.2's `props` and `attrs` are 1,752 bytes and 945 gzipped from the ES module an app's
// bundler resolves, and 1,885 and 1,002 from the CommonJS file `require` resolves: the gzip
// limit is the larger of the two, and this runtime is not under the smaller. Time per element
// is measured by scratchpad/parity/measure.mjs, not asserted here: a timing is the machine's
// as much as the code's.

import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

import { expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { build, minify } from "vite";

it.effect("ships a runtime within its budget, with nothing of the authoring modules", () =>
  Effect.gen(function* () {
    const result = yield* Effect.promise(() =>
      build({
        configFile: false,
        logLevel: "silent",
        build: {
          write: false,
          minify: true,
          lib: {
            entry: fileURLToPath(new URL("../src/Style.ts", import.meta.url)),
            formats: ["es"],
          },
          // Every effect/ui app has effect: the runtime's imports from it are not its own bytes.
          rolldownOptions: { external: [/^effect/] },
        },
      }),
    );

    const [chunk] = Array.isArray(result) ? (result[0]?.output ?? []) : [];

    const { code } = yield* Effect.promise(() =>
      minify("style.js", chunk?.type === "chunk" ? chunk.code : "", { module: true }),
    );

    expect(code).toContain("StyleError");
    // Nothing of the authoring modules: no property table, no stylesheet writer.
    expect(code).not.toContain("@layer");
    // Nor the errors a style module throws: `StyleError` is the runtime's one.
    expect(code).not.toContain("InvalidValue");
    expect(Buffer.byteLength(code)).toBeLessThanOrEqual(1760);
    expect(gzipSync(code, { level: 9 }).length).toBeLessThanOrEqual(1002);
  }),
);
