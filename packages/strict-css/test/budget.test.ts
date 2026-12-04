// The runtime's budget. `Style` is all of the package a compiled bundle holds, so its size is
// what an app pays. Measured the same way (a Vite lib build, then Vite's minify), StyleX
// 0.19.2's `props` and `attrs` are 1,752 bytes and 945 gzipped: `Style` is larger, and holds
// what StyleX's runtime does not, the contract's check and the seal. The budget is this
// package's own. Time per element is measured by scratchpad/parity/bench.mjs, not asserted
// here: a ratio of two timings is the machine's as much as the code's.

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

    expect(code).toContain("StyleViolation");
    // Nothing of the authoring modules: no property table, no stylesheet writer.
    expect(code).not.toContain("@layer");
    // Nor the errors a style module throws: `StyleViolation` is the runtime's one.
    expect(code).not.toContain("InvalidValue");
    expect(Buffer.byteLength(code)).toBeLessThanOrEqual(2000);
    expect(gzipSync(code, { level: 9 }).length).toBeLessThanOrEqual(1100);
  }),
);
