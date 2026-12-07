// The size of the built gallery, held to budgets: `pnpm test:browser` runs this after `build`.
//
// The gallery is the comparison with StyleX. The same 44 pages were built with
// @kutur-kit/effect-ui-stylex (StyleX 0.19.2) at commit c2fbfe9, the last that had it, and
// measured the same way: the stylesheet and the scripts of dist/client/assets, and every page
// as the server entry renders it. Those numbers are `stylex` below; the package and its
// measurements are in git history and in packages/effect-ui/scratchpad/reference. A size above
// StyleX's fails, but for the scripts' bytes before compression, which are 7,436 above it (0.8%):
// see `held`. So does one above `held`, which is a little over what the build measures now, so
// growth is a decision: raise the number in the change that grows it.
//
// The scripts hold the gallery's own pages, which are most of them. A page added to the
// gallery grows `js` past both limits: measure the page list of the comparison again, or take
// the scripts out of it.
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

const stylex = {
  cssBytes: 84_332,
  cssGzip: 13_003,
  jsBytes: 933_578,
  jsGzip: 317_367,
  classBytes: 2_060_902,
  htmlGzip: 249_656,
};

// Measured: 54,172 / 10,386, 941,014 / 314,070, 784,579 and 182,358. The scripts grew by 6,841
// bytes when a recipe began to carry the expression its part's inline style must match, which
// the seal reads where an element is built: 53 recipes of the gallery have one. They grew by
// 7,564 more, and 1,404 gzipped, when a compiled look and recipe became frozen (one function a
// style module and a call an export, 7,013 bytes) and the runtime came to read an element once
// and write its class where it is built (551). That put the scripts 7,436 bytes above StyleX's
// before compression, and left them 3,297 under gzipped, which is what a page downloads: the
// limit on their bytes is their own, and the comparison holds the rest.
const held = {
  cssBytes: 54_600,
  cssGzip: 10_460,
  jsBytes: 941_600,
  jsGzip: 314_600,
  classBytes: 792_000,
  htmlGzip: 183_200,
};

// The sizes held to StyleX's: all but the scripts' bytes before compression.
const compared = names.filter((name) => name !== "jsBytes");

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
  it.effect(
    "is smaller than StyleX drew it where a page downloads it, and within what it measured last",
    () =>
      Effect.gen(function* () {
        const sizes = yield* measured;

        // Each size over its limit, with what was measured.
        const over = (limit: typeof stylex, of: ReadonlyArray<(typeof names)[number]> = names) =>
          of.flatMap((name) => (sizes[name] > limit[name] ? [[name, sizes[name]]] : []));

        expect(over(stylex, compared)).toEqual([]);
        expect(over(held)).toEqual([]);
        // A build that drew next to nothing would pass both.
        expect(sizes.classBytes).toBeGreaterThan(held.classBytes / 2);
        expect(sizes.cssBytes).toBeGreaterThan(held.cssBytes / 2);
      }),
  );
});
