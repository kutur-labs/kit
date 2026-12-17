// Runs in Node: an app built with the plugin, served, and audited through Playwright with the
// statements its build wrote. The app draws one case a page, chosen by the address's query: a
// page that keeps what its looks state, and one that draws text in a Surface.decor.

import type { Server } from "node:http";

import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import * as NodeServices from "@effect/platform-node/NodeServices";
import { afterAll, beforeAll, expect, it } from "@effect/vitest";
import { Effect, Layer, Schema } from "effect";
import { chromium, type Browser } from "playwright";
import { build } from "vite";

import * as Audit from "../../src/Audit.ts";
import { strictCss } from "../../src/Vite.ts";
import { cleared, copied } from "../compiler/app.ts";
import { serving } from "./pages.ts";

const style = `import * as Focus from "@kutur-kit/strict-css/Focus";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Surface from "@kutur-kit/strict-css/Surface";
import * as Token from "@kutur-kit/strict-css/Token";

export const palette = Token.vars("statementsPalette", { bg: "#ffffff", fg: "#171717" });
export const ground = Surface.ground("statementsGround", { fill: palette.bg, ink: palette.fg });
export const page = Surface.page(ground);
export const track = Surface.decor({ fill: "#d4d4d4" });
export const delegate = Look.merge(Focus.delegated, Look.make({ display: "block" }));
export const ring = Focus.within({when:"focus-within", color:palette.fg,width:"2px",gap:"2px"});
export const label = Look.make({ color: palette.fg });
`;

const main = `import { delegate, ring, label, page, track } from "./statements.css.ts";

const cases = {
  orphan: \`<button class="\${delegate[0]}">Save</button>\`,
  nested: \`<div class="\${ring[0]}"><button class="\${delegate[0]}">Save</button></div>\`,
  passing: \`<div class="\${track[0]}" style="height: 4px"></div><p class="\${label[0]}">Saved</p>\`,
  decor: \`<div id="track" class="\${track[0]}">50%</div>\`,
};

document.documentElement.className = page[0];
document.body.style.margin = "0";
document.body.innerHTML = \`<main>\${cases[new URL(location.href).searchParams.get("case") ?? "passing"]}</main>\`;
`;

let root = "";

let server: Server | undefined;

let origin = "";

let browser: Browser | undefined;

beforeAll(async () => {
  root = await copied("audit-statements", { "statements.css.ts": style, "main.ts": main });
  await build({
    configFile: false,
    root,
    logLevel: "silent",
    plugins: [strictCss()],
    build: { outDir: "dist" },
  });
  ({ origin, server } = await serving(path.join(root, "dist")));
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => {
  await browser?.close();
  await new Promise((done) => server?.close(done));
  await cleared();
});

const statementsFile = () => path.join(root, "dist/.vite/strict-css-statements.json");

// The page of a case, audited with the statements read from `file`.
const audited = (kase: string, file: string) =>
  Effect.gen(function* () {
    const page = yield* Effect.acquireRelease(
      Effect.promise(async () => (browser ?? expect.fail("No browser.")).newPage()),
      (opened) => Effect.promise(() => opened.close()),
    );

    return yield* Effect.gen(function* () {
      yield* Effect.promise(() => page.goto(`${origin}/index.html?case=${kase}`));

      return yield* Audit.run({ rules: ["Statement", "Nesting"] });
    }).pipe(
      Effect.provide(
        Layer.mergeAll(Audit.layerPlaywright(page), Audit.layerStatementsFile(file)).pipe(
          Layer.provide(NodeServices.layer),
        ),
      ),
    );
  }).pipe(Effect.scoped);

it.effect("passes a page that keeps what its looks state", () =>
  Effect.gen(function* () {
    expect(yield* audited("passing", statementsFile())).toEqual([]);
  }),
);

it.effect("reports text in a Surface.decor, found by the classes the build named", () =>
  Effect.gen(function* () {
    const findings = yield* audited("decor", statementsFile());

    expect(findings.map(({ at, reason }) => ({ at, reason }))).toEqual([
      {
        at: 'div#track "50%"',
        reason: Audit.StatementReason.cases.TextFound.make({ text: "50%", color: "#171717" }),
      },
    ]);
    expect(findings.every(Audit.Finding.guards.Statement)).toBe(true);
  }),
);

it.effect("fails with StatementsStale where the page links another build's stylesheet", () =>
  Effect.gen(function* () {
    const manifest = yield* Schema.decodeEffect(Schema.fromJsonString(Audit.Manifest))(
      yield* Effect.promise(() => readFile(statementsFile(), "utf8")),
    );

    const other = path.join(root, "other-statements.json");

    yield* Effect.promise(() =>
      writeFile(other, JSON.stringify({ ...manifest, stylesheet: "/assets/strict-00000000.css" })),
    );

    const error = yield* Effect.flip(audited("passing", other));

    expect(error._tag).toBe("AuditError");
    expect(error.reason._tag).toBe("StatementsStale");
  }),
);

it.effect("fails with StatementsUnreadable where no file is at the path", () =>
  Effect.gen(function* () {
    const missing = path.join(root, "dist/.vite/missing.json");
    const error = yield* Effect.flip(audited("passing", missing));

    expect(error.reason._tag).toBe("StatementsUnreadable");
  }),
);

it("writes the statements where no chunk, page or stylesheet names them", async () => {
  const files = await readdir(path.join(root, "dist"), { recursive: true, encoding: "utf8" });

  const shipped = files.filter(
    (file) => /\.(?:js|css|html)$/.test(file) && !file.startsWith(".vite"),
  );

  expect(shipped.length).toBeGreaterThan(0);

  for (const file of shipped) {
    const text = await readFile(path.join(root, "dist", file), "utf8");

    expect(text).not.toContain("strict-css-statements");
    expect(text).not.toContain("kkprobe");
    expect(text).not.toContain('"drawings"');
  }
});

it.effect("checks the ancestor of a delegated focus ring", () =>
  Effect.gen(function* () {
    expect(yield* audited("nested", statementsFile())).toEqual([]);
    const findings = yield* audited("orphan", statementsFile());
    expect(findings.map((f) => f.reason._tag)).toEqual(["FocusDelegation"]);
  }),
);
