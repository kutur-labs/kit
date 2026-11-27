// Every page in each of the core's variations, the set its README has apps run: it loads, hydrates
// the server's HTML as the server sent it, logs no error, and its `main` passes the core's audit
// and axe-core, closed and then with each overlay overlays.ts declares for it open. The header and
// sidebar around it are the same on every page, so they are checked on the home page alone. Each
// test drives its own page in the shared Chromium, so a variation's tests run concurrently.
import { variations } from "@kutur-kit/effect-ui-stylex/testing";
import { describe, expect, it } from "vitest";

import {
  duplicateIds,
  findings,
  hydration,
  slugs,
  useGallery,
  variationNamed,
  type Hydration,
} from "./gallery.ts";
import { overlays, type Overlay } from "./overlays.ts";

const { open } = useGallery();

const paths = ["/", ...slugs.map((slug) => `/${slug}`)];

const content = { root: "main" } as const;

const shell = { root: "body", exclude: "main" } as const;

const untouched = { discarded: [], created: [], patched: [] };

// What a page's own mounts change before the app marks itself hydrated, which hydration did not
// do: one pattern for the elements a mount draws and one for the attributes it writes, as
// `recordHydration` lists them. A ScrollArea measures its overflow as it mounts. It then draws the
// scrollbars, thumbs and corner the overflow needs, and writes what it measured on its root,
// viewport and content: the overflow attributes, the sizes in `style` and the viewport's
// `tabindex`. The server measures nothing, so its HTML has none of them.
const measuredByMounts = new Map(
  Object.entries({
    "/scroll-area": {
      created:
        /^<div (?:data-(?:has-)?overflow-[xy](?:-(?:start|end))?="" )*(?:aria-hidden="true" data|data-orientation="(?:vertical|horizontal)" data-scroll-area-thumb-)/,
      patched:
        /^(?:style|tabindex|data-(?:has-)?overflow-[xy](?:-(?:start|end))?): .* on <div role="(?:presentation|region)" /,
    },
    // A Menubar draws its root as the bar's tab stop until it mounts, on the server too, and then
    // gives the stop to its first trigger. It draws nothing more.
    "/menubar": {
      created: /^(?!)/,
      patched:
        /^tabindex: (?:"0" → null, on <div aria-label="Editor" role="menubar" |"-1" → "0", on <button id="[^"]*_Menu_2j_File_2l_-trigger-0" )/,
    },
  } satisfies Readonly<Record<string, Readonly<{ created: RegExp; patched: RegExp }>>>),
);

// What hydration itself changed: the record without what the page's mounts are known to change.
const hydrated = (path: string, recorded: Hydration | undefined): Hydration | undefined => {
  const mounts = measuredByMounts.get(path);

  return recorded === undefined || mounts === undefined
    ? recorded
    : {
        discarded: recorded.discarded,
        created: recorded.created.filter((element) => !mounts.created.test(element)),
        patched: recorded.patched.filter((change) => !mounts.patched.test(change)),
      };
};

describe.concurrent.each(variations)("in the $name variation", (variation) => {
  it.for(paths)("hydrates %s cleanly and passes the checks", async (path, { expect }) => {
    const { page, errors } = await open(path, variation);

    expect(hydrated(path, await hydration(page))).toEqual(untouched);
    expect(await duplicateIds(page)).toEqual([]);
    expect(errors).toEqual([]);
    expect(await findings(page, content)).toEqual([]);
  });

  const opened = Object.entries(overlays).flatMap(([path, list]) =>
    list.flatMap((overlay: Overlay) =>
      (overlay.isOfferedIn?.(variation) ?? true) ? [{ path, name: overlay.name, overlay }] : [],
    ),
  );

  // What opened is counted again after the audit, which fails the test if it closed before.
  it.for(opened)(
    "passes the checks on $path with $name open",
    async ({ path, overlay }, { expect }) => {
      const { page, errors } = await open(path, variation);
      const shown = await overlay.open(page);
      const count = await shown.count();

      expect(await findings(page, { root: overlay.root })).toEqual([]);
      expect(await shown.count()).toBe(count);
      expect(count).toBeGreaterThan(0);
      expect(errors).toEqual([]);
    },
  );

  it("passes the checks in the header and sidebar", async ({ expect }) => {
    const { page } = await open("/", variation);

    expect(await findings(page, shell)).toEqual([]);
  });
});

it("declares overlays only for pages the gallery has", () => {
  expect(Object.keys(overlays).filter((path) => !paths.includes(path))).toEqual([]);
});

// The check above reads `untouched` from a page the server and the client agree on. These load a
// document that differs from what the client renders, which Effect UI repairs without a word.
describe("a document that differs from the client's render", () => {
  const light = variationNamed("light");

  it("is reported with the attribute hydration changed", async () => {
    const { page } = await open("/button", light, {
      rewrite: (html) => html.replace("<h1 ", '<h1 lang="pl" '),
    });

    expect(await hydration(page)).toEqual({
      discarded: [],
      created: [],
      patched: [expect.stringMatching(/^lang: "pl" → null, on <h1 /)],
    });
  });

  // Effect UI keeps the element and puts the client's text in the place of the server's.
  it("is reported with the text hydration changed", async () => {
    const { page, errors } = await open("/button", light, {
      rewrite: (html) => html.replace(/(<h1 [^>]*>)[^<]*(<\/h1>)/, "$1Sent by the server$2"),
    });

    expect(await page.locator("h1").textContent()).toBe("Button");
    expect(errors).toEqual([]);
    expect(await hydration(page)).toEqual({
      discarded: [],
      created: [],
      patched: [
        expect.stringMatching(/^text: "Sent by the server" → null, in <h1 /),
        expect.stringMatching(/^text: null → "Button", in <h1 /),
      ],
    });
  });

  it("is reported with the elements hydration threw away and built", async () => {
    const { page } = await open("/button", light, {
      rewrite: (html) => html.replace(/<h1 ([^>]*)>([^<]*)<\/h1>/, "<h2 $1>$2</h2>"),
    });

    const changed = await hydration(page);

    expect(changed?.discarded.some((element) => element.startsWith("<h2 "))).toBe(true);
    expect(changed?.created.some((element) => element.startsWith("<h1 "))).toBe(true);
  });
});
