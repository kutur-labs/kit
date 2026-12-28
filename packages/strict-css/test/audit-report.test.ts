// What the audit keeps of a run and says of it: the formatters, the snapshots a run records, a
// page compared across an action or held to a kept snapshot, the files, and the command line.
// The page is the JSON a host answers in, seeded here; test/browser/audit/diff.test.ts runs the
// same calls against a real one.
import type { AuditedPage, Observation } from "../src/internal/audit/protocol.ts";

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

import * as NodeServices from "@effect/platform-node/NodeServices";
import { describe, expect, it } from "@effect/vitest";
import { Effect, FileSystem, Layer, Option, Path, pipe, Random, Schema, Struct } from "effect";
import * as Command from "effect/cli/Command";
import * as TestConsole from "effect/testing/TestConsole";

import * as Audit from "../src/Audit.ts";
import * as F from "../src/internal/audit/finding.ts";
import {
  coverageOf,
  RequestJson,
  Response,
  ResponseJson,
  statementCoverageOf,
  StatementCoverage,
  Subject,
} from "../src/internal/audit/protocol.ts";
import { resolveOptions } from "../src/internal/audit/snapshot.ts";
import { fileNameOf } from "../src/internal/audit/snapshots.ts";
import { command } from "../src/internal/cli.ts";
import { layer as evaluator } from "../src/internal/evaluator-node.ts";

const page = {
  where: "/account",
  scheme: "light",
  reducedMotion: false,
  forcedColors: false,
  pointer: "fine",
  width: 1280,
  height: 720,
} as const satisfies AuditedPage;

const read: StatementCoverage = StatementCoverage.cases.Read.make({ version: 1, stylesheet: null });

const edge = (contrast: number, id = "save"): Observation => ({
  subject: Subject.cases.Id.make({ id }),
  finding: new F.Edge({
    at: `button#${id}`,
    message: `button#${id} has an edge of ${contrast}:1. Darken its border.`,
    pseudo: null,
    wcag: ["1.4.11"],
    part: "control",
    reason: F.EdgeReason.cases.LowContrast.make({
      contrast,
      required: 3,
      edge: "#111111",
      surface: "#222222",
      by: "border",
    }),
  }),
});

const target = (id = "nav", message = `a#${id} is 20px wide. Give it 24px.`): Observation => ({
  subject: Subject.cases.Id.make({ id }),
  finding: new F.Target({
    at: `a#${id}`,
    message,
    pseudo: null,
    wcag: ["2.5.8"],
    pointer: "fine",
    required: 24,
    reached: 3,
    reason: F.TargetReason.cases.Undersized.make({}),
  }),
});

const snapshot = (
  observations: ReadonlyArray<Observation> = [],
  fields: Partial<
    Pick<Audit.Snapshot, "name" | "page" | "host" | "options" | "statements" | "coverage">
  > = {},
) => {
  const values = {
    name: "account",
    host: "playwright",
    page,
    options: resolveOptions({}),
    statements: read,
    ...fields,
  };

  return new Audit.Snapshot({
    version: 1,
    observations,
    coverage: coverageOf(values.options, values.page, values.statements),
    ...values,
  });
};

const dark = { ...page, scheme: "dark" } as const;

