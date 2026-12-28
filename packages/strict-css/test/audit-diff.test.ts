import type { Observation, AuditedPage } from "../src/internal/audit/protocol.ts";

// @vitest-environment happy-dom
import { expect, it } from "@effect/vitest";
import { Effect, Schema } from "effect";

import {
  FindingDiff,
  diffSnapshots,
  diffReports,
  evaluatePageDiff,
  evaluateReportDiff,
  PageDiffJson,
  ReportDiffJson,
} from "../src/internal/audit/diff.ts";
import * as F from "../src/internal/audit/finding.ts";
import { Dom, selectorOf, subjectOf } from "../src/internal/audit/page/dom.ts";
import { motion } from "../src/internal/audit/page/rules/motion.ts";
import {
  coverageOf,
  StatementCoverage,
  Subject,
  RuleCoverage,
} from "../src/internal/audit/protocol.ts";
import {
  Snapshot,
  SnapshotJson,
  resolveOptions,
  ReportJson,
  reportOf,
  validateReport,
  validateSnapshot,
} from "../src/internal/audit/snapshot.ts";
import { variationOf } from "../src/internal/audit/variation.ts";

it("distinguishes duplicate IDs on both the subject and its ancestors", () => {
  const container = document.createElement("div");
  container.id = "a:b";
  document.body.append(container);

  const buttons = Array.from({ length: 2 }, () => {
    const parent = document.createElement("div");
    parent.id = "dup";
    const button = document.createElement("button");
    button.id = "save";
    parent.append(button);
    container.append(parent);

    return button;
  });

  for (const button of buttons) {
    const selector = selectorOf(button);
    expect([...document.querySelectorAll(selector)]).toEqual([button]);
    expect(subjectOf(button)).toEqual(Subject.cases.Selector.make({ selector }));
  }

  expect(subjectOf(container)).toEqual(Subject.cases.Id.make({ id: "a:b" }));
  container.remove();
});

it("records exclusions before applicability and reports unread rules", () => {
  expect(
    coverageOf(
      { level: "AA", rules: ["Motion", "State", "Statement"] },
      { reducedMotion: true, forcedColors: false },
      StatementCoverage.cases.Unread.make({ because: "no build" }),
    ),
  ).toEqual([
    RuleCoverage.cases.Excluded.make({ rule: "Edge" }),
    RuleCoverage.cases.Excluded.make({ rule: "Focus" }),
    RuleCoverage.cases.Excluded.make({ rule: "Target" }),
    RuleCoverage.cases.Excluded.make({ rule: "Reflow" }),
    RuleCoverage.cases.Excluded.make({ rule: "Clipped" }),
    RuleCoverage.cases.Inapplicable.make({ rule: "Motion", reason: "notStrict" }),
    RuleCoverage.cases.Inapplicable.make({ rule: "State", reason: "noForcedColors" }),
    RuleCoverage.cases.Excluded.make({ rule: "Inline" }),
    RuleCoverage.cases.Unchecked.make({ rule: "Statement", because: "no build" }),
    RuleCoverage.cases.Excluded.make({ rule: "Nesting" }),
    RuleCoverage.cases.Excluded.make({ rule: "Flashes" }),
  ]);
});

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

const base = { at: "button", message: "Save", pseudo: null, wcag: ["1.4.11"] };

const observed = (finding: F.Finding, id = "save"): Observation => ({
  subject: F.Finding.guards.Flashes(finding)
    ? Subject.cases.Page.make({})
    : Subject.cases.Id.make({ id }),
  finding,
});

const edge = (
  contrast: number,
  id = "save",
  color = "#111111",
  by: typeof F.EdgeBy.Type = "border",
) =>
  observed(
    new F.Edge({
      ...base,
      part: "control",
      reason: F.EdgeReason.cases.LowContrast.make({
        contrast,
        required: 3,
        edge: color,
        surface: "#222222",
        by,
      }),
    }),
    id,
  );

const snapshot = (
  observations: ReadonlyArray<Observation> = [],
  fields: Partial<
    Pick<Snapshot, "name" | "page" | "host" | "options" | "statements" | "coverage">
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

  return new Snapshot({
    version: 1,
    observations,
    coverage: coverageOf(values.options, values.page, values.statements),
    ...values,
  });
};

