// Runs in Node and opens Chromium, Firefox and WebKit on `vite dev`. The claim: a style module's
// rules are in the page for as long as a module of the page imports it, and no longer where the
// server can tell that none does. Where it cannot tell, the rules stay.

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

// A page's document: a probe, and the modules it asks for itself.
const documentOf = (
  name: string,
  scripts: ReadonlyArray<string>,
  head = "",
): string => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />${head}
    <title>${name}</title>
  </head>
  <body>
    <div data-probe="box">box</div>
${scripts.map((src) => `    <script type="module" src="${src}"></script>`).join("\n")}
  </body>
</html>
`;

// One page of the app, in a folder of its own: two modules import one style module, and the
// probe keeps the class the first of them gave it, so it shows whether the rules are there.
const pageOf = (name: string) => ({
  [`${name}/index.html`]: documentOf(name, ["./main.ts"]),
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

// A style module of tokens another is made from. The pages are one app, where two groups
// written alike under one label are refused, so each page's group has a label of its own.
const tokens = (label: string): string => `import * as Look from "@kutur-kit/strict-css/Look";
import * as Token from "@kutur-kit/strict-css/Token";

export const space = Token.vars(${JSON.stringify(label)}, { gap: "32px" });

export const pad = Look.make({ paddingBlockStart: space.gap });
`;

// A page whose style module is made from another style module, which a module of the page
// imports too: the token's value is in the rules of both.
const madeFrom = {
  ...pageOf("made"),
  "made/first.ts": `import { pad } from "./tokens.css.ts";

document.body.setAttribute("data-pad", pad);
`,
  "made/tokens.css.ts": tokens("space"),
  "made/box.css.ts": `import * as Look from "@kutur-kit/strict-css/Look";

import { space } from "./tokens.css.ts";

export const box = Look.make({ paddingInlineStart: space.gap });
`,
};

// A page whose style module is imported through a module that imports nothing else of it.
const wrapped = {
  ...pageOf("wrapped"),
  "wrapped/first.ts": `import "./wrapper.ts";\n`,
  "wrapped/second.ts": `export {};\n`,
  "wrapped/wrapper.ts": importing,
};

// A page whose style module is made from a module that is no style module.
const fromPlain = {
  ...pageOf("plain"),
  "plain/values.ts": `export const gap = "32px";\n`,
  "plain/box.css.ts": `import * as Look from "@kutur-kit/strict-css/Look";

import { gap } from "./values.ts";

export const box = Look.make({ paddingInlineStart: gap });
`,
};

// A page whose style module is made from another style module that no module of the page
// imports.
const fromStyle = {
  ...pageOf("styled"),
  "styled/tokens.css.ts": tokens("styled"),
  "styled/box.css.ts": madeFrom["made/box.css.ts"],
};

// A page with two style modules, each imported by a module of the page, one made from the
// other until an edit: the body wears the class of the one that stays.
const unmade = {
  ...pageOf("unmade"),
  "unmade/first.ts": `import { pad } from "./tokens.css.ts";

document.body.className = pad;
`,
  "unmade/tokens.css.ts": tokens("unmade"),
  "unmade/box.css.ts": madeFrom["made/box.css.ts"],
};

const renamed = (files: Readonly<Record<string, string>>, from: string, to: string) =>
  Object.fromEntries(
    Object.entries(files).map(([file, text]) => [file.replace(`${from}/`, `${to}/`), text]),
  );

const nothing = `export {};\n`;

// A page whose style module is made from a module that is no style module, and imported under
// an address with a query alone.
const queried = {
  ...renamed(fromPlain, "plain", "queried"),
  "queried/first.ts": importing.replace("./box.css.ts", "./box.css.ts?v=2"),
  "queried/second.ts": nothing,
};

// A page with two style modules, each made from a module of its own.
const together = {
  ...pageOf("together"),
  "together/first.ts": `import * as Drawing from "@kutur-kit/strict-css/Drawing";

import { box } from "./box.css.ts";
import { pad } from "./pad.css.ts";
import { wear } from "./probe.ts";

wear(\`\${Drawing.make(box)[0]} \${Drawing.make(pad)[0]}\`);
`,
  "together/second.ts": nothing,
  "together/inline.ts": `export const gap = "32px";\n`,
  "together/block.ts": `export const gap = "33px";\n`,
  "together/box.css.ts": `import * as Look from "@kutur-kit/strict-css/Look";

import { gap } from "./inline.ts";

export const box = Look.make({ paddingInlineStart: gap });
`,
  "together/pad.css.ts": `import * as Look from "@kutur-kit/strict-css/Look";

import { gap } from "./block.ts";

export const pad = Look.make({ paddingBlockStart: gap });
`,
};

