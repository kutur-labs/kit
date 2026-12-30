// The compiled styles of a page in `vite dev`, verified in Chromium: SSR first paint, live
// updates for running and unexecuted style modules, plain CSS updates, media preservation,
// own-document servers, and no detached <link> leak across repeated edits.
import { Schema } from "effect";
import { chromium, type Browser, type BrowserContextOptions, type Page } from "playwright";
import { afterAll, beforeAll, describe, expect, it, onTestFinished } from "vitest";

import { serverApp } from "../dev-server.ts";

const styles = (look: string, letterSpacing: string, transition: string) =>
  [
    'import * as Look from "@kutur-kit/strict-css/Look";',
    'import * as ViewTransition from "@kutur-kit/strict-css/ViewTransition";',
    `const transition = ViewTransition.make("${look}", { ${transition} });`,
    `export const ${look} = Look.make({ letterSpacing: "${letterSpacing}", viewTransitionName: transition });`,
    "",
  ].join("\n");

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

const applied = (page: Page) =>
  page.evaluate(() => {
    const read = (rules: CSSRuleList): ReadonlyArray<string> =>
      Array.from(rules).flatMap((rule) => {
        if (rule instanceof CSSLayerBlockRule) return read(rule.cssRules);

        return rule instanceof CSSLayerStatementRule ? [] : [rule.cssText.replaceAll(/\s+/g, " ")];
      });

    return Array.from(document.styleSheets)
      .filter(({ media }) => media.mediaText !== "not all")
      .flatMap(({ cssRules }) => read(cssRules));
  });

const having = async (page: Page, text: string) =>
  (await applied(page)).filter((rule) => rule.includes(text));

const spacing = (page: Page, tag: string) =>
  page.locator(tag).evaluate((element) => getComputedStyle(element).letterSpacing);

const adopted = (page: Page, module: string) =>
  page.locator(`style[data-strict-css="${module}"]`).waitFor({ state: "attached" });

const detachedLinks = async (page: Page) => {
  const session = await page.context().newCDPSession(page);

  const { result } = await session.send("Runtime.evaluate", {
    expression: "HTMLLinkElement.prototype",
    objectGroup: "detached",
  });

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
  await session.detach();

  return Schema.decodeUnknownSync(Schema.Int)(counted.result.value);
};

describe("the compiled styles of a page in vite dev", () => {
  let browser: Browser | undefined;

  beforeAll(async () => {
    browser = await chromium.launch();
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

  const visited = async (
    base: string,
    more: Readonly<Record<string, string>> = {},
    options?: BrowserContextOptions,
  ) => {
    const app = await serverApp({ base, files: { ...files, ...more } });

    return { ...app, page: await newPage(options) };
  };

  const opened = async (base = "/", more: Readonly<Record<string, string>> = {}) => {
    const { page, ...app } = await visited(base, more);
    await page.goto(app.origin);
    await adopted(page, "page.css.ts");

    return { ...app, page };
  };

  for (const base of ["/", "/app/"]) {
    it(`paints plain and compiled styles before scripts run under base ${base}`, async () => {
      const { page, origin } = await visited(base, {}, { javaScriptEnabled: false });
      await page.goto(origin);

      expect(await spacing(page, "h1")).toBe("3px");
      expect(await spacing(page, "p")).toBe("5px");
      expect(await page.locator("button").evaluate((el) => getComputedStyle(el).paddingLeft)).toBe(
        "40px",
      );
      expect(await having(page, "word-spacing: 7px")).toHaveLength(1);
    });
  }

  it("updates a running style module and drops deleted rules without reloading", async () => {
    const { page, write } = await opened();

    expect(await having(page, "opacity: 0.25")).not.toEqual([]);
    await page.evaluate(() => (document.body.dataset["loaded"] = "once"));

    await write("page.css.ts", styles("title", "3px", slow));

    await expect.poll(() => having(page, "opacity: 0.25")).toEqual([]);
    expect(await having(page, "500ms")).not.toEqual([]);
    expect(await spacing(page, "h1")).toBe("3px");
    expect(await page.locator("body").getAttribute("data-loaded")).toBe("once");
  });

  it("updates a plain stylesheet without stale rules", async () => {
    const { page, write } = await opened();

    expect(await having(page, "word-spacing")).toHaveLength(1);

    await write("plain.css", "h1 { text-indent: 9px; }\n");

    await expect.poll(() => having(page, "word-spacing")).toEqual([]);
    await expect.poll(() => having(page, "text-indent")).toHaveLength(1);
  });

  it("updates and deletes an unexecuted style module, dependency edits, and syntax fixes", async () => {
    const { page, write, remove } = await opened("/", {
      "sizes.ts": 'export const size = "8px";\n',
      "later.css.ts": [
        'import * as Look from "@kutur-kit/strict-css/Look";',
        'import { size } from "./sizes.ts";',
        "export const lede = Look.make({ letterSpacing: size });",
        "",
      ].join("\n"),
    });

    expect(await having(page, "letter-spacing: 8px")).not.toEqual([]);

    await write("sizes.ts", 'export const size = "6px";\n');
    await expect.poll(() => having(page, "letter-spacing: 6px")).not.toEqual([]);

    await write("later.css.ts", "export const lede = (;\n");
    await expect.poll(() => having(page, "letter-spacing: 6px")).toEqual([]);

    await write("later.css.ts", styles("lede", "7px", quick));
    await expect.poll(() => having(page, "letter-spacing: 7px")).not.toEqual([]);

    await remove("later.css.ts");
    await expect.poll(() => having(page, "letter-spacing: 7px")).toEqual([]);

    await write("later.css.ts", styles("lede", "5px", quick));
    await expect.poll(() => having(page, "letter-spacing: 5px")).not.toEqual([]);
  });

  it("refreshes the sheet link even when the client entry imports no style modules", async () => {
    const { page, origin, write, remove } = await visited("/", {
      "entry.client.ts": "export {};\n",
    });

    await page.goto(origin);
    expect(await having(page, "opacity: 0.25")).not.toEqual([]);

    await write("page.css.ts", styles("title", "6px", slow));
    await expect.poll(() => having(page, "opacity: 0.25")).toEqual([]);
    expect(await having(page, "letter-spacing: 6px")).not.toEqual([]);

    await remove("later.css.ts");
    await expect.poll(() => having(page, "opacity: 0.75")).toEqual([]);
  });

  it("preserves media on a second link and works in a server-written document", async () => {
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
  });

  it("does not retain detached <link> elements across repeated edits", async () => {
    const { page, write, remove } = await opened();
    const before = await detachedLinks(page);

    for (const size of ["11", "12", "13"]) {
      await write("later.css.ts", styles("lede", `${size}px`, quick));
      await expect.poll(() => having(page, `letter-spacing: ${size}px`)).not.toEqual([]);
      await remove("later.css.ts");
      await expect.poll(() => having(page, `letter-spacing: ${size}px`)).toEqual([]);
    }

    await expect.poll(() => detachedLinks(page)).toBe(before);
  });
});