it("canonicalizes collections but keeps CSS spelling, including commas and whitespace", () => {
  const selector = ':is(#one, #two) [title="a  b"]';

  const options = resolveOptions({
    root: selector,
    rules: ["State", "Edge", "State"],
    settling: ["z", "a", "a"],
    states: ["z", "a"],
    inline: { sometimes: { [selector]: ["top", "height", "top"] } },
    checkedByEye: { [selector]: ["text", "edge"] },
  });

  expect(options).toEqual({
    root: selector,
    level: "strict",
    rules: ["Edge", "State"],
    exclude: null,
    disabled: null,
    hairline: null,
    settling: ["a", "z"],
    states: ["a", "z"],
    inline: { sometimes: { [selector]: ["height", "top"] } },
    checkedByEye: { [selector]: ["edge", "text"] },
  });
  expect(resolveOptions({})).toMatchObject({
    root: "body",
    level: "strict",
    rules: F.RuleName.literals,
  });
});

it("round-trips observations as class instances without persisting derived counts", () => {
  const before = snapshot([edge(2), edge(1.7)]);
  const json = Schema.encodeSync(SnapshotJson)(before);
  expect(json).not.toContain('"summary"');
  const decode = Schema.decodeUnknownSync(SnapshotJson, { onExcessProperty: "error" });
  const restored = decode(json);
  expect(restored.findings[0]).toBeInstanceOf(F.Edge);
  expect(restored.summary).toMatchObject({
    findings: 2,
    byRule: { Edge: 2 },
    byReason: { "Edge.LowContrast": 2 },
    byWcag: { "1.4.11": 2 },
    bySubject: { "#save": 2 },
  });
  expect(() => decode(json.replace('"contrast": 2', '"extra": 7, "contrast": 2'))).toThrow();
  const report = reportOf([snapshot([], { name: "other" }), before]);
  const encoded = Schema.encodeSync(ReportJson)(report);
  const decodeReport = Schema.decodeUnknownSync(ReportJson, { onExcessProperty: "error" });
  expect(() =>
    decodeReport(encoded.replace('"version": 1', '"extra": true, "version": 1')),
  ).toThrow();
  expect(decodeReport(encoded).snapshots[0]?.findings[1]).toBeInstanceOf(F.Edge);
  expect(report.summary).toMatchObject({
    pages: 2,
    passed: 1,
    findings: 2,
    byPage: { account: 2, other: 0 },
  });
  expect(Schema.encodeSync(ReportJson)(reportOf([...report.snapshots].reverse()))).toBe(encoded);
});

it.effect(
  "rejects incomplete or fictitious coverage, excluded observations and duplicate logical keys",
  () =>
    Effect.gen(function* () {
      const valid = snapshot([edge(2)]);
      expect(yield* validateSnapshot(valid)).toEqual(valid);

      for (const invalid of [
        snapshot([], { coverage: valid.coverage.slice(1) }),
        snapshot([], {
          coverage: [
            ...valid.coverage.slice(1),
            RuleCoverage.cases.Checked.make({ rule: "Focus" }),
          ],
        }),
        snapshot([], {
          coverage: F.RuleName.literals.map((rule) => RuleCoverage.cases.Checked.make({ rule })),
        }),
        snapshot([edge(2)], { options: resolveOptions({ rules: ["Focus"] }) }),
      ])
        expect((yield* Effect.flip(validateSnapshot(invalid))).reason._tag).toBe(
          "InvalidInvariant",
        );
      const duplicate = snapshot([], { page: { ...page, where: "/elsewhere" } });
      expect((yield* Effect.flip(validateReport(reportOf([valid, duplicate])))).reason._tag).toBe(
        "InvalidInvariant",
      );
      expect(variationOf(page)).toBe("light");
      expect(variationOf({ ...page, width: 320, height: 640, pointer: "coarse" })).toBe("touch");
      expect(variationOf({ ...page, pointer: "none" })).toBeUndefined();
    }),
);

const focus = (reason: F.Focus["reason"]) => observed(new F.Focus({ ...base, reason }));

