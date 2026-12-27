// The join of the reports that the browser suite's parts leave, on small reports written here.
import * as NodeServices from "@effect/platform-node/NodeServices";
import { layer } from "@effect/vitest";
import * as Audit from "@kutur-kit/strict-css/Audit";
import { Effect, FileSystem, Path, Schema } from "effect";

import { joinReports } from "./join.ts";
import { type AuditReport, reportIn, writeReport } from "./report.ts";

type Observation = Audit.Snapshot["observations"][number];

const target: Observation = {
  subject: Audit.Subject.cases.Id.make({ id: "save" }),
  finding: new Audit.Target({
    at: "button#save",
    message: "button#save is 20px wide. Give it 24px.",
    pseudo: null,
    wcag: ["2.5.8"],
    pointer: "fine",
    required: 24,
    reached: 3,
    reason: Audit.TargetReason.cases.Undersized.make({}),
  }),
};

const snapshot = (
  name: string,
  variation: Audit.VariationName,
  observations: ReadonlyArray<Observation> = [],
) => {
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
    observations,
  });
};

type Part = Readonly<{
  snapshots: ReadonlyArray<Audit.Snapshot>;
  /** The files of the snapshots' captures, by name. */
  files: Readonly<Record<string, string>>;
}>;

// What a part of the suite keeps of some snapshots, in the files the audit writes: a page's
// screenshot, a crop of each finding, and the description that pairs them with the snapshot. No
// screenshot is an image: the report links it.
const part = (...snapshots: ReadonlyArray<Audit.Snapshot>): Part => ({
  snapshots,
  files: Object.fromEntries<string>(
    snapshots.flatMap(({ name, key, page, observations }) => {
      const file = `${name}-${Audit.variationOf(page)}`;

      const meta = Schema.encodeSync(Audit.SnapshotArtifactsJson)({
        version: 1,
        key,
        name,
        viewport: { width: page.width, height: page.height },
        pageImage: `${file}.page.png`,
        findings: observations.map(({ subject }, index) => ({
          index,
          subject,
          box: { x: 10, y: 20, width: 20, height: 24 },
          image: `${file}.finding-${index}.png`,
        })),
        video: null,
        trace: null,
      });

      return [
        [`${file}.meta.json`, meta] as const,
        [`${file}.page.png`, `the page of ${key}`] as const,
        ...observations.map(
          (_, index) => [`${file}.finding-${index}.png`, `a crop of ${key}`] as const,
        ),
      ];
    }),
  ),
});

const without = ({ snapshots, files }: Part, file: string): Part => ({
  snapshots,
  files: Object.fromEntries(Object.entries(files).filter(([name]) => name !== file)),
});

const light = part(snapshot("button", "light"), snapshot("dialog", "light", [target]));
const dark = part(snapshot("button", "dark"));

const expected = [
  { name: "button", variation: "light" },
  { name: "dialog", variation: "light" },
  { name: "button", variation: "dark" },
] as const;

const writeFiles = Effect.fn(function* (
  { artifacts }: AuditReport,
  files: Readonly<Record<string, string>>,
) {
  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;

  yield* fileSystem.makeDirectory(artifacts, { recursive: true });

  for (const [file, content] of Object.entries(files)) {
    yield* fileSystem.writeFileString(path.join(artifacts, file), content);
  }
});

// Everything in a directory by its path there: a file with its text.
const filesOf = Effect.fn(function* (directory: string) {
  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const names = yield* fileSystem.readDirectory(directory, { recursive: true });

  const entries = yield* Effect.forEach(names.sort(), (name) =>
    fileSystem.readFileString(path.join(directory, name)).pipe(
      Effect.orElseSucceed(() => "a directory"),
      Effect.map((content) => [name, content] as const),
    ),
  );

  return new Map(entries);
});

// Writes each part's report where CI downloads it, and an earlier report of one page where the
// join writes. Gives that directory and the join of the parts CI has.
const joining = Effect.fn(function* (
  parts: Readonly<Record<string, Part>>,
  audits: ReadonlyArray<Readonly<{ name: string; variation: Audit.VariationName }>> = expected,
) {
  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const directory = yield* fileSystem.makeTempDirectoryScoped();
  const from = path.join(directory, "parts");
  const to = path.join(directory, "joined");
  const earlier = part(snapshot("removed", "light"));

  for (const [name, { snapshots, files }] of Object.entries(parts)) {
    const report = reportIn(path.join(from, name));

    yield* writeFiles(report, files);
    // As a run writes it, before a file of it is lost.
    yield* Audit.writeReport(report.json, Audit.report(snapshots));
  }

  yield* writeFiles(reportIn(to), earlier.files);
  yield* writeReport(reportIn(to), earlier.snapshots);

  return { to, join: joinReports(from, ["part-1", "part-2"], audits, reportIn(to)) };
});

