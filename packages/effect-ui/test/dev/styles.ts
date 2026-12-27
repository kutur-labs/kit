// The compiled styles of a page in `vite dev`, with its scripts on. The document links the rules of
// every compiled module, and each module that runs adds its own.
import { once } from "node:events";
import { createServer } from "node:http";

import { Schema } from "effect";
import {
  chromium,
  firefox,
  webkit,
  type Browser,
  type BrowserContextOptions,
  type BrowserType,
  type Page,
} from "playwright";
import { afterAll, beforeAll, describe, expect, it, onTestFinished } from "vitest";

import { serverApp } from "../dev-server.ts";

// A style module of one look, on an element with a view transition. The rules of a transition are no
// class of the look's, so an edit of them is a hot update of the style module alone.
const styles = (look: string, letterSpacing: string, transition: string) =>
  [
    'import * as Look from "@kutur-kit/strict-css/Look";',
    'import * as ViewTransition from "@kutur-kit/strict-css/ViewTransition";',
    `const transition = ViewTransition.make("${look}", { ${transition} });`,
    `export const ${look} = Look.make({ letterSpacing: "${letterSpacing}", viewTransitionName: transition });`,
    "",
  ].join("\n");

// A style module of an override alone, whose rules are in a layer after every look's.
const override = (name: string, paddingInline: string) =>
  [
    'import * as Look from "@kutur-kit/strict-css/Look";',
    'import * as Part from "@kutur-kit/strict-css/Part";',
    'import { parts } from "@kutur-kit/ui/button.css";',
    `export const ${name} = Part.override(parts.button, Look.make({ paddingInline: "${paddingInline}" }));`,
    "",
  ].join("\n");

// A look of the same name with no rules, as an edit that empties the module leaves it.
const empty = (look: string) =>
  `import * as Look from "@kutur-kit/strict-css/Look";\nexport const ${look} = Look.make({});\n`;

// A look drawn with a transition that another module makes: its rules are in the styles of each
// module that draws with it.
const borrowing = (look: string, letterSpacing: string) =>
  [
    'import * as Look from "@kutur-kit/strict-css/Look";',
    'import { transition } from "./shared.css.ts";',
    `export const ${look} = Look.make({ letterSpacing: "${letterSpacing}", viewTransitionName: transition });`,
    "",
  ].join("\n");

const shared = (transition: string) =>
  `import * as ViewTransition from "@kutur-kit/strict-css/ViewTransition";\nexport const transition = ViewTransition.make("shared", { ${transition} });\n`;

const lede = 'export const lede = Look.make({ letterSpacing: "5px" });\n';

const slow = 'group: { animationDuration: "500ms" }';
const quick = 'group: { animationDuration: "150ms" }';

// The server draws the page with every style module. The browser runs the page's and the button's
// with the entry and the rest once the title is pressed. The page imports the override first, so its
// layer is the first of what the link has left.
const files = {
  "page.css.ts": styles("title", "3px", `${slow}, old: { opacity: 0.25 }`),
  "later.css.ts": styles("lede", "5px", `${quick}, old: { opacity: 0.75 }`),
  "plain.css": "h1 { word-spacing: 7px; }\nh1 { text-indent: 9px; }\n",
  "narrow.css.ts": override("narrow", "1px"),
  "wide.css.ts": override("wide", "40px"),
  "later.ts": 'import "./wide.css.ts";\nimport "./later.css.ts";\n',
  "page.ts": [
    'import * as Style from "@kutur-kit/strict-css/effect-ui/Style";',
    'import { Button } from "@kutur-kit/ui/button";',
    'import { Schema } from "effect";',
    'import { Route, UiSchema } from "effect/ui";',
    'import { Html } from "effect/ui/html";',
    'import { wide } from "./wide.css.ts";',
    'import { lede } from "./later.css.ts";',
    'import { title } from "./page.css.ts";',
    'export const PageRoute = Route.union({ Home: Route.make("/"), NotFound: Route.make("/*") });',
    "const Message = UiSchema.TaggedEnum({ Did: {} });",
    "export const Page = Html.component({",
    '  name: "Page",',
    "  props: Schema.Struct({ route: PageRoute }),",
    "  model: Schema.Struct({}),",
    "  message: Message,",
    "}).make({",
    "  init: () => ({}),",
    "  update: { Did: ($) => $.model },",
    "  view: (h) =>",
    "    h.main.children(",
    '      Style.on(h, "h1", title).children("Title"),',
    '      Style.on(h, "p", lede).children("Lede"),',
    '      Button(h, { style: wide, onPress: Message.Did() }).children("Save"),',
    "    ),",
    "});",
    "",
  ].join("\n"),
  "entry.client.ts": [
    'import "@kutur-kit/ui/reset.css";',
    'import "@kutur-kit/ui/button.css";',
    'import "./plain.css";',
    'import "./narrow.css.ts";',
    'import "./page.css.ts";',
    'document.querySelector("h1")?.addEventListener("click", () => import("./later.ts"));',
    "",
  ].join("\n"),
};

