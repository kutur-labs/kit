// Holds the files that audit the docs' pages, pages-<name>.test.ts, to the audit's variations.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import * as Audit from "@kutur-kit/strict-css/Audit";
import { expect, it } from "vitest";

// A variation with no file is audited by nothing, and no test fails for it.
it("has a file for each of the audit's variations, which runs that variation", () => {
  const files = readdirSync(import.meta.dirname).filter((file) =>
    /^pages-.+\.test\.ts$/.test(file),
  );

  // By file, since a directory lists its files in no order.
  expect(
    Object.fromEntries(
      files.map((file) => [
        file,
        /^pagesIn\("(.+)"\);$/m.exec(readFileSync(join(import.meta.dirname, file), "utf8"))?.[1] ??
          "",
      ]),
    ),
  ).toEqual(
    Object.fromEntries(Audit.variations.map(({ name }) => [`pages-${name}.test.ts`, name])),
  );
});