const measurement = { contrast: 2, required: 3 };

const sampled = { ...measurement, over: "panel", backdrop: "#333333" };

const flash = {
  area: 21000,
  changes: 11,
  elements: ["img"],
  field: { x: 1, y: 2, width: 341, height: 256 },
};

const variants: ReadonlyArray<F.Finding> = [
  ...(
    [
      F.EdgeReason.cases.LowContrast.make({
        ...measurement,
        edge: "#111111",
        surface: "#222222",
        by: "fill",
      }),
      F.EdgeReason.cases.FaintFill.make({
        edgeContrast: 2,
        fillContrast: 1,
        required: 1.05,
        fill: "#111111",
        surface: "#222222",
      }),
      F.EdgeReason.cases.Sampled.make({ ...sampled, edge: "#111111" }),
      F.EdgeReason.cases.NoMark.make({}),
    ] as const
  ).map((reason) => new F.Edge({ ...base, part: "control", reason })),
  ...(
    [
      F.FocusReason.cases.Thin.make({ width: 1, required: 2 }),
      F.FocusReason.cases.Covered.make({ reached: 0, points: 9 }),
      F.FocusReason.cases.Unreachable.make({ overflowX: 40, overflowY: 200 }),
      F.FocusReason.cases.Unchanged.make({}),
      F.FocusReason.cases.LowContrast.make({
        ...measurement,
        by: "outline",
        surface: "#222222",
        ring: "#111111",
      }),
      F.FocusReason.cases.SmallChange.make({ ...measurement, area: 1, changed: 5 }),
      F.FocusReason.cases.Unseen.make({ by: "opacity", opacity: 0, factor: 1 }),
      F.FocusReason.cases.ClippedAway.make({ by: "container" }),
    ] as const
  ).map((reason) => new F.Focus({ ...base, reason })),
  ...(
    [
      F.TargetReason.cases.Undersized.make({}),
      F.TargetReason.cases.Crowded.make({ crowder: "other" }),
      F.TargetReason.cases.Covered.make({ by: "header" }),
    ] as const
  ).map((reason) => new F.Target({ ...base, required: 24, pointer: "fine", reached: 2, reason })),
  ...(
    [
      F.ReflowReason.cases.Scrolls.make({}),
      F.ReflowReason.cases.FixedPastEdge.make({ fixed: "ad" }),
    ] as const
  ).map((reason) => new F.Reflow({ ...base, side: "right", viewport: 320, reach: 20, reason })),
  ...(
    [
      F.ClippedReason.cases.Cut.make({ by: "container" }),
      F.ClippedReason.cases.CutWhenSpaced.make({ by: "parent" }),
      F.ClippedReason.cases.Ellipsis.make({}),
    ] as const
  ).map((reason) => new F.Clipped({ ...base, reason })),
  ...(
    [
      F.MotionReason.cases.Scripted.make({}),
      F.MotionReason.cases.Recorded.make({}),
      F.MotionReason.cases.DetailsContent.make({}),
    ] as const
  ).map(
    (reason) =>
      new F.Motion({ ...base, property: "width", duration: 20, from: null, to: null, reason }),
  ),
  new F.State({
    ...base,
    state: "selected",
    twin: "peer",
    reason: F.StateReason.cases.PaintsAlike.make({}),
  }),
  new F.Inline({
    ...base,
    rule: ".button",
    declared: "margin",
    properties: ["margin-left", "margin-right"],
    reason: F.InlineReason.cases.Shadowed.make({}),
  }),
  ...(
    [
      F.UnmeasuredReason.cases.Unseen.make({}),
      F.UnmeasuredReason.cases.OverImage.make({ changes: 9 }),
      F.UnmeasuredReason.cases.Filtered.make({ changes: 12 }),
    ] as const
  ).map(
    (reason) =>
      new F.Unmeasured({
        ...base,
        backdrop: "hero",
        what: F.UnmeasuredReason.guards.Unseen(reason) ? "edge" : "flashes",
        reason,
      }),
  ),
  ...(
    [
      F.StatementReason.cases.TextFound.make({ text: "hello", color: "#222222" }),
      F.StatementReason.cases.NotDisabled.make({}),
      F.StatementReason.cases.NotLayered.make({ position: "static" }),
      F.StatementReason.cases.DrawnSmaller.make({
        drawn: 15,
        fontSize: 15,
        scale: 1,
        required: 24,
      }),
      F.StatementReason.cases.KeptLow.make({ ...measurement, ink: "#222222", fill: "#333333" }),
      F.StatementReason.cases.Unidentified.make({ classes: ["button"] }),
    ] as const
  ).map(
    (reason) =>
      new F.Statement({
        ...base,
        reason,
        statement: F.StatementReason.guards.Unidentified(reason) ? null : "Surface.decor",
        drawings: ["button"],
      }),
  ),
  new F.Nesting({
    ...base,
    reason: F.NestingReason.cases.Unread.make({
      surface: null,
      fill: "#222222",
      readOver: ["ground"],
    }),
    drawings: ["panel"],
  }),
  new F.Nesting({
    ...base,
    reason: F.NestingReason.cases.Sampled.make({ ...sampled, ink: "#222222" }),
    drawings: ["panel"],
  }),
  ...(["General", "Red"] as const).map(
    (_tag) => new F.Flashes({ ...base, reason: { ...flash, _tag } }),
  ),
];