// A server that writes the document itself, with no `index.html` for the preset to add links to.
const ownDocument = {
  "entry.server.ts": [
    'import * as HtmlServerHttp from "effect/ui/html/HtmlServerHttp";',
    'import { href } from "virtual:strict-css";',
    'import { Page, PageRoute } from "./page.ts";',
    "const base = import.meta.env.BASE_URL;",
    "export default HtmlServerHttp.layerHttp(Page, {",
    "  routes: PageRoute,",
    "  base,",
    "  document: (rendered) =>",
    '    `<!doctype html><html><head><link rel="stylesheet" href="${href}"></head><body>${rendered.html}<script type="module" src="${base}entry.client.ts"></script></body></html>`,',
    "});",
    "",
  ].join("\n"),
};

const Address = Schema.Struct({ port: Schema.Int });

// The rules the page draws with, each with whether it is of the document's link. `@layer sc,so;`
// draws nothing.
const applied = (page: Page) =>
  page.evaluate(() => {
    const read = (rules: CSSRuleList): ReadonlyArray<string> =>
      Array.from(rules).flatMap((rule) => {
        if (rule instanceof CSSLayerBlockRule) return read(rule.cssRules);

        return rule instanceof CSSLayerStatementRule ? [] : [rule.cssText.replaceAll(/\s+/g, " ")];
      });

    return Array.from(document.styleSheets)
      .filter(({ media }) => media.mediaText !== "not all")
      .flatMap(({ cssRules, ownerNode }) =>
        read(cssRules).map((rule) => ({ rule, linked: ownerNode instanceof HTMLLinkElement })),
      );
  });

const having = async (page: Page, text: string) =>
  (await applied(page)).filter(({ rule }) => rule.includes(text));

// What has a rule with such a text, once for each: the document's link, or the style that a module
// added.
const sources = async (page: Page, text: string) =>
  (await having(page, text)).map(({ linked }) => (linked ? "link" : "module"));

// The rules that the document's link to the compiled styles has left. A page with no link fails.
const linked = (page: Page) =>
  page
    .locator('link[href*="@strict-css"]')
    .evaluate((link) =>
      Array.from(
        (link instanceof HTMLLinkElement && link.sheet?.cssRules) || [],
        ({ cssText }) => cssText,
      ),
    );

const spacing = (page: Page, tag: string) =>
  page.locator(tag).evaluate((element) => getComputedStyle(element).letterSpacing);

const adopted = (page: Page, module: string) =>
  page.locator(`style[data-strict-css="${module}"]`).waitFor({ state: "attached" });

