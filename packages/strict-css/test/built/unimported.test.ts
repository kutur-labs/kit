// Runs in Node and opens Chromium, Firefox and WebKit on `vite dev`. The claim: a style module's
// rules are in the page for as long as a module of the page imports it, and no longer.

import { rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "@effect/vitest";
import { chromium, firefox, webkit, type Browser, type Page } from "playwright";
import { createServer, type ViteDevServer } from "vite";

import { strictCss } from "../../src/Vite.ts";
import { cleared, copied } from "../compiler/app.ts";

const engines = { chromium, firefox, webkit };

const importing = `import * as Drawing from "@kutur-kit/strict-css/Drawing";

import { box } from "./box.css.ts";
import { wear } from "./probe.ts";

wear(Drawing.make(box)[0]);
`;

const box = `import * as Look from "@kutur-kit/strict-css/Look";

export const box = Look.make({ paddingInlineStart: "32px" });
`;

// One page of the app, in a folder of its own: two modules import one style module, and the
// probe keeps the class the first of them gave it, so it shows whether the rules are there.
const pageOf = (name: string) => ({
  [`${name}/index.html`]: `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>${name}</title>
  </head>
  <body>
    <div data-probe="box">box</div>
    <script type="module" src="./main.ts"></script>
  </body>
</html>
`,
  [`${name}/main.ts`]: `import "./first.ts";
import "./second.ts";

if (import.meta.hot) import.meta.hot.accept();
`,
  [`${name}/probe.ts`]: `export const wear = (classes: string): void => {
  const probe = document.querySelector('[data-probe="box"]');

  if (probe !== null) probe.className = classes;
};
`,
  [`${name}/first.ts`]: importing,
  [`${name}/second.ts`]: importing,
  [`${name}/box.css.ts`]: box,
});

// A page whose style module is made from another style module, which a module of the page
// imports too: the token's value is in the rules of both.
const madeFrom = {
  ...pageOf("made"),
  "made/first.ts": `import { pad } from "./tokens.css.ts";

document.body.setAttribute("data-pad", pad);
`,
  "made/tokens.css.ts": `import * as Look from "@kutur-kit/strict-css/Look";
import * as Token from "@kutur-kit/strict-css/Token";

export const space = Token.vars("space", { gap: "32px" });

export const pad = Look.make({ paddingBlockStart: space.gap });
`,
  "made/box.css.ts": `import * as Look from "@kutur-kit/strict-css/Look";

import { space } from "./tokens.css.ts";

export const box = Look.make({ paddingInlineStart: space.gap });
`,
};

const pages = ["one", "both", "again", "deleted", "reloaded"] as const;

afterAll(cleared);

describe.each(["chromium", "firefox", "webkit"] as const)("%s", (name) => {
  let root = "";
  let server: ViteDevServer | undefined;
  let browser: Browser | undefined;
  let page: Page | undefined;

  let edits = 0;

  const tab = (): Page => page ?? expect.fail("No page.");

  const written = (file: string, text: string): Promise<void> =>
    writeFile(path.join(root, file), text);

  // Waits until the probe's padding is a value. A page that never draws it times out.
  const padded = (value: string) =>
    tab().waitForFunction(
      (wanted) => {
        const probe = document.querySelector('[data-probe="box"]');

        return probe !== null && getComputedStyle(probe).paddingInlineStart === wanted;
      },
      value,
      { timeout: 20_000 },
    );

  // A mark on the document's root, which no module writes: a reload would lose it.
  const kept = (): Promise<boolean> =>
    tab().evaluate(() => document.documentElement.hasAttribute("data-kept"));

  // The style modules whose rules the page holds.
  const held = (): Promise<ReadonlyArray<string>> =>
    tab().evaluate(() =>
      Array.from(document.querySelectorAll("style[data-strict-css]"), (style) =>
        String(style.getAttribute("data-strict-css")),
      )
        .filter((id) => id.endsWith(".css.ts"))
        .sort(),
    );

  // An edit of a module that reads no style module, and the wait until the page has drawn it:
  // the page has had every update of the edits before it.
  const settled = async (file: string, more = ""): Promise<void> => {
    const mark = `settled-${edits++}`;

    await written(file, `${more}document.title = ${JSON.stringify(mark)};\n`);
    await tab().waitForFunction((wanted) => document.title === wanted, mark, { timeout: 20_000 });
  };

  const opened = async (folder: (typeof pages)[number] | "made"): Promise<void> => {
    await tab().goto(`${server?.resolvedUrls?.local[0] ?? ""}${folder}/index.html`);
    await padded("32px");
    await tab().evaluate(() => {
      document.documentElement.setAttribute("data-kept", "");
    });
  };

  beforeAll(async () => {
    root = await copied(`unimported-${name}`, {
      ...Object.fromEntries(pages.flatMap((each) => Object.entries(pageOf(each)))),
      ...madeFrom,
    });

    server = await createServer({
      configFile: false,
      root,
      logLevel: "silent",
      plugins: [strictCss()],
      server: { port: 0, host: "127.0.0.1" },
    });

    await server.listen();
    browser = await engines[name].launch();
    page = await browser.newPage();
  });

  afterAll(async () => {
    await browser?.close();
    await server?.close();
  });

  it("keeps the rules while one of two modules still imports the style module", async () => {
    await opened("one");
    await settled("one/first.ts");
    await settled("one/second.ts", importing);

    expect(await held()).toEqual(["one/box.css.ts"]);
    await padded("32px");
    expect(await kept()).toBe(true);
  });

  it("takes the rules away when the last module stops importing the style module", async () => {
    await opened("both");
    await settled("both/first.ts");
    await settled("both/second.ts");
    await padded("0px");

    expect(await held()).toEqual([]);
    expect(await kept()).toBe(true);
  });

  it("leaves the rules out when the style module is edited, until it is imported again", async () => {
    await opened("again");
    await settled("again/first.ts");
    await settled("again/second.ts");
    await padded("0px");
    await written("again/box.css.ts", box.replace("32px", "48px"));
    await settled("again/first.ts");

    expect(await held()).toEqual([]);

    await written("again/first.ts", importing);
    await padded("48px");

    expect(await held()).toEqual(["again/box.css.ts"]);
    expect(await kept()).toBe(true);
  });

  it("leaves the rules out when the style module is deleted after its imports", async () => {
    await opened("deleted");
    await settled("deleted/first.ts");
    await settled("deleted/second.ts");
    await padded("0px");
    await rm(path.join(root, "deleted/box.css.ts"));
    await settled("deleted/first.ts");

    expect(await held()).toEqual([]);
    expect(await kept()).toBe(true);
  });

  it("draws no rules of a style module nothing imports after a reload", async () => {
    await opened("reloaded");
    await settled("reloaded/first.ts");
    await settled("reloaded/second.ts");
    await padded("0px");
    await tab().reload();
    await settled("reloaded/first.ts");

    expect(await held()).toEqual([]);
    expect(await kept()).toBe(false);
  });

  it("takes away the rules of a style module that only another style module still reads", async () => {
    await opened("made");

    expect(await held()).toEqual(["made/box.css.ts", "made/tokens.css.ts"]);

    await settled("made/first.ts");
    await expect.poll(held, { timeout: 20_000 }).toEqual(["made/box.css.ts"]);
    // The style module still made from it follows an edit of it.
    await written(
      "made/tokens.css.ts",
      madeFrom["made/tokens.css.ts"].replace('gap: "32px"', 'gap: "40px"'),
    );
    await padded("40px");
    await settled("made/first.ts");

    expect(await held()).toEqual(["made/box.css.ts"]);
    expect(await kept()).toBe(true);
  });
});