layer(NodeServices.layer)("the joined report", (it) => {
  it.effect(
    "is the one that a run of every audit writes, in place of an earlier one",
    ({ expect }) =>
      Effect.gen(function* () {
        const fileSystem = yield* FileSystem.FileSystem;
        const { to, join } = yield* joining({ "part-1": light, "part-2": dark });
        const whole = yield* fileSystem.makeTempDirectoryScoped();

        yield* writeFiles(reportIn(whole), { ...light.files, ...dark.files });
        yield* writeReport(reportIn(whole), [...dark.snapshots, ...light.snapshots]);

        expect(yield* join).toBe(3);

        const joined = yield* filesOf(to);

        expect(joined).toEqual(yield* filesOf(whole));
        expect(joined.get("report.html")).toContain("artifacts/dialog-light.finding-0.png");
      }),
  );

  it.effect.each<readonly [string, Readonly<Record<string, Part>>, RegExp]>([
    ["a part left no report", { "part-1": light }, /^part-2 .* left no audit report/],
    [
      "an audit is in no part",
      { "part-1": part(snapshot("button", "light")), "part-2": dark },
      /lack 1 of the suite's 3 audits.*: dialog \(light\)$/,
    ],
    [
      "two parts hold one audit",
      {
        "part-1": light,
        "part-2": { ...dark, snapshots: [...dark.snapshots, snapshot("button", "light")] },
      },
      /^part-1 and part-2 both hold the audit button \(light\)$/,
    ],
    [
      "two parts hold one screenshot file",
      {
        "part-1": light,
        "part-2": { ...dark, files: { ...dark.files, "button-light.page.png": "another" } },
      },
      /^part-1 and part-2 both hold the screenshot file button-light\.page\.png$/,
    ],
    [
      "a page's screenshot is missing",
      { "part-1": without(light, "button-light.page.png"), "part-2": dark },
      /Expected a PNG file in .*"button-light\.page\.png"/,
    ],
    [
      "a page's screenshot is missing with its capture",
      {
        "part-1": without(without(light, "button-light.page.png"), "button-light.meta.json"),
        "part-2": dark,
      },
      /^part-1 has no screenshot of the page of 1 of its audits: button \(light\)$/,
    ],
    [
      "a finding's screenshot is missing",
      { "part-1": without(light, "dialog-light.finding-0.png"), "part-2": dark },
      /Expected a PNG file in .*"dialog-light\.finding-0\.png"/,
    ],
  ])("is not written, and the earlier one stays, where %s", ([, parts, message], { expect }) =>
    Effect.gen(function* () {
      const { to, join } = yield* joining(parts);
      const earlier = yield* filesOf(to);

      expect((yield* Effect.flip(join)).message).toMatch(message);
      expect(yield* filesOf(to)).toEqual(earlier);
    }),
  );

  // Twelve pages of one variation, whose names sort as they are listed.
  const many = Array.from({ length: 12 }, (_, index) =>
    snapshot(`page-${String(index + 1).padStart(2, "0")}`, "light"),
  );

  const audits = many.map(({ name }) => ({ name, variation: "light" as const }));
  const tenOf = String.raw`page-01 \(light\), .*, page-10 \(light\) and 2 more$`;

  it.effect.each<readonly [string, Readonly<Record<string, Part>>, RegExp]>([
    [
      "audits are in no part",
      { "part-1": part(), "part-2": part() },
      new RegExp(String.raw`lack 12 of the suite's 12 audits.*: ${tenOf}`),
    ],
    [
      "pages have no screenshot",
      {
        "part-1": many.reduce(
          (held, { name }) =>
            without(without(held, `${name}-light.page.png`), `${name}-light.meta.json`),
          part(...many),
        ),
        "part-2": part(),
      },
      new RegExp(String.raw`^part-1 has no screenshot of the page of 12 of its audits: ${tenOf}`),
    ],
  ])("names ten of the audits and counts the others, where %s", ([, parts, message], { expect }) =>
    Effect.gen(function* () {
      const { join } = yield* joining(parts, audits);
      const reason = (yield* Effect.flip(join)).message;

      expect(reason).toMatch(message);
      expect(reason.match(/page-/g)).toHaveLength(10);
    }),
  );
});
