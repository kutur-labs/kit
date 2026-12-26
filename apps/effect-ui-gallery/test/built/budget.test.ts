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
// The check of contrast: 54,168 / 10,455, 935,301 / 313,157, 800,483 and 182,849. A calendar's
// today dot is an element of its own (`::after`), as the build reads no image under text: its
// nine classes on every day are 15,120 of the class text (785,363 with the dot as an image) and
// 278 bytes of the gzipped pages; the surfaces, the placeholder of every field and the
// statements are the rest.
// The other checks of what is owed: 55,420 / 10,642 of CSS. The durations of what moves are
// lists beside the fades' (`moves` of tokens.css.ts, 0s under reduced motion, three tokens with
// their default and its query), and the calendars, the drawer's grip and a held solid fill
// answer forced colors.
// Round b1 of their verification: 55,407 / 10,630 of CSS and 935,362 / 313,180 of JS, measured
// with `gzip -9` as below (the comment above had 55,420 / 10,642; HEAD measured 55,371 / 10,627
// before this round). A segment of Tabs sets its fill and a solid hover its forced answer; the
// tooltip's keys are no longer faded.
// Surfaces, focus, forced colors and motion by construction, and round c1 of their verification:
// 59,060 bytes of CSS, the font faces' 3,447 among them. The two rounds before c1 raised it to
// 58,750 and left this test unrun, as `test:browser` stopped at the browser project's failures;
// round c1 adds a range's picked days under forced colors and a tooltip's pair (310, of which the
// pair was 56).
// Round c2: 59,060 bytes of CSS, the font faces' 3,443 among them (3,447 was written). The
// tooltip's pair stays: the engines draw the label in the page's pair without it, but axe-core
// reads the author's text over the forced fill, and the forced-colors-dark audit of /tooltip
// fails without it.
// The audit's pixels: 59,358 / 10,718 of CSS. A toast's ring is drawn in the text color with a
// halo of its fill, so it stands apart from the page text the stack lies over.
// Every key classed (packages/strict-css/scratchpad/design/keys/SPEC.md): 59,968 / 10,857 of CSS.
// An animation writes its delay, count, direction and fill beside its name and duration, so a
// look of animations replaces another's whole (the popups' entry, the bar's sweep, the tabs'
// mask), and `Motion.animations.none` writes every one of them where a popup opens instantly.
// Token group ids (packages/strict-css/scratchpad/design/token-ids/SPEC.md): 60,109 of CSS once
// the groups' ids hold a hash; the 9 bytes were not traced (size is no constraint now).
// Contracts per component (packages/strict-css/scratchpad/design/contracts/SPEC.md): 60,583 /
// 10,916 of CSS. The shell's resting buttons and the Button page's link draw their own fill with
// their text, as an override is read over every variant of the button (size is no constraint now).
// Forced colors, scrollable tabs and header clearance bring CSS to 60,612 bytes, 11,437 gzipped.
// Effect 4.2.2 and the mark of a calendar's focused day under forced colors: 60,781 bytes of CSS,
// and 944,186 / 321,068 of JS (size is no constraint now).
// The popups bring their trigger into view as they open: 945,246 / 321,388 of JS.
// One whose trigger is out of the window shows in the middle of it, and a trigger in a box that
// snaps is sought twice: 61,324 / 11,580 of CSS and 946,747 / 321,855 of JS.
const held = {
  cssBytes: 61_500,
  cssGzip: 11_700,
  jsBytes: 947_500,
  jsGzip: 322_200,
  classBytes: 805_000,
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