// The stylesheet elements out of the page that its scripts can still reach, by tag.
const detached = async (page: Page) => {
  const session = await page.context().newCDPSession(page);

  const count = async (element: "HTMLLinkElement" | "HTMLStyleElement") => {
    const { result } = await session.send("Runtime.evaluate", {
      expression: `${element}.prototype`,
      objectGroup: "detached",
    });

    // Collects what nothing reaches before it answers.
    const { objects } = await session.send("Runtime.queryObjects", {
      prototypeObjectId: result.objectId ?? "",
      objectGroup: "detached",
    });

    const counted = await session.send("Runtime.callFunctionOn", {
      objectId: objects.objectId ?? "",
      functionDeclaration: "function () { return this.filter((each) => !each.isConnected).length }",
      returnByValue: true,
    });

    await session.send("Runtime.releaseObjectGroup", { objectGroup: "detached" });

    return Schema.decodeUnknownSync(Schema.Int)(counted.result.value);
  };

  const counts = { links: await count("HTMLLinkElement"), styles: await count("HTMLStyleElement") };
  await session.detach();

  return counts;
};

const engines = { chromium, firefox, webkit } satisfies Record<string, BrowserType>;

// One engine's tests. A test file of each engine calls this, so Vitest runs the three at once, each
// in a worker of its own. The engine's tests share one browser, and each has a context of its own.
export const compiledStyles = (engine: keyof typeof engines) => {
  let browser: Browser | undefined;

  beforeAll(async () => {
    browser = await engines[engine].launch();
    // As long as a test has, which launched its own before.
  }, 60_000);

  afterAll(async () => {
    await browser?.close();
  });

  const newPage = async (options: BrowserContextOptions = {}) => {
    if (browser === undefined) throw new Error("No browser.");

    const context = await browser.newContext(options);
    onTestFinished(() => context.close());

    return context.newPage();
  };

  describe(`the compiled styles of a page in vite dev, in ${engine}`, () => {
    const visited = async (
      base: string,
      more: Readonly<Record<string, string>>,
      options?: BrowserContextOptions,
    ) => {
      const app = await serverApp({ base, files: { ...files, ...more } });

      return { ...app, page: await newPage(options) };
    };

    const opened = async (base = "/", more: Readonly<Record<string, string>> = {}) => {
      const { page, ...app } = await visited(base, more);

      // What the server drew with each module, in every frame from the first that has it.
      await page.addInitScript(() => {
        const drawn = new Set<string>();

        const frame = () => {
          for (const element of document.querySelectorAll("h1, p, button")) {
            const { letterSpacing, paddingLeft } = getComputedStyle(element);

            drawn.add(`${element.tagName} ${letterSpacing} ${paddingLeft}`);
          }

          for (const root of document.querySelectorAll("html")) {
            root.dataset["drawn"] = [...drawn].join(", ");
          }

          requestAnimationFrame(frame);
        };

        frame();
      });
      await page.goto(app.origin);
      await adopted(page, "page.css.ts");

      // The server's stylesheet, once a page the server draws has what is written.
      const served = async () => {
        await page.request.get(app.origin);

        return (await page.request.get(`${app.origin}@strict-css/sheet.css`)).text();
      };

      return { ...app, page, served };
    };

    it("draws a running module's rules once, and none that an edit removed", async () => {
      const { page, write } = await opened();

      expect(await sources(page, "opacity: 0.25")).toEqual(["module"]);
      await page.evaluate(() => (document.body.dataset["loaded"] = "once"));

      await write("page.css.ts", styles("title", "3px", slow));

      await expect.poll(() => having(page, "opacity: 0.25")).toEqual([]);
      expect(await sources(page, "500ms")).toEqual(["module"]);
      expect(await spacing(page, "h1")).toBe("3px");
      // A page that loads again draws the edit whatever its link held.
      expect(await page.locator("body").getAttribute("data-loaded")).toBe("once");
    });

    // Vite's client reads such a link by the module it names, and replaces it on an edit.
    it("draws each rule of a plain stylesheet once, and none that an edit removed", async () => {
      const { page, write } = await opened();

      expect(await having(page, "word-spacing")).toHaveLength(1);

      await write("plain.css", "h1 { text-indent: 9px; }\n");

      await expect.poll(() => having(page, "word-spacing")).toEqual([]);
      await expect.poll(() => having(page, "text-indent")).toHaveLength(1);
    });

    it("draws the server's markup with the rules of a module until the module runs", async () => {
      const { page } = await opened("/app/");

      expect(await spacing(page, "p")).toBe("5px");
      expect(await sources(page, "opacity: 0.75")).toEqual(["link"]);

      await page.locator("h1").click();
      await adopted(page, "later.css.ts");

      // Every module the server compiled has run, and the link repeats none.
      await expect.poll(() => linked(page)).toEqual([]);
      expect(await sources(page, "opacity: 0.75")).toEqual(["module"]);
      // An override replaces the component's own padding for as long as its module has not run.
      expect(await page.locator("html").getAttribute("data-drawn")).toBe(
        "H1 3px 0px, P 5px 0px, BUTTON normal 40px",
      );
    });

    it("draws a rule once in a document of the server's own", async () => {
      const { page } = await opened("/app/", ownDocument);

      expect(await sources(page, "opacity: 0.25")).toEqual(["module"]);
      expect(await sources(page, "opacity: 0.75")).toEqual(["link"]);
    });

    // As where another server writes the page: a browser hides the rules of a stylesheet of another
    // origin from scripts, unless its link asks for them.
    it("draws a rule once in a page of another origin", async () => {
      const { page, origin } = await opened();

      const other = createServer((_, response) =>
        response
          .setHeader("content-type", "text/html")
          .end(
            `<!doctype html><html><head><link rel="stylesheet" href="${origin}@strict-css/sheet.css"></head><body><h1>Title</h1><p>Lede</p><script type="module" src="${origin}entry.client.ts"></script></body></html>`,
          ),
      ).listen(0, "127.0.0.1");

      onTestFinished(() => void other.close());
      await once(other, "listening");

      const { port } = Schema.decodeUnknownSync(Address)(other.address());

      await page.goto(`http://127.0.0.1:${port}/`);
      await adopted(page, "page.css.ts");

      await expect.poll(() => sources(page, "opacity: 0.25")).toEqual(["module"]);
      expect(await sources(page, "opacity: 0.75")).toEqual(["link"]);
    });

    // What an edit leaves of a module that the page's first scripts do not run, each with a text
    // that only the rules it removes have.
    it.each([
      { edit: "changes", code: styles("lede", "6px", quick), removed: "opacity: 0.75" },
      { edit: "takes a rule out of", code: styles("lede", "5px", quick), removed: "opacity: 0.75" },
      { edit: "empties", code: empty("lede"), removed: "150ms" },
    ])("drops the rules of a module once it runs after an edit that $edit it", async (edited) => {
      const { page, write, served } = await opened();

      expect(await having(page, edited.removed)).toHaveLength(1);
      await write("later.css.ts", edited.code);
      await expect.poll(served).not.toMatch(/opacity:0?\.75/);

      await page.locator("h1").click();
      await adopted(page, "later.css.ts");

      await expect.poll(() => having(page, edited.removed)).toEqual([]);
      await expect.poll(() => linked(page)).toEqual([]);
    });

    it("drops an override that an edit takes out of a module beside a look it leaves", async () => {
      const { page, write, served } = await opened("/", {
        "wide.css.ts": `${override("wide", "40px")}${lede}`,
        "later.css.ts": 'export { lede } from "./wide.css.ts";\n',
      });

      expect(await having(page, "40px")).not.toEqual([]);
      await write(
        "wide.css.ts",
        `import * as Look from "@kutur-kit/strict-css/Look";\nexport const wide = Look.empty;\n${lede}`,
      );
      await expect.poll(served).not.toContain("40px");

      await page.locator("h1").click();
      await adopted(page, "wide.css.ts");

      await expect.poll(() => having(page, "40px")).toEqual([]);
      expect(await having(page, "letter-spacing: 5px")).not.toEqual([]);
    });

    it("drops the rules of a module that is deleted before it runs", async () => {
      const { page, write, remove } = await opened();

      expect(await having(page, "opacity: 0.75")).toHaveLength(1);
      await write("later.ts", 'import "./wide.css.ts";\n');
      await write(
        "page.ts",
        files["page.ts"].replace(/import { lede }.*\n/, "const lede = title;\n"),
      );
      await remove("later.css.ts");

      await expect.poll(() => having(page, "opacity: 0.75")).toEqual([]);
      expect(await having(page, "letter-spacing: 5px")).toEqual([]);
      // The rules of a module that is there stay until it runs.
      expect(await having(page, "40px")).not.toEqual([]);

      await write("later.css.ts", styles("lede", "5px", quick));

      await expect.poll(() => sources(page, "150ms")).toEqual(["link"]);
      expect(await spacing(page, "p")).toBe("5px");
    });

    // Every other module has run, so the link has nothing left to hold and still takes what follows.
    it("drops the rules of the last module that has not run once it is deleted, and draws it again", async () => {
      const code = styles("lede", "5px", quick);

      const { page, write, remove } = await opened("/", {
        "later.css.ts": code,
        "later.ts": 'import "./later.css.ts";\n',
        "page.ts": files["page.ts"].replace(/import { wide }.*\n/, "").replace("style: wide, ", ""),
      });

      expect(await sources(page, "letter-spacing: 5px")).toEqual(["link"]);
      await remove("later.css.ts");

      await expect.poll(() => linked(page)).toEqual([]);
      expect(await spacing(page, "p")).toBe("normal");

      await write("later.css.ts", code);

      await expect.poll(() => sources(page, "letter-spacing: 5px")).toEqual(["link"]);
      expect(await spacing(page, "p")).toBe("5px");

      await page.locator("h1").click();
      await adopted(page, "later.css.ts");
      await expect.poll(() => linked(page)).toEqual([]);
    });

    // The page's markup has the classes the server drew it with until it loads again.
    it("draws the edits and the deletions of style modules in a page whose entry imports none", async () => {
      const { page, origin, write, remove } = await visited("/", {
        "entry.client.ts": "export {};\n",
      });

      await page.goto(origin);
      expect(await sources(page, "opacity: 0.25")).toEqual(["link"]);

      await write("page.css.ts", styles("title", "6px", slow));

      await expect.poll(() => having(page, "opacity: 0.25")).toEqual([]);
      expect(await sources(page, "letter-spacing: 6px")).toEqual(["link"]);
      expect(await spacing(page, "h1")).toBe("3px");

      await remove("later.css.ts");

      await expect.poll(() => having(page, "opacity: 0.75")).toEqual([]);
      expect(await having(page, "letter-spacing: 6px")).toHaveLength(1);
    });

    it("runs the script that keeps the link once in a page", async () => {
      const { page } = await opened();

      const scripts = await page.evaluate(() =>
        performance
          .getEntriesByType("resource")
          .filter(({ name }) => name.includes("dev-stylesheets-page")),
      );

      expect(scripts).toHaveLength(1);
    });

    // Of what the page draws with before any script runs.
    it.each([
      { link: '<link rel="stylesheet" media="screen" href="/@strict-css/sheet.css">' },
      { link: '<link rel="stylesheet" type="text/plain" href="/@strict-css/sheet.css">' },
    ])("draws each rule once with scripts off, in a document with $link", async ({ link }) => {
      const { page, origin } = await visited(
        "/app/",
        {
          "index.html": `<!doctype html><html><head>${link}</head><body><!--app-html--><script type="module" src="./entry.client.ts"></script></body></html>\n`,
        },
        { javaScriptEnabled: false },
      );

      await page.goto(origin);

      expect(await sources(page, "opacity: 0.25")).toEqual(["link"]);
      expect(await spacing(page, "h1")).toBe("3px");
      // The entry is relative, and imports the plain stylesheet.
      expect(await having(page, "word-spacing: 7px")).toHaveLength(1);
    });

    // Of what a browser reads as text, where Vite would write a plugin's tags.
    it.each([
      { inert: "a comment", written: "<!-- insert before </head> -->" },
      { inert: "JSON", written: '<script type="application/json">{"end":"</head>"}</script>' },
    ])("draws a page with scripts off whose head has $inert that ends it", async ({ written }) => {
      const { page, origin } = await visited(
        "/app/",
        {
          "index.html": `<!doctype html><html><head><link rel="stylesheet" href="/@strict-css/sheet.css">${written}</head><body><!--app-html--><script type="module" src="./entry.client.ts"></script></body></html>\n`,
        },
        { javaScriptEnabled: false },
      );

      await page.goto(origin);

      expect(
        await page
          .locator('head > link[rel="stylesheet"]')
          .evaluateAll((links) =>
            links.map((link) => link.getAttribute("href")?.split("/").at(-1)),
          ),
      ).toEqual(["reset.css", "plain.css", "sheet.css"]);
      expect(await sources(page, "opacity: 0.25")).toEqual(["link"]);
      expect(await spacing(page, "h1")).toBe("3px");
      expect(await having(page, "word-spacing: 7px")).toHaveLength(1);
    });

    // A page takes a module's style out when no module imports it any more, and the server keeps the
    // module for as long as its file is there.
    it("keeps out the rules of a module that ran and whose style is gone", async () => {
      const { page, write } = await opened();

      await page
        .locator('style[data-strict-css="page.css.ts"]')
        .evaluate((style) => style.remove());
      await write("later.css.ts", styles("lede", "5px", quick));

      await expect.poll(() => having(page, "opacity: 0.75")).toEqual([]);
      expect(await having(page, "opacity: 0.25")).toEqual([]);
      expect(await sources(page, "150ms")).toEqual(["link"]);
    });

    // Each link is read again for itself: what the page draws with stays beside a print one.
    it("keeps the media of a document's links after an edit", async () => {
      const print = '<link rel="stylesheet" media="print" href="${href}">';

      const { page, write } = await opened("/", {
        "entry.server.ts": ownDocument["entry.server.ts"].replace("</head>", `${print}</head>`),
      });

      for (const letterSpacing of ["6px", "7px"]) {
        await write("later.css.ts", styles("lede", letterSpacing, quick));
        await expect.poll(() => having(page, `letter-spacing: ${letterSpacing}`)).toHaveLength(2);
      }

      const media = await page
        .locator('link[href*="@strict-css"]')
        .evaluateAll((links) =>
          links.map((link) => link instanceof HTMLLinkElement && link.sheet?.media.mediaText),
        );

      expect(new Set(media)).toEqual(new Set(["", "print"]));
      expect(await page.locator("html").getAttribute("data-drawn")).toBe(
        "H1 3px 0px, P 5px 0px, BUTTON normal 40px",
      );
    });

    // The compiler has no rules for a module it refuses, and the page's markup still has its classes.
    it("draws the fix of a module that an edit broke before it ran", async () => {
      const { page, write } = await opened();

      await write("later.css.ts", "export const lede = (;\n");
      await expect.poll(() => having(page, "opacity: 0.75")).toEqual([]);
      expect(await spacing(page, "p")).toBe("5px");

      await write("later.css.ts", styles("lede", "6px", quick));
      await expect.poll(() => sources(page, "letter-spacing: 6px")).toEqual(["link"]);

      // Vite shows the error over the page.
      await page.locator("h1").dispatchEvent("click");
      await adopted(page, "later.css.ts");
      await expect.poll(() => having(page, "letter-spacing: 5px")).toEqual([]);
      expect(await sources(page, "letter-spacing: 6px")).toEqual(["module"]);
    });

    it("draws the edit of a file that a module which has not run takes a value from", async () => {
      const { page, write } = await opened("/", {
        "sizes.ts": 'export const size = "8px";\n',
        "later.css.ts": [
          'import * as Look from "@kutur-kit/strict-css/Look";',
          'import { size } from "./sizes.ts";',
          "export const lede = Look.make({ letterSpacing: size });",
          "",
        ].join("\n"),
      });

      expect(await sources(page, "letter-spacing: 8px")).toEqual(["link"]);
      await write("sizes.ts", 'export const size = "6px";\n');
      await expect.poll(() => sources(page, "letter-spacing: 6px")).toEqual(["link"]);

      await page.locator("h1").click();
      await adopted(page, "later.css.ts");
      await expect.poll(() => having(page, "letter-spacing: 8px")).toEqual([]);
      expect(await sources(page, "letter-spacing: 6px")).toEqual(["module"]);
    });

    // As routers name files, and with every character that ends a string in a selector.
    it("drops the rules of a module whose file name has brackets and quotes", async () => {
      const name = String.raw`[slug] 'a"b.css.ts`;
      const specifier = JSON.stringify(`./${name}`);

      const { page } = await opened("/", {
        [name]: files["later.css.ts"],
        "later.ts": `import "./wide.css.ts";\nimport ${specifier};\n`,
        "page.ts": files["page.ts"].replace('"./later.css.ts"', specifier),
      });

      expect(await sources(page, "opacity: 0.75")).toEqual(["link"]);
      await page.locator("h1").click();
      await expect.poll(() => sources(page, "opacity: 0.75")).toEqual(["module"]);
      await expect.poll(() => linked(page)).toEqual([]);
    });

    // The rules of a transition apply by its name, so the ones of an earlier edit would draw beside
    // those of a module that has run. The markup keeps the class the server drew it with, and the
    // rule of that class, until the module runs.
    it("draws the edit of what a running module and one that has not run share", async () => {
      const { page, write } = await opened("/", {
        "shared.css.ts": shared(`${slow}, old: { opacity: 0.25 }`),
        "page.css.ts": borrowing("title", "3px"),
        "later.css.ts": borrowing("lede", "5px"),
      });

      // One of the module that ran, and one of the module that has not.
      expect(await having(page, "opacity: 0.25")).toHaveLength(2);
      await write("later.css.ts", borrowing("lede", "6px"));
      await expect.poll(() => having(page, "letter-spacing: 6px")).toHaveLength(1);
      await write("shared.css.ts", shared(slow));

      await expect.poll(() => having(page, "opacity: 0.25")).toEqual([]);
      expect(await having(page, "letter-spacing: 6px")).toHaveLength(1);
      expect(await having(page, "500ms")).toHaveLength(2);
      expect(await page.locator("html").getAttribute("data-drawn")).toBe(
        "H1 3px 0px, P 5px 0px, BUTTON normal 40px",
      );
    });
  });

  // Only Chromium's debugger lists the objects of a class that a page holds.
  if (engine === "chromium") {
    describe("the elements a page in vite dev holds, in chromium", () => {
      it("holds none that the edits and the deletions of style modules took out of it", async () => {
        const { origin, server, write, remove } = await serverApp({ base: "/", files });
        const page = await newPage();
        await page.goto(origin);
        await adopted(page, "page.css.ts");

        const before = await detached(page);
        const held = await page.evaluateHandle(() => document.createElement("link"));
        expect(await detached(page)).toEqual({ ...before, links: before.links + 1 });
        await held.dispose();

        await page.evaluate(() => (document.body.dataset["loaded"] = "once"));

        for (const size of ["11", "12", "13"]) {
          // One that has not run, whose rules are the link's.
          await write("later.css.ts", styles("lede", `${size}px`, quick));
          await expect.poll(() => sources(page, `letter-spacing: ${size}px`)).toEqual(["link"]);
          await remove("later.css.ts");
          await expect.poll(() => having(page, `letter-spacing: ${size}px`)).toEqual([]);

          // One that ran, whose style goes with what Vite sends for a module that none imports.
          server.environments.client.hot.send({ type: "prune", paths: ["/page.css.ts"] });
          await expect.poll(() => having(page, "letter-spacing: 3px")).toEqual([]);
          await write("page.css.ts", styles("title", "3px", `old: { opacity: 0.${size} }`));
          await expect.poll(() => sources(page, `opacity: 0.${size}`)).toEqual(["module"]);
        }

        await expect.poll(() => detached(page)).toEqual(before);
        // A page that loads again holds nothing of the one before.
        expect(await page.locator("body").getAttribute("data-loaded")).toBe("once");
      });
    });
  }
};