it("compares every rule and reason at stored precision, independently of labels", () => {
  for (const finding of variants) {
    const original = snapshot([observed(finding)]);

    const renamed = Schema.decodeSync(F.Finding)({
      ...Schema.encodeSync(F.Finding)(finding),
      message: "rewritten",
      at: "renamed",
    });

    const changed = Schema.decodeSync(F.Finding)({
      ...Schema.encodeSync(F.Finding)(finding),
      wcag: ["2.2.1"],
    });

    expect(diffSnapshots(original, snapshot([observed(renamed)])).summary.unchanged).toBe(1);
    expect(diffSnapshots(original, snapshot([observed(changed)])).findings).toMatchObject([
      {
        trend: "differs",
        deltas: [{ field: "wcag", before: ["1.4.11"], after: ["2.2.1"] }],
      },
    ]);
  }

  expect(diffSnapshots(snapshot([edge(2)]), snapshot([edge(2.0001)])).findings).toMatchObject([
    { trend: "improved", deltas: [{ field: "reason.contrast", before: 2, after: 2.0001 }] },
  ]);
});

it("tracks contrast despite color changes but keeps the drawing method structural", () => {
  const before = snapshot([edge(1.7, "save", "#c8c8c8")]);
  const after = snapshot([edge(1.3, "save", "#e0e0e0")]);
  expect(diffSnapshots(before, after).summary.worsened).toBe(1);
  expect(diffSnapshots(after, before).summary.improved).toBe(1);
  expect(diffSnapshots(before, snapshot([edge(1.7)])).summary.differs).toBe(1);
  expect(
    diffSnapshots(before, snapshot([edge(2, "save", "#888888", "fill")])).summary.differs,
  ).toBe(1);
});

it("requires agreement between the edge and fill measures that moved", () => {
  const faint = (edgeContrast: number, fillContrast: number, fill = "#eeeeee") =>
    snapshot([
      observed(
        new F.Edge({
          ...base,
          part: "control",
          reason: F.EdgeReason.cases.FaintFill.make({
            edgeContrast,
            fillContrast,
            fill,
            surface: "#ffffff",
            required: 1.05,
          }),
        }),
      ),
    ]);

  const before = faint(2, 1.02);
  const better = faint(2.2, 1.04, "#dddddd");
  expect(diffSnapshots(before, better).summary.improved).toBe(1);
  expect(diffSnapshots(better, before).summary.worsened).toBe(1);
  expect(diffSnapshots(before, faint(2.2, 1.01)).summary.differs).toBe(1);
  expect(diffSnapshots(before, faint(2.2, 1.02)).summary.improved).toBe(1);
});

