// @vitest-environment node
// effectUi() is @kutur-kit/strict-css's plugin with this package named as a library, and two
// plugins of its own for dev: one pre-bundles effect/ui/kit's modules where the package is
// installed or linked, and one links a document's stylesheets before its scripts run.
import type { ConfigEnv, Plugin } from "vite";

import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import * as Predicate from "effect/Predicate";
import { request } from "playwright";
import { createServer, resolveConfig } from "vite";
import { describe, expect, it, onTestFinished, vi } from "vitest";

import { effectUi } from "../src/vite.ts";
import { serverApp } from "./dev-server.ts";
import { elements } from "./html.ts";

const dev: ConfigEnv = { command: "serve", mode: "development" };

const vitest: ConfigEnv = { command: "serve", mode: "test" };

const production: ConfigEnv = { command: "build", mode: "production" };

const applies = (plugin: Plugin | undefined, env: ConfigEnv) =>
  Predicate.isFunction(plugin?.apply) ? plugin.apply({}, env) : undefined;

// The plugins of the package's own. The stylesheet's plugin reads the package's manifest from
// the app's root, where an app has it installed: these tests' roots are bare directories.
const own = () => effectUi().filter(({ name }) => name.startsWith("@kutur-kit/ui:"));

// A document with a script from public/, which Vite refuses to transform and the browser loads as
// it is, written with its type last and unquoted, then the client entry twice, a script from
// another origin, two relative ones and Vite's client.
const page =
  '<!doctype html><html><head><meta charset="utf-8"><script src="/analytics.js" type=module></script></head><body><script type="module" src="/entry.ts"></script><script type="module" src="/entry.ts"></script><script type="module" src="//cdn.example/lib.js"></script><script type="module" src="./relative.ts"></script><script type="module" src="other%20entry.ts"></script><script type="module" src="/@vite/client"></script></body></html>';

// A dev server over an app whose entry imports stylesheets directly, as a value, through a
// re-exported module and a named re-export, and a module from another origin, which Vite's module
// graph does not know.
const devServer = async (base: string, cspNonce?: string) => {
  const root = await mkdtemp(join(tmpdir(), "effect-ui-dev-"));
  onTestFinished(() => rm(root, { recursive: true, force: true }));

  const files = {
    "entry.ts":
      'import "./first.css";\nimport inline from "./value.css?inline";\nimport "https://cdn.example/lib.js";\nexport * from "./reexported.ts";\nexport { b } from "./named.ts";\nexport const local = 1;\nconsole.log(inline);\n',
    // A module that accepts updates imports Vite's client, which the walk must not follow. It
    // imports a stylesheet the entry has too.
    "reexported.ts":
      'import "./first.css";\nimport "./second.css";\nimport "./shared.ts";\nexport const a = 1;\nimport.meta.hot?.accept();\n',
    "named.ts": 'import "./third.css";\nimport "./shared.ts";\nexport const b = 2;\n',
    "shared.ts": "export const shared = 1;\n",
    "relative.ts": 'import "./relative.css";\n',
    "other entry.ts": 'import "./other.css";\n',
    "public/analytics.js": "console.log(1);\n",
  };

  await mkdir(join(root, "public"));

  for (const [name, code] of Object.entries(files)) await writeFile(join(root, name), code);

  for (const name of ["first", "value", "second", "third", "relative", "other"]) {
    await writeFile(join(root, `${name}.css`), `.${name} { color: red; }\n`);
  }

  const server = await createServer({
    configFile: false,
    logLevel: "silent",
    root,
    base,
    plugins: own(),
    ...(cspNonce !== undefined && { html: { cspNonce } }),
    // Pre-transforms would transform the client's imports whatever the walk does.
    server: { middlewareMode: true, ws: false, preTransformRequests: false },
  });

  onTestFinished(() => server.close());
  // As a browser that loaded a page before does.
  await server.transformRequest("/@vite/client");

  return server;
};

