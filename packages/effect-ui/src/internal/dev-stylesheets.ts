import type {
  DevEnvironment,
  HtmlTagDescriptor,
  IndexHtmlTransformContext,
  Plugin,
  TransformResult,
} from "vite";

import * as Schema from "effect/Schema";
import { isCSSRequest, parseSync } from "vite";

/**
 * Links the page's styles into the head of a dev document: each plain stylesheet that the
 * document's module scripts reach through static imports, then `@strict-css/sheet.css` last (as in
 * a build), plus the strict-css dev client module so the sheet link refreshes on style edits and
 * deletions even when the client entry imports no style modules.
 *
 * Runs at `order: "pre"` so Vite itself handles `</head>` placement, `base` prefixing and
 * `html.cspNonce` on the returned tag descriptors.
 */
export const devStylesheets = (): Plugin => ({
  name: "@kutur-kit/ui:dev-stylesheets",
  apply: "serve",
  transformIndexHtml: {
    order: "pre",
    handler: async (written, context) => {
      const { server } = context;

      if (server === undefined) return [];

      const place = { base: server.config.base, ...context };
      const html = withoutLooks(written, place);

      // On a cold start Vite holds the first pre-bundle of dependencies until the modules
      // requested so far have been transformed. Walking before then deadlocks the dev server.
      await server.waitForRequestsIdle();

      const cssTags = await stylesheetTags(
        server.environments.client,
        server.config.base,
        appScripts(html, place),
      );

      const tags: Array<HtmlTagDescriptor> = [
        ...cssTags,
        { tag: "link", attrs: { rel: "stylesheet", href: looksHref }, injectTo: "head" },
        { tag: "script", attrs: { type: "module", src: devClientUrl }, injectTo: "head" },
      ];

      return { html, tags };
    },
  },
});

const looksHref = "/@strict-css/sheet.css";

const devClientUrl = "/@id/__x00__virtual:strict-css/dev";

const ATTRIBUTE = /([a-z][a-z0-9-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/gi;

const attributesOf = (raw: string): ReadonlyMap<string, string> => {
  const attributes = new Map<string, string>();

  for (const [, name = "", dq, sq, uq] of raw.matchAll(ATTRIBUTE)) {
    const key = name.toLowerCase();

    // First attribute wins, matching HTML parsing.
    if (!attributes.has(key)) attributes.set(key, dq ?? sq ?? uq ?? "");
  }

  return attributes;
};

type Place = Readonly<{ base: string }> & Pick<IndexHtmlTransformContext, "path" | "originalUrl">;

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

const isLooks = (url: string, place: Place) => {
  const path = pathFrom(url, place)?.replace(/[?].*$/, "");

  return path === looksHref || path === `${place.base}${looksHref.slice(1)}`;
};

// Strip comments and inert containers before scanning tags so commented-out links/scripts are
// left alone.
const withoutLooks = (html: string, place: Place) =>
  html.replaceAll(
    /<!--[\s\S]*?-->|<template\b[\s\S]*?<\/template>|<noscript\b[\s\S]*?<\/noscript>|<link\b([^>]*)>/gi,
    (match, raw: string | undefined) => {
      if (raw === undefined) return match;

      const href = attributesOf(raw).get("href");

      return href !== undefined && isLooks(href, place) ? "" : match;
    },
  );

const STYLESHEET_VALUE_QUERY = /[?&](?:inline|raw|url)\b/;

const isViteClient = (url: string) => url.startsWith("/@vite/");

const decoded = (path: string | undefined) => {
  try {
    return path === undefined ? undefined : decodeURI(path);
  } catch {
    return undefined;
  }
};

const appScripts = (html: string, place: Place) => {
  const active = html.replaceAll(
    /<!--[\s\S]*?-->|<template\b[\s\S]*?<\/template>|<textarea\b[\s\S]*?<\/textarea>/gi,
    "",
  );

  return Array.from(active.matchAll(/<script\b([^>]*)>/gi), ([, raw = ""]) => {
    const attributes = attributesOf(raw);
    const src = attributes.get("src");
    const isModule = /^\s*module\s*$/i.test(attributes.get("type") ?? "");
    const path = isModule && src !== undefined ? decoded(pathFrom(src, place)) : undefined;

    return path === undefined || isViteClient(path) ? [] : [path];
  }).flat();
};

const isOutdatedDependency = Schema.is(
  Schema.Struct({ code: Schema.Literal("ERR_OUTDATED_OPTIMIZED_DEP") }),
);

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

const stylesheetTags = async (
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
  const tags: Array<HtmlTagDescriptor> = [];

  const visit = async (url: string): Promise<void> => {
    visited.add(url);

    const transformed = await client.transformRequest(url).catch((error) => {
      if (isOutdatedDependency(error)) throw error;

      return null;
    });

    if (transformed === null) return;

    for (const specifier of staticImports(url, transformed)) {
      const unbased = specifier.startsWith(base) ? `/${specifier.slice(base.length)}` : specifier;

      if (isViteClient(unbased)) continue;

      const imported = await client.moduleGraph.getModuleByUrl(unbased);

      if (imported === undefined || visited.has(imported.url)) continue;

      if (!isCSSRequest(imported.url)) {
        await visit(imported.url);
      } else if (imported.id !== null && !STYLESHEET_VALUE_QUERY.test(imported.url)) {
        visited.add(imported.url);
        tags.push({
          tag: "link",
          attrs: { rel: "stylesheet", href: imported.url, "data-vite-dev-id": imported.id },
          injectTo: "head",
        });
      }
    }
  };

  for (const script of scripts) {
    if (!visited.has(script)) await visit(script);
  }

  return tags;
};
