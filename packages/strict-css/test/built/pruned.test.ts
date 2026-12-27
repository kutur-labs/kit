// Runs in Node and opens Chromium, Firefox and WebKit on `vite dev`. The claim: a style module's
// rules leave the page when the last module that imports it drops it, and stay in every case where
// a module of the page may use them still.

import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "@effect/vitest";
import { chromium, firefox, webkit, type Browser, type Page } from "playwright";
import { createServer, type InlineConfig, type Plugin, type ViteDevServer } from "vite";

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

const taking = `import "./first.ts";
import "./second.ts";

if (import.meta.hot) import.meta.hot.accept();
`;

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
      "main.ts": taking,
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
const tokens = (label: string, value = "32px", pad = "space.gap"): string =>
  `import * as Look from "@kutur-kit/strict-css/Look";
import * as Token from "@kutur-kit/strict-css/Token";

export const space = Token.vars(${JSON.stringify(label)}, { gap: ${JSON.stringify(value)} });

export const pad = Look.make({ paddingBlockStart: ${pad} });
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

// A module that uses the file a style module is made from for itself.
const reading = `import { gap } from "./gap.ts";

document.body.title = gap;
`;

// A module that takes its own update, and refuses it once the document is told to.
const invalidating = (value: string): string => `${gap(value)}
if (import.meta.hot && typeof document !== "undefined") {
  import.meta.hot.accept();
  document.addEventListener("refused", () => import.meta.hot?.invalidate());
}
`;

// A page that loads its second module by a <script> of its own. The first edit does not run it
// again, and the refusal of that edit does.
const apart = {
  "index.html": `<!doctype html>
<div data-probe="box">box</div>
<script type="module" src="./main.ts"></script>
<script type="module" src="./second.ts"></script>
`,
  "main.ts": `import "./first.ts";

if (import.meta.hot) import.meta.hot.accept();
`,
};

// A module that takes its own update and, when it runs again, waits until an element drawn with the
// style has a width.
const waiting = `import { gap } from "./gap.ts";

if (document.body.title !== "") {
  const bar = document.createElement("div");

  bar.style.display = "inline-block";
  bar.className = document.querySelector('[data-probe="box"]')?.className ?? "";
  document.body.append(bar);

  await new Promise<void>((done) => {
    new ResizeObserver(() => {
      if (bar.offsetWidth > 0) done();
    }).observe(bar);
  });
}

document.body.title = gap;

if (import.meta.hot) import.meta.hot.accept();
`;

// A module that takes its own update, and fails as it does.
const throwing = `${reading}
if (import.meta.hot) {
  import.meta.hot.accept(() => {
    throw new Error("Not taken.");
  });
}
`;

// An import by an address Vite cannot read.
const computing = `import * as Drawing from "@kutur-kit/strict-css/Drawing";

import { wear } from "./probe.ts";

const address = "./box.css.ts";

void import(/* @vite-ignore */ address).then(({ box }) => wear(Drawing.make(box)[0]));
`;

// The plugin runs style modules in a server of its own, which has the plugins of the config file.
const plugged = `import { strictCss } from "@kutur-kit/strict-css/vite";

const made = {
  name: "made",
  resolveId(id) {
    if (id === "virtual:gap") return "\\0virtual:gap";

    return id === "/made.tokens" || id === "/made.css.ts" ? id : undefined;
  },
  load(id) {
    if (id === "\\0virtual:gap") return 'export const gap = "32px";';
    if (id === "/made.tokens") return 'export const gap = "40px";';
    if (id === "/made.css.ts") return ${JSON.stringify(tokens("plugged"))};
  },
};

