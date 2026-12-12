// Runs in Node: the script the package build makes of the audit's page program
// (scripts/audit-page.ts). Two builds of one source write the same bytes, the script is a
// classic script with no import, and it runs and answers in a page that can load nothing.

import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { Script } from "node:vm";

import { afterAll, describe, expect, it } from "@effect/vitest";
import { Effect, Layer, Schema } from "effect";
import { chromium } from "playwright";

import * as Audit from "../../src/Audit.ts";

// The pages here are drawn by hand, with no style module of a build: no statements to read.
const hosted = (page: Audit.PlaywrightPage) =>
  Layer.mergeAll(
    Audit.layerPlaywright(page),
    Audit.layerStatementsNone({ because: "the pages are drawn by hand" }),
  );

const root = path.join(import.meta.dirname, "../..");

const made: Array<string> = [];

afterAll(async () => {
  await Promise.all(made.map((directory) => rm(directory, { recursive: true, force: true })));
});

const PageScript = Schema.Struct({ source: Schema.String, version: Schema.String });

// The script one build writes, read back as the module `#audit-page` is.
const bundled = async () => {
  const out = await mkdtemp(path.join(tmpdir(), "strict-css-audit-page-"));
  made.push(out);
  execFileSync("node", ["scripts/audit-page.ts", out], { cwd: root, stdio: "ignore" });
  const text = await readFile(path.join(out, "audit-page.js"), "utf8");
  const exported: unknown = await import(path.join(out, "audit-page.js"));

  return { text, ...Schema.decodeUnknownSync(PageScript)(exported) };
};

describe("the audit's page script", () => {
  it("is the same bytes from two builds, and a classic script with no import", async () => {
    const [first, second] = [await bundled(), await bundled()];

    expect(second.text).toBe(first.text);
    expect(first.version).toMatch(/^\d+\.\d+\.\d+.*\+[0-9a-f]{16}$/);
    expect(first.source).toContain(first.version);
    expect(() => new Script(first.source)).not.toThrow();
    expect(() => new Script("import 'x';")).toThrow();
  }, 120_000);

  it.effect("answers a run in a page whose every request is aborted", () =>
    Effect.gen(function* () {
      const browser = yield* Effect.acquireRelease(
        Effect.promise(() => chromium.launch()),
        (opened) => Effect.promise(() => opened.close()),
      );

      const page = yield* Effect.promise(() => browser.newPage());
      const requested: Array<string> = [];

      yield* Effect.promise(() =>
        page.route("**/*", (route) => {
          requested.push(route.request().url());

          return route.abort();
        }),
      );

      const findings = yield* Effect.gen(function* () {
        yield* Effect.promise(() =>
          page.setContent(
            `<button role="checkbox" aria-checked="false" aria-label="Terms" id="terms" style="width: 44px; height: 44px; border: 2px solid #c8c8c8; background: #fff"></button>`,
          ),
        );

        return yield* Audit.run();
      }).pipe(Effect.provide(hosted(page)));

      expect(findings.map(({ at }) => at)).toEqual(['button#terms "Terms"']);
      expect(requested).toEqual([]);
    }),
  );
});