it.each([
  ["Edge.Sampled", { contrast: 2.5, edge: "#444444", backdrop: "#ffffff" }],
  ["Focus.LowContrast", { contrast: 2.5, ring: "#444444", surface: "#ffffff" }],
  ["Focus.SmallChange", { area: 2, changed: 6, contrast: 1.8 }],
  ["Focus.Thin", { width: 1.5 }],
  ["Focus.Covered", { reached: 1 }],
  ["Focus.Unreachable", { overflowX: 20 }],
  ["Focus.Unreachable", { overflowX: 20, overflowY: 120 }],
  ["Statement.DrawnSmaller", { drawn: 18, fontSize: 20, scale: 0.9 }],
  ["Statement.KeptLow", { contrast: 2.5, ink: "#444444", fill: "#ffffff" }],
  ["Nesting.Sampled", { contrast: 2.5, ink: "#444444", backdrop: "#ffffff" }],
] as const)("tracks the measured improvement and regression for %s as %j", (key, fields) => {
  const finding = variants.find((item) => `${item._tag}.${item.reason._tag}` === key);

  if (finding === undefined) throw new Error(`Missing ${key} fixture`);

  const encoded = Schema.encodeSync(F.Finding)(finding);

  const updated = Schema.decodeUnknownSync(F.Finding)({
    ...encoded,
    reason: { ...encoded.reason, ...fields },
  });

  const before = snapshot([observed(finding)]);
  const after = snapshot([observed(updated)]);
  expect(diffSnapshots(before, after).summary.improved).toBe(1);
  expect(diffSnapshots(after, before).summary.worsened).toBe(1);
});

it("treats a shorter reflow reach as an improvement", () => {
  const scroll = (reach: number) =>
    snapshot([
      observed(
        new F.Reflow({
          ...base,
          side: "right",
          viewport: 320,
          reach,
          reason: F.ReflowReason.cases.Scrolls.make({}),
        }),
      ),
    ]);

  expect(diffSnapshots(scroll(20), scroll(8)).summary.improved).toBe(1);
  expect(diffSnapshots(scroll(8), scroll(20)).summary.worsened).toBe(1);
});

it("compares every rule even when the after side omits coverage", () => {
  const before = snapshot();
  const after = snapshot([], { coverage: before.coverage.slice(0, -1) });
  const diff = diffSnapshots(before, after);
  expect(diff.coverage).toMatchObject([{ before: { rule: "Flashes" } }]);
  expect(evaluatePageDiff(diff).map((reason) => reason._tag)).toContain("CoverageChanged");
});

it("keeps additions and incomplete measurements independent of ambiguous matching", () => {
  const gap = (backdrop: string) =>
    observed(
      new F.Unmeasured({
        ...base,
        what: "edge",
        backdrop,
        reason: F.UnmeasuredReason.cases.Unseen.make({}),
      }),
    );

  const diff = diffSnapshots(snapshot([gap("old")]), snapshot([gap("new"), gap("other")]));
  expect(evaluatePageDiff(diff, { allow: ["Ambiguous"] }).map((reason) => reason._tag)).toEqual([
    "Added",
    "Unmeasured",
    "Unmeasured",
  ]);
});

it("refuses the finding a kept snapshot surely lost, even among ones it cannot pair", () => {
  const before = snapshot([edge(1), edge(1.5), edge(2)]);
  const diff = diffSnapshots(before, snapshot([edge(1.2), edge(1.7)]));

  const tags = (kept: boolean) =>
    evaluatePageDiff(diff, { allow: ["Ambiguous"] }, kept).map((reason) => reason._tag);

  expect(tags(true)).toEqual(["Removed"]);
  expect(tags(false)).toEqual([]);
});

it("tells apart two heights of one width, so neither is held to the other's baseline", () => {
  const usual = snapshot([edge(2)]);
  const tall = snapshot([edge(2)], { page: { ...page, height: 900 } });

  expect(variationOf(usual.page)).toBe("light");
  expect(variationOf(tall.page)).toBeUndefined();
  expect(tall.key).not.toBe(usual.key);
  expect(evaluatePageDiff(diffSnapshots(usual, tall)).map((reason) => reason._tag)).toEqual([
    "ContextChanged",
  ]);
});