// The app in server-app/, read as a browser with no scripts does.
const documents = async (base: string) => {
  const { origin } = await serverApp({ base, server: { ws: false } });
  const api = await request.newContext();

  onTestFinished(() => api.dispose());

  return async (path: string) => (await api.get(new URL(path, origin).href)).text();
};

describe("effectUi", () => {
  it("names this package as a library of the app's, with the app's own", () => {
    const [stylesheet] = effectUi({ libraries: ["@acme/ui"] });

    // The first plugin is @kutur-kit/strict-css's: it compiles the package's style modules with
    // the app's.
    expect(stylesheet?.name).toBe("strict-css");
  });

  // Vite serves the installed components as they are, and with them the effect/ui/kit modules
  // they import, each with a second copy of effect/ui beside the app's pre-bundled one. The
  // packed app of test/packed holds the failure that follows; this holds the list.
  it("pre-bundles what the installed package imports, effect's for a linked one, none for a missing one", async () => {
    const components = "@kutur-kit/ui";

    const included = async (place: (root: string) => Promise<void>) => {
      const root = await mkdtemp(join(tmpdir(), "effect-ui-vite-"));
      onTestFinished(() => rm(root, { recursive: true, force: true }));
      // The entry, two components, a declaration and a module the package keeps to itself.
      await mkdir(join(root, "node_modules/effect/dist/ui/kit/internal"), { recursive: true });

      for (const file of ["index.js", "Dialog.js", "Dialog.d.ts", "Tabs.js", "internal/id.js"]) {
        await writeFile(join(root, "node_modules/effect/dist/ui/kit", file), "");
      }

      await mkdir(join(root, "node_modules/@kutur-kit"), { recursive: true });
      await place(root);

      const config = await resolveConfig({ configFile: false, root, plugins: own() }, "serve");

      return config.optimizeDeps.include ?? [];
    };

    expect({
      installed: await included((root) => mkdir(join(root, "node_modules", components))),
      missing: await included(() => Promise.resolve()),
      linked: await included(async (root) => {
        await mkdir(join(root, "linked"));
        await symlink(join(root, "linked"), join(root, "node_modules", components));
      }),
    }).toEqual({
      installed: [
        "@kutur-kit/strict-css/Override",
        "@kutur-kit/strict-css/effect-ui/Style",
        "effect/Effect",
        "effect/Schema",
        "effect/ui/Component",
        "effect/ui/Mount",
        "effect/ui/View",
        "effect/ui/html/Html",
        "effect/ui/kit",
        "effect/ui/kit/Dialog",
        "effect/ui/kit/Tabs",
      ],
      missing: [],
      // Vite would find them only as a page loads the linked source, and reload it.
      linked: [
        "effect/Effect",
        "effect/Schema",
        "effect/ui/Component",
        "effect/ui/Mount",
        "effect/ui/View",
        "effect/ui/html/Html",
        "effect/ui/kit",
        "effect/ui/kit/Dialog",
        "effect/ui/kit/Tabs",
      ],
    });
  });

  // Vite's client adds a script's stylesheets only once the script runs. A document names its
  // client entry without `base`, and Vite adds it to the document's URLs after the plugin runs.
  for (const base of ["/", "/app/"]) {
    it(`links the stylesheets a document's scripts import in dev, under base ${base}`, async () => {
      const server = await devServer(base);
      // The modules the walk asks Vite to transform.
      const walked = vi.spyOn(server.environments.client, "transformRequest");

      const html = await server.transformIndexHtml("/", page);

      // Each stylesheet once, in the order the browser evaluates the modules that import them, and
      // not the one imported as a value. Last, the one of the compiled style modules.
      expect(
        Array.from(html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g), ([, href]) => href),
      ).toEqual([
        `${base}first.css`,
        `${base}second.css`,
        `${base}third.css`,
        `${base}relative.css`,
        `${base}other.css`,
        `${base}@strict-css/sheet.css`,
      ]);

      // The head's elements: Vite's client, the document's own two, then the links and the script
      // that keeps the last one, at the end of the head.
      expect(
        Array.from(
          html.slice(0, html.indexOf("</head>")).matchAll(/<([a-z]+)[ >]/g),
          ([, tag]) => tag,
        ),
      ).toEqual([
        "html",
        "head",
        "script",
        "meta",
        "script",
        ...Array.from({ length: 6 }, () => "link"),
        "script",
      ]);

      // Each module once, though the document names the entry twice and two modules import the
      // shared one. Not Vite's client, nor a script from another origin.
      expect(walked.mock.calls.map(([url]) => url)).toEqual([
        "/analytics.js",
        "/entry.ts",
        "/reexported.ts",
        "/shared.ts",
        "/named.ts",
        "/relative.ts",
        "/other entry.ts",
      ]);
    });
  }

  // In dev a compiled style module is a script that adds its rules, so a page the server rendered
  // has no rule for its classes unless its document links them.
  // The server pre-bundles effect on a cold start, which takes longer beside other CI jobs.
  for (const base of ["/", "/app/"]) {
    it(
      `links a rule for every class Effect's server rendering draws in dev, under base ${base}`,
      { timeout: 60_000 },
      async () => {
        const get = await documents(base);
        const html = await get(base);
        const drawn = elements(html);

        const stylesheets = drawn
          .filter(({ tag, attributes }) => tag === "link" && attributes.get("rel") === "stylesheet")
          .map(({ attributes }) => attributes.get("href") ?? "");

        const css = (await Promise.all(stylesheets.map(get))).join("\n");
        const ruled = new Set(Array.from(css.matchAll(/\.([\w-]+)/g), ([, name = ""]) => name));
        const classes = drawn.flatMap((element) => element.classes);

        // The page's own look, and the button's.
        expect(classes.length).toBeGreaterThan(20);
        expect(classes.filter((name) => !ruled.has(name))).toEqual([]);
        expect(stylesheets.map((href) => href.split("/").at(-1))).toEqual([
          "reset.css",
          "sheet.css",
        ]);
      },
    );
  }

  const compiled = "/@strict-css/sheet.css";

  const linksIn = (html: string) =>
    elements(html).flatMap(({ tag, attributes }) =>
      tag === "link" ? [Object.fromEntries(attributes)] : [],
    );

  const only = [{ rel: "stylesheet", href: compiled }];

  // One the document links may draw the page, a part of it or nothing: a browser would apply its
  // rules a second time beside the preset's, or none of them in its place.
  it.each([
    { written: "in double quotes", link: `<link rel="stylesheet" href="${compiled}">` },
    { written: "with the link type last", link: `<link href='${compiled}' rel='stylesheet'/>` },
    { written: "without quotes", link: `<LINK REL=StyleSheet HREF=${compiled}>` },
    {
      written: "with spaces around each =",
      link: `<LINK Rel = "stylesheet" Href\n= "${compiled}">`,
    },
    {
      written: "for all media, over two lines, after a value with a >",
      link: `<link title="a > b" media="all"\n  rel="preload stylesheet" href="${compiled}">`,
    },
    {
      written: "for a screen",
      link: `<link rel="stylesheet" media="screen" href="${compiled}">`,
    },
    {
      written: "for print and for wide screens",
      link: `<link rel="stylesheet" media="print" href="${compiled}"><link rel="stylesheet" media="(min-width: 60rem)" href="${compiled}">`,
    },
    {
      written: "with a type that is not CSS's",
      link: `<link rel="stylesheet" type="text/plain" href="${compiled}">`,
    },
    { written: "twice", link: `<link rel="stylesheet" href="${compiled}">`.repeat(2) },
    { written: "disabled", link: `<link rel="stylesheet" href="${compiled}" disabled>` },
    {
      written: "as an alternate",
      link: `<link rel="alternate stylesheet" title="Dark" href="${compiled}">`,
    },
    { written: "as a preload", link: `<link rel="preload" as="style" href="${compiled}">` },
  ])(
    "links the compiled styles once for a link of the document's own, $written",
    async ({ link }) => {
      const server = await devServer("/");

      const html = await server.transformIndexHtml(
        "/",
        `<!doctype html><html><head>${link}</head><body></body></html>`,
      );

      expect(linksIn(html)).toEqual(only);
    },
  );

  // Vite serves a relative `base` from the root in dev, and adds any other to the document's URLs
  // that start with `/`: a link that has it already, as the `href` of `virtual:strict-css` does,
  // would have it twice. A relative link is of the root's document, which Effect's plugin answers
  // every path with.
  it.each([
    { base: "./", href: "./@strict-css/sheet.css", linked: "/@strict-css/sheet.css" },
    { base: "./", href: "@strict-css/sheet.css", linked: "/@strict-css/sheet.css" },
    { base: "/app/", href: "/app/@strict-css/sheet.css", linked: "/app/@strict-css/sheet.css" },
    { base: "/app/", href: "./@strict-css/sheet.css", linked: "/app/@strict-css/sheet.css" },
    { base: "/app/", href: "/@strict-css/sheet.css", linked: "/app/@strict-css/sheet.css" },
    { base: "/app/", href: "/@strict-css/sheet.css?v=1", linked: "/app/@strict-css/sheet.css" },
  ])("links $linked once for a link to $href under base $base", async ({ base, href, linked }) => {
    const server = await devServer(base);

    const html = await server.transformIndexHtml(
      "/",
      `<!doctype html><html><head><link rel="icon" title=' href="${href}"' href="/icon.svg"><link rel="stylesheet" href="${href}"></head><body></body></html>`,
    );

    // The icon stays: its title is no link's `href`.
    expect(linksIn(html).map((link) => link["href"])).toEqual([
      `${base === "./" ? "/" : base}icon.svg`,
      linked,
    ]);
  });

  // Each names another file than the server's stylesheet, and stays as it is written.
  it.each([
    { url: "/about/team.html", href: "./@strict-css/sheet.css" },
    { url: "/", href: "https://cdn.example/@strict-css/sheet.css" },
    { url: "/", href: "/other/@strict-css/sheet.css" },
  ])("links the compiled styles beside a link to $href of $url", async ({ url, href }) => {
    const server = await devServer("/");

    const html = await server.transformIndexHtml(
      url,
      `<!doctype html><html><head><link rel="stylesheet" href="${href}"></head><body></body></html>`,
    );

    expect(linksIn(html).map((link) => link["href"])).toEqual([href, compiled]);
  });

  // Vite answers a path that has no file with `index.html`, and writes its relative URLs from the
  // root.
  it("links once for a relative link of the document's own in the index.html of another path", async () => {
    const server = await devServer("/");

    const html = await server.transformIndexHtml(
      "/index.html",
      '<!doctype html><html><head><link rel="stylesheet" href="./@strict-css/sheet.css"></head><body></body></html>',
      "/about/team",
    );

    expect(linksIn(html)).toEqual(only);
  });

  // A browser reads a relative script from the document's URL, and Vite from the root in the
  // `index.html` it answers another path with.
  it.each([
    { url: "/", src: "./relative.ts", originalUrl: undefined },
    { url: "/about/team.html", src: "../relative.ts", originalUrl: undefined },
    { url: "/index.html", src: "./relative.ts", originalUrl: "/app/about/team" },
    { url: "/about/team.html", src: "../relative.ts?v=1", originalUrl: "/app/about/team.html" },
  ])("links the stylesheets of the script $src of $url", async ({ url, src, originalUrl }) => {
    const server = await devServer("/app/");

    const html = await server.transformIndexHtml(
      url,
      `<!doctype html><html><head></head><body><script type="module" src="${src}"></script></body></html>`,
      originalUrl,
    );

    expect(linksIn(html).map((link) => link["href"])).toEqual([
      "/app/relative.css",
      "/app/@strict-css/sheet.css",
    ]);
  });

  // Vite serves neither: the first is above `base`.
  it.each(["../relative.ts", "https://cdn.example/relative.ts", "/%.ts"])(
    "links no stylesheets of the script %s, which the dev server does not have",
    async (src) => {
      const server = await devServer("/app/");

      const html = await server.transformIndexHtml(
        "/",
        `<!doctype html><html><head></head><body><script type="module" src="${src}"></script></body></html>`,
      );

      expect(linksIn(html).map((link) => link["href"])).toEqual(["/app/@strict-css/sheet.css"]);
    },
  );

  // The markup names the stylesheet, and no browser draws the page with it.
  for (const base of ["/", "/app/"]) {
    it.each([
      { inactive: "a comment", markup: `<!-- <link rel="stylesheet" href="${compiled}"> -->` },
      {
        inactive: "a script's text",
        markup: `<script>const link = '<link rel="stylesheet" href="${compiled}">';</script>`,
      },
      {
        inactive: "a template",
        markup: `<template><template></template><link rel="stylesheet" href="${compiled}"></template>`,
      },
      {
        inactive: "a document without scripts",
        markup: `<noscript><link rel="stylesheet" href="${compiled}"></noscript>`,
      },
      {
        inactive: "another attribute",
        markup: `<link rel="stylesheet" data-href="${compiled}" href="/other.css">`,
      },
    ])(
      `links the compiled styles beside $inactive that names them, under base ${base}`,
      async ({ markup }) => {
        const server = await devServer(base);

        const html = await server.transformIndexHtml(
          "/",
          `<!doctype html><html><head>${markup}</head><body></body></html>`,
        );

        expect(html).toContain(`<link rel="stylesheet" href="${base}@strict-css/sheet.css">\n`);
        expect(html.split("@strict-css/sheet.css")).toHaveLength(3);
      },
    );
  }

  // Vite writes a plugin's tags before the first text that reads as the end of the head, which a
  // browser may read as no tag.
  const inHead = (written: string) =>
    `<!doctype html><html><head>${written}</head><body><script type="module" src="./relative.ts"></script></body></html>`;

  it.each([
    { inert: "a comment", written: "<!-- insert before </head> -->" },
    { inert: "a bogus comment", written: "<!insert before </head>" },
    { inert: "JSON", written: '<script type="application/json">{"end":"</head>"}</script>' },
    {
      inert: "JSON whose tag has no space between its attributes",
      written: `<script type="application/json"id="end">{"end":" '</head>"}</script>`,
    },
    { inert: "a style", written: '<style>.end::after{content:"</head>"}</style>' },
    { inert: "a title", written: "<title>The </head> tag</title>" },
    { inert: "an attribute", written: '<meta name="description" content="The </head> tag">' },
    { inert: "a template", written: "<template></head></template>" },
  ])("links at the end of a head with $inert that names it", async ({ written }) => {
    const server = await devServer("/app/");
    const html = await server.transformIndexHtml("/", inHead(written));

    // What names the end stays as it is written, and the links are between it and the end.
    expect(html).toContain(written);
    expect(
      Array.from(
        html
          .slice(html.indexOf(written) + written.length, html.lastIndexOf("</head>"))
          .matchAll(/<link rel="stylesheet" href="([^"]+)"|<script type="module" src="([^"]+)"/g),
        ([, href, src]) => href ?? src,
      ),
    ).toEqual([
      "/app/relative.css",
      "/app/@strict-css/sheet.css",
      expect.stringContaining("/app/@id/"),
    ]);
  });

  // A browser ends the head without its tag, and a document type after an element is none.
  it.each([
    { written: "<!doctype html><html><head><!-- </head> --><body>", before: "<body>" },
    { written: "<!-- <body> --><!doctype html><html><head><p>", before: "<p>" },
    { written: "<!-- <html> --><!doctype html><html><p>", before: "<p>" },
    { written: "<!-- <html> --><!doctype html><p>", before: "<p>" },
    { written: "<p>", before: "<p>" },
  ])("links before the body of a document that writes $written", async ({ written, before }) => {
    const server = await devServer("/");
    const html = await server.transformIndexHtml("/", `${written}Text`);
    const [head = "", body] = html.split(`${before}Text`);

    expect(body).toBe("");
    // No comment of the document's holds the link.
    expect(linksIn(head.replaceAll(/<!--[^]*?-->/g, "")).map((link) => link["href"])).toEqual([
      compiled,
    ]);
    expect(head.lastIndexOf("<!doctype html>")).toBeLessThan(head.indexOf("<link"));
  });

  it("gives what it writes the nonce of Vite's html.cspNonce", async () => {
    const server = await devServer("/app/", "a1b2");
    const html = await server.transformIndexHtml("/", inHead("<!-- insert before </head> -->"));

    expect(
      Array.from(
        html.replaceAll(/<!--[^]*?-->/g, "").matchAll(/<(link|script) [^>]*>/g),
        ([tag]) => /nonce="([^"]*)"/.exec(tag)?.[1],
      ),
    ).toEqual(["a1b2", "a1b2", "a1b2", "a1b2", "a1b2"]);
  });

  it("links no stylesheets of a script that the document does not run", async () => {
    const server = await devServer("/");
    const script = '<script type="module" src="/entry.ts"></script>';

    const html = await server.transformIndexHtml(
      "/",
      `<!doctype html><html><head><!-- ${script} --><template>${script}</template></head><body><script data-type="module" src="/entry.ts"></script><textarea>${script}</textarea></body></html>`,
    );

    expect(
      Array.from(html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g), ([, href]) => href),
    ).toEqual([compiled]);
  });

  // On a cold start Vite holds the first pre-bundle until the modules requested so far have been
  // transformed. A walk that transformed the entry before then waited for itself, and the server
  // answered nothing from then on, a stop signal included. A tab left open reloads as the server
  // restarts.
  it("answers a document that arrives as a server with no dependency cache starts", async () => {
    // Inside the package, so the entry's import of effect resolves as an app's does.
    const root = await mkdtemp(join(import.meta.dirname, "../node_modules/.effect-ui-cold-"));
    onTestFinished(() => rm(root, { recursive: true, force: true }));
    await writeFile(join(root, "first.css"), ".first { color: red; }\n");
    await writeFile(
      join(root, "index.ts"),
      'import "./first.css";\nimport { pipe } from "effect/Function";\nconsole.log(pipe);\n',
    );

    const server = await createServer({
      configFile: false,
      logLevel: "silent",
      root,
      cacheDir: join(root, "cache"),
      plugins: own(),
      server: { middlewareMode: true, ws: false },
    });

    // A server whose walk waits for itself never closes either.
    onTestFinished(() => {
      void server.close();
    });

    const answered = await Promise.race([
      server.transformIndexHtml(
        "/",
        '<!doctype html><html><head></head><body><script type="module" src="/index.ts"></script></body></html>',
      ),
      delay(5000, "No document after five seconds."),
    ]);

    expect(answered).toContain('<link rel="stylesheet" href="/first.css"');
  });

  // The dependency optimizer finishing mid-walk fails a transform with this code.
  it("walks again when a transform fails on an outdated pre-bundle", async () => {
    const server = await devServer("/");

    const client = server.environments.client;
    const transform = client.transformRequest.bind(client);
    const transforms = vi.spyOn(client, "transformRequest");

    // Fails the entry's first transform, and no transform after it.
    transforms.mockImplementation((url) =>
      url === "/entry.ts" && transforms.mock.calls.filter(([asked]) => asked === url).length === 1
        ? Promise.reject(
            Object.assign(new Error("outdated"), { code: "ERR_OUTDATED_OPTIMIZED_DEP" }),
          )
        : transform(url),
    );

    const html = await server.transformIndexHtml("/", page);

    expect(
      Array.from(html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g), ([, href]) => href),
    ).toEqual([
      "/first.css",
      "/second.css",
      "/third.css",
      "/relative.css",
      "/other.css",
      "/@strict-css/sheet.css",
    ]);
  });

  it("walks once when the walk fails for another reason, and reports the failure", async () => {
    const server = await devServer("/");

    const graph = server.environments.client.moduleGraph;
    const known = graph.getModuleByUrl.bind(graph);
    const lookups = vi.spyOn(graph, "getModuleByUrl");

    // Fails the walk's first lookup of the stylesheet, and no lookup after it.
    lookups.mockImplementation((url) =>
      url === "/first.css" && lookups.mock.calls.filter(([asked]) => asked === url).length === 1
        ? Promise.reject(new Error("The module graph failed."))
        : known(url),
    );

    await expect(server.transformIndexHtml("/", page)).rejects.toThrow("The module graph failed.");
  });

  it("links a document's stylesheets in dev alone", () => {
    const links = effectUi().find((plugin) => plugin.name.endsWith(":dev-stylesheets"));

    expect({
      dev: applies(links, dev),
      vitest: applies(links, vitest),
      build: applies(links, production),
    }).toEqual({ dev: true, vitest: false, build: false });
  });

  it("names each plugin of its own after the package", () => {
    expect(own().map(({ name }) => name)).toEqual([
      "@kutur-kit/ui:shared-ui-kit",
      "@kutur-kit/ui:dev-stylesheets",
    ]);
  });
});

