// A run kept and compared, on pages a browser lays out: what a snapshot holds of a real run, and
// what a diff says of a page whose DOM changed between two.
import { layer } from "@effect/vitest";
import { Effect, Schema } from "effect";
import { expect } from "vitest";
import { commands, server } from "vitest/browser";

import * as Audit from "../../../../src/Audit.ts";
import { fileNameOf } from "../../../../src/internal/audit/snapshots.ts";
import { audited, element, isCoarse, render } from "../fixture.ts";

// The seeded pages read no statements of a build, on either side of a diff.
const unread = { allowUncheckedStatements: true } as const;

const faint = (id: string, color = "#c8c8c8") =>
  `<button role="checkbox" aria-checked="false" id="${id}" aria-label="${id}" style="border: 2px solid ${color}; background: #fff"></button>`;

const edges = { rules: ["Edge"] } as const satisfies Audit.Options;

// A button a row of the 9 points reaches and no other: one px short of the size asked, across.
const size = isCoarse ? 44 : 24;

const sized = (selector: string, width: number) =>
  `<style>${selector} { width: ${width}px; height: 16px; min-width: 0; min-height: 0; margin: 24px; padding: 0; border: 0; display: block; }</style>`;

const targets = { rules: ["Target"] } as const satisfies Audit.Options;

const changed = (diff: Audit.PageDiff) => diff.findings.filter(Audit.FindingDiff.guards.Changed);

const tags = (failed: Audit.AuditDiffFailed) => failed.reasons.map(({ _tag }) => _tag);