describe("formatText", () => {
  it("prints a snapshot's place, counts, gaps in coverage and each finding with its message", () => {
    const text = Audit.formatText(snapshot([edge(2.4), target()]));

    expect(text.split("\n")).toEqual(
      expect.arrayContaining([
        "Audit snapshot: account · light",
        "  page         /account (light, fine pointer, 1280×720px), playwright host",
        "  findings     2 on 2 subjects",
        "  by rule      Edge 1, Target 1",
        "  not checked  Motion not applicable (no reduced motion); State not applicable (no forced colors)",
        "#save",
        "  Edge.LowContrast (WCAG 1.4.11)",
        "    button#save has an edge of 2.4:1. Darken its border.",
      ]),
    );
    expect(Audit.formatText(snapshot())).toContain("  findings     none\n");
  });

  it("accounts for every finding of both sides and prints each measure that moved", () => {
    const before = snapshot([edge(2.4), edge(2.4), edge(2.1), edge(2, "old"), edge(1.5, "same")]);
    const after = snapshot([edge(2), edge(2.4), edge(1, "new"), edge(1, "same")]);
    const lines = Audit.formatText(Audit.diff(before, after)).split("\n");

    expect(lines).toEqual(
      expect.arrayContaining([
        "Audit diff: account · light",
        "  before      5 findings = 1 unchanged + 1 changed + 1 removed + 2 ambiguous",
        "  after       4 findings = 1 unchanged + 1 changed + 1 added + 1 ambiguous",
        "  changed     0 improved, 1 worsened, 0 differ",
        "  comparable  yes",
        "Added (1)",
        "  #new Edge.LowContrast (WCAG 1.4.11)",
        "Worsened (1)",
        "    contrast: 1.50:1 → 1.00:1 (required 3:1)",
        "  #save Edge: 2 before and 1 after, which nothing pairs without a guess",
        "    before: button#save has an edge of 2.1:1. Darken its border.",
        "Removed (1)",
        "  #old Edge.LowContrast (WCAG 1.4.11)",
      ]),
    );
    // One page measured twice is named once, with no sides to tell apart.
    expect(lines.filter((line) => line.includes("/account"))).toHaveLength(1);
  });

  it("prints how far a box the keyboard does not reach scrolls on each axis, in px", () => {
    const scroller = (overflowX: number, overflowY: number) =>
      snapshot([
        {
          subject: Subject.cases.Id.make({ id: "log" }),
          finding: new F.Focus({
            at: "div#log",
            message: "Focus.",
            pseudo: null,
            wcag: ["2.1.1"],
            reason: F.FocusReason.cases.Unreachable.make({ overflowX, overflowY }),
          }),
        },
      ]);

    expect(Audit.formatText(Audit.diff(scroller(40, 200), scroller(20, 120))).split("\n")).toEqual(
      expect.arrayContaining([
        "Improved (1)",
        "    overflowX: 40px → 20px",
        "    overflowY: 200px → 120px",
      ]),
    );
  });

  it("tells apart two measures that two decimals print alike, and names a reason that changed", () => {
    const close = Audit.diff(snapshot([edge(2)]), snapshot([edge(2.0001)]));

    expect(Audit.formatText(close)).toContain("contrast: 2.0000:1 → 2.0001:1 (required 3:1)");

    const focus = (reason: F.Focus["reason"]): Observation => ({
      subject: Subject.cases.Id.make({ id: "save" }),
      finding: new F.Focus({ at: "button", message: "Focus.", pseudo: null, wcag: [], reason }),
    });

    const replaced = Audit.diff(
      snapshot([focus(F.FocusReason.cases.Unchanged.make({}))]),
      snapshot([focus(F.FocusReason.cases.ClippedAway.make({ by: "main" }))]),
    );

    expect(Audit.formatText(replaced).split("\n")).toEqual(
      expect.arrayContaining([
        "Differs (1)",
        "  #save Focus.Unchanged → Focus.ClippedAway",
        '    reason: "Unchanged" → "ClippedAway"',
        '    by: (absent) → "main"',
      ]),
    );
  });

  it("labels both sides of a diff of two pages, with every way they were measured apart", () => {
    const other = snapshot([edge(2.6)], {
      name: "settings",
      page: { ...dark, where: "/settings" },
      options: resolveOptions({ level: "AA" }),
      statements: StatementCoverage.cases.Unread.make({ because: "no build" }),
    });

    const lines = Audit.formatText(Audit.diff(snapshot([edge(1.5)]), other)).split("\n");

    expect(lines).toEqual(
      expect.arrayContaining([
        "Audit diff: account · light → settings · dark",
        "  before      account · light: /account (light, fine pointer, 1280×720px), playwright host",
        "  after       settings · dark: /settings (dark, fine pointer, 1280×720px), playwright host",
        "  context     page: /account → /settings",
        "  context     scheme: light → dark",
        '  option      level: "strict" → "AA"',
        "  coverage    Statement: checked → not checked (no build)",
        "  statements  read → not checked: no build",
        "  before has  1 finding = 0 unchanged + 1 changed + 0 removed + 0 ambiguous",
        "Improved (1)",
        "    contrast: 1.50:1 → 2.60:1 (required 3:1)",
      ]),
    );
    expect(lines.find((line) => line.startsWith("  comparable"))).toMatch(
      /^ {2}comparable {2}no: /,
    );
  });

  it("sets what a report's snapshots share apart from what is each page's own", () => {
    const report = Audit.report([
      snapshot([edge(2), target()]),
      snapshot([target()], { page: dark }),
      snapshot([target(), edge(2, "plan")], { name: "settings", page: { ...page, where: "/s" } }),
    ]);

    expect(report.summary.shared).toEqual([
      {
        rule: "Target",
        subject: Subject.cases.Id.make({ id: "nav" }),
        pseudo: null,
        count: 3,
        snapshots: report.snapshots.map(({ key }) => key),
        pages: ["account", "settings"],
      },
    ]);
    expect(Audit.formatText(report).split("\n")).toEqual(
      expect.arrayContaining([
        "Audit report: 3 snapshots of 2 pages, 5 findings",
        "  Page      light  dark",
        "  account   2      1",
        "  settings  2      -",
        "  #nav Target: 3 findings in 3 snapshots of 2 pages",
        "    account · dark, account · light, settings · light",
        "Page-specific findings",
        "  account · light   1",
        "  settings · light  1",
        "Snapshot: account · dark",
      ]),
    );
    // One snapshot's two findings on one subject are that page's, shared with no other.
    expect(Audit.report([snapshot([edge(2), edge(2.1)])]).summary.shared).toEqual([]);
  });

  it("prints a report's diff by page and variation, with pages added, removed and unchanged", () => {
    const before = Audit.report([
      snapshot([edge(2), target()]),
      snapshot([target()], { page: dark }),
      snapshot([], { name: "old", page: { ...page, where: "/old" } }),
      snapshot([target()], { name: "same", page: { ...page, where: "/same" } }),
    ]);

    const after = Audit.report([
      snapshot([edge(1.5), target(), edge(1, "new")]),
      snapshot([target(), edge(1, "new")], { page: dark }),
      snapshot([], { name: "home", page: { ...page, where: "/" } }),
      snapshot([target()], { name: "same", page: { ...page, where: "/same" } }),
    ]);

    expect(Audit.formatText(Audit.diff(before, after)).split("\n")).toEqual(
      expect.arrayContaining([
        "Audit diff: 3 pages compared, 1 added, 1 removed",
        "  findings    2 added, 0 removed, 1 changed (0 improved, 1 worsened, 0 differ), 3 unchanged, 0 ambiguous groups",
        "  comparable  no: 1 page added, 1 page removed",
        "  account  +1 ↓1    +1",
        "  home     added    -",
        "  old      removed  -",
        "  same     =        -",
        "  Added: #new Edge",
        "    account · dark, account · light",
        "Page: account · light",
        "Unchanged (1)",
        "  same · light",
        "Pages added (1)",
        "  home · light: 0 findings",
      ]),
    );
  });

  it.effect("is the message of a refused diff, with each reason by the tag that allows it", () =>
    Effect.gen(function* () {
      const diff = Audit.diff(snapshot([edge(2)]), snapshot([edge(1.5), target()], { page: dark }));

      const failed = yield* Effect.flip(Audit.checkDiff(diff));

      expect(failed.message.split("\n")).toEqual([
        ...Audit.formatText(diff).split("\n"),
        "",
        "Refused (3)",
        "  ContextChanged  account · light: the context changed: scheme: light → dark",
        "  Worsened        account · light: a finding worsened: #save Edge.LowContrast",
        "  Added           account · light: a finding was added: #nav Target.Undersized",
      ]);
      expect(Audit.formatText(diff)).toContain("    contrast: 2.00:1 → 1.50:1 (required 3:1)");

      // Each tag is what the policy takes: with all three allowed, nothing is refused.
      yield* Audit.checkDiff(diff, {
        allow: ["Worsened", "Added"],
        allowContextChanges: ["scheme"],
      });
      yield* pipe(
        diff,
        Audit.checkDiff({ allow: ["Worsened", "Added"], allowContextChanges: ["scheme"] }),
      );

      const partly = yield* Effect.flip(pipe(diff, Audit.checkDiff({ allow: ["Added"] })));

      expect(partly.reasons.map(({ _tag }) => _tag)).toEqual(["ContextChanged", "Worsened"]);
    }),
  );
});

