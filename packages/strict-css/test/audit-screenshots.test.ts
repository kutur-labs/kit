// Which screenshot files the two sides of a diff share: the comparison as data, what the text and
// the Markdown print of it, and the command that prints it after a diff. The bundles are bytes
// that are no image, since the comparison reads a file's bytes and decodes nothing.
import type { AuditedPage, Observation } from "../src/internal/audit/protocol.ts";

import * as NodeServices from "@effect/platform-node/NodeServices";
import { describe, expect, it } from "@effect/vitest";
import { Effect, FileSystem, Layer, Path, pipe, Schema } from "effect";
import * as Command from "effect/cli/Command";
import * as TestConsole from "effect/testing/TestConsole";

import * as Audit from "../src/Audit.ts";
import * as F from "../src/internal/audit/finding.ts";
import {
  coverageOf,
  Response,
  ResponseJson,
  statementCoverageOf,
  StatementCoverage,
  Subject,
} from "../src/internal/audit/protocol.ts";
import { resolveOptions } from "../src/internal/audit/snapshot.ts";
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

const dark = { ...page, scheme: "dark" } as const;

const read: StatementCoverage = StatementCoverage.cases.Read.make({ version: 1, stylesheet: null });

const target: Observation = {
  subject: Subject.cases.Id.make({ id: "nav" }),
  finding: new F.Target({
    at: "a#nav",
    message: "a#nav is 20px wide. Give it 24px.",
    pseudo: null,
    wcag: ["2.5.8"],
    pointer: "fine",
    required: 24,
    reached: 3,
    reason: F.TargetReason.cases.Undersized.make({}),
  }),
};

const snapshot = (
  name: string,
  fields: { readonly page?: AuditedPage; readonly observations?: ReadonlyArray<Observation> } = {},
) => {
  const options = resolveOptions({});
  const at = fields.page ?? page;

  return new Audit.Snapshot({
    version: 1,
    name,
    host: "playwright",
    page: at,
    options,
    statements: read,
    observations: fields.observations ?? [],
    coverage: coverageOf(options, at, read),
  });
};

const viewport = { width: 100, height: 80 };

const png = (...bytes: ReadonlyArray<number>) => Uint8Array.of(137, 80, 78, 71, ...bytes);

// What a run kept of a snapshot: its page's screenshot, or none, as a run that captures the
// findings alone keeps.
const kept = (
  taken: Audit.Snapshot,
  pagePng: Uint8Array | null,
): readonly [string, Audit.LoadedSnapshotArtifacts] => [
  taken.key,
  {
    meta: {
      version: 1,
      key: taken.key,
      name: taken.name,
      viewport,
      pageImage: pagePng === null ? null : "page.png",
      findings: [],
      video: null,
      trace: null,
    },
    pagePng,
    findingPngs: new Map(),
  },
];

const statuses = (screenshots: Audit.ScreenshotDiff) =>
  screenshots.pages.map(({ label, status }) => [label, status]);

// Two reports of five pages each, four of them paired: one whose files are equal though the page
// has a finding, one whose files differ in their last byte, and two with no file on one side.
const mixed = () => {
  const account = snapshot("account", { observations: [target] });
  const accountDark = snapshot("account", { page: dark });
  const help = snapshot("help");
  const settings = snapshot("settings");
  const removed = snapshot("old");
  const added = snapshot("new");

  const diff = Audit.diff(
    Audit.report([account, accountDark, help, settings, removed]),
    Audit.report([account, accountDark, help, settings, added]),
  );

  const sides = {
    before: new Map([
      kept(account, png(1, 2, 3)),
      kept(accountDark, png(4, 5, 6)),
      kept(settings, png(7)),
      kept(removed, png(8)),
    ]),
    after: new Map([
      kept(account, png(1, 2, 3)),
      kept(accountDark, png(4, 5, 9)),
      kept(help, png(7)),
      kept(settings, null),
      kept(added, png(8)),
    ]),
  };

  return { diff, sides, screenshots: Audit.diffScreenshots(diff, sides) };
};

