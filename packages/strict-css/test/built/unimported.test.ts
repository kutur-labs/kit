// Runs in Node and opens Chromium, Firefox and WebKit on `vite dev`. The claim: a style module's
// rules are in the page for as long as a module of the page imports it, and no longer where the
// server can tell that none does. Where it cannot tell, the rules stay.

import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "@effect/vitest";
import { chromium, firefox, webkit, type Browser, type Page } from "playwright";
import { createServer, type ViteDevServer } from "vite";

import { strictCss } from "../../src/Vite.ts";
import { cleared, copied } from "../compiler/app.ts";
import { connected, edits, type Edits } from "./edits.ts";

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

// A style module whose rules leave the page with the edit a test makes, and a module that
// imports it: the page has had the server's answer once they are gone.
const aside = (name: string) => ({
  [`${name}/aside.ts`]: `import { aside } from "./aside.css.ts";

document.body.setAttribute("data-aside", aside);
`,
  [`${name}/aside.css.ts`]: `import * as Look from "@kutur-kit/strict-css/Look";

export const aside = Look.make({ marginBlockStart: "1px" });
`,
});

// A page whose style module is made from a module that is no style module, and imported under
// an address with a query alone.
const queried = {
  ...renamed(fromPlain, "plain", "queried"),
  "queried/first.ts": importing.replace("./box.css.ts", "./box.css.ts?v=2"),
  "queried/second.ts": nothing,
};

// A page that imports one style module under two addresses.
const twice = {
  ...pageOf("twice"),
  ...aside("twice"),
  "twice/second.ts": `import "./aside.ts";\n${importing.replace("./box.css.ts", "./box.css.ts?v=2")}`,
};

// A page that imports a style module itself and through a module that imports nothing else.
const beside = {
  ...pageOf("beside"),
  "beside/second.ts": `import "./wrapper.ts";\n`,
  "beside/wrapper.ts": importing,
};

