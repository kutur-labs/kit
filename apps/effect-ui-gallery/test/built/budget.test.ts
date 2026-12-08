// The size of the built gallery, held to budgets: `pnpm test:browser` runs this after `build`.
//
// A size above `held` fails. `held` is a little over what the build measures now, so growth
// is a decision: raise the number in the change that grows it.
//
// The scripts hold the gallery's own pages, which are most of them: a page added to the
// gallery grows `js` past its limit.
import { readdirSync, readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { vi } from "vitest";

import { loadServerEntry } from "../serve.ts";

const dist = new URL("../../dist/", import.meta.url);

// The pages of the comparison: the gallery as it was when both sides drew it.
const pages = [
  "accordion",
  "alert-dialog",
  "autocomplete",
  "avatar",
  "button",
  "calendar",
  "checkbox",
  "checkbox-group",
  "collapsible",
  "combobox",
  "date-field",
  "date-picker",
  "dialog",
  "drawer",
  "field",
  "fieldset",
  "file-drop",
  "form",
  "input",
  "menu",
  "menubar",
  "meter",
  "navigation-menu",
  "number-field",
  "otp-field",
  "overview",
  "popover",
  "preview-card",
  "progress",
  "radio-group",
  "range-calendar",
  "scroll-area",
  "select",
  "separator",
  "slider",
  "switch",
  "tabs",
  "time-field",
  "toast",
  "toggle",
  "toggle-group",
  "toolbar",
  "tooltip",
  "virtual-list",
];

const names = ["cssBytes", "cssGzip", "jsBytes", "jsGzip", "classBytes", "htmlGzip"] as const;

// Measured: 53,953 / 10,333, 941,012 / 314,083, 784,555 and 182,336.
const held = {
  cssBytes: 54_600,
  cssGzip: 10_460,
  jsBytes: 941_600,
  jsGzip: 314_600,
  classBytes: 792_000,
  htmlGzip: 183_200,
};

const gzip = (bytes: Uint8Array): number => gzipSync(bytes, { level: 9 }).length;

const assets = (extension: string): Buffer => {
  const directory = new URL("client/assets/", dist);

  return Buffer.concat(
    readdirSync(directory)
      .filter((file) => file.endsWith(extension))
      .sort()
      .map((file) => readFileSync(new URL(file, directory))),
  );
};

// A calendar draws the month of the day it is rendered on, and a month has four to six weeks.
// 2026-12-05T12:00:00Z.
const day = 1_796_472_000_000;

const measured = Effect.gen(function* () {
  vi.useFakeTimers({ toFake: ["Date"], now: day });

  const handler = yield* Effect.promise(() => loadServerEntry(new URL("server/fetch.js", dist)));

  const rendered = yield* Effect.forEach(pages, (name) =>
    Effect.promise(async () => {
      const response = await handler.fetch(
        new Request(`http://localhost${name === "overview" ? "/" : `/${name}`}`, {
          headers: { accept: "text/html" },
        }),
      );

      return response.text();
    }),
  );

  vi.useRealTimers();

  const css = assets(".css");
  const js = assets(".js");

  return {
    cssBytes: css.length,
    cssGzip: gzip(css),
    jsBytes: js.length,
    jsGzip: gzip(js),
    // What the pages spend on naming their rules: the text of every class attribute.
    classBytes: rendered
      .flatMap((html) => Array.from(html.matchAll(/\sclass="([^"]*)"/g), ([, value = ""]) => value))
      .reduce((sum, value) => sum + value.length, 0),
    htmlGzip: rendered.reduce((sum, html) => sum + gzip(Buffer.from(html)), 0),
  };
});

describe("the built gallery", () => {
  it.effect("is within what it measured last", () =>
    Effect.gen(function* () {
      const sizes = yield* measured;

      // Each size over its limit, with what was measured.
      const over = names.flatMap((name) => (sizes[name] > held[name] ? [[name, sizes[name]]] : []));

      expect(over).toEqual([]);
      // A build that drew next to nothing would pass.
      expect(sizes.classBytes).toBeGreaterThan(held.classBytes / 2);
      expect(sizes.cssBytes).toBeGreaterThan(held.cssBytes / 2);
    }),
  );
});
