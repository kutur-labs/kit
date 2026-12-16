// Runs in Node: the README's Playwright example (test/guide/audit/playwright.ts) against two
// pages it serves, one that passes in every variation and one whose checkbox edge is faint.

import type { Server } from "node:http";

import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterAll, beforeAll, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import * as Audit from "../../src/Audit.ts";
import { audited, BrowserFailed, PageNotServed } from "../guide/audit/playwright.ts";
import { serving } from "./pages.ts";

const html = (body: string) =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Audit</title><style>body { margin: 0; font: 16px/1.5 sans-serif; } button { min-inline-size: 44px; min-block-size: 44px; }</style></head><body><main>${body}</main></body></html>`;

let directory = "";

let server: Server | undefined;

let origin = "";

beforeAll(async () => {
  directory = await mkdtemp(path.join(tmpdir(), "strict-css-audit-guide-"));
  await writeFile(
    path.join(directory, "passing.html"),
    html(`<p>Saved drafts</p><button>Save</button>`),
  );
  await writeFile(
    path.join(directory, "faint.html"),
    html(
      `<button role="checkbox" aria-checked="false" aria-label="Terms" id="terms" style="border: 2px solid #c8c8c8; background: #fff; forced-color-adjust: none"></button>`,
    ),
  );
  // The statements of a build that draws nothing: these pages are drawn by hand.
  await writeFile(
    path.join(directory, "statements.json"),
    JSON.stringify({
      version: 1,
      stylesheet: null,
      report: [],
      overrides: [],
      surfaced: [],
      surfaces: [],
      drawings: [],
    }),
  );
  ({ origin, server } = await serving(directory));
});

afterAll(async () => {
  await new Promise((done) => server?.close(done));
  await rm(directory, { recursive: true, force: true });
});

it.effect(
  "passes a page in every variation",
  () => audited(`${origin}/passing.html`, path.join(directory, "statements.json")),
  120_000,
);

it.effect(
  "fails with the findings of a page whose checkbox edge is faint",
  () =>
    Effect.gen(function* () {
      const failed = yield* Effect.flip(
        audited(`${origin}/faint.html`, path.join(directory, "statements.json")),
      );

      expect(failed).toBeInstanceOf(Audit.AuditFailed);
      // The first variation, light, names itself.
      expect(failed.message).toBe(
        `${origin}/faint.html (light, fine pointer, 1280px wide):\n` +
          'button#terms "Terms" has an edge of 1.67:1 against what is behind it (#c8c8c8 on #ffffff). A control\'s edge needs 3:1 so people can find it (WCAG 1.4.11). Darken its border, or its fill where it has no border.',
      );
    }),
  120_000,
);

it.effect(
  "fails with PageNotServed where the server answers 404",
  () =>
    Effect.gen(function* () {
      const failed = yield* Effect.flip(
        audited(`${origin}/missing.html`, path.join(directory, "statements.json")),
      );

      expect(failed).toEqual(new PageNotServed({ url: `${origin}/missing.html`, status: 404 }));
      // What a CI log shows of it.
      expect(failed.message).toBe(
        `${origin}/missing.html answered 404, so there is no page to audit.`,
      );
    }),
  120_000,
);

it.effect(
  "fails with BrowserFailed where the browser cannot open the page, with its message",
  () =>
    Effect.gen(function* () {
      // Port 1, which the browser refuses to open.
      const failed = yield* Effect.flip(
        audited("http://127.0.0.1:1/", path.join(directory, "statements.json")),
      );

      expect(failed).toBeInstanceOf(BrowserFailed);
      expect(failed.message).toMatch(
        /^The browser failed: page\.goto: net::ERR_\w+ at http:\/\/127\.0\.0\.1:1\//,
      );
    }),
  120_000,
);
