// The runtime's budget. What an effect/ui view imports (test/budget/view.ts) is all of the
// package a compiled bundle holds: the binding's `Style`, and of the core `Drawing.make`,
// `Override.compose` and `StyleError`. Its size is what an app pays: 2,242 bytes and 1,300
// gzipped. The limits are a few bytes above that, so growth is a decision, and the gzipped limit
// is the package's allowance of 1,300. Stage 32 took 404 bytes and 204 gzipped out: the checks
// only reflection, a write in place or a cast reached, and the copy of a look's lists that
// freezing made worth its bytes. Stage 33 put 23 bytes and 8 gzipped back: a state of the part
// written to an element in a record for `h` before a part was lent it. What is left
// refuses a program written with no cast; the README's Size and cost says what each part costs
// and what it refuses. scratchpad/design/api2/API.md has what each part of the seal cost before (Stages 16,
// 18 and 28). The core alone, as a binding for another renderer holds it, is held too.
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
    expect(Buffer.byteLength(code)).toBeLessThanOrEqual(2244);
    expect(gzipSync(code, { level: 9 }).length).toBeLessThanOrEqual(1300);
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
    expect(Buffer.byteLength(code)).toBeLessThanOrEqual(674);
    expect(gzipSync(code, { level: 9 }).length).toBeLessThanOrEqual(481);
  }),
);

it.effect("adds the record of the inline declarations only to a bundle that reads it", () =>
  Effect.gen(function* () {
    const core = yield* bundled("./budget/core.ts");
    const both = yield* bundled("./budget/record.ts");

    // The record is a function of its own: the core above is held to its size without it, and
    // the function is 203 bytes and 52 gzipped where it is read.
    expect(Buffer.byteLength(both)).toBeGreaterThan(Buffer.byteLength(core));
    expect(Buffer.byteLength(both) - Buffer.byteLength(core)).toBeLessThanOrEqual(205);
    expect(
      gzipSync(both, { level: 9 }).length - gzipSync(core, { level: 9 }).length,
    ).toBeLessThanOrEqual(54);
  }),
);
