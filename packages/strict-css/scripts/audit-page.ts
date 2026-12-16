// Bundles the audit's page program, Effect included, into one script with no import, which the
// Playwright host injects into a page: `node scripts/audit-page.ts <out>` writes
// `<out>/audit-page.js`, the module `#audit-page` names, as
//
//   export const source = "<the script>";
//   export const version = "<package version>+<hash of the script>";
//
// The build runs it on its compiled output (build-package.ts). The script is not minified, so a
// stack trace from the page reads as the source does; it is test code and its size costs no app.
// Builds of one source write the same bytes: the version is a hash of the script, written into
// it after.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { Schema } from "effect";
import { build } from "vite";

const [out] = process.argv.slice(2);

if (out === undefined) throw new Error("Usage: node scripts/audit-page.ts <out directory>");

const root = path.join(import.meta.dirname, "..");

// A word no source holds, which the build may write in a string or a template.
const placeholder = "strict-css-audit-version-placeholder";

const built = await build({
  configFile: false,
  root,
  logLevel: "warn",
  define: { STRICT_CSS_AUDIT_VERSION: JSON.stringify(placeholder) },
  build: {
    write: false,
    minify: false,
    emptyOutDir: false,
    outDir: out,
    lib: {
      entry: path.join(root, "src/internal/audit/page/bundle.ts"),
      formats: ["iife"],
      name: "strictCssAudit",
      fileName: () => "audit-page.iife.js",
    },
  },
});

const chunks = (Array.isArray(built) ? built : [built]).flatMap((output) =>
  "output" in output ? output.output : [],
);

const [chunk, ...rest] = chunks.flatMap((entry) => (entry.type === "chunk" ? [entry] : []));

if (chunk === undefined || rest.length > 0) {
  throw new Error(`Expected one chunk of the audit's page program, found ${chunks.length}.`);
}

const { version: packageVersion } = Schema.decodeSync(
  Schema.fromJsonString(Schema.Struct({ version: Schema.String })),
)(readFileSync(path.join(root, "package.json"), "utf8"));

const hash = createHash("sha256").update(chunk.code).digest("hex").slice(0, 16);

const version = `${packageVersion}+${hash}`;

const source = chunk.code.replaceAll(placeholder, version);

writeFileSync(
  path.join(out, "audit-page.js"),
  `export const source = ${JSON.stringify(source)};\nexport const version = ${JSON.stringify(version)};\n`,
);
