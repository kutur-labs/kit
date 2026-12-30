import * as NodeRuntime from "@effect/platform-node/NodeRuntime";
import * as NodeServices from "@effect/platform-node/NodeServices";
import * as Console from "effect/Console";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";

import { entries } from "../../effect-ui-gallery/src/catalog.ts";

class BrokenLinks extends Data.TaggedError("BrokenLinks")<{
  readonly failures: ReadonlyArray<string>;
}> {
  override get message(): string {
    return `Broken links:\n${this.failures.map((failure) => `  ${failure}`).join("\n")}`;
  }
}

const ids = (html: string) => new Set(Array.from(html.matchAll(/\sid="([^"]+)"/g), ([, id]) => id));

// The prerender crawler fails on links to missing pages but ignores
// fragments. This checks both in the built HTML.
const output = ".output/public";

const checkHref = (
  page: string,
  href: string,
  pages: ReadonlyMap<string, string>,
  // @effect-diagnostics-next-line unstableApiUsage:off -- effect is pinned to 4.2.2 in pnpm-workspace.yaml.
  fs: FileSystem.FileSystem,
) =>
  Effect.gen(function* () {
    if (!href.startsWith("/") && !href.startsWith("#")) return undefined;

    const [route = "", fragment] = href.split(/#(.*)/);
    const pathname = route.split("?")[0] ?? "";
    const target = pathname === "" ? page : pathname.replace(/\/$/, "") || "/";

    if (!pages.has(target) && !(yield* fs.exists(`${output}${pathname}`))) {
      return `${page}: ${href} has no page`;
    }

    if (
      fragment !== undefined &&
      fragment !== "" &&
      pages.has(target) &&
      !ids(pages.get(target) ?? "").has(decodeURIComponent(fragment))
    ) {
      return `${page}: ${href} has no matching id`;
    }

    return undefined;
  });

const checkPage = (
  page: string,
  html: string,
  pages: ReadonlyMap<string, string>,
  // @effect-diagnostics-next-line unstableApiUsage:off -- effect is pinned to 4.2.2 in pnpm-workspace.yaml.
  fs: FileSystem.FileSystem,
) =>
  Effect.gen(function* () {
    const failures: Array<string> = [];

    // A page cut short loses the ids below the cut, which would read as broken links to it. Report
    // the cut itself, with the size, so the cause is named.
    if (!html.trimEnd().endsWith("</html>")) {
      failures.push(`${page}: the HTML ends before </html>, after ${html.length} characters`);
    }

    for (const [, asset] of html.matchAll(
      /<(?:link|script)\s[^>]*?(?:href|src)="(\/assets\/[^"?#]+)/g,
    )) {
      if (asset !== undefined && !(yield* fs.exists(`${output}${asset}`))) {
        failures.push(`${page} references missing asset ${asset}`);
      }
    }

    for (const [, href = ""] of html.matchAll(/<a\s[^>]*href="([^"]+)"/g)) {
      const missing = yield* checkHref(page, href, pages, fs);

      if (missing !== undefined) failures.push(missing);
    }

    return failures;
  });

const main = Effect.gen(function* () {
  // @effect-diagnostics-next-line unstableApiUsage:off -- effect is pinned to 4.2.2 in pnpm-workspace.yaml.
  const fs = yield* FileSystem.FileSystem;
  // @effect-diagnostics-next-line unstableApiUsage:off -- effect is pinned to 4.2.2 in pnpm-workspace.yaml.
  const path = yield* Path.Path;

  const files = yield* fs.readDirectory(output, { recursive: true });
  const htmlFiles = files.filter((file) => file.endsWith(".html"));

  const pages = new Map(
    yield* Effect.forEach(htmlFiles, (file) =>
      Effect.gen(function* () {
        const route = `/${file}`.replace(/(?:\/index)?\.html$/, "") || "/";
        const html = yield* fs.readFileString(path.join(output, file));

        return [route, html] as const;
      }),
    ),
  );

  const pageFailures = yield* Effect.forEach([...pages], ([page, html]) =>
    checkPage(page, html, pages, fs),
  );

  const failures = pageFailures.flat();

  const galleryHtml = yield* fs.readFileString("public/examples/index.html");

  if (pages.get("/examples") !== galleryHtml) {
    failures.push("/examples: the build changed the gallery HTML");
  }

  const componentPages = [...pages.entries()].filter(([route]) =>
    route.startsWith("/docs/effect-ui/components/"),
  );

  for (const { page, title } of entries) {
    const match = componentPages.find(([, html]) => html.includes(`src="/examples/?page=${page}"`));

    if (match === undefined || !match[1].includes(`title="${title} examples"`)) {
      failures.push(`Missing live example for ${title}`);
    }
  }

  if (failures.length > 0) {
    return yield* new BrokenLinks({ failures });
  }

  yield* Console.log(`Checked links in ${pages.size} pages.`);
});

// @effect-diagnostics-next-line unstableApiUsage:off -- effect is pinned to 4.2.2 in pnpm-workspace.yaml.
NodeRuntime.runMain(Effect.provide(main, NodeServices.layer));