it("checks each finding and unread statements even when page additions are allowed", () => {
  const gap = observed(
    new F.Unmeasured({
      ...base,
      what: "edge",
      backdrop: "image",
      reason: F.UnmeasuredReason.cases.Unseen.make({}),
    }),
  );

  const added = snapshot([gap], {
    statements: StatementCoverage.cases.Unread.make({ because: "no build" }),
  });

  const diff = diffReports(reportOf([]), reportOf([added]));
  expect(
    evaluateReportDiff(diff, { allow: ["PageAdded"] })
      .map((reason) => reason._tag)
      .sort(),
  ).toEqual(["Added", "UncheckedStatements", "Unmeasured"]);
  expect(
    evaluateReportDiff(diff, {
      allow: ["PageAdded", "Added", "Unmeasured"],
      allowUncheckedStatements: true,
    }),
  ).toEqual([]);
});

it("keeps each focus obligation separate when counting recurring findings", () => {
  const thin = focus(F.FocusReason.cases.Thin.make({ width: 1, required: 2 }));
  const covered = focus(F.FocusReason.cases.Covered.make({ reached: 0, points: 9 }));
  const unreachable = focus(F.FocusReason.cases.Unreachable.make({ overflowX: 0, overflowY: 200 }));
  const first = snapshot([thin, thin, covered, unreachable]);
  const other = snapshot([covered, unreachable], { name: "other" });
  expect(reportOf([first, other]).summary.shared).toMatchObject([{ count: 2 }, { count: 2 }]);
  expect(reportOf([first, first]).summary.shared).toEqual([]);
});

it.effect("only accepts integral target hit counts short of the nine sampled points", () =>
  Effect.gen(function* () {
    const sample = (reached: number) =>
      snapshot([
        observed(
          new F.Target({
            ...base,
            reached,
            required: 24,
            pointer: "fine",
            reason: F.TargetReason.cases.Undersized.make({}),
          }),
        ),
      ]);

    for (const reached of [0, 8]) yield* validateSnapshot(sample(reached));

    // Nine reached is a target of full size, which is no finding.
    for (const reached of [-1, 0.5, 9])
      expect((yield* Effect.flip(validateSnapshot(sample(reached)))).reason._tag).toBe(
        "InvalidInvariant",
      );
  }),
);

it("keeps thin, covered and unreachable focus obligations separate from indicator changes", () => {
  const thin = focus(F.FocusReason.cases.Thin.make({ width: 1, required: 2 }));
  const covered = focus(F.FocusReason.cases.Covered.make({ reached: 0, points: 9 }));
  const unreachable = focus(F.FocusReason.cases.Unreachable.make({ overflowX: 0, overflowY: 200 }));
  const indicator = focus(F.FocusReason.cases.Unchanged.make({}));
  const replacement = focus(F.FocusReason.cases.ClippedAway.make({ by: "parent" }));

  const diff = diffSnapshots(
    snapshot([thin, covered, unreachable, indicator]),
    snapshot([replacement, covered]),
  );

  expect(diff.findings).toContainEqual(FindingDiff.cases.Removed.make({ before: thin }));
  expect(diff.findings).toContainEqual(
    FindingDiff.cases.Unchanged.make({ before: covered, after: covered }),
  );
  expect(diff.findings).toContainEqual(FindingDiff.cases.Removed.make({ before: unreachable }));
  expect(diff.findings).toContainEqual(
    expect.objectContaining({
      before: indicator,
      after: replacement,
      trend: "differs",
    }),
  );
});

it("cancels exact duplicates once and conserves both multisets without guessing", () => {
  const before = snapshot([edge(2.4), edge(2.4), edge(2.1), edge(2, "old"), edge(1, "same")]);
  const after = snapshot([edge(2), edge(2.4), edge(1, "new"), edge(1.5, "same")]);
  const diff = diffSnapshots(before, after);
  expect(diff.summary).toMatchObject({
    unchanged: 1,
    added: 1,
    removed: 1,
    changed: 1,
    ambiguousBefore: 2,
    ambiguousAfter: 1,
  });
  const { unchanged, added, removed, changed, ambiguousBefore, ambiguousAfter } = diff.summary;
  expect(unchanged + changed + removed + ambiguousBefore).toBe(before.observations.length);
  expect(unchanged + changed + added + ambiguousAfter).toBe(after.observations.length);
  expect(evaluatePageDiff(diff).map((reason) => reason._tag)).toContain("Ambiguous");
  const duplicate = diffSnapshots(snapshot([edge(2), edge(2)]), snapshot([edge(2)]));
  expect(duplicate.summary).toMatchObject({ unchanged: 1, removed: 1, added: 0 });
});

