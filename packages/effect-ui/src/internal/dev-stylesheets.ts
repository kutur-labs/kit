import type { DevEnvironment, IndexHtmlTransformContext, Plugin, TransformResult } from "vite";

import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { relative } from "node:path";
import { fileURLToPath } from "node:url";

import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import { isCSSRequest, normalizePath, parseSync } from "vite";

/**
 * Links the page's styles into the head of a dev document: each stylesheet that the document's
 * module scripts reach through static imports, in the order the browser evaluates them, then the
 * one of the compiled style modules, last as in a build. Vite's dev server adds a script's
 * stylesheets only once the script runs, and a compiled style module is a script that adds its
 * rules, so a page the server rendered first paints without either. The hook runs for an
 * `index.html`, which `effect/ui/html/HtmlServerVite` renders each page into, and for a document
 * another dev server passes to `server.transformIndexHtml`. The `pre` hook runs before Vite adds
 * `base` and `html.cspNonce` to the document's elements, so the scripts it reads and the elements
 * it writes have neither. It writes them into the document itself: Vite puts the tags a plugin
 * returns before the first text `</head>`, even in a comment or a script. Vite's client adopts a
 * link whose `data-vite-dev-id` names the module instead of adding its rules again, and a script
 * beside this module, which every such document runs, keeps the last link to the style modules that
 * have not run in the page, as the server has them now. The document's own links to that stylesheet
 * are taken out, whatever they say of media or type, so that the page has it once and for all
 * media, as from a build. The walk stops at a module that does not transform, such as a script in
 * `public/` or one with an error, which the browser then loads and reports as it would without the
 * links. Stylesheets behind a virtual module or an inline script are not linked. The README's
 * "Development styles" says what is covered.
 */
