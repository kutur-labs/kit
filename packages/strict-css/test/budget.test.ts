// The runtime's budget. What an effect/ui view imports (test/budget/view.ts) is all of the
// package a compiled bundle holds: the binding's `Style`, and of the core `Drawing.make`,
// `Override.compose` and `StyleError`. Its size is what an app pays: 2,623 bytes and 1,496
// gzipped. The limits are a few bytes above that, so growth is a decision. The last was 142 bytes
// and 93 gzipped (Stage 31). `Override.compose` refuses two overrides that set one key, which the
// types refuse and a program with widened types left to the order of the stylesheet: 80 bytes.
// `Drawing.make` draws only what `Look.make`, `Recipe.make` or a compiled module marked, as
// TypeScript reads an array of recipes as an array of a wider type and a list a program pushed
// into that was drawn with its text as the class: 62 bytes, most of them the map's place on
// `globalThis`, which every copy of the package shares (Vite's dev server bundled the binding and
// a compiled module's import of `Drawing` into two). The function that freezes and marks is no
// part of it: each compiled module imports it, where it declared one of its own before.
// scratchpad/design/api2/API.md has what each part of the seal cost (Stage 16), what the
// split into a core and a binding cost (Stage 18) and what each part costs now (Stage 28).
// The core alone, as a binding for another renderer holds it, is held too.
// The time of an element is printed by `pnpm bench` (bench/draw.ts), not asserted: a
// timing is the machine's as much as the code's. The sizes of a built app are held by
// apps/effect-ui-gallery/test/built/budget.test.ts.

import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

import { expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { build, minify } from "vite";

// A module of the package as an app's bundle holds it: bundled alone and minified.
const bundled = (entry: string) =>
  Effect.gen(function* () {
    const result = yield* Effect.promise(() =>
      build({
        configFile: false,
        logLevel: "silent",
        build: {
          write: false,
          minify: true,
          lib: { entry: fileURLToPath(new URL(entry, import.meta.url)), formats: ["es"] },
          // Every effect/ui app has effect: the runtime's imports from it are not its own bytes.
          rolldownOptions: { external: [/^effect/] },
        },
      }),
    );

    const [chunk] = Array.isArray(result) ? (result[0]?.output ?? []) : [];

    const { code } = yield* Effect.promise(() =>
      minify("style.js", chunk?.type === "chunk" ? chunk.code : "", { module: true }),
    );

    return code;
  });

it.effect("ships a runtime within its budget, with nothing of the authoring modules", () =>
  Effect.gen(function* () {
    const code = yield* bundled("./budget/view.ts");

    expect(code).toContain("StyleError");
    // Nothing of the authoring modules: no property table, no stylesheet writer.
    expect(code).not.toContain("@layer");
    // Nor the errors a style module throws: `StyleError` is the runtime's one.
    expect(code).not.toContain("InvalidValue");
    expect(Buffer.byteLength(code)).toBeLessThanOrEqual(2625);
    expect(gzipSync(code, { level: 9 }).length).toBeLessThanOrEqual(1498);
  }),
);

it.effect("ships a core that imports nothing of effect/ui, within its budget", () =>
  Effect.gen(function* () {
    const code = yield* bundled("./budget/core.ts");

    // What the bundle imports: effect's `Data`, for the error, and no other module.
    expect([...code.matchAll(/from"([^"]+)"/g)].map(([, source]) => source)).toEqual([
      "effect/Data",
    ]);
    expect(code).not.toContain("@layer");
    expect(Buffer.byteLength(code)).toBeLessThanOrEqual(793);
    expect(gzipSync(code, { level: 9 }).length).toBeLessThanOrEqual(555);
  }),
);

it.effect("adds the record of the inline declarations only to a bundle that reads it", () =>
  Effect.gen(function* () {
    const core = yield* bundled("./budget/core.ts");
    const both = yield* bundled("./budget/record.ts");

    // The record is a function of its own: the core above is held to its size without it, and
    // the function is 201 bytes and 60 gzipped where it is read. It asks the map of marks whether
    // it was given a look or a recipe, which gzip finds less of twice than it found
    // `Array.isArray` (52 before Stage 31).
    expect(Buffer.byteLength(both)).toBeGreaterThan(Buffer.byteLength(core));
    expect(Buffer.byteLength(both) - Buffer.byteLength(core)).toBeLessThanOrEqual(203);
    expect(
      gzipSync(both, { level: 9 }).length - gzipSync(core, { level: 9 }).length,
    ).toBeLessThanOrEqual(64);
  }),
);