it("fails net-zero replacements and regressions while allowing proven improvements", () => {
  const replaced = diffSnapshots(snapshot([edge(2)]), snapshot([edge(2, "other")]));
  expect(evaluatePageDiff(replaced).map((reason) => reason._tag)).toEqual(["Added"]);
  expect(evaluatePageDiff(replaced, { allow: ["Added"] })).toEqual([]);
  const worse = diffSnapshots(snapshot([edge(2)]), snapshot([edge(1.5)]));
  expect(evaluatePageDiff(worse).map((reason) => reason._tag)).toEqual(["Worsened"]);
  expect(evaluatePageDiff(diffSnapshots(worse.after, worse.before))).toEqual([]);
  expect(
    Schema.decodeSync(PageDiffJson)(Schema.encodeSync(PageDiffJson)(worse)).summary.worsened,
  ).toBe(1);
});

it("permits only named context axes and shared unread reasons", () => {
  const before = snapshot();
  const after = snapshot([], { page: { ...page, where: "/two", scheme: "dark" } });
  const diff = diffSnapshots(before, after);
  expect(diff.comparable).toBe(false);
  expect(evaluatePageDiff(diff, { allowContextChanges: ["scheme"] })).toMatchObject([
    { change: { axis: "where" } },
  ]);
  expect(evaluatePageDiff(diff, { allowContextChanges: ["where", "scheme"] })).toEqual([]);

  const restricted = diffSnapshots(
    before,
    snapshot([], { options: resolveOptions({ rules: ["Motion"] }) }),
  );

  expect(restricted.comparable).toBe(false);
  expect(evaluatePageDiff(restricted).map((reason) => reason._tag)).toEqual(
    expect.arrayContaining(["OptionChanged", "CoverageChanged"]),
  );

  const unread = snapshot([], {
    statements: StatementCoverage.cases.Unread.make({ because: "standalone" }),
  });

  expect(evaluatePageDiff(diffSnapshots(unread, unread)).map((reason) => reason._tag)).toEqual([
    "UncheckedStatements",
  ]);
  expect(
    evaluatePageDiff(diffSnapshots(unread, unread), { allowUncheckedStatements: true }),
  ).toEqual([]);
  expect(
    evaluatePageDiff(diffSnapshots(before, unread), { allowUncheckedStatements: true }).map(
      (reason) => reason._tag,
    ),
  ).toContain("StatementsChanged");
  expect(
    diffSnapshots(
      before,
      snapshot([], { statements: { ...read, stylesheet: "/strict-01234567.css" } }),
    ).comparable,
  ).toBe(true);
});

it("pairs names within a variation and preserves pages with no observations", () => {
  const a = snapshot([edge(1)]);
  const b = snapshot([edge(2)], { page: { ...page, where: "/two" } });
  const dark = snapshot([], { page: { ...page, scheme: "dark" } });
  const added = snapshot([], { name: "settings" });
  const diff = diffReports(reportOf([dark, a]), reportOf([added, b]));
  expect(diff.pages.map((pair) => pair.before)).toEqual([a]);
  expect(diff.added).toEqual([added]);
  expect(diff.removed).toEqual([dark]);
  expect(
    evaluateReportDiff(diff, { allowContextChanges: ["where"] }).map((reason) => reason._tag),
  ).toEqual(["PageAdded", "PageRemoved"]);
  const decoded = Schema.decodeSync(ReportDiffJson)(Schema.encodeSync(ReportDiffJson)(diff));
  expect(decoded.summary).toMatchObject({
    improved: 1,
    pagesAdded: 1,
    pagesRemoved: 1,
    byRule: { Edge: { changed: 1 } },
  });
  expect(decoded.pages[0]?.after.findings[0]).toBeInstanceOf(F.Edge);
});

