import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const cases = [
  {
    name: "inner-html-write.ts",
    code: `export const mount = (el: HTMLElement, html: string) => {
  el.innerHTML = html;
  el.outerHTML = html;
  el["innerHTML"] = html;
};
`,
    errors: 3,
  },
  {
    name: "dom-calls.ts",
    code: `export const inject = (el: HTMLElement, range: Range, html: string) => {
  el.insertAdjacentHTML("beforeend", html);
  document.write(html);
  document.writeln(html);
  window.document.write(html);
  range.createContextualFragment(html);
};
`,
    errors: 5,
  },
  {
    name: "jsx-danger.tsx",
    code: `export const View = (html: string) => <div dangerouslySetInnerHTML={{ __html: html }} />;
`,
    errors: 1,
  },
  {
    name: "safe.ts",
    code: `export const inspect = (el: HTMLElement, stream: { write: (s: string) => void }, text: string) => {
  el.textContent = text;
  stream.write(text);

  return el.innerHTML + el.outerHTML;
};
`,
    errors: 0,
  },
];

await test("base rejects unsafe raw HTML sinks while allowing reads and textContent", (context) => {
  const directory = mkdtempSync(join(tmpdir(), "kit-unsafe-html-"));
  context.after(() => rmSync(directory, { recursive: true, force: true }));

  const config = join(directory, "oxlint.config.ts");
  const modulePath = fileURLToPath(new URL("../src/base.ts", import.meta.url));
  writeFileSync(
    config,
    `import preset from ${JSON.stringify(modulePath)};\nexport default preset;\n`,
  );

  const files = cases.map(({ name, code }) => {
    const file = join(directory, name);
    writeFileSync(file, code);

    return file;
  });

  const result = spawnSync(
    "pnpm",
    ["exec", "oxlint", "--config", config, "--format", "unix", ...files],
    { encoding: "utf8" },
  );

  const output = result.stdout + result.stderr;

  for (const { name, errors } of cases) {
    const diagnostics = output
      .split("\n")
      .filter(
        (line) => line.startsWith(join(directory, name)) && line.includes("kit(no-unsafe-html)"),
      );

    assert.equal(diagnostics.length, errors, `${name}: ${output}`);
  }
});
