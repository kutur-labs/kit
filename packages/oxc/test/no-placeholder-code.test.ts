import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const cases = [
  {
    name: "placeholders.ts",
    code: `import { Effect } from "effect";

export const a = () => {
  throw new Error("not implemented");
};
export const b = () => {
  throw new TypeError("TODO: wire up billing");
};
export const c = () => {
  throw new Error(\`Placeholder implementation\`);
};
export const d = Effect.dieMessage("unimplemented");
export const e = Effect.fail("FIXME: return real error");
`,
    errors: 5,
  },
  {
    name: "domain-errors.ts",
    code: `import { Effect } from "effect";

export const a = () => {
  throw new Error("todo item not found");
};
export const b = () => {
  throw new Error("placeholder text must be non-empty");
};
export const c = Effect.dieMessage("protocol version 1 is unsupported");
`,
    errors: 0,
  },
];

await test("base rejects placeholder throws and Effect placeholder failures without flagging domain errors", (context) => {
  const directory = mkdtempSync(join(tmpdir(), "kit-placeholder-"));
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
        (line) =>
          line.startsWith(join(directory, name)) && line.includes("kit(no-placeholder-code)"),
      );

    assert.equal(diagnostics.length, errors, `${name}: ${output}`);
  }
});