it.effect(
  "retains identically labelled motion targets after removal and deduplicates repeat events",
  () =>
    Effect.gen(function* () {
      const first = document.createElement("button");
      const second = document.createElement("button");
      document.body.append(first, second);

      const event = (element: Element) => ({
        subject: subjectOf(element),
        path: [element],
        pseudo: "",
        property: "scale",
        from: "0.5",
        to: "1",
        duration: 100,
      });

      const a = event(first);
      const b = event(second);
      first.remove();
      second.remove();

      const replacement = document.createElement("button");
      document.body.append(replacement);
      replacement.id = "remounted";
      const original = event(replacement);
      const remount = document.createElement("button");
      remount.id = "remounted";
      replacement.replaceWith(remount);
      const live = event(remount);
      const renamed = document.createElement("button");
      document.body.append(renamed);
      const oldSelector = event(renamed);
      renamed.id = "renamed";

      const found = yield* motion([
        a,
        a,
        b,
        { ...b, pseudo: "::after" },
        { ...b, property: "width" },
        original,
        live,
        oldSelector,
      ]).pipe(
        Effect.provideService(Dom, {
          options: {},
          regions: [],
          elements: [],
          faded: [],
          isStrict: true,
          isInScope: () => true,
          isScoped: () => true,
          isLive: () => true,
          isDisabled: () => false,
          isExcluded: () => false,
          rgba: () => [0, 0, 0, 1],
          pageCanvas: [1, 1, 1, 1],
        }),
      );

      remount.remove();
      renamed.remove();
      expect(found.map(({ subject }) => subject)).toEqual([
        a.subject,
        b.subject,
        b.subject,
        b.subject,
        Subject.cases.Id.make({ id: "remounted" }),
        Subject.cases.Id.make({ id: "renamed" }),
      ]);
      expect(a.subject).not.toEqual(b.subject);
    }),
);

it("matches inline declarations by selector, declaration and pseudo while ignoring property order", () => {
  const inline = (
    rule: string,
    declared: string,
    pseudo: string | null,
    properties: ReadonlyArray<string>,
  ) =>
    observed(
      new F.Inline({
        ...base,
        rule,
        declared,
        pseudo,
        properties,
        reason: F.InlineReason.cases.Shadowed.make({}),
      }),
    );

  const first = inline(".button", "margin", null, ["margin-left", "margin-right"]);
  const reordered = inline(".button", "margin", null, ["margin-right", "margin-left"]);
  expect(diffSnapshots(snapshot([first]), snapshot([reordered])).summary.unchanged).toBe(1);

  for (const other of [
    inline(".other", "margin", null, ["margin-left"]),
    inline(".button", "margin-left", null, ["margin-left"]),
    inline(".button", "margin", "::before", ["margin-left"]),
  ])
    expect(diffSnapshots(snapshot([first]), snapshot([other])).summary).toMatchObject({
      added: 1,
      removed: 1,
      changed: 0,
    });
});

it("keeps unchanged gaps in measurement visible to the policy", () => {
  const unread = observed(
    new F.Unmeasured({
      ...base,
      what: "edge",
      backdrop: "panel",
      reason: F.UnmeasuredReason.cases.Unseen.make({}),
    }),
  );

  const unknown = observed(
    new F.Statement({
      ...base,
      statement: null,
      drawings: [],
      reason: F.StatementReason.cases.Unidentified.make({ classes: ["missing"] }),
    }),
  );

  const added = diffReports(reportOf([]), reportOf([snapshot([unknown])]));
  expect(
    evaluateReportDiff(added, { allow: ["PageAdded", "Added"] }).map((reason) => reason._tag),
  ).toEqual(["Unidentified"]);

  const sample = snapshot([unread, unknown]);
  const diff = diffSnapshots(sample, sample);
  expect(evaluatePageDiff(diff).map((reason) => reason._tag)).toEqual([
    "Unmeasured",
    "Unidentified",
  ]);
  expect(evaluatePageDiff(diff, { allow: ["Unmeasured"] }).map((reason) => reason._tag)).toEqual([
    "Unidentified",
  ]);
});
