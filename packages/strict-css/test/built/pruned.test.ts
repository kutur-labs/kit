// Runs in Node and opens Chromium, Firefox and WebKit on `vite dev`. The claim: a style module's
// rules leave the page when the last module that imports it drops it, and stay in every case where
// a module of the page may use them still.

import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "@effect/vitest";
import { chromium, firefox, webkit, type Browser, type Page } from "playwright";
import { createServer, type ViteDevServer } from "vite";

import { strictCss } from "../../src/Vite.ts";
import { cleared, copied } from "../compiler/app.ts";
import { connected, edits, type Edits } from "./edits.ts";

const engines = { chromium, firefox, webkit };

const nothing = `export {};\n`;

const importing = `import * as Drawing from "@kutur-kit/strict-css/Drawing";

import { box } from "./box.css.ts";
import { wear } from "./probe.ts";

wear(Drawing.make(box)[0]);
`;

const box = `import * as Look from "@kutur-kit/strict-css/Look";

export const box = Look.make({ paddingInlineStart: "32px" });
`;

const boxFrom = (file: string): string => `import * as Look from "@kutur-kit/strict-css/Look";

import { gap } from ${JSON.stringify(file)};

export const box = Look.make({ paddingInlineStart: gap });
`;

const gap = (value: string): string => `export const gap = ${JSON.stringify(value)};\n`;