layer(audited, { buildPerTest: true })("snapshots and diffs", (it) => {
  it.effect("keeps a run as a snapshot: its findings by element, its coverage and its place", () =>
    Effect.gen(function* () {
      render(`<div class="own-colors">${faint("terms")}</div>`);

      const taken = yield* Audit.snapshot("terms", edges);

      expect([taken.name, taken.host, taken.page.width]).toEqual(["terms", "vitest", innerWidth]);
      expect(taken.findings).toEqual(yield* Audit.run(edges));
      expect(taken.observations.map(({ subject }) => subject)).toEqual([
        Audit.Subject.cases.Id.make({ id: "terms" }),
      ]);
      expect(
        taken.coverage.flatMap((entry) =>
          Audit.RuleCoverage.guards.Checked(entry) ? [entry.rule] : [],
        ),
      ).toEqual(["Edge"]);
      expect(taken.unchecked).toBe("the seeded pages draw with no style module of a build");

      const json = yield* Schema.encodeEffect(Audit.SnapshotJson)(taken);

      expect(yield* Schema.decodeEffect(Audit.SnapshotJson)(json)).toEqual(taken);

      const failed = yield* Effect.flip(Audit.checkSnapshot(taken));

      expect([failed.findings, failed.page]).toEqual([taken.findings, taken.page]);
    }),
  );

  it.effect("compares a control across a change of its edge, by what was measured", () =>
    Effect.gen(function* () {
      render(`<div class="own-colors">${faint("terms")}${faint("news", "#000")}</div>`);

      const diff = yield* Effect.sync(() => {
        element("#terms").style.borderColor = "#e0e0e0";
        element("#news").style.borderColor = "#c8c8c8";
      }).pipe(Audit.compare("terms", edges));

      expect(diff.summary).toMatchObject({ changed: 1, added: 1, removed: 0, unchanged: 0 });

      const [change] = changed(diff);

      expect(change?.deltas.map(({ field }) => field)).toEqual(["reason.contrast", "reason.edge"]);
      expect(change?.trend).toBe("worsened");
      expect([change?.before.subject, change?.after.subject]).toEqual([
        Audit.Subject.cases.Id.make({ id: "terms" }),
        Audit.Subject.cases.Id.make({ id: "terms" }),
      ]);
      expect(Audit.formatText(diff)).toMatch(
        /^ {4}contrast: 1\.\d\d:1 → 1\.\d\d:1 \(required 3:1\)$/m,
      );

      const failed = yield* Effect.flip(Audit.checkDiff(diff, unread));

      expect(tags(failed)).toEqual(["Worsened", "Added"]);
      expect(failed.message).toContain("a finding was added: #news Edge.LowContrast");
    }),
  );

  it.effect("keeps the original selector when focus mounts an earlier sibling", () =>
    Effect.gen(function* () {
      render(`<style>[role=grid]:focus-visible { outline: none }</style>
        <section id="calendar"><div role="grid" tabindex="0" aria-activedescendant="day">
          <div role="row"><div role="gridcell" id="day">2</div></div>
        </div></section>`);
      const grid = element("#calendar > div");
      const popup = document.createElement("aside");
      grid.addEventListener("focus", () => grid.before(popup));
      grid.addEventListener("blur", () => popup.remove());
      const taken = yield* Audit.snapshot("calendar", { rules: ["Focus"] });
      expect(taken.observations).toMatchObject([
        {
          subject: { selector: "#calendar > div:nth-child(1)" },
          finding: { reason: Audit.FocusReason.cases.Unchanged.make({}) },
        },
      ]);
    }),
  );

  it.effect("proves a target worse or better where the points it takes alone changed", () =>
    Effect.gen(function* () {
      render(`${sized("#add", size - 1)}<button id="add">+</button>`);

      const shrink = Effect.sync(() => {
        element("#add").style.width = "16px";
      });

      const worse = yield* Audit.compare(shrink, "add", targets);
      const [change] = changed(worse);

      expect(change?.trend).toBe("worsened");
      expect(change?.deltas).toEqual([{ field: "reached", before: 3, after: 1 }]);
      expect(tags(yield* Effect.flip(Audit.checkDiff(worse, unread)))).toEqual(["Worsened"]);

      // The same two runs the other way round are an improvement, which nothing refuses.
      const better = Audit.diff(worse.after, worse.before);

      expect(better.summary).toMatchObject({ improved: 1, worsened: 0 });
      yield* Audit.checkDiff(better, unread);
    }),
  );

  it.effect("tells apart two elements a person would name alike, and pairs each with itself", () =>
    Effect.gen(function* () {
      render(
        `${sized(".save", 16)}<section><button class="save">Save</button></section><section><button class="save">Save</button></section>`,
      );

      const [first, second] = document.querySelectorAll<HTMLElement>(".save");

      const diff = yield* Effect.sync(() => {
        second?.style.setProperty("width", `${size}px`);
        second?.style.setProperty("height", `${size}px`);
      }).pipe(Audit.compare("forms", targets));

      // One label, two subjects: the first is unchanged and the second gone, with no guess.
      expect(new Set(diff.before.findings.map(({ at }) => at))).toEqual(new Set(['button "Save"']));
      expect(diff.summary).toMatchObject({ unchanged: 1, removed: 1, ambiguous: 0, added: 0 });

      const selectors = diff.findings.flatMap((change) =>
        Audit.FindingDiff.match(change, {
          Unchanged: ({ after }) => [after.subject],
          Removed: ({ before }) => [before.subject],
          Added: () => [],
          Changed: () => [],
          Ambiguous: () => [],
        }).flatMap((subject) => (Audit.Subject.guards.Selector(subject) ? [subject.selector] : [])),
      );

      expect(selectors.map((selector) => document.querySelector(selector))).toEqual([
        first,
        second,
      ]);
      yield* Audit.checkDiff(diff, unread);
    }),
  );

  it.effect("records the states of a page as one report, with what every state shares", () =>
    Effect.gen(function* () {
      render(
        `<div class="own-colors">${faint("terms")}<div id="menu" hidden>${faint("item")}</div></div>`,
      );

      const [, report] = yield* Audit.recorded(
        Effect.gen(function* () {
          yield* Audit.snapshot("menu closed", edges);
          element("#menu").hidden = false;
          yield* Audit.snapshot("menu open", edges);
          yield* Effect.exit(Audit.check(edges));
        }),
      );

      const [open] = report.snapshots.filter(({ name }) => name === "menu open");

      expect(report.summary).toMatchObject({ pages: 3, findings: 5, passed: 0 });
      expect(report.summary.shared.map(({ subject, count }) => [subject, count])).toEqual([
        [Audit.Subject.cases.Id.make({ id: "terms" }), 3],
        [Audit.Subject.cases.Id.make({ id: "item" }), 2],
      ]);
      // The check has no name of its own: it is known by where the page was.
      expect(new Set(report.snapshots.map(({ name }) => name))).toEqual(
        new Set(["menu closed", "menu open", open?.page.where]),
      );
      expect(Audit.formatMarkdown(report)).toContain("| `#terms` | Edge | 3 | 3 |");
    }),
  );

  it.effect("holds a page to the snapshot kept of it", () =>
    Effect.gen(function* () {
      render(`<div class="own-colors">${faint("terms")}${faint("news")}</div>`);

      // Every rule the variation runs, so what is kept is what a whole run gives.
      const { after: kept } = yield* Audit.checkAgainst("terms").pipe(
        Effect.provide(Audit.layerSnapshotsMemory([], { update: true })),
      );

      const held = Audit.layerSnapshotsMemory([kept]);

      expect(kept.findings.length).toBeGreaterThanOrEqual(2);
      expect(
        (yield* Audit.checkAgainst("terms", { policy: unread }).pipe(Effect.provide(held))).summary,
      ).toMatchObject({ unchanged: kept.findings.length, added: 0, removed: 0, changed: 0 });

      element("#news").style.borderColor = "#000";

      const stale = yield* Effect.flip(
        Audit.checkAgainst("terms", { policy: unread }).pipe(Effect.provide(held)),
      );

      expect(stale).toBeInstanceOf(Audit.AuditDiffFailed);
      expect(stale.message).toContain("so it is stale: #news Edge.LowContrast");
      yield* Audit.checkAgainst("terms", { policy: { ...unread, allow: ["Removed"] } }).pipe(
        Effect.provide(held),
      );
    }),
  );

  it.effect("keeps a page's snapshot as a file through Vitest's commands", () =>
    Effect.gen(function* () {
      render(`<div class="own-colors">${faint("terms")}</div>`);

      // The engines run at once and three share a variation: the name tells their files apart.
      const name = `kept in ${server.browser}`;
      const directory = "node_modules/.strict-css-audit";
      const file = `${directory}/${fileNameOf((yield* Audit.snapshot(name, edges)).key)}`;
      const remove = Effect.ignore(Effect.tryPromise(() => commands.removeFile(file)));

      const against = (options?: Audit.SnapshotsOptions) =>
        Audit.checkAgainst(name, { ...edges, policy: unread }).pipe(
          Effect.provide(Audit.layerSnapshotsVitest(commands, directory, options)),
        );

      // What a run that stopped early left, and what this one leaves.
      yield* remove;
      yield* Effect.addFinalizer(() => remove);

      // Node's ENOENT comes through Vitest's server as no snapshot kept.
      const missing = yield* Effect.flip(against());

      expect(
        missing instanceof Audit.AuditReportError &&
          Audit.AuditReportErrorReason.guards.Missing(missing.reason) &&
          missing.reason.path,
      ).toBe(file);

      const { after } = yield* against({ update: true });

      expect(yield* Effect.promise(() => commands.readFile(file))).toBe(
        `${yield* Schema.encodeEffect(Audit.SnapshotJson)(after)}\n`,
      );
      expect((yield* against()).summary).toMatchObject({ unchanged: 1, added: 0, removed: 0 });

      element("#terms").style.borderColor = "#e0e0e0";

      const worse = yield* Effect.flip(against());

      expect(worse).toBeInstanceOf(Audit.AuditDiffFailed);
      expect(worse.message).toContain("a finding worsened: #terms Edge.LowContrast");
    }),
  );
});