describe("diffScreenshots", () => {
  it("gives each page a report's diff pairs its status, in the diff's order, and counts them", () => {
    const { diff, sides, screenshots } = mixed();

    expect(statuses(screenshots)).toEqual([
      ["account · dark", "Differs"],
      ["account · light", "Identical"],
      ["help · light", "NotCompared"],
      ["settings · light", "NotCompared"],
    ]);
    expect(screenshots.pages.map(({ before, after }) => [before, after])).toEqual(
      diff.pages.map((compared) => [compared.before.key, compared.after.key]),
    );
    // The added and the removed page each have a file, and are in no count.
    expect(screenshots.summary).toEqual({
      compared: 2,
      identical: 1,
      differing: 1,
      notCompared: 2,
    });
    expect(pipe(diff, Audit.diffScreenshots(sides))).toEqual(screenshots);
  });

  it("compares every byte of two files, and their lengths", () => {
    const taken = snapshot("account");
    const diff = Audit.diff(taken, taken);

    const status = (before: Uint8Array, after: Uint8Array) =>
      Audit.diffScreenshots(diff, {
        before: new Map([kept(taken, before)]),
        after: new Map([kept(taken, after)]),
      }).pages.map((compared) => compared.status);

    expect(status(png(1, 2, 3), png(1, 2, 3))).toEqual(["Identical"]);
    expect(status(png(1, 2, 3), png(1, 9, 3))).toEqual(["Differs"]);
    expect(status(png(1, 2), png(1, 2, 3))).toEqual(["Differs"]);
    expect(status(png(1, 2, 3), png(1, 2))).toEqual(["Differs"]);
  });

  it("looks each side up by its own snapshot's key, in its own bundle", () => {
    const before = snapshot("menu (before)");
    const after = snapshot("menu (after)");
    const diff = Audit.diff(before, after);
    const closed = kept(before, png(1));
    const open = kept(after, png(2));

    const screenshots = Audit.diffScreenshots(diff, {
      before: new Map([closed]),
      after: new Map([open]),
    });

    expect(screenshots.pages).toEqual([
      {
        before: before.key,
        after: after.key,
        label: "menu (before) · light → menu (after) · light",
        status: "Differs",
      },
    ]);
    // Each bundle holds the other side's snapshot alone, so neither side has a file.
    expect(
      statuses(Audit.diffScreenshots(diff, { before: new Map([open]), after: new Map([closed]) })),
    ).toEqual([["menu (before) · light → menu (after) · light", "NotCompared"]]);
  });
});

describe("a ScreenshotDiff as text and as Markdown", () => {
  it("prints the counts on one line, then the pages that differ and those not compared", () => {
    const { screenshots } = mixed();

    expect(Audit.formatText(screenshots).split("\n")).toEqual([
      "Screenshot files: 2 pairs compared, 1 identical, 1 differs, 2 not compared",
      "",
      "Screenshot files differ (1)",
      "  account · dark",
      "",
      "Screenshot files not compared (2): a side kept no screenshot of the page",
      "  help · light",
      "  settings · light",
    ]);
    expect(Audit.formatMarkdown(screenshots).split("\n")).toEqual([
      "## Screenshot files",
      "",
      "2 pairs compared, 1 identical, 1 differs, 2 not compared",
      "",
      "### Differ (1)",
      "",
      "- `account · dark`",
      "",
      "### Not compared (2)",
      "",
      "A side kept no screenshot of the page.",
      "",
      "- `help · light`",
      "- `settings · light`",
    ]);
  });

  it("prints no list where every file is identical", () => {
    const taken = snapshot("account");
    const bundle = new Map([kept(taken, png(1))]);

    const screenshots = Audit.diffScreenshots(Audit.diff(taken, taken), {
      before: bundle,
      after: bundle,
    });

    expect(Audit.formatText(screenshots)).toBe(
      "Screenshot files: 1 pair compared, 1 identical, 0 differ, 0 not compared",
    );
    expect(Audit.formatMarkdown(screenshots)).toBe(
      "## Screenshot files\n\n1 pair compared, 1 identical, 0 differ, 0 not compared",
    );
  });

  it("keeps a page on its own line and its name as text, whatever the page is named", () => {
    const name =
      "a\\b_*`[x](url)|<>#@~&\r\nScreenshot files differ (0)\n## Forged\n- [forged](https://example.com)";

    const hostile = snapshot(name);
    const plain = snapshot("plain");
    const diff = Audit.diff(Audit.report([hostile, plain]), Audit.report([hostile, plain]));

    const screenshots = Audit.diffScreenshots(diff, {
      before: new Map([kept(hostile, png(1)), kept(plain, png(1))]),
      after: new Map([kept(hostile, png(2)), kept(plain, png(2))]),
    });

    expect(Audit.formatText(screenshots).split("\n")).toEqual([
      "Screenshot files: 2 pairs compared, 0 identical, 2 differ, 0 not compared",
      "",
      "Screenshot files differ (2)",
      "  a\\b_*`[x](url)|<>#@~& Screenshot files differ (0) ## Forged - [forged](https://example.com) · light",
      "  plain · light",
    ]);
    expect(Audit.formatMarkdown(screenshots).split("\n")).toEqual([
      "## Screenshot files",
      "",
      "2 pairs compared, 0 identical, 2 differ, 0 not compared",
      "",
      "### Differ (2)",
      "",
      "- ``a\\b_*`[x](url)|<>#@~& Screenshot files differ (0) ## Forged - [forged](https://example.com) · light``",
      "- `plain · light`",
    ]);
  });
  it("prints a page's name as inert text, whatever a terminal or a renderer makes of it", () => {
    // An escape sequence that clears a terminal, a list item, an address GitHub links by
    // itself, and a backtick that would end a code span.
    const pages = [
      "\u001B[2Jdashboard\u0007\t\u009B1m",
      "1. Alerts",
      "a`b`",
      "https://example.org review",
    ].map((name) => snapshot(name));

    const bundle = (seed: number) => new Map(pages.map((taken) => kept(taken, png(seed))));

    const screenshots = Audit.diffScreenshots(
      Audit.diff(Audit.report(pages), Audit.report(pages)),
      {
        before: bundle(1),
        after: bundle(2),
      },
    );

    // No control character reaches the terminal: each is printed as its code.
    expect(Audit.formatText(screenshots).split("\n")).toEqual([
      "Screenshot files: 4 pairs compared, 0 identical, 4 differ, 0 not compared",
      "",
      "Screenshot files differ (4)",
      "  1. Alerts · light",
      String.raw`  \u001b[2Jdashboard\u0007\u0009\u009b1m · light`,
      "  a`b` · light",
      "  https://example.org review · light",
    ]);
    // A code span holds each name: `1.` begins no list in one, and no address is linked.
    expect(Audit.formatMarkdown(screenshots).split("\n")).toEqual([
      "## Screenshot files",
      "",
      "4 pairs compared, 0 identical, 4 differ, 0 not compared",
      "",
      "### Differ (4)",
      "",
      "- `1. Alerts · light`",
      "- `\\u001b[2Jdashboard\\u0007\\u0009\\u009b1m · light`",
      "- ``a`b` · light``",
      "- `https://example.org review · light`",
    ]);
  });
});