export const devStylesheets = (): Plugin => {
  // The files of the style modules that a page or the server has loaded.
  const loaded = new Set<string>();

  return {
    name: "@kutur-kit/ui:dev-stylesheets",
    apply: "serve",
    // Before @kutur-kit/strict-css's own answer, whose rules do not say which module each is of.
    configureServer: {
      order: "pre",
      handler: (server) => {
        server.middlewares.use((request, response, next) => {
          const path = request.url?.replace(/[?#].*$/, "");

          if (loaded.size === 0 || path !== `${server.config.base}${looksHref.slice(1)}`) {
            next();

            return;
          }

          looks(server.environments.client, loaded).then((css) => {
            response.setHeader("Content-Type", "text/css; charset=utf-8");
            response.setHeader("Cache-Control", "no-store");
            response.end(css);
          }, next);
        });
      },
    },
    resolveId: (source) => {
      if (source === documentScript) return documentScript;

      return source === pageScript ? pageScriptFile : undefined;
    },
    load: (id) => {
      if (id === documentScript) return `import ${JSON.stringify(pageScript)};\n`;

      // Read here, since `server.fs.allow` need not hold this package's directory.
      return id === pageScriptFile ? readFile(pageScriptFile, "utf8") : undefined;
    },
    // With the style modules too: a page whose server writes its own document and links the
    // stylesheet in it has the script once one of them runs.
    transform(code, id) {
      if (id === adoptingModule) {
        return this.environment.config.consumer === "client"
          ? { code: `${code}import ${JSON.stringify(pageScript)};\n`, map: null }
          : undefined;
      }

      // Every other module is left unparsed.
      if (code.includes(adoptingSource) && adoption(code) !== undefined)
        loaded.add(id.replace(/[?#].*$/, ""));

      return undefined;
    },
    // After @kutur-kit/strict-css's, which adds the style modules made from the file. A page reads
    // the stylesheet again for the modules that have not run in it, which Vite sends no update. A
    // file that comes back has no module yet.
    hotUpdate: {
      order: "post",
      handler: ({ file, modules, server }) => {
        if (
          [file, ...modules.map((module) => module.file ?? "")].some((each) => loaded.has(each))
        ) {
          server.environments.client.hot.send("@kutur-kit/ui:compiled-styles");
        }
      },
    },
    transformIndexHtml: {
      order: "pre",
      handler: async (written, context) => {
        const { server } = context;

        if (server === undefined) return [];

        const place = { base: server.config.base, ...context };
        const html = withoutLooks(written, place);
        const tags = activeTags(html);

        // On a cold start Vite holds the first pre-bundle of the dependencies until the modules
        // requested so far have been transformed. A walk that started before then would wait for
        // itself, and the server would answer nothing from then on, a stop signal included. This
        // resolves once the first requests have settled, 50ms after the server starts when there
        // are none, and at once for every document after that.
        await server.waitForRequestsIdle();

        const links = await stylesheetLinks(
          server.environments.client,
          server.config.base,
          appScripts(tags, place),
        );

        const at = headEnd(tags);

        return `${html.slice(0, at)}\n${[...links, looksLink, looksScript].join("\n")}\n${html.slice(at)}`;
      },
    },
  };
};

// Where @kutur-kit/strict-css's plugin serves the rules of every style module compiled so far, from
// the root: Vite adds `base`. By the time a browser asks for it, the walk and the server's render
// have compiled the page's. It is linked whatever the walk finds: Effect's plugin keeps a
// document's links until `index.html` changes, and the page may import its first style module after
// that.
const looksHref = "/@strict-css/sheet.css";

const looksLink = `<link rel="stylesheet" href="${looksHref}">`;

// The module through which every compiled style module adds its rules in a page.
const adoptingSource = "virtual:strict-css/dev";

const adoptingModule = `\0${adoptingSource}`;

const pageScript = "virtual:@kutur-kit/ui/dev-stylesheets";

// What a document runs, which imports the page's script as the style modules do: a browser runs a
// module once for each URL, and Vite writes the same one for both imports.
const documentScript = `\0${pageScript}/document`;

// As Vite writes the URL of a module with such an id.
const looksScript = `<script type="module" src="/@id/${documentScript.replace("\0", "__x00__")}"></script>`;

// TypeScript where the package is linked.
const pageScriptFile = normalizePath(
  fileURLToPath(
    new URL(
      `./dev-stylesheets-page.${import.meta.url.endsWith(".ts") ? "ts" : "js"}`,
      import.meta.url,
    ),
  ),
);

const isText = Schema.is(Schema.Struct({ type: Schema.Literal("Literal"), value: Schema.String }));

// The name and the rules a style module adds to a page: the first statement of the compiled module
// that is a call is the one that adds them.
const adoption = (code: string) => {
  for (const statement of parseSync("style-module.js", code, { lang: "js" }).program.body) {
    if (
      statement.type === "ExpressionStatement" &&
      statement.expression.type === "CallExpression"
    ) {
      const [name, css] = statement.expression.arguments;

      return isText(name) && isText(css) ? { name: name.value, css: css.value } : undefined;
    }
  }

  return undefined;
};

const cssString = (text: string) =>
  `"${text.replaceAll(/["\\\n\r\f]/g, (char) => `\\${char.charCodeAt(0).toString(16)} `)}"`;

// The rules of each style module as the server has it now, after an empty rule whose selector is
// the `<style>` the module adds in a page. An edited module is compiled again for it. One the
// compiler refuses has its name alone, and one whose file is gone nothing.
const looks = async (
  { config, pluginContainer }: DevEnvironment,
  loaded: ReadonlySet<string>,
): Promise<string> => {
  const sheets: Array<string> = [];

  for (const file of [adoptingModule, ...[...loaded].filter((each) => existsSync(each))]) {
    const compiled = await pluginContainer.load(file).catch(() => null);
    const code = Predicate.isString(compiled) ? compiled : compiled?.code;
    const added = code === undefined ? undefined : adoption(code);

    const name = added?.name ?? relative(config.root, file);

    sheets.push(`style[data-strict-css=${cssString(name)}]{}`, added?.css ?? "");
  }

  return sheets.join("\n");
};

interface Tag {
  /** In lower case: `/head` for an end tag and `!doctype` for the document type. */
  readonly name: string;
  readonly attributes: ReadonlyMap<string, string>;
  /** The tag as written, and where it starts in the document. */
  readonly text: string;
  readonly start: number;
}

// An attribute, its value in double quotes, in single quotes or without. A value without quotes
// ends at a space or at the tag's end, so a text has one reading and a long one takes no longer. After
// a quoted value a browser needs no space, and minifiers write none.
const ATTRIBUTE = String.raw`(?:[\s/]+|(?<=["']))[^\s"'>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+(?=[\s>]|$)))?`;

const ATTRIBUTES = String.raw`(?:${ATTRIBUTE})*[\s/]*`;

// A comment, an element whose content a browser with scripts reads as text, another tag, or what
// starts as a declaration or an end tag, which a browser reads as a comment up to the next `>`.
const MARKUP = new RegExp(
  [
    String.raw`<!--(?:-?>|[^]*?(?:--!?>|$))`,
    String.raw`<(?<text>iframe|noembed|noframes|noscript|script|style|textarea|title|xmp)(?<textAttributes>${ATTRIBUTES})>[^]*?(?:</\k<text>(?=[\s/>])|$)`,
    String.raw`<(?<name>/?[a-z][^\s/>]*)(?<attributes>${ATTRIBUTES})>`,
    String.raw`<(?:(?<doctype>!doctype)|[!?]|/[^a-z>])[^>]*>`,
  ].join("|"),
  "gi",
);

const attributeName = (attribute: string) =>
  /^[\s/]*([^\s=]*)/.exec(attribute)?.[1]?.toLowerCase() ?? "";

const attributesIn = (text: string): ReadonlyMap<string, string> => {
  const attributes = new Map<string, string>();

  for (const [attribute] of text.matchAll(new RegExp(ATTRIBUTE, "g"))) {
    const [, ...value] = attribute.split("=");
    const name = attributeName(attribute);

    // Of an attribute written twice a browser reads the first.
    if (attributes.has(name)) continue;

    attributes.set(
      name,
      value
        .join("=")
        .trim()
        .replace(/^(["'])([^]*)\1$/, "$2"),
    );
  }

  return attributes;
};

// The tags a browser acts on, in order: none in a comment, in the text of a script or in a
// `<template>`. The end of an element that holds text is none of them.
const activeTags = (html: string): ReadonlyArray<Tag> => {
  const tags: Array<Tag> = [];
  let templates = 0;

  for (const { 0: text, index: start, groups = {} } of html.matchAll(MARKUP)) {
    const name = (groups["text"] ?? groups["name"] ?? groups["doctype"])?.toLowerCase();

    if (name === "/template") templates = Math.max(0, templates - 1);

    if (name !== undefined && templates === 0) {
      const attributes = attributesIn(groups["textAttributes"] ?? groups["attributes"] ?? "");

      tags.push({ name, attributes, text, start });
    }

    if (name === "template") templates += 1;
  }

  return tags;
};

// Where the preset writes in a document, in the order of places Vite has for a plugin's tags: at the
// end tag of the head, at the body's start tag where the document leaves that out, or first in the
// head where it leaves out both.
const headEnd = (tags: ReadonlyArray<Tag>) => {
  const end = tags.find(({ name }) => name === "/head" || name === "body");

  if (end !== undefined) return end.start;

  const opening = ["head", "html", "!doctype"].flatMap(
    (opened) => tags.find(({ name }) => name === opened) ?? [],
  )[0];

  return opening === undefined ? 0 : opening.start + opening.text.length;
};

const escaped = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

// Where a document is served, and with what `base`.
type Place = Readonly<{ base: string }> & Pick<IndexHtmlTransformContext, "path" | "originalUrl">;

// The path from the root, without `base`, that a URL of the document names on the dev server, or
// `undefined` for one it does not serve. Vite adds `base` to a URL from the root, and reads a relative
// one from the document's own URL, or from the root in the `index.html` it answers another path with.
// Any origin serves to read a path.
const pathFrom = (written: string, { base, path, originalUrl }: Place) => {
  const url = written.trim();
  const origin = "http://document.invalid";
  const isFallback = path === "/index.html" && originalUrl !== undefined && originalUrl !== "/";
  const from = isFallback ? base : (originalUrl ?? `${base}${path.slice(1)}`);
  const read = URL.parse(url, URL.parse(from, origin)?.href ?? origin);

  if (read === null || read.origin !== origin) return undefined;

  if (url.startsWith("/")) return `${read.pathname}${read.search}`;

  return read.pathname.startsWith(base)
    ? `/${read.pathname.slice(base.length)}${read.search}`
    : undefined;
};

// Whether a URL of the document is the stylesheet's. The `href` of `virtual:strict-css` holds `base`
// already, and Vite would add it a second time.
const isLooks = (url: string, place: Place) => {
  const path = pathFrom(url, place)?.replace(/[?].*$/, "");

  return path === looksHref || path === `${place.base}${looksHref.slice(1)}`;
};

// The document without its own links to the stylesheet. One for some media, with a type, a title or
// another attribute may draw the page, a part of it or nothing, so none stands for the preset's.
const withoutLooks = (html: string, place: Place) =>
  activeTags(html).reduceRight((document, { name, attributes, text, start }) => {
    const href = attributes.get("href");

    return name === "link" && href !== undefined && isLooks(href, place)
      ? document.slice(0, start) + document.slice(start + text.length)
      : document;
  }, html);

// `?inline`, `?raw` and `?url` import a stylesheet as a value, not as styles.
const STYLESHEET_VALUE_QUERY = /[?&](?:inline|raw|url)\b/;

// Vite's client, which modules that accept updates import, imports no stylesheet. Its module's URL,
// unlike the one it is imported by, fails to transform once the dependency optimizer has run.
const isViteClient = (url: string) => url.startsWith("/@vite/");

// Vite's module graph knows a file by its name. A URL that names none is not walked.
const decoded = (path: string | undefined) => {
  try {
    return path === undefined ? undefined : decodeURI(path);
  } catch {
    return undefined;
  }
};

// The path of each module script that the document loads from the dev server, such as the app's
// client entry. Those from another origin are not walked.
const appScripts = (tags: ReadonlyArray<Tag>, place: Place) =>
  tags.flatMap(({ name, attributes }) => {
    const src = attributes.get("src");
    const isModule = name === "script" && /^\s*module\s*$/i.test(attributes.get("type") ?? "");
    const path = isModule && src !== undefined ? decoded(pathFrom(src, place)) : undefined;

    return path === undefined || isViteClient(path) ? [] : [path];
  });

const isOutdatedDependency = Schema.is(
  Schema.Struct({ code: Schema.Literal("ERR_OUTDATED_OPTIMIZED_DEP") }),
);

// Vite returns the same transform result until it invalidates the module, so each result is
// parsed once instead of on every document.
const staticImportsByTransform = new WeakMap<TransformResult, ReadonlyArray<string>>();

const staticImports = (url: string, transformed: TransformResult): ReadonlyArray<string> => {
  const cached = staticImportsByTransform.get(transformed);

  if (cached !== undefined) return cached;

  const specifiers = parseSync(url, transformed.code, { lang: "js" }).program.body.flatMap(
    (statement) =>
      (statement.type === "ImportDeclaration" ||
        statement.type === "ExportNamedDeclaration" ||
        statement.type === "ExportAllDeclaration") &&
      statement.source !== null
        ? [statement.source.value]
        : [],
  );

  staticImportsByTransform.set(transformed, specifiers);

  return specifiers;
};

// The dependency optimizer can finish while the walk runs, which outdates the pre-bundle URLs the
// walk has already read. Walking again transforms the modules with the new URLs; without it, a
// cold dependency cache can answer the first request with an error page.
const stylesheetLinks = async (
  client: DevEnvironment,
  base: string,
  scripts: ReadonlyArray<string>,
): Promise<Array<string>> => {
  try {
    return await walk(client, base, scripts);
  } catch (error) {
    if (!isOutdatedDependency(error)) throw error;

    return walk(client, base, scripts);
  }
};

const walk = async (
  client: DevEnvironment,
  base: string,
  scripts: ReadonlyArray<string>,
): Promise<Array<string>> => {
  const visited = new Set<string>();
  const links: Array<string> = [];

  const visit = async (url: string): Promise<void> => {
    visited.add(url);

    const transformed = await client.transformRequest(url).catch((error) => {
      if (isOutdatedDependency(error)) throw error;

      return null;
    });

    if (transformed === null) return;

    for (const specifier of staticImports(url, transformed)) {
      // Transformed code imports URLs under `base`; the module graph knows them without it.
      const unbased = specifier.startsWith(base) ? `/${specifier.slice(base.length)}` : specifier;

      if (isViteClient(unbased)) continue;

      const imported = await client.moduleGraph.getModuleByUrl(unbased);

      if (imported === undefined || visited.has(imported.url)) continue;

      if (!isCSSRequest(imported.url)) {
        await visit(imported.url);
      } else if (imported.id !== null && !STYLESHEET_VALUE_QUERY.test(imported.url)) {
        visited.add(imported.url);
        links.push(
          `<link rel="stylesheet" href="${escaped(imported.url)}" data-vite-dev-id="${escaped(imported.id)}">`,
        );
      }
    }
  };

  for (const script of scripts) {
    if (!visited.has(script)) await visit(script);
  }

  return links;
};