// The list above is written by hand: this holds it to what the view modules import.
describe("what the preset pre-bundles for an installed package", () => {
  it("names every module the components import beside effect/ui/kit's and types", async () => {
    const { readdir, readFile } = await import("node:fs/promises");

    const sources = await Promise.all(
      ["components", "design"].map(async (name) => {
        const directory = join(import.meta.dirname, "../src", name);

        return Promise.all(
          (await readdir(directory))
            .filter((file) => file.endsWith(".ts") && !file.endsWith(".css.ts"))
            .map((file) => readFile(join(directory, file), "utf8")),
        );
      }),
    );

    // A value import of a package: `import type` is erased, and a path is the package's own.
    const imported = new Set(
      sources
        .flat()
        .flatMap((source) =>
          Array.from(
            source.matchAll(/^(?:import|export) (?!type\b)[^;]*? from "([^."][^"]*)";$/gm),
            ([, name = ""]) => name,
          ),
        ),
    );

    const config = await resolveConfig(
      {
        configFile: false,
        root: await installedRoot(),
        plugins: own(),
      },
      "serve",
    );

    const included = new Set(config.optimizeDeps.include ?? []);

    expect([...imported].filter((name) => !name.startsWith("effect/ui/kit/")).sort()).toEqual([
      "@kutur-kit/strict-css/Override",
      "@kutur-kit/strict-css/effect-ui/Style",
      "effect/Effect",
      "effect/Schema",
      "effect/ui/Component",
      "effect/ui/Mount",
      "effect/ui/View",
      "effect/ui/html/Html",
    ]);
    expect([...imported].filter((name) => !included.has(name))).toEqual([]);
  });
});

// A root where this package is installed, with the effect/ui/kit modules the components import.
const installedRoot = async () => {
  const root = await mkdtemp(join(tmpdir(), "effect-ui-vite-"));
  onTestFinished(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, "node_modules/@kutur-kit/ui"), { recursive: true });
  await mkdir(join(root, "node_modules/effect/dist/ui"), { recursive: true });
  await symlink(
    join(import.meta.dirname, "../node_modules/effect/dist/ui/kit"),
    join(root, "node_modules/effect/dist/ui/kit"),
  );

  return root;
};