export default { plugins: [made, strictCss()] };
`;

// A plugin that takes an import out of a module after every other plugin has read it.
const stripping: Plugin = {
  name: "stripping",
  enforce: "post",
  transform: (code, id) =>
    id.endsWith("/second.ts") ? code.replace(/^import .*$/gm, "") : undefined,
};

const apps = {
  ...pageOf("both", { "second.ts": importing }),
  ...pageOf("wrapped", { "first.ts": `import "./wrapper.ts";\n`, "wrapper.ts": importing }),
  ...pageOf("shared", {
    "first.ts": reading,
    "second.ts": importing,
    "box.css.ts": boxFrom("./gap.ts"),
    "gap.ts": gap("32px"),
  }),
  ...pageOf("computed", { "second.ts": computing }),
  ...pageOf("edited"),
  ...pageOf("broken"),
  ...pageOf("unmade", { "box.css.ts": boxFrom("./gap.ts"), "gap.ts": gap("32px") }),
  ...pageOf("left"),
  ...pageOf("right", { "box.css.ts": box.replace("32px", "16px") }),
  ...pageOf("moved"),
  ...pageOf("raced-box"),
  ...pageOf("raced-gap", { "box.css.ts": boxFrom("./gap.ts"), "gap.ts": gap("32px") }),
  ...pageOf("raced-tokens", {
    "tokens.css.ts": tokens("raced"),
    "box.css.ts": boxOfTokens,
  }),
  ...pageOf("late-box"),
  ...pageOf("late-note"),
  ...pageOf("late-gap", { "box.css.ts": boxFrom("./gap.ts"), "gap.ts": gap("32px") }),
  ...Object.fromEntries(
    Object.entries({
      invalidated: { "second.ts": reading },
      "invalidated-waiting": { ...apart, "second.ts": waiting },
      "invalidated-throwing": { "second.ts": throwing },
      "invalidated-dropped": { "second.ts": reading },
    }).flatMap(([folder, more]) =>
      Object.entries(
        pageOf(folder, {
          "box.css.ts": boxFrom("./gap.ts"),
          "gap.ts": invalidating("32px"),
          ...more,
        }),
      ),
    ),
  ),
  ...pageOf("fragment", {
    "second.ts": importing.replace("./box.css.ts", "./box.css.ts#icon"),
  }),
  ...pageOf("blank", { "second.ts": importing.replace("./box.css.ts", "./box.css.ts#") }),
  // The query the plugin once watched a style module under, which an app can write as well.
  ...pageOf("named", {
    "first.ts": importing.replace("./box.css.ts", "./box.css.ts?strict-css-watched"),
    "second.ts": reading.replace("./gap.ts", "./gap.ts?strict-css-watched"),
    "gap.ts": gap("32px"),
  }),
  ...pageOf("beside", { "second.ts": importing.replace("./box.css.ts", "./box.css.ts?x=1") }),
  ...pageOf("sent"),
  ...pageOf("bare"),
  ...pageOf("failing"),
  ...pageOf("stripped", {
    "second.ts": `import { box } from "./box.css.ts";

export const drawn = () => box;
`,
  }),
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
  // A style module made from a file that takes its own update, and that the page reads as well.
  ...Object.fromEntries(
    Object.entries({
      "read-queried": { "first.ts": importing.replace("./box.css.ts", "./box.css.ts?v=2") },
      "read-twice": { "second.ts": importing.replace("./box.css.ts", "./box.css.ts?v=2") },
      "read-beside": { "second.ts": importing.replace("./box.css.ts", "./box.css.ts?x=1") },
      "read-fragment": { "first.ts": importing.replace("./box.css.ts", "./box.css.ts?v=2#icon") },
      "read-computed": {
        "first.ts": computing.replace("./box.css.ts", "./box.css.ts?x=1"),
        "second.ts": `import { box } from "./box.css.ts";

