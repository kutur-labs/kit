// @vitest-environment node
// The compiled styles of a page in `vite dev`, with its scripts on. The document links the rules of
// every compiled module, and each module that runs adds its own.
import { once } from "node:events";
import { createServer } from "node:http";

import { Schema } from "effect";
import { chromium, firefox, webkit, type Page } from "playwright";
import { describe, expect, it, onTestFinished } from "vitest";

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

// The rules that a module added and the link has too.
const repeated = async (page: Page) => {
  const rules = await applied(page);
  const added = new Set(rules.filter(({ linked }) => !linked).map(({ rule }) => rule));

  return rules.filter(({ rule, linked }) => linked && added.has(rule));
};

const spacing = (page: Page, tag: string) =>
  page.locator(tag).evaluate((element) => getComputedStyle(element).letterSpacing);

const adopted = (page: Page, module: string) =>
  page.locator(`style[data-strict-css="${module}"]`).waitFor({ state: "attached" });

for (const engine of [chromium, firefox, webkit]) {
  describe(`the compiled styles of a page in vite dev, in ${engine.name()}`, () => {
    const opened = async (base = "/", more: Readonly<Record<string, string>> = {}) => {
      const app = await serverApp({ base, files: { ...files, ...more } });
      const browser = await engine.launch();
      onTestFinished(() => browser.close());
      const page = await browser.newPage();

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

      return { ...app, page };
    };

    it("draws each rule once, and none that an edit removed", async () => {
      const { page, write } = await opened();

      expect(await having(page, "opacity: 0.25")).toHaveLength(1);
      expect(await repeated(page)).toEqual([]);
      await page.evaluate(() => (document.body.dataset["loaded"] = "once"));

      await write("page.css.ts", styles("title", "3px", slow));

      await expect.poll(() => having(page, "opacity: 0.25")).toEqual([]);
      expect(await having(page, "500ms")).toHaveLength(1);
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
      expect(await having(page, "opacity: 0.75")).toHaveLength(1);
      expect(await repeated(page)).toEqual([]);

      await page.locator("h1").click();
      await adopted(page, "later.css.ts");

      // Every module the server compiled has run, so the page needs no link.
      await expect.poll(() => page.locator('link[href*="@strict-css"]').count()).toBe(0);
      expect(await having(page, "opacity: 0.75")).toHaveLength(1);
      // An override replaces the component's own padding for as long as its module has not run.
      expect(await page.locator("html").getAttribute("data-drawn")).toBe(
        "H1 3px 0px, P 5px 0px, BUTTON normal 40px",
      );
    });

    it("draws each rule once in a document of the server's own", async () => {
      const { page } = await opened("/app/", ownDocument);

      expect(await having(page, "opacity: 0.25")).toHaveLength(1);
      expect(await having(page, "opacity: 0.75")).toHaveLength(1);
      expect(await repeated(page)).toEqual([]);
    });

    // As where another server writes the page: a browser hides the rules of a stylesheet of another
    // origin from scripts, unless its link asks for them.
    it("draws each rule once in a page of another origin", async () => {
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

      await expect.poll(() => having(page, "opacity: 0.25")).toHaveLength(1);
      expect(await having(page, "opacity: 0.75")).toHaveLength(1);
      expect(await repeated(page)).toEqual([]);
    });

    it("drops the rules of a module that was edited before it ran", async () => {
      const { page, write, origin } = await opened();

      await write("later.css.ts", styles("lede", "5px", quick));

      // The server has the edit once a page it draws has it.
      await expect
        .poll(async () => {
          await page.request.get(origin);

          return (await page.request.get(`${origin}@strict-css/sheet.css`)).text();
        })
        .toMatch(/^(?![^]*opacity:0?\.75)[^]*150ms/);

      await page.locator("h1").click();
      await adopted(page, "later.css.ts");

      await expect.poll(() => having(page, "opacity: 0.75")).toEqual([]);
      expect(await having(page, "150ms")).toHaveLength(1);
      expect(await spacing(page, "p")).toBe("5px");
    });
  });
}
