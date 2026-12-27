// The join of the reports that the browser suite's parts leave, on small reports written here.
import * as NodeServices from "@effect/platform-node/NodeServices";
import { layer } from "@effect/vitest";
import * as Audit from "@kutur-kit/strict-css/Audit";
import { Effect, FileSystem, Path } from "effect";

import { joinReports } from "./join.ts";
import { reportIn, writeReport } from "./report.ts";

const snapshot = (name: string, variation: Audit.VariationName) => {
  const { context } = Audit.variation(variation);
  const rules = ["Target"] as const;

  return new Audit.Snapshot({
    version: 1,
    name,
    host: "playwright",
    page: {
      where: `http://127.0.0.1:41737/${name}`,
      scheme: context.colorScheme,
      reducedMotion: context.reducedMotion === "reduce",
      forcedColors: context.forcedColors === "active",
      pointer: context.hasTouch ? "coarse" : "fine",
      ...context.viewport,
    },
    options: {
      root: "body",
      level: "strict",
      rules,
      exclude: null,
      hairline: null,
      disabled: null,
      settling: [],
      states: [],
      inline: { sometimes: {} },
      checkedByEye: {},
    },
    statements: Audit.StatementCoverage.cases.Read.make({ version: 1, stylesheet: null }),
    coverage: Audit.RuleName.literals.map((rule) =>
      rule === "Target"
        ? Audit.RuleCoverage.cases.Checked.make({ rule })
        : Audit.RuleCoverage.cases.Excluded.make({ rule }),
    ),
    observations: [],
  });
};

type Part = Readonly<{
  snapshots: ReadonlyArray<Audit.Snapshot>;
  /** The screenshot files, by name. */
  files: Readonly<Record<string, string>>;
}>;

const light: Part = {
  snapshots: [snapshot("button", "light"), snapshot("dialog", "light")],
  files: { "button-light.png": "one", "dialog-light.png": "two" },
};

const dark: Part = {
  snapshots: [snapshot("button", "dark")],
  files: { "button-dark.png": "three" },
};

const expected = [
  { name: "button", variation: "light" },
  { name: "dialog", variation: "light" },
  { name: "button", variation: "dark" },
] as const;

// Writes each part's report where CI downloads it, and gives the join of those named.
const joining = Effect.fn(function* (parts: Readonly<Record<string, Part>>) {
  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const directory = yield* fileSystem.makeTempDirectoryScoped();
  const from = path.join(directory, "parts");
  const joined = reportIn(path.join(directory, "joined"));

  for (const [name, { snapshots, files }] of Object.entries(parts)) {
    const report = reportIn(path.join(from, name));

    yield* fileSystem.makeDirectory(report.artifacts, { recursive: true });

    for (const [file, content] of Object.entries(files)) {
      yield* fileSystem.writeFileString(path.join(report.artifacts, file), content);
    }

    yield* writeReport(report, snapshots);
  }

  return {
    joined,
    join: joinReports(from, ["part-1", "part-2"], expected, joined),
    isWritten: fileSystem.exists(joined.json),
  };
});

layer(NodeServices.layer)("the joined report", (it) => {
  it.effect(
    "is the one that a run of every audit writes, with each part's screenshots",
    ({ expect }) =>
      Effect.gen(function* () {
        const fileSystem = yield* FileSystem.FileSystem;
        const { joined, join } = yield* joining({ "part-1": light, "part-2": dark });
        const whole = reportIn(yield* fileSystem.makeTempDirectoryScoped());

        yield* fileSystem.makeDirectory(whole.artifacts);
        yield* writeReport(whole, [...dark.snapshots, ...light.snapshots]);
        // What an earlier join left is not of this one.
        yield* fileSystem.makeDirectory(joined.artifacts, { recursive: true });
        yield* fileSystem.writeFileString(`${joined.artifacts}/stale.png`, "");

        expect(yield* join).toBe(3);

        for (const file of ["json", "html"] as const) {
          expect(yield* fileSystem.readFileString(joined[file])).toBe(
            yield* fileSystem.readFileString(whole[file]),
          );
        }

        const kept = yield* Effect.forEach(
          (yield* fileSystem.readDirectory(joined.artifacts)).sort(),
          (file) =>
            Effect.map(
              fileSystem.readFileString(`${joined.artifacts}/${file}`),
              (content) => [file, content] as const,
            ),
        );

        expect(Object.fromEntries(kept)).toEqual({ ...light.files, ...dark.files });
      }),
  );

  it.effect.each<readonly [string, Readonly<Record<string, Part>>, RegExp]>([
    ["a part left no report", { "part-1": light }, /^part-2 .* left no audit report/],
    [
      "an audit is in no part",
      { "part-1": { ...light, snapshots: light.snapshots.slice(0, 1) }, "part-2": dark },
      /lack 1 of the suite's 3 audits.*: dialog \(light\)$/,
    ],
    [
      "two parts hold one audit",
      {
        "part-1": light,
        "part-2": { ...dark, snapshots: [...dark.snapshots, ...light.snapshots] },
      },
      /Duplicate audit snapshot \["button","light"\]/,
    ],
    [
      "two parts hold one screenshot file",
      { "part-1": light, "part-2": { ...dark, files: { "button-light.png": "another" } } },
      /^part-1 and part-2 both hold the screenshot file button-light\.png$/,
    ],
  ])("is not written where %s", ([, parts, message], { expect }) =>
    Effect.gen(function* () {
      const { join, isWritten } = yield* joining(parts);

      expect((yield* Effect.flip(join)).message).toMatch(message);
      expect(yield* isWritten).toBe(false);
    }),
  );
});