// One page of the app, in a folder of its own: two modules import one style module, and the
// probe keeps the class the first of them gave it, so it shows whether the rules are there.
const pageOf = (name: string, more: Readonly<Record<string, string>> = {}) =>
  Object.fromEntries(
    Object.entries({
      "index.html": `<!doctype html>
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
      "main.ts": `import "./first.ts";
import "./second.ts";

if (import.meta.hot) import.meta.hot.accept();
`,
      "probe.ts": `export const wear = (classes: string): void => {
  const probe = document.querySelector('[data-probe="box"]');

  if (probe !== null) probe.className = classes;
};
`,
      "first.ts": importing,
      "second.ts": nothing,
      "box.css.ts": box,
      ...more,
    }).map(([file, text]) => [`${name}/${file}`, text]),
  );

// A style module of tokens another is made from. The pages are one app, where two groups
// written alike under one label are refused, so each page's group has a label of its own.
const tokens = (label: string, value = "32px"): string =>
  `import * as Look from "@kutur-kit/strict-css/Look";
import * as Token from "@kutur-kit/strict-css/Token";

export const space = Token.vars(${JSON.stringify(label)}, { gap: ${JSON.stringify(value)} });

export const pad = Look.make({ paddingBlockStart: space.gap });
`;

const boxOfTokens = `import * as Look from "@kutur-kit/strict-css/Look";

import { space } from "./tokens.css.ts";

export const box = Look.make({ paddingInlineStart: space.gap });
`;

const padding = `import { pad } from "./tokens.css.ts";

document.body.className = pad;
`;

// The entry keeps the addresses Vite tells the page to prune and to update.
const listening = `import "./first.ts";
import "./second.ts";

if (import.meta.hot) {
  const told = (kind: string, paths: ReadonlyArray<string>): void => {
    const before = document.body.getAttribute("data-told");

    document.body.setAttribute(
      "data-told",
      [...(before === null ? [] : [before]), ...paths.map((each) => kind + " " + each)].join(", "),
    );
  };

  import.meta.hot.accept();
  import.meta.hot.on("vite:beforePrune", ({ paths }) => told("prune", paths));
  import.meta.hot.on("vite:beforeUpdate", ({ updates }) =>
    told("update", updates.map((each) => each.path)),
  );
}
`;

const apps = {
  ...pageOf("both", { "second.ts": importing }),
  ...pageOf("wrapped", { "first.ts": `import "./wrapper.ts";\n`, "wrapper.ts": importing }),
  ...pageOf("again", { "box.css.ts": boxFrom("./gap.ts"), "gap.ts": gap("32px") }),
  ...pageOf("moved"),
  ...pageOf("twice", { "second.ts": importing.replace("./box.css.ts", "./box.css.ts?v=2") }),
  ...pageOf("made", {
    "second.ts": padding,
    "tokens.css.ts": tokens("made"),
    "box.css.ts": boxOfTokens,
  }),
  ...pageOf("told", {
    "main.ts": listening,
    "second.ts": padding,
    "tokens.css.ts": tokens("told"),
    "box.css.ts": boxOfTokens,
  }),
  ...pageOf("queried", {
    "first.ts": importing.replace("./box.css.ts", "./box.css.ts?v=1"),
    "box.css.ts": boxFrom("./gap.ts"),
    "gap.ts": gap("32px"),
  }),
  ...pageOf("together", {
    "first.ts": `import * as Drawing from "@kutur-kit/strict-css/Drawing";

import { box } from "./box.css.ts";
import { pad } from "./pad.css.ts";
import { wear } from "./probe.ts";

wear(\`\${Drawing.make(box)[0]} \${Drawing.make(pad)[0]}\`);
`,
    "inline.ts": gap("32px"),
    "block.ts": gap("33px"),
    "box.css.ts": boxFrom("./inline.ts"),
    "pad.css.ts": boxFrom("./block.ts")
      .replace("const box", "const pad")
      .replace("paddingInlineStart", "paddingBlockStart"),
  }),
  ...pageOf("mended", { "box.css.ts": boxFrom("./gap.ts"), "gap.ts": gap("32px") }),
  ...pageOf("refused", { "box.css.ts": boxFrom("./gap.ts"), "gap.ts": gap("32px") }),
  ...pageOf("gone", {
    "second.ts": `${importing}\nif (import.meta.hot) import.meta.hot.accept();\n`,
  }),
  // An app whose style module, and a module it is made from, are in a folder beside its root.
  ...pageOf("apart/app", { "first.ts": importing.replace("./box.css.ts", "../beside/box.css.ts") }),
  "apart/beside/box.css.ts": boxFrom("./gap.ts"),
  "apart/beside/gap.ts": gap("32px"),
};

afterAll(cleared);

describe.each(["chromium", "firefox", "webkit"] as const)("%s", (name) => {
  let root = "";
  let server: ViteDevServer | undefined;
  let browser: Browser | undefined;
  let page: Page | undefined;
  let files: Edits | undefined;
  let drawn = 0;

  const tab = (): Page => page ?? expect.fail("No page.");

  const written = (file: string, text: string, by = files): Promise<void> =>
    (by ?? expect.fail("No server.")).written(path.join(root, file), text);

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

  // An edit of a module, and the wait until the page has run it. Vite's client takes its
  // messages in turn, so the page has had every message sent before this update. Each edit leaves
  // a mark of its own: the update of a module runs its importers again too.
  const settled = async (file: string, text = nothing): Promise<void> => {
    const mark = `data-settled-${drawn++}`;

    await written(file, `${text}document.body.setAttribute(${JSON.stringify(mark)}, "");\n`);
    await tab().waitForFunction((wanted) => document.body.hasAttribute(wanted), mark, {
      timeout: 20_000,
    });
  };

  const failed = () =>
    tab().waitForEvent("console", {
      predicate: (message) => message.text().includes("Failed to reload"),
      timeout: 20_000,
    });

  const opened = async (folder: string, from = server): Promise<void> => {
    const ready = connected(tab());

    await tab().goto(`${from?.resolvedUrls?.local[0] ?? ""}${folder}`);
    await ready;
    await padded("32px");
    await tab().evaluate(() => {
      document.documentElement.setAttribute("data-kept", "");
    });
  };

  const served = async (at: string, cacheDir: string): Promise<ViteDevServer> => {
    const made = await createServer({
      configFile: false,
      root: at,
      // The copy's own, as in hmr.test.ts.
      cacheDir,
      logLevel: "silent",
      plugins: [strictCss()],
      server: { port: 0, host: "127.0.0.1" },
    });

    return made.listen();
  };

  beforeAll(async () => {
    root = await copied(`pruned-${name}`, apps);
    server = await served(root, path.join(root, "node_modules/.vite"));
    files = edits(server);
    browser = await engines[name].launch();
    page = await browser.newPage();
  });

  afterAll(async () => {
    await browser?.close();
    await server?.close();
  });

  it("takes the rules away when the last module that imports the style module drops it", async () => {
    await opened("both/");
    await settled("both/first.ts");
    // A second update, after what the server sent while the page loaded the first.
    await settled("both/first.ts");

    expect(await held()).toEqual(["both/box.css.ts"]);
    await padded("32px");

    await settled("both/second.ts");
    await padded("0px");

    expect(await held()).toEqual([]);
    expect(await kept()).toBe(true);
  });

  // Vite prunes what a dropped module imports itself and goes no further.
  it("keeps the rules of a style module under a wrapper that nothing imports any more", async () => {
    await opened("wrapped/");
    await settled("wrapped/first.ts");
    await settled("wrapped/first.ts");

    expect(await held()).toEqual(["wrapped/box.css.ts"]);
    await padded("32px");
    expect(await kept()).toBe(true);
  });

  it("leaves the rules out through an edit until the style module is imported again", async () => {
    await opened("again/");
    await settled("again/first.ts");
    await padded("0px");
    await written("again/gap.ts", gap("48px"));
    await settled("again/second.ts");

    expect(await held()).toEqual([]);

    await written("again/first.ts", importing);
    await padded("48px");

    expect(await held()).toEqual(["again/box.css.ts"]);
    expect(await kept()).toBe(true);
  });

  it("keeps the rules when an edit moves the import to another module", async () => {
    const thrown: Array<string> = [];
    const listener = (error: Error): void => void thrown.push(error.message);

    await opened("moved/");
    tab().on("pageerror", listener);

    try {
      // The new module runs in the update that drops the import from the first.
      await written("moved/child.ts", importing);
      await settled("moved/first.ts", `import "./child.ts";\n`);
      await settled("moved/second.ts");

      expect(await held()).toEqual(["moved/box.css.ts"]);
      await padded("32px");

      const failure = failed();

      await written("moved/box.css.ts", "export const box = ;\n");
      await failure;
      await written("moved/box.css.ts", box.replace("32px", "48px"));
      await padded("48px");

      expect(thrown).toEqual([]);

      await settled("moved/child.ts");
      await padded("0px");

      expect(await held()).toEqual([]);
      expect(await kept()).toBe(true);
    } finally {
      tab().off("pageerror", listener);
    }
  });

  it("keeps the rules while one of a style module's two addresses is imported", async () => {
    await opened("twice/");
    await settled("twice/second.ts");
    await settled("twice/second.ts");

    expect(await held()).toEqual(["twice/box.css.ts"]);
    await padded("32px");

    await settled("twice/first.ts");
    await padded("0px");

    expect(await held()).toEqual([]);
    expect(await kept()).toBe(true);
  });

  it("takes away the rules of a style module that only another style module still reads", async () => {
    await opened("made/");

    expect(await held()).toEqual(["made/box.css.ts", "made/tokens.css.ts"]);

    await settled("made/second.ts");
    await expect.poll(held, { timeout: 20_000 }).toEqual(["made/box.css.ts"]);
    // The style module still made from it follows an edit of it, twice.
    await written("made/tokens.css.ts", tokens("made", "40px"));
    await padded("40px");
    await written("made/tokens.css.ts", tokens("made", "48px"));
    await padded("48px");
    await settled("made/second.ts");

    expect(await held()).toEqual(["made/box.css.ts"]);
    expect(await kept()).toBe(true);
  });

  it("tells the page of no address a style module watches a file under", async () => {
    await opened("told/");
    await written("told/tokens.css.ts", tokens("told", "40px"));
    await padded("40px");
    // Made from the tokens no more, so nothing watches them.
    await written("told/box.css.ts", box);
    await padded("32px");
    await settled("told/first.ts");
    await expect.poll(held, { timeout: 20_000 }).toEqual(["told/tokens.css.ts"]);

    const told = await tab().evaluate(() => document.body.getAttribute("data-told")?.split(", "));

    expect(told?.filter((each) => each.startsWith("prune "))).toEqual([
      "prune /told/box.css.ts",
      "prune /told/probe.ts",
    ]);
    expect(told).toContain("update /told/tokens.css.ts");
    expect(told?.filter((each) => each.includes("?"))).toEqual([]);
    expect(await kept()).toBe(true);
  });

  it("draws an edit of what a style module imported under a query alone is made from", async () => {
    await opened("queried/");
    await written("queried/gap.ts", gap("48px"));
    await padded("48px");
    await written("queried/box.css.ts", box.replace("32px", "56px"));
    await padded("56px");

    expect(await kept()).toBe(true);
  });

  it("draws the edits of two modules written at once, each in its style module", async () => {
    await opened("together/");
    await Promise.all([
      written("together/inline.ts", gap("50px")),
      written("together/block.ts", gap("60px")),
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

    expect(await kept()).toBe(true);
  });

  it.each([
    ["mended", "export const gap = ;\n"],
    ["refused", gap("6fathom")],
  ] as const)(
    "draws the fix of a module a style module is made from that an edit broke (%s)",
    async (folder, broken) => {
      await opened(`${folder}/`);

      const failure = failed();

      await written(`${folder}/gap.ts`, broken);
      await failure;
      await written(`${folder}/gap.ts`, gap("48px"));
      await padded("48px");

      expect(await kept()).toBe(true);
    },
  );

  // The page runs a deleted module for as long as its importer does, whose update fails.
  it("keeps the rules a deleted module uses until the module that imports it drops it", async () => {
    await opened("gone/");

    const failure = failed();

    await (files ?? expect.fail("No server.")).removed(path.join(root, "gone/first.ts"));
    await failure;
    await written("gone/second.ts", `if (import.meta.hot) import.meta.hot.accept();\n`);
    await settled("gone/second.ts", `if (import.meta.hot) import.meta.hot.accept();\n`);

    expect(await held()).toEqual(["gone/box.css.ts"]);
    await padded("32px");

    // Another module takes the style module up, and drops it once nothing imports the deleted one.
    await written("gone/second.ts", importing);
    await settled(
      "gone/main.ts",
      `import "./second.ts";\n\nif (import.meta.hot) import.meta.hot.accept();\n`,
    );
    await settled("gone/second.ts");
    await padded("0px");

    expect(await held()).toEqual([]);
    expect(await kept()).toBe(true);
  });

  it("draws the edits of a style module and of what it is made from beside the app's root", async () => {
    const beside = await served(path.join(root, "apart/app"), path.join(root, "apart/.vite"));

    try {
      const by = edits(beside);

      await opened("", beside);
      await written("apart/beside/gap.ts", gap("48px"), by);
      await padded("48px");
      await written("apart/beside/box.css.ts", box.replace("32px", "56px"), by);
      await padded("56px");

      expect(await kept()).toBe(true);
    } finally {
      await beside.close();
    }
  });
});
