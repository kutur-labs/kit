import type { DevEnvironment, HtmlTagDescriptor, Plugin, TransformResult } from "vite";

import * as Schema from "effect/Schema";
import { isCSSRequest, parseSync } from "vite";

/**
 * Links the page's styles into the head of a dev document: each stylesheet that the document's
 * module scripts reach through static imports, in the order the browser evaluates them, then the
 * one of the compiled style modules, last as in a build. Vite's dev server adds a script's
 * stylesheets only once the script runs, and a compiled style module is a script that adds its
 * rules, so a page the server rendered first paints without either. The hook runs for an
 * `index.html`, which `effect/ui/html/HtmlServerVite` renders each page into, and for a document
 * another dev server passes to `server.transformIndexHtml`. The `pre`
 * hook runs before Vite adds `base` to the document's URLs, so the scripts it reads and the
 * links it writes have none. Vite's client adopts a link whose `data-vite-dev-id`
 * names the module instead of adding its rules again. The walk stops at a module that does not
 * transform, such as a script in `public/` or one with an error, which the browser then loads and
 * reports as it would without the links. Stylesheets behind a virtual module are not linked.
 */
export const devStylesheets: Plugin = {
  name: "@kutur-kit/ui:dev-stylesheets",
  apply: "serve",
  transformIndexHtml: {
    order: "pre",
    handler: async (html, { server }) => {
      if (server === undefined) return [];

      // On a cold start Vite holds the first pre-bundle of the dependencies until the modules
      // requested so far have been transformed. A walk that started before then would wait for
      // itself, and the server would answer nothing from then on, a stop signal included. This
      // resolves once the first requests have settled, 50ms after the server starts when there
      // are none, and at once for every document after that.
      await server.waitForRequestsIdle();

      const tags = activeTags(html);

      const links = await stylesheetLinks(
        server.environments.client,
        server.config.base,
        appScripts(tags),
      );

      return tags.some(drawsLooks) ? links : [...links, looksLink];
    },
  },
};

// Where @kutur-kit/strict-css's plugin serves the rules of every style module compiled so far, from
// the root: Vite adds `base`. By the time a browser asks for it, the
// walk and the server's render have compiled the page's. It is linked whatever the walk finds:
// Effect's plugin keeps a document's links until `index.html` changes, and the page may import
// its first style module after that. A module that runs adds its rules in a `<style>` after the
// link, so what an edit changes is drawn over it.
const looksHref = "/@strict-css/sheet.css";

const looksLink = {
  tag: "link",
  attrs: { rel: "stylesheet", href: looksHref },
  injectTo: "head",
} satisfies HtmlTagDescriptor;

interface Tag {
  readonly name: string;
  readonly attributes: ReadonlyMap<string, string>;
}

// An attribute, its value in double quotes, in single quotes or without. A value without quotes
// ends at a space or at the tag's end, so a text has one reading and a long one takes no longer.
const ATTRIBUTE = String.raw`[\s/]+[^\s"'>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+(?=[\s>]|$)))?`;

const ATTRIBUTES = String.raw`(?:${ATTRIBUTE})*[\s/]*`;

// A comment, an element whose content a browser with scripts reads as text, or another tag.
const MARKUP = new RegExp(
  [
    String.raw`<!--(?:-?>|[^]*?(?:--!?>|$))`,
    String.raw`<(?<text>iframe|noembed|noframes|noscript|script|style|textarea|title|xmp)(?<textAttributes>${ATTRIBUTES})>[^]*?(?:</\k<text>(?=[\s/>])|$)`,
    String.raw`<(?<end>/?)(?<name>[a-z][^\s/>]*)(?<attributes>${ATTRIBUTES})>`,
  ].join("|"),
  "gi",
);

const attributesIn = (text: string): ReadonlyMap<string, string> => {
  const attributes = new Map<string, string>();

  for (const [attribute] of text.matchAll(new RegExp(ATTRIBUTE, "g"))) {
    const [written = "", ...value] = attribute.replace(/^[\s/]+/, "").split("=");
    const name = written.trim().toLowerCase();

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

// The start tags a browser acts on, in order: none in a comment, in the text of a script or in a
// `<template>`. A tag this misreads costs a document a link its scripts add later anyway.
const activeTags = (html: string): ReadonlyArray<Tag> => {
  const tags: Array<Tag> = [];
  let templates = 0;

  for (const { groups = {} } of html.matchAll(MARKUP)) {
    const name = (groups["text"] ?? groups["name"])?.toLowerCase();
    const isEnd = groups["end"] === "/";

    if (name === "template") templates = Math.max(0, templates + (isEnd ? -1 : 1));

    if (name === undefined || isEnd || templates > 0) continue;

    const attributes = attributesIn(groups["textAttributes"] ?? groups["attributes"] ?? "");

    tags.push({ name, attributes });
  }

  return tags;
};

// A document an app writes without an `index.html` links the stylesheet itself, by the `href` of
// `virtual:strict-css`. Under a `base` that `href` holds it already, and Vite adds it once more, so
// only this package's link loads there. A link that a browser does not draw the page with, such as
// a preload, an alternate stylesheet or one for print, leaves the page unstyled.
const drawsLooks = ({ name, attributes }: Tag) => {
  const rel = (attributes.get("rel") ?? "").toLowerCase().split(/\s+/);

  return (
    name === "link" &&
    attributes.get("href")?.trim() === looksHref &&
    rel.includes("stylesheet") &&
    !rel.includes("alternate") &&
    !attributes.has("disabled") &&
    /^\s*(?:all\s*)?$/i.test(attributes.get("media") ?? "")
  );
};

// `?inline`, `?raw` and `?url` import a stylesheet as a value, not as styles.
const STYLESHEET_VALUE_QUERY = /[?&](?:inline|raw|url)\b/;

// Vite's client, which modules that accept updates import, imports no stylesheet. Its module's URL,
// unlike the one it is imported by, fails to transform once the dependency optimizer has run.
const isViteClient = (url: string) => url.startsWith("/@vite/");

// The `src` of each module script in the document, such as the app's client entry. Scripts from
// another origin, or relative ones, are not walked.
const appScripts = (tags: ReadonlyArray<Tag>) =>
  tags.flatMap(({ name, attributes }) => {
    const src = attributes.get("src")?.trim();
    const isModule = name === "script" && /^\s*module\s*$/i.test(attributes.get("type") ?? "");

    return isModule && src?.startsWith("/") && !src.startsWith("//") && !isViteClient(src)
      ? [src]
      : [];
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
): Promise<Array<HtmlTagDescriptor>> => {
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
): Promise<Array<HtmlTagDescriptor>> => {
  const visited = new Set<string>();
  const links: Array<HtmlTagDescriptor> = [];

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
        links.push({
          tag: "link",
          attrs: {
            rel: "stylesheet",
            href: imported.url,
            "data-vite-dev-id": imported.id,
          },
          injectTo: "head",
        });
      }
    }
  };

  for (const script of scripts) {
    if (!visited.has(script)) await visit(script);
  }

  return links;
};