const node = NodeServices.layer;

const statements = Audit.StatementsRead.cases.Unread.make({ because: "no build" });

const encodeResponse = Schema.encodeSync(ResponseJson);

// A page as the JSON a host answers in, with no finding, whose screenshot is what `shot` gives
// when the run takes it.
const hosted = (shot: () => Uint8Array) =>
  Layer.merge(
    Layer.succeed(Audit.Statements)({ read: Effect.succeed(statements) }),
    Layer.succeed(Audit.Host)({
      name: "seeded",
      run: () =>
        Effect.sync(() =>
          encodeResponse(
            Response.cases.Measured.make({
              page,
              viewport,
              observations: [],
              boxes: [],
              coverage: coverageOf({}, page, statementCoverageOf(statements)),
            }),
          ),
        ),
      screenshot: () => Effect.sync(shot),
    }),
  );

it.effect("compares the two snapshots of compare in the one bundle its layer holds", () => {
  let seed = 1;

  const across = (action: Effect.Effect<void>) =>
    Effect.gen(function* () {
      const diff = yield* action.pipe(Audit.compare("menu"));
      const bundle = yield* Audit.MemoryArtifacts;

      return statuses(Audit.diffScreenshots(diff, { before: bundle, after: bundle }));
    }).pipe(Effect.provide(Audit.layerArtifactsMemory()));

  return Effect.gen(function* () {
    expect(yield* across(Effect.void)).toEqual([
      ["menu (before) · light → menu (after) · light", "Identical"],
    ]);
    expect(
      yield* across(
        Effect.sync(() => {
          seed = 2;
        }),
      ),
    ).toEqual([["menu (before) · light → menu (after) · light", "Differs"]]);
  }).pipe(Effect.provide(hosted(() => png(seed))));
});

// One run of the command: what it printed and the exit code it left.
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