describe("formatMarkdown", () => {
  it("prints a report as tables: totals, pages by variation, shared and own, rules, coverage", () => {
    const report = Audit.report([
      snapshot([edge(2), target()]),
      snapshot([target()], { page: dark }),
      snapshot([], { name: "settings", page: { ...page, where: "/s" } }),
    ]);

    expect(Audit.formatMarkdown(report).split("\n")).toEqual(
      expect.arrayContaining([
        "# Audit report",
        "| Snapshots | Pages | Findings | Passed | Statements not checked |",
        "| 3 | 2 | 3 | 1 | 0 |",
        "## Findings by page and variation",
        "| Page | light | dark |",
        "| account | 2 | 1 |",
        "| settings | 0 |  |",
        "## Shared across pages",
        "| `#nav` | Target | 2 | 1 | account · dark, account · light |",
        "## Page-specific findings",
        "| account · light | 1 |",
        "| Edge | 1 |",
        "| 2.5.8 | 2 |",
        "## Coverage",
        "## settings · light",
        "No findings.",
        "- `#save` **Edge.LowContrast** (WCAG 1.4.11): button\\#save has an edge of 2:1. Darken its border.",
      ]),
    );
  });

  it("keeps a table's cells and a sentence's text whole whatever a page names its elements", () => {
    const odd: Observation = {
      subject: Subject.cases.Selector.make({ selector: "a[title=`x|y`]" }),
      finding: target("a|b", "a#a|b <span> is *small*.").finding,
    };

    const markdown = Audit.formatMarkdown(
      Audit.report([
        snapshot([odd], { name: "one|two" }),
        snapshot([odd], { name: "one|two", page: dark }),
      ]),
    );

    expect(markdown).toContain("- ``a[title=`x|y`]`` **Target.Undersized** (WCAG 2.5.8): ");
    expect(markdown).toContain(String.raw`a\#a\|b \<span\> is \*small\*.`);
    // The shared table has five columns in every row, the selector's and the names' pipes escaped.
    expect(markdown).toContain(
      String.raw`| ` +
        "``a[title=`x\\|y`]``" +
        String.raw` | Target | 2 | 1 | one\|two · dark, one\|two · light |`,
    );
  });

  it("prints a diff's two sides, its counts by rule and criterion, and what keeps it from comparing", () => {
    const diff = Audit.diff(
      snapshot([edge(1.5), target()]),
      snapshot([edge(2.6)], { name: "settings", page: { ...dark, where: "/settings" } }),
    );

    expect(Audit.formatMarkdown(diff).split("\n")).toEqual(
      expect.arrayContaining([
        "# Audit diff: account · light → settings · dark",
        "| Snapshot | account · light | settings · dark |",
        "| Added | Removed | Improved | Worsened | Differs | Unchanged | Ambiguous |",
        "| 0 | 1 | 1 | 0 | 0 | 0 | 0 |",
        "| Rule | Added | Removed | Improved | Worsened | Differs | Unchanged | Ambiguous |",
        "| Target | 0 | 1 | 0 | 0 | 0 | 0 | 0 |",
        "| Criterion | Before | After |",
        "| 2.5.8 | 1 | 0 |",
        "| account · light → settings · dark | no | context page: /account → /settings; context scheme: light → dark |",
        "## Improved (1)",
        "  - `contrast: 1.50:1 → 2.60:1 (required 3:1)`",
        "## Removed (1)",
      ]),
    );
  });

  it("prints a report's diff with what changed alike in several pages apart from each page's own", () => {
    const diff = Audit.diff(
      Audit.report([snapshot([edge(2)]), snapshot([], { page: dark })]),
      Audit.report([
        snapshot([edge(1.5), edge(1, "new")]),
        snapshot([edge(1, "new")], { page: dark }),
        snapshot([], { name: "home", page: { ...page, where: "/" } }),
      ]),
    );

    expect(Audit.formatMarkdown(diff).split("\n")).toEqual(
      expect.arrayContaining([
        "# Audit diff",
        "| Pages compared | Pages added | Pages removed | Comparable |",
        "| 2 | 1 | 0 | no |",
        "| account | +1 ↓1 | +1 |",
        "| home | added |  |",
        "| Added | `#new Edge` | account · dark, account · light |",
        "| account · light | 1 |",
        "## account · light",
        "### Worsened (1)",
        "## Pages added",
        "- home · light: 0 findings",
      ]),
    );
  });
});

it("decodes each artifact from its JSON as the class it was", () => {
  const first = snapshot([edge(2)]);
  const report = Audit.report([first]);
  const decode = Schema.decodeSync(Audit.ReportableJson);
  const encode = Schema.encodeSync(Audit.ReportableJson);

  expect(decode(encode(first))).toBeInstanceOf(Audit.Snapshot);
  expect(decode(encode(report))).toBeInstanceOf(Audit.Report);
  expect(decode(encode(Audit.diff(first, first)))).toBeInstanceOf(Audit.PageDiff);
  expect(decode(encode(Audit.diff(report, report)))).toBeInstanceOf(Audit.ReportDiff);
});

// The page a host drives, as the JSON it answers in: what `shown` holds when a run asks, with the
// coverage of the options the run sent.
interface Shown {
  observations: ReadonlyArray<Observation>;
}

const decodeRequest = Schema.decodeSync(RequestJson);

const encodeResponse = Schema.encodeSync(ResponseJson);

const hosted = (shown: Shown) =>
  Layer.mergeAll(
    Layer.succeed(Audit.Host)({
      name: "seeded",
      run: (request) =>
        Effect.sync(() => {
          const { options, statements } = decodeRequest(request);

          return encodeResponse(
            Response.cases.Measured.make({
              viewport: { width: page.width, height: 720 },
              boxes: shown.observations.map(() => null),
              observations: shown.observations,
              coverage: coverageOf(options, page, statementCoverageOf(statements)),
              page,
            }),
          );
        }),
    }),
    Layer.succeed(Audit.Statements)({
      read: Effect.succeed(
        Audit.StatementsRead.cases.Read.make({
          manifest: {
            version: 1,
            stylesheet: null,
            report: [],
            overrides: [],
            surfaced: [],
            surfaces: [],
            drawings: [],
          },
        }),
      ),
    }),
  );

const names = (report: Audit.Report) => report.snapshots.map(({ name }) => name);

describe("recorded", () => {
  it.effect("collects the snapshot of every run in an effect, a failed check's among them", () =>
    Effect.gen(function* () {
      const [[findings, inner], outer] = yield* Audit.recorded(
        Effect.gen(function* () {
          yield* Audit.snapshot("first", { rules: ["Edge"] });

          const nested = yield* Audit.recorded(Audit.run());

          yield* Effect.exit(Audit.check());

          return nested;
        }),
      );

      expect(findings).toEqual([edge(2).finding]);
      // Under the outer report's name for the run, which its screenshots are saved under too.
      expect(names(inner)).toEqual(["/account"]);
      expect(new Set(names(outer))).toEqual(new Set(["/account", "/account (#2)", "first"]));
      expect(outer.snapshots[2]?.options.rules).toEqual(["Edge"]);
      expect(outer.summary).toMatchObject({ pages: 3, findings: 3, passed: 0 });
    }).pipe(Effect.provide(hosted({ observations: [edge(2)] }))),
  );
});

describe("compare", () => {
  it.effect("measures the page before an action and after it", () => {
    const shown: Shown = { observations: [edge(2)] };

    const open = Effect.sync(() => {
      shown.observations = [edge(2), edge(1, "item")];
    });

    return Effect.gen(function* () {
      const [diff, report] = yield* Audit.recorded(Audit.compare(open, "menu"));

      expect(diff.summary).toMatchObject({ unchanged: 1, added: 1, removed: 0 });
      expect(names(report)).toEqual(["menu (after)", "menu (before)"]);

      // Piped, the action comes first, and both runs take the options.
      const named = yield* Effect.void.pipe(
        Audit.compare({ before: "open", after: "still open" }, { rules: ["Edge"] }),
      );

      expect([named.before.name, named.after.name]).toEqual(["open", "still open"]);
      expect([named.before.options.rules, named.after.options.rules]).toEqual([["Edge"], ["Edge"]]);
      expect(named.summary).toMatchObject({ unchanged: 2, added: 0 });
    }).pipe(Effect.provide(hosted(shown)));
  });

  it.effect("fails as the action does, with the page measured once", () =>
    Effect.gen(function* () {
      const [error, report] = yield* Audit.recorded(
        Effect.flip(Effect.fail("stuck" as const).pipe(Audit.compare("menu"))),
      );

      expect(error).toBe("stuck");
      expect(names(report)).toEqual(["menu (before)"]);
    }).pipe(Effect.provide(hosted({ observations: [] }))),
  );
});

