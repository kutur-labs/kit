// What a refusal in the types says. test/messages/errs.ts holds statements that are refused,
// each under the sentence its error must hold. A `@ts-expect-error` passes on any error on its
// line, so a sentence that became a union of a hundred names, or "Type 'never' has no call
// signatures", would still pass there; here the compiler's own text is compared.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const here = path.join(import.meta.dirname, "messages");

const run = spawnSync(
  "pnpm",
  ["exec", "tsrs", "--noEmit", "-p", path.join(here, "tsconfig.json")],
  {
    cwd: path.join(import.meta.dirname, ".."),
    encoding: "utf8",
  },
);

interface Reported {
  readonly line: number;
  text: string;
}

// One block an error: its first line names the file and the line, the lines after are indented.
const errors: Array<Reported> = [];

for (const line of `${run.stdout}${run.stderr}`.split("\n")) {
  const at = /errs\.ts\((\d+),\d+\): error TS\d+: (.*)$/.exec(line);
  const last = errors.at(-1);

  if (at !== null) errors.push({ line: Number(at[1]), text: at[2] ?? "" });
  else if (/^\s/.test(line) && last !== undefined) last.text += `\n${line}`;
  else if (line.includes("error TS")) errors.push({ line: -1, text: line });
}

const source = readFileSync(path.join(here, "errs.ts"), "utf8").split("\n");

// A statement is the lines after its sentence, up to the next blank one: the formatter breaks a
// long one over several, and the compiler reports an error on the line of the part it refuses.
const expected = source.flatMap((text, index) => {
  if (!text.startsWith("// expect: ")) return [];

  const blank = source.indexOf("", index);

  // A line `// never: …` after the sentence is one the error must not hold: a second sentence
  // beside the first, or the compiler's own words in place of one.
  const next = source[index + 1] ?? "";

  return [
    {
      line: index + 2,
      end: blank === -1 ? source.length : blank,
      sentence: text.slice(11),
      never: next.startsWith("// never: ") ? next.slice(10) : undefined,
    },
  ];
});

// tsrs escapes a quote inside a string literal type.
const said = (line: number, end: number): string =>
  errors
    .flatMap((error) =>
      error.line >= line && error.line <= end ? [error.text.replaceAll(String.raw`\"`, '"')] : [],
    )
    .join("\n");

describe("a refusal in the types", () => {
  it("is found by the compiler in every statement of the file", () => {
    expect(expected.length).toBeGreaterThan(0);
    expect(errors.length).toBeGreaterThanOrEqual(expected.length);
  });

  it.each(expected)("line $line says: $sentence", ({ line, end, sentence }) => {
    expect(said(line, end)).toContain(sentence);
  });

  it.each(
    expected.flatMap(({ never, ...rest }) => (never === undefined ? [] : [{ ...rest, never }])),
  )("line $line does not say: $never", ({ line, end, never }) => {
    expect(said(line, end)).not.toBe("");
    expect(said(line, end)).not.toContain(never);
  });

  // One wrong field once failed the inference of the whole look, and every other field was
  // then reported as optional.
  it.each(
    expected.filter(({ sentence }) =>
      /does not take|takes no value|write padding|pseudo-element's look/.test(sentence),
    ),
  )("line $line is one error, on the field that is wrong", ({ line, end }) => {
    expect(errors.filter((error) => error.line >= line && error.line <= end)).toHaveLength(1);
  });

  it("is of a statement a sentence claims: no error is left over", () => {
    const claimed = (at: number): boolean =>
      expected.some(({ line, end }) => at >= line && at <= end);

    expect(errors.filter((error) => !claimed(error.line))).toEqual([]);
  });
});
