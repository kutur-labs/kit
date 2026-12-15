// The build's report of the statements an author made (`.vite/strict-css-statements.json`) names
// the source line of each. Round c3 read it as one line off in the gallery: the line it names
// holds the call, read here from the source the build was made from.
import { readdirSync, readFileSync } from "node:fs";

import { Schema } from "effect";
import { describe, expect, it } from "vitest";

const root = new URL("../../", import.meta.url);

// The report as the plugin writes it in the audit's manifest: a list of what each statement
// says and where it is. The manifest's other fields are the audit's.
const report = (json: string) =>
  Schema.decodeSync(
    Schema.fromJsonString(
      Schema.Struct({
        report: Schema.Array(
          Schema.Struct({ by: Schema.String, because: Schema.String, at: Schema.String }),
        ),
      }),
    ),
  )(json).report;

// The report, in the client build's output.
const reportOf = () => {
  const found = readdirSync(new URL("dist/", root), { recursive: true, encoding: "utf8" }).find(
    (file) => file.endsWith("strict-css-statements.json"),
  );

  expect(found).toBeDefined();

  return report(readFileSync(new URL(`dist/${found ?? ""}`, root), "utf8"));
};

describe("the statements' report", () => {
  it("names the line and the column of each statement's call in its source", () => {
    const report = reportOf();

    // Include each decorative exemption so a missing reason cannot pass the location check.
    expect(report.map(({ by, because }) => [by, because])).toEqual([
      ["Contrast.nothing", "unchecked, the box draws its edge alone"],
      [
        "Contrast.decorative",
        "the header and its links identify the navigation without the separator",
      ],
      ["Forced.keep", "a swatch shows the theme's own accent"],
      ["Contrast.decorative", "the hairline separates items whose headings identify them"],
      ["Contrast.decorative", "the track border extends the track fill beneath the thumb"],
      ["Contrast.decorative", "the hairline separates rows that have their own text"],
      [
        "Surface.mask",
        "it cuts the edge of an avatar the next one lies over, and leaves its initials whole",
      ],
      ["Contrast.decorative", "the hairline separates the tab list from the panel"],
      ["Contrast.decorative", "the disabled zone accepts no files"],
      ["Contrast.decorative", "each row names the member and role without the separator"],
    ]);

    for (const { by, at } of report) {
      const [file = "", line = "0", column = "0"] = at.split(":");
      const text = readFileSync(new URL(file, root), "utf8").split("\n")[Number(line) - 1] ?? "";

      // The column is the stack's: the name of the function called, after `Forced.`.
      expect(text.slice(Number(column) - 1)).toMatch(new RegExp(`^${by.split(".")[1]}\\(`));
      expect(text).toContain(`${by}(`);
    }
  });
});