// A page whose entry is imported by a module it imports.
const cycled = {
  ...renamed(fromPlain, "plain", "cycled"),
  "cycled/main.ts": `import "./cycle.ts";
import "./first.ts";
import "./second.ts";

if (import.meta.hot) import.meta.hot.accept();
`,
  "cycled/cycle.ts": `import "./main.ts";\n`,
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

// Two pages of one app. Both import a module that imports the style module; the second's
// document asks for that module itself too.
const tabs = {
  ...renamed(wrapped, "wrapped", "tabs"),
  ...aside("tabs"),
  "tabs/first.ts": `import "./wrapper.ts";\nimport "./aside.ts";\n`,
  "tabs/direct.html": documentOf("tabs", ["./main.ts", "./wrapper.ts"]),
};

// A page that imports a module that imports the style module, and imports it again by an
// address it computes: Vite does not read that import, and the browser, which has the module,
// asks the server for nothing.
const computed = {
  ...renamed(wrapped, "wrapped", "computed"),
  "computed/second.ts": `const name = "wrapper";

await import(/* @vite-ignore */ \`./\${name}.ts\`);
`,
};

// A page whose requests name no module that asks: the server cannot tell an import from any
// other request.
const unnamed = {
  ...pageOf("unnamed"),
  "unnamed/index.html": documentOf(
    "unnamed",
    ["./main.ts"],
    `\n    <meta name="referrer" content="no-referrer" />`,
  ),
};

// A page that shows a picture a module imports: the browser asks the server for the picture
// under the address Vite has the import's module by.
const pictured = {
  ...pageOf("pictured"),
  "pictured/second.ts": `${importing}
import dot from "./dot.svg";

const picture = new Image();

picture.src = dot;
picture.addEventListener("load", () => document.body.setAttribute("data-pictured", ""));
document.body.append(picture);
`,
  "pictured/dot.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"><circle cx="2" cy="2" r="2" /></svg>\n`,
};

// A page with a module the server takes its time over, and the page a test opens in its place.
const waiting = {
  ...pageOf("waiting"),
  "waiting/held.ts": nothing,
  ...pageOf("after"),
};

// An app whose style module is in a folder beside the app's root.
const apart = {
  ...renamed(pageOf("app"), "app", "apart/app"),
  "apart/app/first.ts": importing.replace("./box.css.ts", "../beside/box.css.ts"),
  "apart/app/second.ts": nothing,
  "apart/beside/box.css.ts": box,
};

// A page whose style module is imported through a module that takes the style module's hot
// updates itself: Vite does not make it stale with the style module.
const accepting = {
  ...renamed(wrapped, "wrapped", "accepting"),
  "accepting/wrapper.ts": `${importing}
if (import.meta.hot) import.meta.hot.accept("./box.css.ts", () => undefined);
`,
};

// A page whose style module is imported through a module that imports itself too.
const itself = {
  ...renamed(wrapped, "wrapped", "itself"),
  "itself/wrapper.ts": `import * as self from "./wrapper.ts";
${importing}
export const own = (): unknown => self;
`,
};

// A page with a module nothing imports yet. It imports the style module, and a module the server
// takes its time to find.
const early = {
  ...pageOf("early"),
  "early/second.ts": nothing,
  "early/later.ts": `import "./slow.ts";
${importing}
document.body.setAttribute("data-later", "");
`,
  "early/slow.ts": nothing,
};

// A page that asks for a module when a test says so, outside any hot update. The module imports
// by an address it computes the one that imports the style module, which the page has run.
const lazy = (name: string) => ({
  ...renamed(wrapped, "wrapped", name),
  [`${name}/second.ts`]: `Object.assign(globalThis, { late: () => import("./late.ts") });\n`,
  [`${name}/late.ts`]: `const name = "wrapper";

await import(/* @vite-ignore */ \`./\${name}.ts\`);
document.body.setAttribute("data-late", "");
`,
});

// A page with a module that takes hot updates itself, so the page has them after another of its
// modules is gone from the disk.
const gone = {
  ...pageOf("gone"),
  ...aside("gone"),
  "gone/main.ts": `import "./first.ts";
import "./second.ts";
import "./aside.ts";

if (import.meta.hot) import.meta.hot.accept();
`,
  "gone/second.ts": nothing,
  "gone/aside.ts": `${aside("gone")["gone/aside.ts"]}
if (import.meta.hot) import.meta.hot.accept();
`,
};

// A page whose document asks for the module that imports the style module, which a module of
// another page of the app imports until an edit.
const entered = {
  ...renamed(wrapped, "wrapped", "entered"),
  "entered/entry.html": documentOf("entered", ["./wrapper.ts"]),
};

// A page that keeps the addresses Vite tells it of as it takes modules away.
const pruning = {
  ...renamed(unmade, "unmade", "pruning"),
  ...aside("pruning"),
  "pruning/tokens.css.ts": tokens("pruning"),
  "pruning/main.ts": `import "./first.ts";
import "./second.ts";
import "./aside.ts";

if (import.meta.hot) {
  import.meta.hot.accept();
  import.meta.hot.on("vite:beforePrune", ({ paths }) => {
    document.body.setAttribute(
      "data-pruned",
      [document.body.getAttribute("data-pruned") ?? "", ...paths].join(" ").trim(),
    );
  });
}
`,
};

const pages = ["one", "both", "again", "deleted", "reloaded"] as const;

// What the page says to the server after each hot update.
const question = "strict-css:held";

// A promise settled from outside it.
const gate = () => {
  let settle = (): void => undefined;

  const opened = new Promise<void>((done) => {
    settle = done;
  });

  return { opened, open: () => settle() };
};

afterAll(cleared);

describe.each(["chromium", "firefox", "webkit"] as const)("%s", (name) => {
  let root = "";
  let server: ViteDevServer | undefined;
  let browser: Browser | undefined;
  let page: Page | undefined;
  let files: Edits | undefined;

  let drawn = 0;

  // The server's answer for one module of the `waiting` page: a test learns when the server was
  // asked for it, and the server holds it back until the test lets it go.
  const asked = gate();
  const freed = gate();
  // Opened once the browser has given that request up.
  const given = gate();

  // The server's answer for the module a `lazy` page asks for later, held back before Vite has
  // made the module, as a middleware that asks another server first holds it.
  const late = {
    lazy: { asked: gate(), freed: gate() },
    bare: { asked: gate(), freed: gate() },
  };

  // The server's answer to a request for a module of the `fetched` page that names no script,
  // as a test runner's that reads a module's code, held back.
  const fetched = { asked: gate(), freed: gate() };

  // Vite's second search for the module `early/later.ts` imports, held back. The plugin reads a
  // module's imports first; Vite reads them next, as it writes their addresses into the module.
  const slow = { searches: 0, asked: gate(), freed: gate() };

  const tab = (): Page => page ?? expect.fail("No page.");

  const watched = (): Edits => files ?? expect.fail("No server.");

  // An edit the server of the tests' app hears of, or one another server of a test does.
  const written = (file: string, text: string, by = watched()): Promise<void> =>
    by.written(path.join(root, file), text);

  const removed = (file: string): Promise<void> => watched().removed(path.join(root, file));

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
  const settled = async (file: string, more = "", by = watched()): Promise<void> => {
    const mark = `settled-${drawn++}`;

    await written(file, `${more}document.title = ${JSON.stringify(mark)};\n`, by);
    await tab().waitForFunction((wanted) => document.title === wanted, mark, { timeout: 20_000 });
  };

  // The page's next question, as the server hears it.
  const questioned = (): Promise<void> => {
    const heard = gate();
    const hot = server?.environments.client.hot;

    const listener = (): void => {
      hot?.off(question, listener);
      heard.open();
    };

    hot?.on(question, listener);

    return heard.opened;
  };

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
      ...pruning,
      ...queried,
      ...twice,
      ...beside,
      ...cycled,
      ...together,
      ...tabs,
      ...computed,
      ...unnamed,
      ...waiting,
      ...pictured,
      ...apart,
      ...early,
      ...lazy("lazy"),
      ...lazy("bare"),
      ...gone,
      ...renamed(wrapped, "wrapped", "fetched"),
      ...accepting,
      ...itself,
      ...renamed(computed, "computed", "restarted"),
      ...renamed(fromPlain, "plain", "mended"),
      ...renamed(fromPlain, "plain", "refused"),
      ...entered,
    });

    server = await createServer({
      configFile: false,
      root,
      // The copy's own, as in hmr.test.ts.
      cacheDir: path.join(root, "node_modules/.vite"),
      logLevel: "silent",
      plugins: [
        {
          name: "before",
          // Before Vite's own search, which finds a module of the app.
          enforce: "pre",
          async resolveId(source, importer) {
            if (source !== "./slow.ts" || importer?.endsWith("/early/later.ts") !== true) return;

            slow.searches += 1;

            if (slow.searches !== 2) return;

            slow.asked.open();
            await slow.freed.opened;
          },
          // A browser names what a request is for only to an origin it trusts: this machine, or
          // one served over TLS. A dev server opened by an address of the network is told
          // nothing, and neither is this one of the `bare` page's requests.
          configureServer(dev) {
            dev.middlewares.use((request, _, next) => {
              if (request.url?.startsWith("/bare/") === true) {
                request.headers["sec-fetch-dest"] = undefined;
              }

              next();
            });
          },
        },
        strictCss(),
        {
          name: "held",
          configureServer(dev) {
            dev.middlewares.use((request, response, next) => {
              const [, folder, file] = /^\/(\w+)\/(\w+)\.ts/.exec(request.url ?? "") ?? [];

              if (folder === "waiting" && file === "held") response.once("close", given.open);

              if (
                folder === "fetched" &&
                file === "wrapper" &&
                request.headers["sec-fetch-dest"] === "empty"
              ) {
                fetched.asked.open();
                void fetched.freed.opened.then(next);

                return;
              }

              if ((folder !== "lazy" && folder !== "bare") || file !== "late") {
                next();

                return;
              }

              late[folder].asked.open();
              void late[folder].freed.opened.then(next);
            });
          },
          async transform(_, id) {
            if (!id.endsWith("/waiting/held.ts")) return;

            asked.open();
            await freed.opened;
          },
        },
      ],
      server: { port: 0, host: "127.0.0.1" },
    });

    await server.listen();
    files = edits(server);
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
    await removed("deleted/box.css.ts");
    await settled("deleted/first.ts");

    expect(await held()).toEqual([]);
    expect(await kept()).toBe(true);
  });

  it("draws no rules of a style module nothing imports after a reload", async () => {
    await opened("reloaded");
    await settled("reloaded/first.ts");
    await settled("reloaded/second.ts");
    await padded("0px");
    const ready = connected(tab());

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

  it("draws the rules again through a module that takes the style module's updates itself", async () => {
    await opened("accepting");
    await settled("accepting/first.ts");
    await padded("0px");

    expect(await held()).toEqual([]);

    await written("accepting/first.ts", wrapped["wrapped/first.ts"]);
    await padded("32px");

    expect(await held()).toEqual(["accepting/box.css.ts"]);
    expect(await kept()).toBe(true);
  });

  it("takes the rules away when the module that imported the style module imports itself", async () => {
    await opened("itself");
    await settled("itself/first.ts");
    await padded("0px");

    expect(await held()).toEqual([]);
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

  it.each([
    ["mended", "export const gap = ;\n"],
    ["refused", fromPlain["plain/values.ts"].replace("32px", "6fathom")],
  ] as const)(
    "draws the fix of a module a style module is made from that an edit broke (%s)",
    async (folder, broken) => {
      await opened(folder);

      const failed = tab().waitForEvent("console", {
        predicate: (message) => message.text().includes("Failed to reload"),
        timeout: 20_000,
      });

      await written(`${folder}/values.ts`, broken);
      await failed;
      await written(`${folder}/values.ts`, fromPlain["plain/values.ts"].replace("32px", "48px"));
      await padded("48px");

      expect(await kept()).toBe(true);
    },
  );

  it("draws an edit in a page whose document asks for a module another page dropped", async () => {
    await opened("entered");
    await settled("entered/first.ts");
    await padded("0px");
    await opened("entered", tab(), server, "entry.html");
    await written("entered/box.css.ts", box.replace("32px", "48px"));
    await padded("48px");
  });

  it("tells a page of no address a style module watched a file under", async () => {
    await opened("pruning");
    await written("pruning/box.css.ts", box);
    await settled("pruning/second.ts", importing);
    await settled(
      "pruning/main.ts",
      pruning["pruning/main.ts"].replace('import "./aside.ts";\n', ""),
    );

    expect(
      await tab().evaluate(() => document.body.getAttribute("data-pruned")?.split(" ").sort()),
    ).toEqual(["/pruning/aside.ts"]);
  });

  it("draws an edit of a style module in a folder beside the app's root", async () => {
    const beside = await createServer({
      configFile: false,
      root: path.join(root, "apart/app"),
      cacheDir: path.join(root, "apart/.vite"),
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

  it("keeps the rules in a page whose document asks for the module another page drops", async () => {
    const other = (await browser?.newPage()) ?? expect.fail("No browser.");

    try {
      await opened("tabs");
      await opened("tabs", other, server, "direct.html");

      expect(await held(other)).toEqual(["tabs/aside.css.ts", "tabs/box.css.ts"]);

      await settled("tabs/first.ts");
      // The rules another module brought are gone: the server's answer has reached this page.
      await expect.poll(() => held(other), { timeout: 20_000 }).toEqual(["tabs/box.css.ts"]);
      await padded("32px", other);
    } finally {
      await other.close();
    }
  });

  it("keeps the rules while a module of the page imports by an address it computes", async () => {
    await opened("computed");
    await settled("computed/first.ts");
    // The update of a second edit follows the server's answer to the page after the first.
    await settled("computed/first.ts");

    expect(await held()).toEqual(["computed/box.css.ts"]);
    await padded("32px");

    // No module computes an address any more, and none imports the module.
    await settled("computed/second.ts");
    await padded("0px");

    expect(await held()).toEqual([]);
    expect(await kept()).toBe(true);
  });

  it("keeps the rules where a page's requests do not name the module that imports", async () => {
    await opened("unnamed");
    await settled("unnamed/first.ts");
    await settled("unnamed/second.ts");
    // The update of another edit follows the server's answer to the page after the last.
    await settled("unnamed/second.ts");

    expect(await held()).toEqual(["unnamed/box.css.ts"]);
    await padded("32px");
    expect(await kept()).toBe(true);
  });

  it("takes the rules away in a page that shows a picture a module imports", async () => {
    await opened("pictured");
    await tab().waitForFunction(() => document.body.hasAttribute("data-pictured"), undefined, {
      timeout: 20_000,
    });
    await settled("pictured/first.ts");
    await settled("pictured/second.ts");
    await padded("0px");

    expect(await held()).toEqual([]);
    expect(await kept()).toBe(true);
  });

  it("takes the rules away after a page left before the server had answered it", async () => {
    try {
      await opened("waiting");
      await tab().evaluate('void import("/waiting/held.ts").catch(() => undefined)');
      await asked.opened;
      // The browser gives the request up: the answer the server ends with is no module's code.
      await opened("after");
      await given.opened;
      // The server goes on with the module, and proves nothing until it has made it.
      freed.open();
      await settled("after/first.ts");
      await settled("after/second.ts");
      await padded("0px");

      expect(await held()).toEqual([]);
    } finally {
      freed.open();
    }
  });

  it("keeps the rules a module brings that the server was making when the last import went", async () => {
    try {
      await opened("early");
      // Vite makes a module before a browser asks for it, where a module that imports it is
      // made.
      void server?.environments.client.warmupRequest("/early/later.ts");
      await slow.asked.opened;

      const heard = questioned();

      await settled("early/first.ts");
      await heard;
      await written("early/second.ts", `import "./later.ts";\n`);
      slow.freed.open();
      await tab().waitForFunction(() => document.body.hasAttribute("data-later"), undefined, {
        timeout: 20_000,
      });
      // The update of a second edit follows the server's answer to the page after the first.
      await settled("early/first.ts");
      await settled("early/first.ts");

      expect(await held()).toEqual(["early/box.css.ts"]);
      await padded("32px");
      expect(await kept()).toBe(true);
    } finally {
      slow.freed.open();
    }
  });

  it("keeps the rules a module brought that is gone from the disk and imported still", async () => {
    await opened("gone");

    // The update fails: the module the entry imports is not there. The page runs it still.
    const failed = tab().waitForEvent("console", {
      predicate: (message) => message.text().includes("Failed to reload"),
      timeout: 20_000,
    });

    await removed("gone/first.ts");
    await failed;
    await written("gone/aside.ts", `if (import.meta.hot) import.meta.hot.accept();\n`);
    // The rules another module brought are gone: the server's answer has reached the page.
    await expect.poll(() => held(), { timeout: 20_000 }).toEqual(["gone/box.css.ts"]);
    await padded("32px");

    // The module is back, and imports the style module no more.
    await settled("gone/first.ts");
    await padded("0px");

    expect(await held()).toEqual([]);
    expect(await kept()).toBe(true);
  });

  it("draws an edit of what a style module imported under a query alone was made from", async () => {
    await opened("queried");
    await written("queried/values.ts", fromPlain["plain/values.ts"].replace("32px", "48px"));
    await padded("48px");
  });

  it("keeps the rules while one of a style module's two addresses is still imported", async () => {
    await opened("twice");

    expect(await held()).toEqual(["twice/aside.css.ts", "twice/box.css.ts"]);

    await settled("twice/second.ts");
    await expect.poll(() => held(), { timeout: 20_000 }).toEqual(["twice/box.css.ts"]);
    await padded("32px");
    expect(await kept()).toBe(true);
  });

  it("takes the rules away when a module dropped before held the style module's last import", async () => {
    await opened("beside");
    await settled("beside/second.ts");
    await padded("32px");
    await settled("beside/first.ts");
    await padded("0px");

    expect(await held()).toEqual([]);
    expect(await kept()).toBe(true);
  });

  it("draws an edit in a page whose entry is imported by a module it imports", async () => {
    await opened("cycled");
    await written("cycled/values.ts", fromPlain["plain/values.ts"].replace("32px", "48px"));
    await padded("48px");
  });

  it("keeps the rules while the server has yet to answer a request no import makes", async () => {
    try {
      await opened("fetched");
      await tab().evaluate('void fetch("/fetched/wrapper.ts")');
      await fetched.asked.opened;

      const heard = questioned();

      await settled("fetched/first.ts");
      await heard;
      // A server that takes the module for one only imports ask for has answered the page by
      // the next update.
      await settled("fetched/first.ts");
      fetched.freed.open();
      await settled("fetched/first.ts");
      await settled("fetched/first.ts");

      expect(await held()).toEqual(["fetched/box.css.ts"]);
      await padded("32px");
      expect(await kept()).toBe(true);
    } finally {
      fetched.freed.open();
    }
  });

  it("keeps the rules while a module the browser kept from an earlier server computes an address", async () => {
    // What the browser sent with each request for the module, to hold its copy against.
    const marks: Array<string | undefined> = [];

    const served = (port: number): Promise<ViteDevServer> =>
      createServer({
        configFile: false,
        root: path.join(root, "restarted"),
        cacheDir: path.join(root, "node_modules/.vite-restarted"),
        logLevel: "silent",
        plugins: [
          strictCss(),
          {
            name: "marks",
            configureServer(dev) {
              dev.middlewares.use((request, _, next) => {
                if (request.url?.startsWith("/second.ts") === true) {
                  marks.push(request.headers["if-none-match"]);
                }

                next();
              });
            },
          },
        ],
        server: { port, strictPort: true, host: "127.0.0.1" },
      });

    const visited = async (address: string): Promise<void> => {
      const ready = connected(tab());

      await tab().goto(address);
      await ready;
      await padded("32px");
    };

    // A server the browser has the page's modules from, and one that has answered nothing yet
    // for the same address. The second is made before the first ends, so that it listens there
    // at once.
    const again = async (): Promise<readonly [address: string, later: ViteDevServer]> => {
      const earlier = await served(0);

      try {
        await earlier.listen();

        const address = earlier.resolvedUrls?.local[0] ?? "";

        await visited(address);
        await tab().goto("about:blank");

        return [address, await served(Number(new URL(address).port))];
      } finally {
        await earlier.close();
      }
    };

    const [address, later] = await again();

    try {
      await later.listen();

      const by = edits(later);

      await visited(address);

      // The server said the browser's copy stands, and sent no code.
      expect(marks.map((mark) => mark !== undefined)).toEqual([false, true]);

      await settled("restarted/first.ts", "", by);
      await settled("restarted/first.ts", "", by);

      expect(await held()).toEqual(["box.css.ts"]);
      await padded("32px");

      // No module computes an address any more, and none imports the module.
      await settled("restarted/second.ts", "", by);
      await padded("0px");

      expect(await held()).toEqual([]);
    } finally {
      await later.close();
    }
  });

  // The last: where one fails, a module that computes an address is imported still, and the
  // server proves nothing to the tests after it.
  it.each(["lazy", "bare"] as const)(
    "keeps the rules while the server has yet to answer a module that computes an address (%s)",
    async (folder) => {
      const { asked: reached, freed: answered } = late[folder];

      try {
        await opened(folder);
        await tab().evaluate("void globalThis.late()");
        await reached.opened;

        const heard = questioned();

        await settled(`${folder}/first.ts`);
        await heard;
        // A server that does not wait for the module has answered the page by the next update.
        await settled(`${folder}/first.ts`);
        answered.open();
        await tab().waitForFunction(() => document.body.hasAttribute("data-late"), undefined, {
          timeout: 20_000,
        });
        await settled(`${folder}/first.ts`);
        await settled(`${folder}/first.ts`);

        expect(await held()).toEqual([`${folder}/box.css.ts`]);
        await padded("32px");

        // No module computes an address any more, and none imports the module.
        await settled(`${folder}/second.ts`);
        await padded("0px");

        expect(await held()).toEqual([]);
        expect(await kept()).toBe(true);
      } finally {
        answered.open();
      }
    },
  );
});
