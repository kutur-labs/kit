// What the tests of the Playwright host share, each file in a worker of its own: a browser of the
// engine under test, a server of a few pages and the host itself. The hooks here become those of
// the file that calls for them.

import { createServer, type Server, type ServerResponse } from "node:http";

import { afterAll, beforeAll, expect } from "@effect/vitest";
import { Effect, Layer, Predicate } from "effect";
import { chromium, firefox, webkit, type Browser, type BrowserType, type Page } from "playwright";

import * as Audit from "../../src/Audit.ts";

// The pages here are drawn by hand, with no style module of a build: no statements to read.
export const hosted = (page: Audit.PlaywrightPage) =>
  Layer.mergeAll(
    Audit.layerPlaywright(page),
    Audit.layerStatementsNone({ because: "the pages are drawn by hand" }),
  );

/** The page with members of its own, as a test has the driver fail, wait or note what it does. */
export const driven = (page: Page, own: Partial<Audit.PlaywrightPage>): Audit.PlaywrightPage => ({
  addInitScript: page.addInitScript.bind(page),
  evaluate: page.evaluate.bind(page),
  screenshot: page.screenshot.bind(page),
  viewportSize: page.viewportSize.bind(page),
  setViewportSize: page.setViewportSize.bind(page),
  locator: page.locator.bind(page),
  keyboard: page.keyboard,
  mouse: page.mouse,
  touchscreen: page.touchscreen,
  ...own,
});

export const rejected = <A, E, R>(effect: Effect.Effect<A, E, R>, defect: string) =>
  effect.pipe(
    Effect.match({
      onFailure: (failure) => failure,
      onSuccess: () => expect.fail("Audit missed " + defect),
    }),
  );

const engines = { chromium, firefox, webkit } satisfies Record<string, BrowserType>;

export const html = (body: string) =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Audit</title></head><body>${body}</body></html>`;

// A button of an author's fill and white text that keeps the engine's own focus ring, on a white
// page: the ring WCAG exempts and the build takes.
export const own = `<button id="own" style="background: #1d4ed8; color: #ffffff; border: 0; padding: 12px 16px">First</button>`;

export type Engine = keyof typeof engines;

/** A page by its path, with the Content-Security-Policy it is served under. */
type Pages = ReadonlyMap<string, { readonly body: string; readonly csp: string | undefined }>;

/** Starts the server on a free port. Returns its address. */
const listening = async (server: Server) => {
  await new Promise<void>((done) => {
    server.listen(0, "127.0.0.1", done);
  });

  const address = server.address();

  if (address === null || Predicate.isString(address)) throw new Error("The server has no port.");

  return `http://127.0.0.1:${address.port}`;
};

/** Serves one file, of which the first half arrives and the rest once `finish` is called. */
export const holding = (type: string, file: Buffer) =>
  Effect.acquireRelease(
    Effect.promise(async () => {
      const half = file.length >> 1;
      const held: Array<ServerResponse> = [];

      const server = createServer((_, response) => {
        response.writeHead(200, { "Content-Type": type, "Content-Length": file.length });
        response.write(file.subarray(0, half));
        held.push(response);
      });

      const finish = () => {
        for (const response of held) response.end(file.subarray(half));
      };

      return { address: await listening(server), finish, server };
    }),
    ({ server }) =>
      Effect.promise(async () => {
        const closed = new Promise((done) => server.close(done));
        server.closeAllConnections();
        await closed;
      }),
  );

/** Serves the pages while the file's tests run. Returns what gives the address. */
export const serving = (pages: Pages) => {
  let server: Server | undefined;
  let origin = "";

  beforeAll(async () => {
    server = createServer((request, response) => {
      const found = pages.get(request.url ?? "");

      if (found === undefined) {
        response.statusCode = 404;
        response.end();

        return;
      }

      response.setHeader("Content-Type", "text/html");

      if (found.csp !== undefined) response.setHeader("Content-Security-Policy", found.csp);
      response.end(html(found.body));
    });

    origin = await listening(server);
  });

  afterAll(async () => {
    await new Promise((done) => server?.close(done));
  });

  return () => origin;
};

/** Starts the engine's browser while the tests run. Returns what opens a page of it. */
export const opening = (engine: Engine) => {
  let browser: Browser | undefined;

  beforeAll(async () => {
    browser = await engines[engine].launch();
  });

  afterAll(async () => {
    await browser?.close();
  });

  // A page of its own for each test, with the host layer built before its first document.
  return (variation: Audit.VariationName = "light") =>
    Effect.acquireRelease(
      Effect.promise(async () => {
        const { context } = Audit.variation(variation);

        if (browser === undefined) throw new Error("No browser.");

        return browser.newPage({
          ...context,
          // Firefox emulates no touch screen.
          hasTouch: engine === "firefox" ? false : context.hasTouch,
        });
      }),
      (page) => Effect.promise(() => page.close()),
    );
};