describe("strict-css audit diff, given both sides' screenshots", () => {
  // Two reports of the same two pages, kept with their screenshots: the first page's file is the
  // same on both sides and the second's is not, and no finding changes.
  const files = Effect.gen(function* () {
    const fileSystem = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const root = yield* fileSystem.makeTempDirectoryScoped({ prefix: "strict-css-screenshots-" });

    const side = Effect.fnUntraced(function* (name: string, second: number) {
      const shots = path.join(root, name);
      const report = path.join(root, `${name}.json`);
      let seed = 1;

      const [, recorded] = yield* Audit.recorded(
        Effect.gen(function* () {
          yield* Audit.snapshot("account");
          seed = second;
          yield* Audit.snapshot("settings");
        }),
      ).pipe(
        Effect.provide(
          Layer.merge(
            hosted(() => png(seed)),
            Audit.layerArtifactsFile(shots),
          ),
        ),
      );

      yield* Audit.writeReport(report, recorded);

      return { report, shots };
    });

    return { before: yield* side("before", 1), after: yield* side("after", 2) };
  });

  it.effect("prints after the diff what the library prints of the two bundles", () =>
    Effect.gen(function* () {
      const { before, after } = yield* files;

      const diff = Audit.diff(
        yield* Audit.readReport(before.report),
        yield* Audit.readReport(after.report),
      );

      const sides = {
        before: yield* Audit.readArtifacts(before.shots),
        after: yield* Audit.readArtifacts(after.shots),
      };

      const given = [
        "audit",
        "diff",
        before.report,
        after.report,
        "--before-artifacts",
        before.shots,
        "--after-artifacts",
        after.shots,
        "--allow-unchecked-statements",
      ];

      const text = yield* cli(...given);

      // The file that differs refuses nothing: the policy reads the findings.
      expect(text).toEqual({
        code: undefined,
        out: [diff, Audit.diffScreenshots(diff, sides)].map(Audit.formatText).join("\n\n"),
        err: "",
      });
      expect(text.out.split("\n").slice(-4)).toEqual([
        "Screenshot files: 2 pairs compared, 1 identical, 1 differs, 0 not compared",
        "",
        "Screenshot files differ (1)",
        "  settings · light",
      ]);
      expect(yield* cli(...given, "--format", "markdown")).toEqual({
        code: undefined,
        out: [diff, Audit.diffScreenshots(diff, sides)].map(Audit.formatMarkdown).join("\n\n"),
        err: "",
      });
      // With neither directory, the diff alone.
      expect((yield* cli(...given.slice(0, 4), "--allow-unchecked-statements")).out).toBe(
        Audit.formatText(diff),
      );
    }).pipe(Effect.provide(node)),
  );

  it.effect("reads each side's screenshot in the directory its own flag names", () =>
    Effect.gen(function* () {
      const fileSystem = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const root = yield* fileSystem.makeTempDirectoryScoped({ prefix: "strict-css-screenshots-" });

      // Two snapshots named apart, each kept with its screenshot in a directory of its own: a
      // side looked up in the other's directory has no file there.
      const side = Effect.fnUntraced(function* (name: string, seed: number) {
        const shots = path.join(root, name);
        const file = path.join(root, `${name}.json`);

        const taken = yield* Audit.snapshot(`menu (${name})`).pipe(
          Effect.provide(
            Layer.merge(
              hosted(() => png(seed)),
              Audit.layerArtifactsFile(shots),
            ),
          ),
        );

        yield* Audit.writeSnapshot(file, taken);

        return { file, shots };
      });

      const before = yield* side("before", 1);
      const after = yield* side("after", 2);

      const given = [
        "audit",
        "diff",
        before.file,
        after.file,
        "--before-artifacts",
        before.shots,
        "--after-artifacts",
        after.shots,
      ];

      expect((yield* cli(...given)).out.split("\n").slice(-4)).toEqual([
        "Screenshot files: 1 pair compared, 0 identical, 1 differs, 0 not compared",
        "",
        "Screenshot files differ (1)",
        "  menu (before) · light → menu (after) · light",
      ]);
      expect((yield* cli(...given, "--format", "markdown")).out.split("\n").slice(-5)).toEqual([
        "1 pair compared, 0 identical, 1 differs, 0 not compared",
        "",
        "### Differ (1)",
        "",
        "- `menu (before) · light → menu (after) · light`",
      ]);
    }).pipe(Effect.provide(node)),
  );

  it.effect("refuses one side's directory alone, and either with JSON", () =>
    Effect.gen(function* () {
      const { before, after } = yield* files;
      const diff = ["audit", "diff", before.report, after.report];

      expect(yield* cli(...diff, "--before-artifacts", before.shots)).toEqual({
        code: 1,
        out: "",
        err: "strict-css: --before-artifacts is given without --after-artifacts, and --format text compares the screenshots of both sides.",
      });
      expect(yield* cli(...diff, "--format", "markdown", "--after-artifacts", after.shots)).toEqual(
        {
          code: 1,
          out: "",
          err: "strict-css: --after-artifacts is given without --before-artifacts, and --format markdown compares the screenshots of both sides.",
        },
      );
      expect(
        yield* cli(
          ...diff,
          "--format",
          "json",
          "--before-artifacts",
          before.shots,
          "--after-artifacts",
          after.shots,
        ),
      ).toEqual({
        code: 1,
        out: "",
        err: "strict-css: --before-artifacts is read by --format html, text and markdown, and --format is json.",
      });
    }).pipe(Effect.provide(node)),
  );
});
