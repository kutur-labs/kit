// The runtime's budget. `Style` is all of the package a compiled bundle holds, so its size is
// what an app pays: 2,544 bytes and 1,456 gzipped. The limits are a few bytes above that, so
// growth is a decision. The last one was 551 bytes and 324 gzipped, for the seal as it is now:
// the recipe's class is written where the element is built and no builder holds it, the element
// is read once into records the seal checks and draws, and a look or a recipe is read through
// a copy no view holds. scratchpad/design/api2/API.md, Stage 16, has what each part of it cost
// and what was measured in its place.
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
    expect(Buffer.byteLength(code)).toBeLessThanOrEqual(2546);
    expect(gzipSync(code, { level: 9 }).length).toBeLessThanOrEqual(1458);
  }),
);
