import { readFileSync } from "node:fs";
import path from "node:path";

// A module comment's example is code too: test/docs holds it as a file that `typecheck`
// compiles (apart from test/guide, the README's app, where a second transition named hero would
// clash), this test holds the comment to the file, and runs the file through the build's
// checks (round a11y examples: src/ViewTransition.ts showed keyframes the build refused).
import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import { appRefused, compile, diagnose } from "../src/internal/compiler.ts";
import { both } from "../src/internal/schemes.ts";
import * as Surface from "../src/Surface.ts";
import { table } from "./compiler/table.ts";
import * as transition from "./docs/view-transition.css.ts";

// The first code block of a module's comment, less its `// file.css.ts` line and the `;` the
// formatter writes in a file and not in a comment.
const exampleOf = (file: string): string => {
  const source = readFileSync(path.join(import.meta.dirname, "../src", file), "utf8");
  const block = /\/\*\*[\s\S]*?\* ```ts\n([\s\S]*?) \* ```/.exec(source)?.[1] ?? "";

  return block
    .split("\n")
    .map((line) => line.replace(/^ \*(?: |$)/, ""))
    .filter((line) => !/^\/\/ [\w-]+\.css\.ts$/.test(line))
    .join("\n")
    .trim();
};

// A file below its comment and its imports.
const bodyOf = (file: string): string =>
  readFileSync(path.join(import.meta.dirname, "docs", file), "utf8")
    .replace(/^(?:\/\/.*\n)*(?:import .*\n)+/, "")
    .replaceAll(/;$/gm, "")
    .trim();

describe("a module comment's example", () => {
  it("of ViewTransition is test/docs/view-transition.css.ts", () => {
    expect(exampleOf("ViewTransition.ts")).toBe(bodyOf("view-transition.css.ts"));
  });

  it.effect("of ViewTransition is built with nothing refused", () =>
    Effect.gen(function* () {
      const modules = {
        "/app/page.css.ts": () => ({
          ground: Surface.ground("docsGround", { fill: "#ffffff", ink: "#171717" }),
        }),
        "/app/card.css.ts": () => ({ ...transition }),
      };

      const refused = yield* Effect.gen(function* () {
        const compiled = yield* compile(Object.keys(modules));

        return yield* appRefused(compiled, both);
      }).pipe(Effect.provide(table(modules)));

      expect(refused.map((each) => diagnose(each).message)).toEqual([]);
    }),
  );
});