const node = NodeServices.layer;

const directory = Effect.flatMap(FileSystem.FileSystem, (fileSystem) =>
  fileSystem.makeTempDirectoryScoped({ prefix: "strict-css-audit-" }),
);

const reasonOf = <A, R>(effect: Effect.Effect<A, Audit.AuditReportError, R>) =>
  Effect.map(Effect.flip(effect), ({ reason }) => reason);

describe("the audit's files", () => {
  it.effect("keeps a snapshot and a report as the same bytes on every write", () =>
    Effect.gen(function* () {
      const fileSystem = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const root = yield* directory;
      const kept = snapshot([edge(2), target()]);
      const file = path.join(root, "made/for/it/account.json");

      yield* Audit.writeSnapshot(file, kept);

      const first = yield* fileSystem.readFileString(file);

      yield* Audit.writeSnapshot(file, kept);

      expect(yield* fileSystem.readFileString(file)).toBe(first);
      expect(first.endsWith("}\n")).toBe(true);
      expect(yield* fileSystem.readDirectory(path.dirname(file))).toEqual(["account.json"]);

      const restored = yield* Audit.readSnapshot(file);

      expect(restored).toEqual(kept);
      expect(restored.findings[0]).toBeInstanceOf(Audit.Edge);

      const report = Audit.report([kept, snapshot([], { page: dark })]);
      const reported = path.join(root, "report.json");

      yield* Audit.writeReport(reported, report);

      expect(yield* Audit.readReport(reported)).toEqual(report);
    }).pipe(Effect.provide(node)),
  );

  it.effect("refuses a missing file, a field it does not know and what no run measured", () =>
    Effect.gen(function* () {
      const fileSystem = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const root = yield* directory;
      const file = path.join(root, "account.json");

      expect(yield* reasonOf(Audit.readSnapshot(file))).toEqual(
        Audit.AuditReportErrorReason.cases.Missing.make({ path: file }),
      );

      yield* Audit.writeSnapshot(file, snapshot([edge(2)]));

      const json = yield* fileSystem.readFileString(file);

      yield* fileSystem.writeFileString(file, json.replace('"host"', '"later": 1, "host"'));

      const unknown = yield* Effect.flip(Audit.readSnapshot(file));

      expect(unknown.reason._tag).toBe("Undecoded");
      expect(unknown.message).toContain(`Undecoded audit artifact at ${file}: `);
      expect(unknown.message).toContain("later");
      // A snapshot is no report.
      expect((yield* reasonOf(Audit.readReport(file)))._tag).toBe("Undecoded");

      // A finding of a rule the snapshot says was not run.
      const unmeasured = snapshot([edge(2)], {
        coverage: snapshot([], { options: resolveOptions({ rules: ["Focus"] }) }).coverage,
      });

      const other = path.join(root, "other.json");

      expect((yield* reasonOf(Audit.writeSnapshot(other, unmeasured)))._tag).toBe(
        "InvalidInvariant",
      );
      expect(yield* fileSystem.exists(other)).toBe(false);

      const twice = Audit.report([snapshot(), snapshot([], { page: { ...page, where: "/2" } })]);

      expect(yield* reasonOf(Audit.writeReport(other, twice))).toEqual(
        Audit.AuditReportErrorReason.cases.InvalidInvariant.make({
          issue: `Duplicate audit snapshot ${snapshot().key}.`,
        }),
      );
    }).pipe(Effect.provide(node)),
  );

  it.effect("keeps two writes of one file apart under one seed, each whole", () =>
    Effect.gen(function* () {
      const fileSystem = yield* FileSystem.FileSystem;
      const root = yield* directory;
      const file = `${root}/account.json`;

      const write = (contrast: number) =>
        Audit.writeSnapshot(file, snapshot([edge(contrast)])).pipe(Random.withSeed(7));

      yield* Effect.all([write(1), write(2)], { concurrency: "unbounded" });

      expect([snapshot([edge(1)]), snapshot([edge(2)])]).toContainEqual(
        yield* Audit.readSnapshot(file),
      );
      expect(yield* fileSystem.readDirectory(root)).toEqual(["account.json"]);
    }).pipe(Effect.provide(node)),
  );

  it.effect("leaves the file as it was, and nothing beside it, where a write does not finish", () =>
    Effect.gen(function* () {
      const fileSystem = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const root = yield* directory;
      const file = path.join(root, "account.json");

      yield* Audit.writeSnapshot(file, snapshot([edge(2)]));

      const before = yield* fileSystem.readFileString(file);

      // A disk that takes the new text and then refuses to put it in the file's place.
      const stuck = FileSystem.FileSystem.of({
        ...fileSystem,
        rename: () => fileSystem.rename(path.join(root, "absent"), file),
      });

      const failed = yield* Effect.flip(
        Audit.writeSnapshot(file, snapshot([edge(1)])).pipe(
          Effect.provideService(FileSystem.FileSystem, stuck),
        ),
      );

      expect(failed.message).toContain(`Unwritable audit artifact at ${file}: `);
      expect(yield* fileSystem.readFileString(file)).toBe(before);
      expect(yield* fileSystem.readDirectory(root)).toEqual(["account.json"]);
    }).pipe(Effect.provide(node)),
  );
});

const failure = <A, E, R>(effect: Effect.Effect<A, E, R>) => Effect.flip(effect);

