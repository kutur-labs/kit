// The runtime's budget. `Style` is all of the package a compiled bundle holds, so its size is
// what an app pays: 1,993 bytes and 1,132 gzipped. The limits are a few bytes above that, so
// growth is a decision. The last one was 273 bytes and 158 gzipped, for the seal as it is now:
// an element is held to its recipe where effect/ui builds it, whatever wrote to it, and a
// `Resealed` says what the element held. scratchpad/design/api2/API.md, Stage 15, has what each
// part of it cost and what was measured in its place.
// The time of an element is printed by `pnpm bench` (bench/draw.ts), not asserted: a
// timing is the machine's as much as the code's. The sizes of a built app are held by
// apps/effect-ui-gallery/test/built/budget.test.ts.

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
    expect(Buffer.byteLength(code)).toBeLessThanOrEqual(1995);
    expect(gzipSync(code, { level: 9 }).length).toBeLessThanOrEqual(1134);
  }),
);