export const drawn = () => box;
`,
      },
    }).flatMap(([folder, more]) =>
      Object.entries(
        pageOf(folder, {
          "main.ts": `import "./reading.ts";\n${taking}`,
          "reading.ts": reading,
          "box.css.ts": boxFrom("./gap.ts"),
          "gap.ts": invalidating("32px"),
          ...more,
        }),
      ),
    ),
  ),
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
  // An app whose style module, and a module it is made from, are in a folder beside its root.
  ...pageOf("apart/app", { "first.ts": importing.replace("./box.css.ts", "../beside/box.css.ts") }),
  "apart/beside/box.css.ts": boxFrom("./gap.ts"),
  "apart/beside/gap.ts": gap("32px"),
  ...pageOf("plugged", {
    "vite.config.ts": plugged,
    "box.css.ts": boxFrom("virtual:gap"),
  }),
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
  const settled = async (file: string, text = nothing, by = files): Promise<void> => {
    const mark = `data-settled-${drawn++}`;

    await written(file, `${text}document.body.setAttribute(${JSON.stringify(mark)}, "");\n`, by);
    await tab().waitForFunction((wanted) => document.body.hasAttribute(wanted), mark, {
      timeout: 20_000,
    });
  };

  const failed = () =>
    tab().waitForEvent("console", {
      predicate: (message) => message.text().includes("Failed to reload"),
      timeout: 20_000,
    });

  const opened = async (folder: string, from = server, value = "32px"): Promise<void> => {
    const ready = connected(tab());

    await tab().goto(`${from?.resolvedUrls?.local[0] ?? ""}${folder}`);
    await ready;
    await padded(value);
    await tab().evaluate(() => {
      document.documentElement.setAttribute("data-kept", "");
    });
  };

  const served = async (
    at: string,
    cacheDir: string,
    config: InlineConfig = { configFile: false, plugins: [strictCss()] },
  ): Promise<ViteDevServer> => {
    const made = await createServer({
      root: at,
      // The copy's own, as in hmr.test.ts.
      cacheDir,
      logLevel: "silent",
      server: { port: 0, host: "127.0.0.1" },
      ...config,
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

  it("updates a style module and its page when a file that a module dropped is edited", async () => {
    await opened("shared/");
    await settled("shared/first.ts");
    await written("shared/gap.ts", gap("48px"));
    await padded("48px");

    expect(await kept()).toBe(true);
  });

  it("draws the edit of a style module that a page opened after its prune imports by a computed address", async () => {
    await opened("computed/");
    await settled("computed/first.ts");
    await opened("computed/");
    await written("computed/box.css.ts", box.replace("32px", "48px"));
    await padded("48px");
  });

  it("draws a style module imported again with the edit made while nothing imported it", async () => {
    await opened("edited/");
    await settled("edited/first.ts");
    await padded("0px");

    // The edit changes what the module exports. No module is left to take that, so the page
    // loads again.
    const ready = connected(tab());

    await written("edited/box.css.ts", box.replace("32px", "48px"));
    await ready;
    await written("edited/first.ts", importing);
    await padded("48px");

    expect(await held()).toEqual(["edited/box.css.ts"]);
  });

  it.each([
    ["broken", "box.css.ts", "export const box = ;\n", box.replace("32px", "48px")],
    ["unmade", "gap.ts", gap("6fathom"), gap("48px")],
  ] as const)(
    "draws the fix of a style module that broke while nothing imported it (%s)",
    async (folder, file, broken, mended) => {
      await opened(`${folder}/`);
      await settled(`${folder}/first.ts`);
      await padded("0px");
      await written(`${folder}/${file}`, broken);
      await settled(`${folder}/second.ts`);

      const failure = failed();

      await written(`${folder}/first.ts`, importing);
      await failure;
      await written(`${folder}/${file}`, mended);
      await padded("48px");
    },
  );

  it("takes the rules from a page that did not hold the style module when another page dropped it", async () => {
    const sent = server?.environments.client.hot ?? expect.fail("No server.");
    const other = await (browser ?? expect.fail("No browser.")).newPage();

    try {
      await opened("right/", server, "16px");
      await other.goto(`${server?.resolvedUrls?.local[0] ?? ""}left/`);
      await other.waitForSelector('style[data-strict-css="left/box.css.ts"]', {
        state: "attached",
      });
      await settled("right/second.ts");
      await written("left/first.ts", nothing);
      await other.waitForSelector('style[data-strict-css="left/box.css.ts"]', {
        state: "detached",
      });

      await written("right/first.ts", importing.replace("./box.css.ts", "../left/box.css.ts"));
      await padded("32px");
      // As a plugin sends it, with no new time of the module's.
      sent.send({ type: "prune", paths: ["/left/box.css.ts"] });
      await padded("0px");

      expect(await kept()).toBe(true);
    } finally {
      await other.close();
    }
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

  // The page asks for the update of the first edit once the server has sent the second's. So the
  // server finds the import gone last, and the page applies the second edit after the module the
  // import moved to has run. The entry is asked for: Vite makes what it imports ahead.
  it.each([
    ["raced-box", "box.css.ts", box.replace("32px", "56px")],
    ["raced-gap", "gap.ts", gap("56px")],
    ["raced-tokens", "tokens.css.ts", tokens("raced", "56px")],
  ] as const)(
    "keeps the rules when the import moves while what draws them is edited (%s)",
    async (folder, file, edited) => {
      const graph = server?.environments.client.moduleGraph ?? expect.fail("No server.");

      const sent = (): number =>
        graph.getModuleById(path.join(root, folder, "box.css.ts"))?.lastHMRTimestamp ?? 0;

      const updating = new RegExp(`/${folder}/main\\.ts\\?t=`);

      await opened(`${folder}/`);
      await written(`${folder}/child.ts`, importing);
      await tab().route(
        updating,
        async (route) => {
          const before = sent();

          await written(`${folder}/${file}`, edited);
          await expect.poll(sent, { timeout: 20_000 }).toBeGreaterThan(before);
          await route.continue();
        },
        { times: 1 },
      );

      try {
        await written(`${folder}/first.ts`, `import "./child.ts";\n`);
        await padded("56px");
        await settled(`${folder}/second.ts`);
        await padded("56px");

        expect(await held()).toContain(`${folder}/box.css.ts`);
        expect(await kept()).toBe(true);
      } finally {
        await tab().unroute(updating);
      }
    },
  );

  // Another plugin holds the edit's update back until the import has moved and the server has sent
  // the prune. The edit's time is then older than the prune's, and the module the import moved to
  // asks for the style module under it.
  it.each([
    ["late-box", "box.css.ts", box.replace("32px", "56px"), "56px"],
    ["late-gap", "gap.ts", gap("56px"), "56px"],
    ["late-note", "box.css.ts", `${box}// Edited.\n`, "32px"],
  ] as const)(
    "keeps the rules when the import moves while a plugin holds an edit of them back (%s)",
    async (folder, file, edited, value) => {
      const app = path.join(root, folder);
      let release = (): void => {};

      const released = new Promise<void>((done) => {
        release = done;
      });

      const holding: Plugin = {
        name: "holding",
        async hotUpdate(change) {
          if (change.file === path.join(app, file)) await released;
        },
      };

      const own = await served(app, path.join(app, ".vite"), {
        configFile: false,
        plugins: [strictCss(), holding],
      });

      const time = (): number =>
        own.environments.client.moduleGraph.getModuleById(path.join(app, "box.css.ts"))
          ?.lastHMRTimestamp ?? 0;

      const by = edits(own);

      try {
        await opened("", own);
        await written(`${folder}/child.ts`, importing, by);
        await tab().route(
          "**/child.ts",
          async (route) => {
            const pruned = time();

            release();
            await expect.poll(time, { timeout: 20_000 }).toBeLessThan(pruned);
            await route.continue();
          },
          { times: 1 },
        );
        await written(`${folder}/${file}`, edited, by);
        await Promise.all([
          tab().waitForResponse("**/child.ts", { timeout: 20_000 }),
          written(`${folder}/first.ts`, `import "./child.ts";\n`, by),
        ]);
        await settled(`${folder}/second.ts`, nothing, by);

        expect(await held()).toEqual(["box.css.ts"]);
        await padded(value);

        await settled(`${folder}/child.ts`, nothing, by);
        await padded("0px");

        expect(await held()).toEqual([]);
        expect(await kept()).toBe(true);
      } finally {
        release();
        await tab().unroute("**/child.ts");
        await own.close();
      }
    },
  );

  // Vite gives the style module the edit's time again after the prune, and the page has run it under
  // that address. A module of the same update can need the rules to settle, or fail. The mark is on
  // the <style>: rules that left and came back are in another.
  it.each(["invalidated", "invalidated-waiting", "invalidated-throwing"])(
    "keeps the rules when the import moves before a module they are made from refuses its edit (%s)",
    async (folder) => {
      const time = (): number =>
        server?.environments.client.moduleGraph.getModuleById(path.join(root, folder, "box.css.ts"))
          ?.lastHMRTimestamp ?? 0;

      const sheet = `style[data-strict-css="${folder}/box.css.ts"]`;

      await opened(`${folder}/`);
      await written(`${folder}/gap.ts`, invalidating("48px"));
      await padded("48px");
      await tab()
        .locator(sheet)
        .evaluate((style) => {
          style.setAttribute("data-first", "");
        });
      await written(`${folder}/child.ts`, importing);
      await tab().route(
        `**/${folder}/child.ts`,
        async (route) => {
          const pruned = time();

          await tab().evaluate(() => document.dispatchEvent(new Event("refused")));
          await expect.poll(time, { timeout: 20_000 }).not.toBe(pruned);
          await route.continue();
        },
        { times: 1 },
      );

      try {
        await Promise.all([
          tab().waitForResponse(`**/${folder}/child.ts`, { timeout: 20_000 }),
          written(`${folder}/first.ts`, `import "./child.ts";\n`),
        ]);
        await settled(`${folder}/first.ts`, `import "./child.ts";\n`);

        expect(await held()).toEqual([`${folder}/box.css.ts`]);
        expect(await tab().locator(`${sheet}[data-first]`).count()).toBe(1);
        await padded("48px");

        await settled(`${folder}/child.ts`);
        await padded("0px");

        expect(await held()).toEqual([]);
        expect(await kept()).toBe(true);
      } finally {
        await tab().unroute(`**/${folder}/child.ts`);
      }
    },
  );

  it("leaves dropped rules out of the page when a module they were made from refuses an earlier edit", async () => {
    const folder = "invalidated-dropped";

    const time = (): number =>
      server?.environments.client.moduleGraph.getModuleById(path.join(root, folder, "box.css.ts"))
        ?.lastHMRTimestamp ?? 0;

    await opened(`${folder}/`);
    await written(`${folder}/gap.ts`, invalidating("48px"));
    await padded("48px");
    await settled(`${folder}/first.ts`);
    await padded("0px");

    const pruned = time();

    await tab().evaluate(() => document.dispatchEvent(new Event("refused")));
    await expect.poll(time, { timeout: 20_000 }).not.toBe(pruned);
    await settled(`${folder}/second.ts`, reading);

    expect(await held()).toEqual([]);
    await padded("0px");

    // The module imported again is drawn with the edit.
    await written(`${folder}/first.ts`, importing);
    await padded("48px");

    expect(await held()).toEqual([`${folder}/box.css.ts`]);
    expect(await kept()).toBe(true);
  });

  it.each(["fragment", "blank"])(
    "keeps the rules while a style module is imported under a fragment (%s)",
    async (folder) => {
      await opened(`${folder}/`);
      await settled(`${folder}/first.ts`);
      await settled(`${folder}/first.ts`);

      expect(await held()).toEqual([`${folder}/box.css.ts`]);
      await padded("32px");
      expect(await kept()).toBe(true);
    },
  );

  it("draws the edits of modules an app imports under the query of a watched one", async () => {
    const titled = (value: string) =>
      tab().waitForFunction((wanted) => document.body.title === wanted, value, {
        timeout: 20_000,
      });

    await opened("named/");
    await titled("32px");
    await written("named/gap.ts", gap("48px"));
    await titled("48px");
    await written("named/box.css.ts", box.replace("32px", "56px"));
    await padded("56px");

    expect(await kept()).toBe(true);
  });

  it("draws the edit of a style module whose import under a query is left without a reload", async () => {
    await opened("beside/");
    await settled("beside/first.ts");
    await written("beside/box.css.ts", box.replace("32px", "56px"));
    await padded("56px");
    // A reload the edit asked for would come with the messages before this update.
    await settled("beside/first.ts");
    await padded("56px");

    expect(await kept()).toBe(true);
  });

  it("takes the rules an edit drew again when another sender than Vite prunes them", async () => {
    const sent = server?.environments.client.hot ?? expect.fail("No server.");

    await opened("sent/");
    await settled("sent/first.ts");
    await padded("0px");
    // The exports are what they were, so the page takes the edit without a reload.
    await written("sent/box.css.ts", `${box}// Edited.\n`);
    await padded("32px");
    sent.send({ type: "prune", paths: ["/sent/box.css.ts"] });
    await padded("0px");

    expect(await held()).toEqual([]);
    expect(await kept()).toBe(true);
  });

  // As from a Vite whose own prune does not go through the plugin: the page has no word of when the
  // rules were dropped, or whether a module of it uses them.
  it("keeps the rules when a prune comes with no word of it from the plugin", async () => {
    const { ws } = server ?? expect.fail("No server.");

    await opened("bare/");

    for (const client of ws.clients) client.send({ type: "prune", paths: ["/bare/box.css.ts"] });

    // The page has had the prune once it has this update.
    await settled("bare/second.ts");

    expect(await held()).toEqual(["bare/box.css.ts"]);
    await padded("32px");

    await settled("bare/first.ts");
    await padded("0px");

    expect(await held()).toEqual([]);
    expect(await kept()).toBe(true);
  });

  // The broken module's text imports the style module, and Vite never comes to count the import.
  it("takes the rules away when a broken module is mended without its import of them", async () => {
    await opened("failing/");

    const broke = failed();

    await written("failing/second.ts", `import "./missing.ts";\n${importing}`);
    await broke;

    // The entry's update fails with the module that is broken still.
    const dropped = failed();

    await written("failing/first.ts", nothing);
    await dropped;
    await settled("failing/second.ts");
    await padded("0px");

    expect(await held()).toEqual([]);
    expect(await kept()).toBe(true);
  });

  it("takes the rules away when a later plugin strips the only import that is left", async () => {
    const own = await served(path.join(root, "stripped"), path.join(root, "stripped/.vite"), {
      configFile: false,
      plugins: [strictCss(), stripping],
    });

    try {
      await opened("", own);
      await settled("stripped/first.ts", nothing, edits(own));
      await padded("0px");

      expect(await held()).toEqual([]);
      expect(await kept()).toBe(true);
    } finally {
      await own.close();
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
    // The second changes what the module exports, and no module is left to take that.
    await written("made/tokens.css.ts", tokens("made", "48px", '"4px"'));
    await padded("48px");
    await settled("made/second.ts");
    await padded("48px");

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

  // Vite stops at a file that takes its own update, so the style module's comes from the plugin.
  it.each([
    ["read-queried", undefined],
    ["read-twice", "second.ts"],
    ["read-beside", "first.ts"],
  ] as const)(
    "draws an edit of a file that takes its own update, under each address of a style module, with no reload (%s)",
    async (folder, dropped) => {
      await opened(`${folder}/`);

      if (dropped !== undefined) await settled(`${folder}/${dropped}`);

      await written(`${folder}/gap.ts`, invalidating("48px"));
      await padded("48px");
      // The page has asked for a reload by the first update, if the edit makes it, and has it by
      // the second.
      await settled(`${folder}/reading.ts`, reading);
      await settled(`${folder}/reading.ts`, reading);
      await padded("48px");

      expect(await kept()).toBe(true);
    },
  );

  // Nothing the server knows of takes the update of the address, so the page loads again.
  it.each(["read-fragment", "read-computed"])(
    "draws an edit of a file that takes its own update where Vite sees no import of the address (%s)",
    async (folder) => {
      await opened(`${folder}/`);
      await written(`${folder}/gap.ts`, invalidating("48px"));
      await padded("48px");
    },
  );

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

  it("draws the edits of a style module beside the app's root, and takes its rules away", async () => {
    const beside = await served(path.join(root, "apart/app"), path.join(root, "apart/.vite"));

    try {
      const by = edits(beside);

      await opened("", beside);
      await written("apart/beside/gap.ts", gap("48px"), by);
      await padded("48px");
      await written("apart/beside/box.css.ts", box.replace("32px", "56px"), by);
      await padded("56px");
      await settled("apart/app/first.ts", nothing, by);
      await padded("0px");

      expect(await held()).toEqual([]);
      expect(await kept()).toBe(true);
    } finally {
      await beside.close();
    }
  });

  it("draws a style module made from modules that are no files, and its edits", async () => {
    const app = path.join(root, "plugged");

    const own = await served(app, path.join(app, ".vite"), {
      configFile: path.join(app, "vite.config.ts"),
    });

    try {
      const by = edits(own);

      await opened("", own);
      await written("plugged/box.css.ts", boxFrom("/made.tokens"), by);
      await padded("40px");
      await written("plugged/box.css.ts", boxOfTokens.replace("./tokens", "/made"), by);
      await padded("32px");
      await written("plugged/box.css.ts", box.replace("32px", "56px"), by);
      await padded("56px");

      expect(await kept()).toBe(true);
    } finally {
      await own.close();
    }
  });
});
