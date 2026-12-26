// Edits of an app's files under `vite dev`, as a test makes them, and the page that draws them.
//
// Two things lose an edit before the server's plugins hear of it, and both are a test's doing:
//
// - Vite's watcher reports one change of a file in 50 ms and drops the others, with no report
//   after the last. On Linux a write is reported within a millisecond and a page has drawn it
//   some ten later, so a test that writes a file again once the page shows the edit before is
//   inside that time. On macOS the report alone takes longer.
// - The server sends an update to the pages whose socket it holds. A page has loaded before its
//   socket is open, and an edit made in between is sent to no one.
//
// The watcher says nothing of a file written before it has read the app's folder, and has no
// way to ask whether it has. These edits are for a server a browser has loaded a page from,
// which takes longer.

import type { ConsoleMessage, Page } from "playwright";
import type { ViteDevServer } from "vite";

import { rm, writeFile } from "node:fs/promises";
import { setTimeout as later } from "node:timers/promises";

// Longer than the 50 ms the watcher drops a file's changes for. Counted from the watcher's
// report, which it makes after it starts its own count.
const dropped = 60;

export interface Edits {
  /** Writes a file once the watcher takes a change of it, and waits for the watcher's report. */
  readonly written: (file: string, text: string) => Promise<void>;
  /** Removes a file, and waits for the watcher's report, which on Linux is 100 ms late. */
  readonly removed: (file: string) => Promise<void>;
}

/** The edits of the files a server watches, each given by its whole path. */
export const edits = (server: ViteDevServer): Edits => {
  const { watcher } = server;
  // By file, when the watcher last reported it.
  const reports = new Map<string, number>();

  watcher.on("all", (_, file) => {
    reports.set(file, performance.now());
  });

  const reported = (file: string, events: ReadonlyArray<string>): Promise<void> =>
    new Promise((done) => {
      const listener = (event: string, changed: string): void => {
        if (changed !== file || !events.includes(event)) return;

        watcher.off("all", listener);
        done();
      };

      watcher.on("all", listener);
    });

  return {
    written: async (file, text) => {
      const last = reports.get(file);
      const wait = last === undefined ? 0 : Math.ceil(last + dropped - performance.now());

      if (wait > 0) await later(wait);

      // A file written where there was none is added.
      const report = reported(file, ["add", "change"]);

      await writeFile(file, text);
      await report;
    },
    removed: async (file) => {
      const report = reported(file, ["unlink"]);

      await rm(file);
      await report;
    },
  };
};

/**
 * The page that loads next has its socket to the server open. Vite's client says so when the
 * server greets the socket. Asked for before the page is sent to an address.
 */
export const connected = (page: Page): Promise<ConsoleMessage> =>
  page.waitForEvent("console", {
    predicate: (message) => message.text() === "[vite] connected.",
    timeout: 20_000,
  });
