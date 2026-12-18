import { existsSync, globSync, readFileSync } from "node:fs";

import { entries } from "../../effect-ui-gallery/src/catalog.ts";

// The prerender crawler fails on links to missing pages but ignores
// fragments. This checks both in the built HTML.
const output = ".output/public";

const pages = new Map(
  globSync("**/*.html", { cwd: output }).map((file) => {
    const path = `/${file}`.replace(/(?:\/index)?\.html$/, "") || "/";
    const html = readFileSync(`${output}/${file}`, "utf8");

    return [path, html] as const;
  }),
);

const ids = (html: string) => new Set(Array.from(html.matchAll(/\sid="([^"]+)"/g), ([, id]) => id));

const failures: string[] = [];

for (const [page, html] of pages) {
  // A page cut short loses the ids below the cut, which would read as broken links to it. Report
  // the cut itself, with the size, so the cause is named.
  if (!html.trimEnd().endsWith("</html>")) {
    failures.push(`${page}: the HTML ends before </html>, after ${html.length} characters`);
  }

  for (const [, asset] of html.matchAll(
    /<(?:link|script)\s[^>]*?(?:href|src)="(\/assets\/[^"?#]+)/g,
  )) {
    if (asset && !existsSync(output + asset))
      failures.push(page + " references missing asset " + asset);
  }

  for (const [, href = ""] of html.matchAll(/<a\s[^>]*href="([^"]+)"/g)) {
    if (!href.startsWith("/") && !href.startsWith("#")) continue;

    const [path = "", fragment] = href.split(/#(.*)/);
    const pathname = path.split("?")[0] ?? "";
    const target = pathname === "" ? page : pathname.replace(/\/$/, "") || "/";

    if (!pages.has(target) && !existsSync(`${output}${pathname}`)) {
      failures.push(`${page}: ${href} has no page`);
    } else if (
      fragment &&
      pages.has(target) &&
      !ids(pages.get(target) ?? "").has(decodeURIComponent(fragment))
    ) {
      failures.push(`${page}: ${href} has no matching id`);
    }
  }
}

if (pages.get("/examples") !== readFileSync("public/examples/index.html", "utf8")) {
  failures.push("/examples: the build changed the gallery HTML");
}

const componentPages = [...pages.entries()].filter(([path]) =>
  path.startsWith("/docs/effect-ui/components/"),
);

for (const { page, title } of entries) {
  const match = componentPages.find(([, html]) => html.includes(`src="/examples/?page=${page}"`));

  if (!match || !match[1].includes(`title="${title} examples"`)) {
    failures.push(`Missing live example for ${title}`);
  }
}

if (failures.length > 0) {
  console.error(`Broken links:\n${failures.map((failure) => `  ${failure}`).join("\n")}`);
  process.exit(1);
}

console.log(`Checked links in ${pages.size} pages.`);