// An app whose style module is in a folder beside the app's root.
const apart = {
  ...renamed(pageOf("app"), "app", "apart/app"),
  "apart/app/first.ts": importing.replace("./box.css.ts", "../beside/box.css.ts"),
  "apart/app/second.ts": nothing,
  "apart/beside/box.css.ts": box,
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
  const padded = (value: string, on = tab()) =>
    on.waitForFunction(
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
  const held = (on = tab()): Promise<ReadonlyArray<string>> =>
    on.evaluate(() =>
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

  // The page that loads next has its socket to the server open: an update the server sends
  // before that never reaches the page.
  const connected = (on = tab()) =>
    on.waitForEvent("console", {
      predicate: (message) => message.text() === "[vite] connected.",
      timeout: 20_000,
    });

  const opened = async (
    folder: string,
    on = tab(),
    from = server,
    file = "index.html",
  ): Promise<void> => {
    const ready = connected(on);

    await on.goto(`${from?.resolvedUrls?.local[0] ?? ""}${folder}/${file}`);
    await ready;
    await padded("32px", on);
    await on.evaluate(() => {
      document.documentElement.setAttribute("data-kept", "");
    });
  };

  beforeAll(async () => {
    root = await copied(`unimported-${name}`, {
      ...Object.fromEntries(pages.flatMap((each) => Object.entries(pageOf(each)))),
      ...madeFrom,
      ...wrapped,
      ...fromPlain,
      ...fromStyle,
      ...unmade,
      ...queried,
      ...together,
      ...apart,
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
    const ready = connected();

    await tab().reload();
    await ready;
    await settled("reloaded/first.ts");

    expect(await held()).toEqual([]);
    expect(await kept()).toBe(false);
  });

  it("takes away the rules of a style module that only another style module still reads", async () => {
    await opened("made");

    expect(await held()).toEqual(["made/box.css.ts", "made/tokens.css.ts"]);

    await settled("made/first.ts");
    await expect.poll(() => held(), { timeout: 20_000 }).toEqual(["made/box.css.ts"]);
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

  it("takes the rules away when the module that imports the style module is imported no more", async () => {
    await opened("wrapped");
    await settled("wrapped/first.ts");
    await padded("0px");

    expect(await held()).toEqual([]);

    // A module that imports the wrapper again draws the rules again.
    await written("wrapped/first.ts", wrapped["wrapped/first.ts"]);
    await padded("32px");

    expect(await held()).toEqual(["wrapped/box.css.ts"]);
    expect(await kept()).toBe(true);
  });

  it("leaves the rules out when a module the style module was made from is edited", async () => {
    await opened("plain");
    await settled("plain/first.ts");
    await settled("plain/second.ts");
    await padded("0px");
    await written("plain/values.ts", fromPlain["plain/values.ts"].replace("32px", "48px"));
    await settled("plain/first.ts");

    expect(await held()).toEqual([]);

    await written("plain/first.ts", importing);
    await padded("48px");

    expect(await held()).toEqual(["plain/box.css.ts"]);
    expect(await kept()).toBe(true);
  });

  it("leaves the rules out when a style module the style module was made from is edited", async () => {
    await opened("styled");
    await settled("styled/first.ts");
    await settled("styled/second.ts");
    await padded("0px");
    await written(
      "styled/tokens.css.ts",
      fromStyle["styled/tokens.css.ts"].replace('gap: "32px"', 'gap: "40px"'),
    );
    await settled("styled/first.ts");

    expect(await held()).toEqual([]);

    await written("styled/first.ts", importing);
    await padded("40px");

    expect(await held()).toEqual(["styled/box.css.ts"]);
    expect(await kept()).toBe(true);
  });

  it("draws an edit of a style module that another style module is made from no more", async () => {
    await opened("unmade");
    await written("unmade/box.css.ts", box);
    await settled("unmade/second.ts", importing);
    await written(
      "unmade/tokens.css.ts",
      unmade["unmade/tokens.css.ts"].replace('gap: "32px"', 'gap: "40px"'),
    );
    await tab().waitForFunction(
      () => getComputedStyle(document.body).paddingBlockStart === "40px",
      undefined,
      { timeout: 20_000 },
    );

    expect(await held()).toEqual(["unmade/box.css.ts", "unmade/tokens.css.ts"]);
    expect(await kept()).toBe(true);
  });

  it("draws an edit of a style module in a folder beside the app's root", async () => {
    const beside = await createServer({
      configFile: false,
      root: path.join(root, "apart/app"),
      logLevel: "silent",
      plugins: [strictCss()],
      server: { port: 0, host: "127.0.0.1" },
    });

    try {
      await beside.listen();
      await opened("", tab(), beside);
      await written("apart/beside/box.css.ts", box.replace("32px", "48px"));
      await padded("48px");
    } finally {
      await beside.close();
    }
  });

  it("draws the edits of two modules written at once, each in its style module", async () => {
    await opened("together");
    await Promise.all([
      written("together/inline.ts", together["together/inline.ts"].replace("32px", "50px")),
      written("together/block.ts", together["together/block.ts"].replace("33px", "60px")),
    ]);
    await tab().waitForFunction(
      () => {
        const probe = document.querySelector('[data-probe="box"]');
        const style = probe === null ? undefined : getComputedStyle(probe);

        return style?.paddingInlineStart === "50px" && style.paddingBlockStart === "60px";
      },
      undefined,
      { timeout: 20_000 },
    );
  });

  it("draws an edit of what a style module imported under a query alone was made from", async () => {
    await opened("queried");
    await written("queried/values.ts", fromPlain["plain/values.ts"].replace("32px", "48px"));
    await padded("48px");
  });
});