describe("checkAgainst", () => {
  const stale = [edge(2), edge(2, "old")];

  it.effect("fails where no snapshot is kept, and keeps the run's where the layer updates", () => {
    const shown: Shown = { observations: [edge(2)] };

    return Effect.gen(function* () {
      const missing = yield* failure(
        Audit.checkAgainst("account").pipe(Effect.provide(Audit.layerSnapshotsMemory())),
      );

      expect(missing).toBeInstanceOf(Audit.AuditReportError);
      expect(missing).toHaveProperty("reason._tag", "Missing");
      expect(missing.message).toContain("account · light");
      expect(missing.message).toContain("{ update: true }");

      yield* Effect.gen(function* () {
        const first = yield* Audit.checkAgainst("account");

        expect(first.summary).toMatchObject({ unchanged: 1, added: 0 });

        shown.observations = [edge(1.5), target()];

        const second = yield* Audit.checkAgainst("account", { rules: ["Edge", "Target"] });
        const kept = yield* (yield* Audit.Snapshots).read(second.after.key);

        // The diff is from what was kept, and nothing of it is refused while updating.
        expect(second.summary).toMatchObject({ worsened: 1, added: 1 });
        expect(Option.getOrThrow(kept)).toEqual(second.after);
        expect(second.after.options.rules).toEqual(["Edge", "Target"]);
      }).pipe(Effect.provide(Audit.layerSnapshotsMemory([], { update: true })));
    }).pipe(Effect.provide(hosted(shown)));
  });

  it.effect("replaces a kept file that no longer decodes, only where the layer updates", () =>
    Effect.gen(function* () {
      const fileSystem = yield* FileSystem.FileSystem;
      const root = yield* directory;
      const file = `${root}/${fileNameOf(snapshot().key)}`;

      yield* fileSystem.writeFileString(file, '{ "version": 0 }');

      const refused = yield* failure(
        Audit.checkAgainst("account").pipe(Effect.provide(Audit.layerSnapshotsFile(root))),
      );

      expect(refused).toHaveProperty("reason._tag", "Undecoded");

      const updated = yield* Audit.checkAgainst("account").pipe(
        Effect.provide(Audit.layerSnapshotsFile(root, { update: true })),
      );

      expect(yield* Audit.readSnapshot(file)).toEqual(updated.after);
    }).pipe(Effect.provide(Layer.merge(hosted({ observations: [edge(2)] }), node))),
  );

  it.effect("refuses a finding the page gained and a kept finding it no longer has", () => {
    const shown: Shown = { observations: [edge(2)] };

    return Effect.gen(function* () {
      const removed = yield* failure(Audit.checkAgainst("account"));

      expect(removed).toBeInstanceOf(Audit.AuditDiffFailed);
      expect(removed).toHaveProperty("reasons", [
        Audit.DiffFailureReason.cases.Removed.make({
          key: snapshot().key,
          index: 1,
        }),
      ]);
      expect(removed.message).toContain(
        "Removed  account · light: the kept snapshot lists a finding the page no longer has, so it is stale: #old Edge.LowContrast. Update the snapshot.",
      );

      const allowed = yield* Audit.checkAgainst("account", { policy: { allow: ["Removed"] } });

      expect(allowed.summary).toMatchObject({ unchanged: 1, removed: 1 });

      shown.observations = [...stale, target()];

      const added = yield* failure(Audit.checkAgainst("account"));

      expect(added).toHaveProperty("reasons", [
        Audit.DiffFailureReason.cases.Added.make({ key: snapshot().key, index: 2 }),
      ]);

      shown.observations = stale;

      expect((yield* Audit.checkAgainst("account")).summary).toMatchObject({ unchanged: 2 });
    }).pipe(
      Effect.provide(
        Layer.merge(
          Audit.layerSnapshotsMemory([snapshot(stale, { host: "seeded" })]),
          hosted(shown),
        ),
      ),
    );
  });

  it.effect("keeps each snapshot as a file of the directory, whatever its name", () => {
    const shown: Shown = { observations: [edge(2)] };
    const name = "../../etc/Passwd: a page";

    return Effect.gen(function* () {
      const fileSystem = yield* FileSystem.FileSystem;
      const root = yield* directory;
      const updating = Audit.layerSnapshotsFile(root, { update: true });
      const holding = Audit.layerSnapshotsFile(root);

      const missing = yield* failure(Audit.checkAgainst(name).pipe(Effect.provide(holding)));
      expect(missing).toHaveProperty("reason._tag", "Missing");
      expect(missing.message).toContain(name + " · light");
      expect(missing.message).toContain("{ update: true }");

      const { after } = yield* Audit.checkAgainst(name).pipe(Effect.provide(updating));
      const file = fileNameOf(after.key);

      expect(missing.message).toContain(root + "/" + file);
      expect(file).toMatch(/^etc-passwd-a-page-light-[0-9a-f]{8}\.json$/);
      expect(yield* fileSystem.readDirectory(root)).toEqual([file]);
      // Two names that read alike are two files.
      expect(fileNameOf(snapshot([], { name: "etc/passwd a page" }).key)).not.toBe(file);

      shown.observations = [edge(1.5)];

      const worse = yield* failure(Audit.checkAgainst(name).pipe(Effect.provide(holding)));

      expect(worse).toHaveProperty("reasons", [
        Audit.DiffFailureReason.cases.Worsened.make({ key: after.key, index: 0 }),
      ]);

      // A file under one key's name that keeps another's snapshot is not read as that key's.
      yield* fileSystem.copyFile(
        `${root}/${file}`,
        `${root}/${fileNameOf(snapshot([], { name: "other" }).key)}`,
      );

      expect(
        yield* failure(Audit.checkAgainst("other").pipe(Effect.provide(holding))),
      ).toHaveProperty("reason._tag", "InvalidInvariant");
    }).pipe(Effect.provide(Layer.merge(hosted(shown), node)));
  });
});

// One run of the command: what it printed, of all a test's console holds, and the exit code it
// left.
const cli = (...given: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    const before = process.exitCode;
    const logged = (yield* TestConsole.logLines).length;
    const erred = (yield* TestConsole.errorLines).length;

    yield* Command.runWith(command, { version: "0.0.0" })(given);

    const code = process.exitCode;

    process.exitCode = before;

    return {
      code,
      out: (yield* TestConsole.logLines).slice(logged).join("\n"),
      err: (yield* TestConsole.errorLines).slice(erred).join("\n"),
    };
  }).pipe(Effect.provide(Layer.merge(evaluator, node)));

describe("strict-css audit", () => {
  const files = Effect.gen(function* () {
    const path = yield* Path.Path;
    const root = yield* directory;
    const before = path.join(root, "before.json");
    const after = path.join(root, "after.json");
    const report = path.join(root, "report.json");

    yield* Audit.writeSnapshot(before, snapshot([edge(2), edge(2, "old")]));
    yield* Audit.writeSnapshot(after, snapshot([edge(2), target()], { page: dark }));
    yield* Audit.writeReport(
      report,
      Audit.report([snapshot([edge(2)]), snapshot([], { page: dark })]),
    );

    return { root, before, after, report };
  });

  it.effect("report prints a snapshot or a report as text, Markdown or JSON", () =>
    Effect.gen(function* () {
      const { before, report } = yield* files;
      const text = yield* cli("audit", "report", before);

      expect(text).toEqual({
        code: undefined,
        out: Audit.formatText(snapshot([edge(2), edge(2, "old")])),
        err: "",
      });
      expect((yield* cli("audit", "report", report, "--format", "markdown")).out).toMatch(
        /^# Audit report\n/,
      );

      const json = yield* cli("audit", "report", report, "--format", "json");

      expect(yield* Schema.decodeEffect(Audit.ReportableJson)(json.out)).toEqual(
        Audit.report([snapshot([edge(2)]), snapshot([], { page: dark })]),
      );
    }).pipe(Effect.provide(node)),
  );

  it.effect("diff prints the change and exits with 1 until the policy allows what it refuses", () =>
    Effect.gen(function* () {
      const { before, after } = yield* files;
      const refused = yield* cli("audit", "diff", before, after);

      expect(refused.code).toBe(1);
      expect(refused.out).toMatch(/^Audit diff: account · light\n/);
      expect(refused.out).toContain("Removed (1)");
      expect(refused.err.split("\n")).toEqual([
        "Refused (2)",
        "  ContextChanged  account · light: the context changed: scheme: light → dark",
        "  Added           account · light: a finding was added: #nav Target.Undersized",
      ]);
      expect((yield* cli("audit", "diff", before, after, "--allow", "Added")).code).toBe(1);

      const allowed = yield* cli(
        "audit",
        "diff",
        before,
        after,
        "--allow",
        "Added",
        "--allow-context",
        "scheme",
        "--format",
        "markdown",
      );

      expect(allowed).toMatchObject({ code: undefined, err: "" });
      expect(allowed.out).toMatch(/^# Audit diff: account · light\n/);
    }).pipe(Effect.provide(node)),
  );

  it.effect("diff lets two sides stand that both left the statements unread, when told to", () =>
    Effect.gen(function* () {
      const path = yield* Path.Path;
      const root = yield* directory;
      const file = path.join(root, "unread.json");

      yield* Audit.writeSnapshot(
        file,
        snapshot([], { statements: StatementCoverage.cases.Unread.make({ because: "no build" }) }),
      );

      const refused = yield* cli("audit", "diff", file, file);

      expect(refused.code).toBe(1);
      expect(refused.err).toContain("UncheckedStatements");
      expect(yield* cli("audit", "diff", file, file, "--allow-unchecked-statements")).toMatchObject(
        { code: undefined, err: "" },
      );
    }).pipe(Effect.provide(node)),
  );

  it.effect("diff compares two reports, and says so of a snapshot given with a report", () =>
    Effect.gen(function* () {
      const { root, before, report } = yield* files;
      const same = yield* cli("audit", "diff", report, report, "--format", "json");

      expect(same.code).toBeUndefined();
      expect(yield* Schema.decodeEffect(Audit.ReportableJson)(same.out)).toBeInstanceOf(
        Audit.ReportDiff,
      );
      expect(yield* cli("audit", "diff", before, report)).toEqual({
        code: 1,
        out: "",
        err: `strict-css: ${before} is a snapshot and ${report} is a report. A diff is of two snapshots or of two reports.`,
      });
      expect(yield* cli("audit", "diff", before, `${root}/absent.json`)).toEqual({
        code: 1,
        out: "",
        err: `strict-css: No audit artifact at ${root}/absent.json.`,
      });
    }).pipe(Effect.provide(node)),
  );
});

it("separates custom viewport widths and pairs the same variation across ports", () => {
  const custom = (width: number, port: number) =>
    snapshot([], { page: { ...page, width, where: "http://localhost:" + port } });

  const narrow = custom(800, 3000);
  const wide = custom(1024, 3000);
  expect(narrow.key).not.toBe(wide.key);
  expect(narrow.key).toBe(custom(800, 4000).key);
  expect(Audit.formatMarkdown(Audit.report([narrow, wide]))).toContain("| account | 0 | 0 |");
});

it.effect("shows in a refusal the diff its snapshots give, not the one a decoded diff claims", () =>
  Effect.gen(function* () {
    const honest = Audit.diff(snapshot([edge(2)]), snapshot([edge(2), edge(1, "item")]));
    const emptied = new Audit.PageDiff(Struct.assign(honest, { findings: [] }));
    const whole = Audit.diff(Audit.report([honest.before]), Audit.report([honest.after]));
    const hollow = new Audit.ReportDiff(Struct.assign(whole, { pages: [emptied] }));

    expect((yield* Effect.flip(Audit.checkDiff(emptied))).diff).toEqual(honest);
    expect((yield* Effect.flip(Audit.checkDiff(hollow))).diff).toEqual(whole);
  }),
);

it("does not count a page where no selected rule applied as passed", () => {
  const inapplicable = snapshot([], { options: resolveOptions({ rules: ["Motion"] }) });
  expect(Audit.report([inapplicable, snapshot([], { page: dark })]).summary.passed).toBe(1);
});

it("rejects mixed snapshot and report inputs from JavaScript in either order", () => {
  const one = snapshot();
  const report = Audit.report([one]);

  // SAFETY: Only these throw assertions call the JavaScript API outside its overloads.
  const compare = Audit.diff as (
    before: Audit.Report | Audit.Snapshot,
    after: Audit.Report | Audit.Snapshot,
  ) => Audit.PageDiff | Audit.ReportDiff;

  expect(() => compare(one, report)).toThrow(TypeError);
  expect(() => compare(report, one)).toThrow(TypeError);
});

it.effect("cannot hide a failing snapshot behind a clean duplicate on either side", () =>
  Effect.gen(function* () {
    const clean = Audit.report([snapshot()]);
    const duplicate = Audit.report([snapshot([edge(2)]), snapshot()]);

    for (const diff of [Audit.diff(clean, duplicate), Audit.diff(duplicate, clean)]) {
      const error = yield* Effect.flip(
        Audit.checkDiff(diff, { allow: ["Added", "PageAdded", "PageRemoved"] }),
      );

      expect(error.reasons.map((reason) => reason._tag)).toContain("DuplicateSnapshotKey");
    }
  }),
);

it.effect(
  "checks decoded page and report diffs against the underlying observations and coverage",
  () =>
    Effect.gen(function* () {
      const before = snapshot();
      const after = snapshot([edge(2)]);
      const { context, options, statements } = Audit.diff(before, after);

      const forged = new Audit.PageDiff({
        version: 1,
        before,
        after,
        findings: [],
        context,
        options,
        statements,
        coverage: [],
      });

      const json = yield* Schema.encodeEffect(Audit.PageDiffJson)(forged);
      const decoded = yield* Schema.decodeEffect(Audit.PageDiffJson)(json);
      const report = new Audit.ReportDiff({ version: 1, pages: [decoded], added: [], removed: [] });

      for (const diff of [decoded, report])
        expect(
          (yield* Effect.flip(Audit.checkDiff(diff))).reasons.map((reason) => reason._tag),
        ).toEqual(["Added"]);
      const empty = snapshot([], { coverage: [] });

      for (const diff of [Audit.diff(before, empty), Audit.diff(empty, empty)])
        expect(
          (yield* Effect.flip(Audit.checkDiff(diff))).reasons.map((reason) => reason._tag),
        ).toContain("InvalidSnapshot");
    }),
);

it("escapes Markdown in headings, messages and host names and reports complete coverage", () => {
  const name = "a\\b_*`[x](url)|<>#\r\nnext";
  const escaped = "a\\\\b\\_\\*\\`\\[x\\]\\(url\\)\\|\\<\\>\\# next";

  const taken = snapshot([target("link", name)], {
    name,
    host: name,
    page: { ...page, reducedMotion: true, forcedColors: true },
  });

  const markdown = Audit.formatMarkdown(taken);
  expect(markdown).toContain("# Audit snapshot: " + escaped);
  expect(markdown).toContain("| " + escaped + " | read | none |");
  expect(markdown).toContain("**Target.Undersized** (WCAG 2.5.8): " + escaped);
});

it("keeps a page's text from mentioning a user, striking text out or writing an entity", () => {
  const markdown = Audit.formatMarkdown(
    snapshot([target("link", "Ask @octocat about ~~this~~ &lt;b&gt;.")], { name: "@team/page" }),
  );

  expect(markdown).toContain(String.raw`# Audit snapshot: \@team/page`);
  expect(markdown).toContain(String.raw`Ask \@octocat about \~\~this\~\~ \&lt;b\&gt;.`);
});

it("keeps repeated additions on one page out of shared change counts", () => {
  const before = Audit.report([snapshot()]);
  const after = Audit.report([snapshot([edge(2), edge(1)])]);
  expect(Audit.formatMarkdown(Audit.diff(before, after))).not.toContain("## Page-specific changes");
});

it.effect(
  "refuses duplicate JSON keys at the root and inside objects, including escaped spellings",
  () =>
    Effect.gen(function* () {
      const fileSystem = yield* FileSystem.FileSystem;
      const file = (yield* directory) + "/duplicate.json";
      const kept = snapshot([target("nav", 'a } "key": [ {')]);
      const json = yield* Schema.encodeEffect(Audit.SnapshotJson)(kept);
      yield* fileSystem.writeFileString(file, json);
      expect(yield* Audit.readSnapshot(file)).toEqual(kept);
      yield* fileSystem.writeFileString(
        file,
        json.replace('"observations"', '"observations": [], "observations"'),
      );
      expect((yield* reasonOf(Audit.readSnapshot(file)))._tag).toBe("Undecoded");
      const report = yield* Schema.encodeEffect(Audit.ReportJson)(Audit.report([kept]));
      yield* fileSystem.writeFileString(
        file,
        report.replace('"reached"', '"re\\u0061ched": 0, "reached"'),
      );
      expect((yield* reasonOf(Audit.readReport(file)))._tag).toBe("Undecoded");
      expect((yield* cli("audit", "report", file)).err).toContain("Undecoded");
    }).pipe(Effect.provide(node)),
);

it.effect("persists repeated recordings even when an explicit name uses a generated suffix", () =>
  Effect.gen(function* () {
    const [, report] = yield* Audit.recorded(
      Effect.gen(function* () {
        yield* Audit.snapshot("page");
        yield* Audit.snapshot("page (#2)");
        yield* Audit.snapshot("page");
        yield* Audit.snapshot("page");
      }),
    );

    const file = (yield* directory) + "/recorded.json";
    yield* Audit.writeReport(file, report);
    expect(new Set(names(yield* Audit.readReport(file)))).toEqual(
      new Set(["page", "page (#2)", "page (#3)", "page (#4)"]),
    );
  }).pipe(Effect.provide(Layer.merge(hosted({ observations: [] }), node))),
);

it.effect("fails to build memory baselines that hold one key twice", () =>
  Effect.gen(function* () {
    const error = yield* Effect.flip(
      Layer.build(Audit.layerSnapshotsMemory([snapshot([edge(2)]), snapshot()])),
    );

    expect(error).toHaveProperty(
      "reason",
      Audit.AuditReportErrorReason.cases.InvalidInvariant.make({
        issue: `Duplicate audit snapshot ${snapshot().key}.`,
      }),
    );

    // One name in two variations is two keys.
    yield* Layer.build(Audit.layerSnapshotsMemory([snapshot(), snapshot([], { page: dark })]));
  }),
);

// Vitest's `commands` as its server answers them: files of a root, read and written by Node.
const commandsIn = (root: string): Audit.VitestCommands => ({
  readFile: (file, encoding) => readFile(resolve(root, file), encoding),
  writeFile: async (file, content, encoding) => {
    await mkdir(dirname(resolve(root, file)), { recursive: true });
    await writeFile(resolve(root, file), content, encoding);
  },
});

const failing = (error: Error): Audit.VitestCommands => ({
  readFile: () => Promise.reject(error),
  writeFile: () => Promise.reject(error),
});

describe("layerSnapshotsVitest", () => {
  it.effect("keeps its files at the project's root where the directory is empty", () =>
    Effect.gen(function* () {
      const snapshots = yield* Audit.Snapshots;

      expect(snapshots.fileOf?.(snapshot().key)).toBe(fileNameOf(snapshot().key));
    }).pipe(Effect.provide(Audit.layerSnapshotsVitest(failing(new Error("unread")), ""))),
  );

  it.effect("keeps through Vitest's commands the files layerSnapshotsFile keeps", () => {
    const shown: Shown = { observations: [edge(2)] };

    return Effect.gen(function* () {
      const fileSystem = yield* FileSystem.FileSystem;
      const root = yield* directory;
      const commands = commandsIn(root);
      const holding = Audit.layerSnapshotsVitest(commands, "kept/");
      const file = `kept/${fileNameOf(snapshot().key)}`;

      // No file is no snapshot kept, named by its path from the root.
      expect(
        yield* failure(Audit.checkAgainst("account").pipe(Effect.provide(holding))),
      ).toHaveProperty(
        "reason",
        Audit.AuditReportErrorReason.cases.Missing.make({
          path: file,
          baseline: "account · light",
        }),
      );

      const { after } = yield* Audit.checkAgainst("account").pipe(
        Effect.provide(Audit.layerSnapshotsVitest(commands, "kept", { update: true })),
      );

      yield* Audit.writeSnapshot(`${root}/direct.json`, after);

      expect(yield* fileSystem.readFileString(`${root}/${file}`)).toBe(
        yield* fileSystem.readFileString(`${root}/direct.json`),
      );
      expect(
        (yield* Audit.checkAgainst("account").pipe(
          Effect.provide(Audit.layerSnapshotsFile(`${root}/kept`)),
        )).summary,
      ).toMatchObject({ unchanged: 1 });

      shown.observations = [edge(1.5)];

      expect(
        yield* failure(Audit.checkAgainst("account").pipe(Effect.provide(holding))),
      ).toHaveProperty("reasons", [
        Audit.DiffFailureReason.cases.Worsened.make({ key: after.key, index: 0 }),
      ]);
    }).pipe(Effect.provide(Layer.merge(hosted(shown), node)));
  });

  it.effect("decodes a file as strictly as layerSnapshotsFile does", () =>
    Effect.gen(function* () {
      const kept = snapshot([edge(2)]);
      const json = yield* Schema.encodeEffect(Audit.SnapshotJson)(kept);

      const read = (text: string, key = kept.key) =>
        Effect.flatMap(Audit.Snapshots, (snapshots) => snapshots.read(key)).pipe(
          Effect.provide(
            Audit.layerSnapshotsVitest(
              { readFile: () => Promise.resolve(text), writeFile: () => Promise.resolve() },
              "kept",
            ),
          ),
        );

      expect(yield* read(json)).toEqual(Option.some(kept));

      // `JSON.parse` alone would keep the last of two keys and read a snapshot with no finding.
      for (const text of [
        json.replace('"observations"', '"observations": [], "observations"'),
        json.replace('"host"', '"later": 1, "host"'),
      ]) {
        expect((yield* reasonOf(read(text)))._tag).toBe("Undecoded");
      }

      expect((yield* reasonOf(read(json, snapshot([], { name: "other" }).key)))._tag).toBe(
        "InvalidInvariant",
      );
    }),
  );

  it.effect("takes ENOENT for no snapshot, and any other failure for a file it cannot use", () =>
    Effect.gen(function* () {
      const kept = snapshot();
      const path = `kept/${fileNameOf(kept.key)}`;

      const through = <A>(
        error: Error,
        effect: Effect.Effect<A, Audit.AuditReportError, Audit.Snapshots>,
      ) => Effect.provide(effect, Audit.layerSnapshotsVitest(failing(error), "kept"));

      const read = Effect.flatMap(Audit.Snapshots, (snapshots) => snapshots.read(kept.key));
      const write = Effect.flatMap(Audit.Snapshots, (snapshots) => snapshots.write(kept));

      // Node's code on the error, on its cause where the error was wrapped on its way, or in the
      // message alone, which is all Vitest's client keeps of the server's error.
      for (const error of [
        Object.assign(new Error("no such file"), { code: "ENOENT" }),
        new Error("the command failed", { cause: { code: "ENOENT" } }),
        new Error(`ENOENT: no such file or directory, open '/project/${path}'`),
      ]) {
        expect(yield* through(error, read)).toEqual(Option.none());
      }

      // A message that only mentions the code is of another failure.
      const denied = Object.assign(new Error('Access denied to "kept", not ENOENT:'), {
        code: "EACCES",
      });

      expect(yield* reasonOf(through(denied, read))).toEqual(
        Audit.AuditReportErrorReason.cases.Unreadable.make({ path, issue: denied.message }),
      );
      expect(yield* reasonOf(through(denied, write))).toEqual(
        Audit.AuditReportErrorReason.cases.Unwritable.make({ path, issue: denied.message }),
      );
    }),
  );
});

it.effect("still refuses findings on a new page with --allow PageAdded", () =>
  Effect.gen(function* () {
    const root = yield* directory;
    const empty = root + "/empty.json";
    const report = root + "/report.json";
    yield* Audit.writeReport(empty, Audit.report([]));
    yield* Audit.writeReport(report, Audit.report([snapshot([edge(2)])]));
    const refused = yield* cli("audit", "diff", empty, report, "--allow", "PageAdded");
    expect(refused.code).toBe(1);
    expect(refused.err).toContain("a finding was added: #save Edge.LowContrast");
  }).pipe(Effect.provide(node)),
);

describe("a page's name in the text a terminal prints", () => {
  // An escape sequence that clears a terminal, a line break, a bell and a second way to begin a
  // sequence: a terminal obeys each as it does the program's own.
  const hostile = "\u001B[2Jdash\nboard\u0007\u009B1m";
  const printed = String.raw`\u001b[2Jdash board\u0007\u009b1m`;

  const named = (
    name: string,
    observations: ReadonlyArray<Observation> = [],
    variation: typeof page | typeof dark = page,
  ) => snapshot(observations, { name, page: { ...variation, where: `/${name.length}` } });

  // Every character of a text that is a control character, but the line feeds between its lines.
  const controls = (text: string) => text.match(/[^\P{Cc}\n]/gu) ?? [];

  const before = Audit.report([
    named(hostile, [edge(2), target()]),
    named(hostile, [target()], dark),
    named(`${hostile} quiet`),
    named(`${hostile} old`),
  ]);

  const after = Audit.report([
    named(hostile, [edge(1.5), target(), edge(1, "new")]),
    named(hostile, [target(), edge(1, "new")], dark),
    named(`${hostile} quiet`),
    named(`${hostile} new`, [target()]),
  ]);

  it("is printed with each control character as its code, in a report and in a diff", () => {
    const report = Audit.formatText(before);

    // The check below can fail: the name as it is given holds three beside its line feed.
    expect(controls(hostile)).toHaveLength(3);
    expect(controls(report)).toEqual([]);
    // The matrix, what the snapshots share, each page's own, and each snapshot's heading.
    expect(report.split("\n")).toEqual(
      expect.arrayContaining([
        `  ${printed}        2      1`,
        `    ${printed} · dark, ${printed} · light`,
        `  ${printed} · light  1`,
        `Snapshot: ${printed} · dark`,
      ]),
    );

    const diff = Audit.formatText(Audit.diff(before, after));

    expect(controls(diff)).toEqual([]);
    // The matrix, what changed alike, a page's heading, and the pages unchanged, added and
    // removed.
    expect(diff.split("\n")).toEqual(
      expect.arrayContaining([
        `  ${printed}        +1 ↓1    +1`,
        `    ${printed} · dark, ${printed} · light`,
        `Page: ${printed} · light`,
        `  ${printed} quiet · light`,
        `  ${printed} new · light: 1 finding`,
        `  ${printed} old · light: 0 findings`,
      ]),
    );

    // Two pages' diff names both sides.
    const pages = Audit.formatText(Audit.diff(named(hostile), named(`${hostile} new`)));

    expect(controls(pages)).toEqual([]);
    expect(pages.split("\n")).toEqual(
      expect.arrayContaining([
        `Audit diff: ${printed} · light → ${printed} new · light`,
        `  before      ${printed} · light: /${hostile.length} (light, fine pointer, 1280×720px), playwright host`,
      ]),
    );
  });

  it.effect("is printed so in a refusal, and by the command on both outputs", () =>
    Effect.gen(function* () {
      const path = yield* Path.Path;
      const root = yield* directory;
      const diff = Audit.diff(before, after);
      const failed = yield* Effect.flip(Audit.checkDiff(diff));

      expect(controls(failed.message)).toEqual([]);
      expect(failed.message.split("\n")).toEqual(
        expect.arrayContaining([
          `  Worsened     ${printed} · light: a finding worsened: #save Edge.LowContrast`,
          `  PageAdded    ${printed} new · light: the page was added`,
        ]),
      );

      const files = {
        before: path.join(root, "before.json"),
        after: path.join(root, "after.json"),
      };

      yield* Audit.writeReport(files.before, before);
      yield* Audit.writeReport(files.after, after);

      const refused = yield* cli("audit", "diff", files.before, files.after);

      expect(refused.code).toBe(1);
      expect(refused.out).toBe(Audit.formatText(diff));
      expect(refused.err).toBe(failed.message.slice(Audit.formatText(diff).length + 2));
      expect(controls(`${refused.out}${refused.err}`)).toEqual([]);
      expect(controls((yield* cli("audit", "report", files.before)).out)).toEqual([]);
    }).pipe(Effect.provide(node)),
  );
});

describe("a code span of the Markdown", () => {
  const shown = (selector: string) =>
    Audit.formatMarkdown(
      snapshot([{ subject: Subject.cases.Selector.make({ selector }), finding: target().finding }]),
    )
      .split("\n")
      .at(-1);

  const rest = String.raw` **Target.Undersized** (WCAG 2.5.8): a\#nav is 20px wide. Give it 24px.`;

  it("holds a text with more runs of backticks than a call takes arguments", () => {
    const text = "x`".repeat(150_000);

    expect(shown(text)).toBe(`- \`\` ${text} \`\`${rest}`);
  });

  it("holds a text that is empty, and one that begins and ends with a space", () => {
    // Two backticks with nothing between them are no code span: they begin one that the next
    // pair in the line ends. A span of one space is the nearest to a span of nothing.
    expect(shown("")).toBe(`- \` \`${rest}`);
    // A renderer takes one space off each end of a span that has one at both, so one is added.
    expect(shown(" a ")).toBe(`- \`  a  \`${rest}`);
    // It takes none off a span of spaces alone, or one with a space at one end.
    expect(shown("  ")).toBe(`- \`  \`${rest}`);
    expect(shown(" a")).toBe(`- \` a\`${rest}`);
    expect(shown("a`")).toBe(`- \`\` a\` \`\`${rest}`);
  });
});
