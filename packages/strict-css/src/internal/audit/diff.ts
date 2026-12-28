import * as Equal from "effect/Equal";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import * as Struct from "effect/Struct";

import { Finding, RuleName } from "./finding.ts";
import { Observation, RuleCoverage, StatementCoverage } from "./protocol.ts";
import {
  recurrenceKey,
  type Report,
  ResolvedOptions,
  Snapshot,
  snapshotKey,
  snapshotIssue,
} from "./snapshot.ts";

export const FieldDelta = Schema.Struct({
  field: Schema.String,
  before: Schema.optionalKey(Schema.Json),
  after: Schema.optionalKey(Schema.Json),
});

export type FieldDelta = typeof FieldDelta.Type;

export const ChangeTrend = Schema.Literals(["improved", "worsened", "differs"]);

export type ChangeTrend = typeof ChangeTrend.Type;

const pair = {
  before: Observation,
  after: Observation,
};

export const FindingDiff = Schema.TaggedUnion({
  Added: { after: Observation },
  Removed: { before: Observation },
  Unchanged: pair,
  Changed: { ...pair, deltas: Schema.Array(FieldDelta), trend: ChangeTrend },
  Ambiguous: {
    before: Schema.Array(Observation),
    after: Schema.Array(Observation),
  },
});

export type FindingDiff = typeof FindingDiff.Type;

export const ContextAxis = Schema.Literals([
  "where",
  "scheme",
  "reducedMotion",
  "forcedColors",
  "pointer",
  "width",
  "height",
]);

export type ContextAxis = typeof ContextAxis.Type;

const contextValue = Schema.Union([Schema.String, Schema.Boolean, Schema.Finite]);

interface ContextChangeSchema extends Schema.Struct<{
  readonly axis: typeof ContextAxis;
  readonly before: typeof contextValue;
  readonly after: typeof contextValue;
}> {}

export const ContextChange: ContextChangeSchema = Schema.Struct({
  axis: ContextAxis,
  before: contextValue,
  after: contextValue,
});

export type ContextChange = typeof ContextChange.Type;

interface OptionChangeSchema extends Schema.Struct<{
  readonly option: Schema.String;
  readonly before: typeof Schema.Json;
  readonly after: typeof Schema.Json;
}> {}

export const OptionChange: OptionChangeSchema = Schema.Struct({
  option: Schema.String,
  before: Schema.Json,
  after: Schema.Json,
});

export type OptionChange = typeof OptionChange.Type;

interface CoverageChangeSchema extends Schema.Struct<{
  readonly before: typeof RuleCoverage;
  readonly after: typeof RuleCoverage;
}> {}

export const CoverageChange: CoverageChangeSchema = Schema.Struct({
  before: RuleCoverage,
  after: RuleCoverage,
});

export type CoverageChange = typeof CoverageChange.Type;

interface StatementDiffSchema extends Schema.Struct<{
  readonly before: typeof StatementCoverage;
  readonly after: typeof StatementCoverage;
}> {}

export const StatementDiff: StatementDiffSchema = Schema.Struct({
  before: StatementCoverage,
  after: StatementCoverage,
});

export type StatementDiff = typeof StatementDiff.Type;

const isObject = (value: Schema.Json): value is Schema.JsonObject => Predicate.isObject(value);

const isArray = (value: Schema.Json): value is Schema.JsonArray => Array.isArray(value);

const encodeFinding = Schema.encodeSync(Finding);

const unordered = new Set([
  "wcag",
  "properties",
  "drawings",
  "reason.readOver",
  "reason.classes",
  "reason.elements",
]);

// Keep absent fields distinct from explicit nulls when the reason changes.
const payload = (finding: Finding): Map<string, Schema.Json> => {
  const fields = new Map<string, Schema.Json>();

  const visit = (object: Schema.JsonObject, prefix: string) => {
    for (const key of Object.keys(object).sort()) {
      const value = object[key];
      const field = prefix + key;

      if (field === "message" || field === "at" || value === undefined) continue;

      if (isArray(value)) {
        const items = [...value];
        fields.set(
          field,
          unordered.has(field) && items.every(Predicate.isString) ? items.sort() : value,
        );
      } else if (isObject(value)) visit(value, field + ".");
      else fields.set(field, value);
    }
  };

  visit(encodeFinding(finding), "");

  return fields;
};

const differences = (
  a: Map<string, Schema.Json>,
  b: Map<string, Schema.Json>,
): ReadonlyArray<FieldDelta> =>
  [...new Set([...a.keys(), ...b.keys()])].sort().flatMap((field): ReadonlyArray<FieldDelta> => {
    const before = a.get(field);
    const after = b.get(field);

    if (Equal.equals(before, after)) return [];

    if (before === undefined) return after === undefined ? [] : [{ field, after }];

    if (after === undefined) return [{ field, before }];

    return [{ field, before, after }];
  });

interface TrendRule {
  readonly measures: ReadonlyArray<string>;
  readonly restates: ReadonlyArray<string>;
  readonly lowerIsBetter?: boolean;
}

const trends = new Map<string, TrendRule>(
  Object.entries({
    "Edge.LowContrast": {
      measures: ["reason.contrast"],
      restates: ["reason.edge", "reason.surface"],
    },
    "Edge.FaintFill": {
      measures: ["reason.edgeContrast", "reason.fillContrast"],
      restates: ["reason.fill", "reason.surface"],
    },
    "Edge.Sampled": { measures: ["reason.contrast"], restates: ["reason.edge", "reason.backdrop"] },
    "Focus.LowContrast": {
      measures: ["reason.contrast"],
      restates: ["reason.ring", "reason.surface"],
    },
    "Focus.Thin": { measures: ["reason.width"], restates: [] },
    "Focus.SmallChange": {
      measures: ["reason.area"],
      restates: ["reason.changed", "reason.contrast"],
    },
    "Focus.Covered": { measures: ["reason.reached"], restates: [] },
    "Focus.Unreachable": {
      measures: ["reason.overflowX", "reason.overflowY"],
      restates: [],
      lowerIsBetter: true,
    },
    "Statement.DrawnSmaller": {
      measures: ["reason.drawn"],
      restates: ["reason.fontSize", "reason.scale"],
    },
    "Statement.KeptLow": { measures: ["reason.contrast"], restates: ["reason.ink", "reason.fill"] },
    "Nesting.Sampled": {
      measures: ["reason.contrast"],
      restates: ["reason.ink", "reason.backdrop"],
    },
    "Target.*": { measures: ["reached"], restates: [] },
    "Reflow.*": { measures: ["reach"], restates: [], lowerIsBetter: true },
  }),
);

const trendOf = (finding: Finding, deltas: ReadonlyArray<FieldDelta>): ChangeTrend => {
  const rule =
    trends.get(`${finding._tag}.${finding.reason._tag}`) ?? trends.get(`${finding._tag}.*`);

  if (rule === undefined) return "differs";
  let trend: ChangeTrend | undefined;

  for (const { field, before, after } of deltas) {
    if (rule.restates.includes(field)) continue;

    if (!rule.measures.includes(field) || !Predicate.isNumber(before) || !Predicate.isNumber(after))
      return "differs";
    const better = rule.lowerIsBetter ? after < before : after > before;
    const direction = better ? "improved" : "worsened";

    if (trend !== undefined && trend !== direction) return "differs";
    trend = direction;
  }

  return trend ?? "differs";
};

interface Evidence {
  readonly observation: Observation;
  readonly fields: Map<string, Schema.Json>;
}

interface Group {
  readonly before: Array<Evidence>;
  readonly after: Array<Evidence>;
}

const compareGroup = (group: Group): ReadonlyArray<FindingDiff> => {
  const found: Array<FindingDiff> = [];
  const remaining = new Map<string, Array<Evidence>>();
  const before: Array<Evidence> = [];

  for (const item of group.after) {
    const key = JSON.stringify([...item.fields]);
    const bucket = remaining.get(key) ?? [];
    bucket.push(item);
    remaining.set(key, bucket);
  }

  for (const item of group.before) {
    const match = remaining.get(JSON.stringify([...item.fields]))?.pop();

    if (match === undefined) before.push(item);
    else
      found.push(
        FindingDiff.cases.Unchanged.make({ before: item.observation, after: match.observation }),
      );
  }

  const after = [...remaining.values()].flat();
  const [first] = before;
  const [second] = after;

  if (first === undefined) {
    for (const item of after) found.push(FindingDiff.cases.Added.make({ after: item.observation }));
  } else if (second === undefined) {
    for (const item of before)
      found.push(FindingDiff.cases.Removed.make({ before: item.observation }));
  } else if (before.length === 1 && after.length === 1) {
    const deltas = differences(first.fields, second.fields);
    found.push(
      FindingDiff.cases.Changed.make({
        before: first.observation,
        after: second.observation,
        deltas,
        trend: trendOf(first.observation.finding, deltas),
      }),
    );
  } else {
    // Pairing by source order or nearest value would invent a correspondence.
    found.push(
      FindingDiff.cases.Ambiguous.make({
        before: before.map((item) => item.observation),
        after: after.map((item) => item.observation),
      }),
    );
  }

  return found;
};

const compareFindings = (before: Snapshot, after: Snapshot): ReadonlyArray<FindingDiff> => {
  const groups = new Map<string, Group>();

  for (const side of ["before", "after"] as const) {
    for (const observation of (side === "before" ? before : after).observations) {
      const key = recurrenceKey(observation);
      const group: Group = groups.get(key) ?? { before: [], after: [] };
      group[side].push({ observation, fields: payload(observation.finding) });
      groups.set(key, group);
    }
  }

  return [...groups.values()].flatMap(compareGroup);
};

const totals = () => ({
  added: 0,
  removed: 0,
  changed: 0,
  unchanged: 0,
  improved: 0,
  worsened: 0,
  differs: 0,
  ambiguous: 0,
  ambiguousBefore: 0,
  ambiguousAfter: 0,
});

type Counts = ReturnType<typeof totals>;

const count = (result: Counts, change: FindingDiff) => {
  FindingDiff.match(change, {
    Added: () => {
      result.added++;
    },
    Removed: () => {
      result.removed++;
    },
    Changed: ({ trend }) => {
      result.changed++;
      result[trend]++;
    },
    Unchanged: () => {
      result.unchanged++;
    },
    Ambiguous: ({ before, after }) => {
      result.ambiguous++;
      result.ambiguousBefore += before.length;
      result.ambiguousAfter += after.length;
    },
  });
};

export interface DiffSummary extends Readonly<Counts> {
  readonly byRule: Readonly<Record<string, Readonly<Counts>>>;
}

const summarize = (changes: ReadonlyArray<FindingDiff>): DiffSummary => {
  const result = totals();
  const rules = new Map<string, Counts>();

  for (const change of changes) {
    count(result, change);

    const rule = FindingDiff.match(change, {
      Added: ({ after }) => after.finding._tag,
      Removed: ({ before }) => before.finding._tag,
      Unchanged: ({ after }) => after.finding._tag,
      Changed: ({ after }) => after.finding._tag,
      Ambiguous: ({ before }) => before[0]?.finding._tag,
    });

    if (rule === undefined) continue;
    const counts = rules.get(rule) ?? totals();
    count(counts, change);
    rules.set(rule, counts);
  }

  return { ...result, byRule: Object.fromEntries(rules) };
};

type PageDiffFields = {
  readonly version: Schema.Literal<1>;
  readonly before: typeof Snapshot;
  readonly after: typeof Snapshot;
  readonly findings: Schema.$Array<typeof FindingDiff>;
  readonly context: Schema.$Array<typeof ContextChange>;
  readonly options: Schema.$Array<typeof OptionChange>;
  readonly coverage: Schema.$Array<typeof CoverageChange>;
  readonly statements: typeof StatementDiff;
};

export class PageDiff extends Schema.TaggedClass<PageDiff, { readonly brand: unique symbol }>()<
  "PageDiff",
  PageDiffFields
>("PageDiff", {
  version: Schema.Literal(1),
  before: Snapshot,
  after: Snapshot,
  findings: Schema.Array(FindingDiff),
  context: Schema.Array(ContextChange),
  options: Schema.Array(OptionChange),
  coverage: Schema.Array(CoverageChange),
  statements: StatementDiff,
}) {
  get summary(): DiffSummary {
    return summarize(this.findings);
  }
  get comparable(): boolean {
    return (
      this.context.length === 0 &&
      this.before.host === this.after.host &&
      this.options.length === 0 &&
      this.coverage.length === 0 &&
      Predicate.isTagged(this.statements.before, "Read") &&
      Predicate.isTagged(this.statements.after, "Read")
    );
  }
}

export interface ReportDiffSummary extends DiffSummary {
  readonly pages: number;
  readonly pagesAdded: number;
  readonly pagesRemoved: number;
  readonly byPage: Readonly<Record<string, DiffSummary>>;
}

export class ReportDiff extends Schema.TaggedClass<ReportDiff, { readonly brand: unique symbol }>()(
  "ReportDiff",
  {
    version: Schema.Literal(1),
    pages: Schema.Array(PageDiff),
    added: Schema.Array(Snapshot),
    removed: Schema.Array(Snapshot),
  },
) {
  get summary(): ReportDiffSummary {
    return {
      ...summarize(this.pages.flatMap((page) => page.findings)),
      pages: this.pages.length,
      pagesAdded: this.added.length,
      pagesRemoved: this.removed.length,
      byPage: Object.fromEntries(
        this.pages.map((page) => [snapshotKey(page.before), page.summary]),
      ),
    };
  }
  get comparable(): boolean {
    return (
      this.added.length === 0 &&
      this.removed.length === 0 &&
      this.pages.every((page) => page.comparable)
    );
  }
}

export const PageDiffJson = Schema.fromJsonString(PageDiff, { space: 2 });

export const ReportDiffJson = Schema.fromJsonString(ReportDiff, { space: 2 });

export const diffSnapshots = (before: Snapshot, after: Snapshot): PageDiff =>
  new PageDiff({
    version: 1,
    before,
    after,
    findings: compareFindings(before, after),
    context: ContextAxis.literals.flatMap((axis) =>
      before.page[axis] === after.page[axis]
        ? []
        : [{ axis, before: before.page[axis], after: after.page[axis] }],
    ),
    options: Struct.keys(ResolvedOptions.fields).flatMap((option) =>
      Equal.equals(before.options[option], after.options[option])
        ? []
        : [{ option, before: before.options[option], after: after.options[option] }],
    ),
    coverage: RuleName.literals.flatMap((rule) => {
      const first = before.coverage.find((entry) => entry.rule === rule);
      const next = after.coverage.find((entry) => entry.rule === rule);

      if (first !== undefined && Equal.equals(first, next)) return [];

      const missing = RuleCoverage.cases.Unchecked.make({
        rule,
        because: "missing coverage entry",
      });

      return [{ before: first ?? missing, after: next ?? missing }];
    }),
    statements: { before: before.statements, after: after.statements },
  });

const byKey = (snapshots: ReadonlyArray<Snapshot>) => {
  const groups = new Map<string, Array<Snapshot>>();

  for (const snapshot of snapshots) {
    const key = snapshotKey(snapshot);
    const group = groups.get(key) ?? [];
    group.push(snapshot);
    groups.set(key, group);
  }

  return groups;
};

const pairSnapshots = (
  before: ReadonlyArray<Snapshot>,
  after: ReadonlyArray<Snapshot>,
): ReportDiff => {
  const previous = byKey(before);
  const remaining = byKey(after);
  const pages: Array<PageDiff> = [];
  const removed: Array<Snapshot> = [];

  for (const [key, group] of previous) {
    const next = remaining.get(key);
    const [first] = group;
    const second = next?.[0];

    if (first === undefined || second === undefined || group.length !== 1 || next?.length !== 1) {
      removed.push(...group);
      continue;
    }

    pages.push(diffSnapshots(first, second));
    remaining.delete(key);
  }

  return new ReportDiff({ version: 1, pages, added: [...remaining.values()].flat(), removed });
};

export const diffReports = (before: Report, after: Report): ReportDiff =>
  pairSnapshots(before.snapshots, after.snapshots);

const pageFields = { key: Schema.String };

const findingFields = { ...pageFields, index: Schema.Int };

export const DiffFailureReason = Schema.TaggedUnion({
  Added: findingFields,
  // Refused of a kept snapshot alone: see `evaluatePageDiff`.
  Removed: findingFields,
  Worsened: findingFields,
  Differs: findingFields,
  Ambiguous: findingFields,
  Unmeasured: findingFields,
  Unidentified: findingFields,
  ContextChanged: { ...pageFields, change: ContextChange },
  HostChanged: {
    ...pageFields,
    before: Schema.String,
    after: Schema.String,
  },
  OptionChanged: { ...pageFields, change: OptionChange },
  CoverageChanged: { ...pageFields, change: CoverageChange },
  StatementsChanged: { ...pageFields, change: StatementDiff },
  UncheckedStatements: { ...pageFields, because: Schema.String },
  DuplicateSnapshotKey: pageFields,
  InvalidSnapshot: { ...pageFields, issue: Schema.String },
  PageAdded: pageFields,
  PageRemoved: pageFields,
});

export type DiffFailureReason = typeof DiffFailureReason.Type;

export interface DiffPolicy {
  readonly allow?:
    | ReadonlyArray<
        Exclude<
          DiffFailureReason["_tag"],
          "ContextChanged" | "UncheckedStatements" | "DuplicateSnapshotKey" | "InvalidSnapshot"
        >
      >
    | undefined;
  readonly allowContextChanges?: ReadonlyArray<ContextAxis> | undefined;
  readonly allowUncheckedStatements?: boolean | undefined;
}

const refused = (reason: DiffFailureReason, policy: DiffPolicy): boolean => {
  if (Predicate.isTagged(reason, "ContextChanged"))
    return !policy.allowContextChanges?.includes(reason.change.axis);

  if (Predicate.isTagged(reason, "UncheckedStatements"))
    return policy.allowUncheckedStatements !== true;

  if (
    Predicate.isTagged(reason, "DuplicateSnapshotKey") ||
    Predicate.isTagged(reason, "InvalidSnapshot")
  )
    return true;

  return !policy.allow?.includes(reason._tag);
};

const incomplete = (
  finding: Finding,
  key: string,
  index: number,
): ReadonlyArray<DiffFailureReason> => {
  const reasons: Array<DiffFailureReason> = [];

  if (Predicate.isTagged(finding, "Unmeasured"))
    reasons.push(DiffFailureReason.cases.Unmeasured.make({ key, index }));

  if (
    Predicate.isTagged(finding, "Statement") &&
    Predicate.isTagged(finding.reason, "Unidentified")
  )
    reasons.push(DiffFailureReason.cases.Unidentified.make({ key, index }));

  return reasons;
};

// Which finding became which is a guess, but how many there are is not: the side with more gained
// or lost one.
const ambiguousFailures = (
  change: Extract<FindingDiff, { readonly _tag: "Ambiguous" }>,
  key: string,
  index: number,
  kept: boolean,
): ReadonlyArray<DiffFailureReason> => {
  const reasons: Array<DiffFailureReason> = [
    DiffFailureReason.cases.Ambiguous.make({ key, index }),
  ];

  if (change.after.length > change.before.length)
    reasons.push(DiffFailureReason.cases.Added.make({ key, index }));

  if (kept && change.before.length > change.after.length)
    reasons.push(DiffFailureReason.cases.Removed.make({ key, index }));

  for (const { finding } of change.after) reasons.push(...incomplete(finding, key, index));

  return reasons;
};

const changeFailures = (
  change: FindingDiff,
  key: string,
  index: number,
  kept: boolean,
): ReadonlyArray<DiffFailureReason> => {
  if (FindingDiff.guards.Removed(change))
    return kept ? [DiffFailureReason.cases.Removed.make({ key, index })] : [];

  if (Predicate.isTagged(change, "Ambiguous")) return ambiguousFailures(change, key, index, kept);

  const reasons: Array<DiffFailureReason> = [];

  if (Predicate.isTagged(change, "Added"))
    reasons.push(DiffFailureReason.cases.Added.make({ key, index }));

  if (Predicate.isTagged(change, "Changed") && change.trend !== "improved")
    reasons.push(
      DiffFailureReason.cases[change.trend === "worsened" ? "Worsened" : "Differs"].make({
        key,
        index,
      }),
    );

  return [...reasons, ...incomplete(change.after.finding, key, index)];
};

const findingFailures = (
  diff: PageDiff,
  key: string,
  kept: boolean,
): ReadonlyArray<DiffFailureReason> =>
  diff.findings.flatMap((change, index) => changeFailures(change, key, index, kept));

const invalidSnapshots = (snapshots: ReadonlyArray<Snapshot>): ReadonlyArray<DiffFailureReason> => {
  const reasons: Array<DiffFailureReason> = [];
  const keys = new Set<string>();

  for (const snapshot of snapshots) {
    const key = snapshotKey(snapshot);

    if (keys.has(key)) reasons.push(DiffFailureReason.cases.DuplicateSnapshotKey.make({ key }));
    keys.add(key);
    const issue = snapshotIssue(snapshot);

    if (issue !== undefined)
      reasons.push(DiffFailureReason.cases.InvalidSnapshot.make({ key, issue }));
  }

  return reasons;
};

const pageFailures = (diff: PageDiff, kept: boolean): ReadonlyArray<DiffFailureReason> => {
  const reasons: Array<DiffFailureReason> = [];
  const key = snapshotKey(diff.before);

  for (const change of diff.context)
    reasons.push(DiffFailureReason.cases.ContextChanged.make({ key, change }));

  if (diff.before.host !== diff.after.host)
    reasons.push(
      DiffFailureReason.cases.HostChanged.make({
        key,
        before: diff.before.host,
        after: diff.after.host,
      }),
    );

  for (const change of diff.options)
    reasons.push(DiffFailureReason.cases.OptionChanged.make({ key, change }));

  for (const change of diff.coverage)
    reasons.push(DiffFailureReason.cases.CoverageChanged.make({ key, change }));
  const { before, after } = diff.statements;

  if (Predicate.isTagged(before, "Unread") || Predicate.isTagged(after, "Unread")) {
    if (
      Predicate.isTagged(before, "Unread") &&
      Predicate.isTagged(after, "Unread") &&
      before.because === after.because
    ) {
      reasons.push(
        DiffFailureReason.cases.UncheckedStatements.make({ key, because: before.because }),
      );
    } else
      reasons.push(
        DiffFailureReason.cases.StatementsChanged.make({ key, change: diff.statements }),
      );
  }

  reasons.push(...findingFailures(diff, key, kept));

  return reasons;
};

// The diff a report gives of a decoded diff's snapshots: a file may pair two snapshots a
// report does not, of two names or of a name another page has too.
export const repaired = (diff: ReportDiff): ReportDiff =>
  pairSnapshots(
    [...diff.pages.map((page) => page.before), ...diff.removed],
    [...diff.pages.map((page) => page.after), ...diff.added],
  );

// Decoded diffs can omit changes. Only the snapshots are evidence for the policy, and a refusal
// shows the diff they give, which its reasons index.
export const recomputed = (diff: PageDiff | ReportDiff): PageDiff | ReportDiff =>
  diff instanceof PageDiff ? diffSnapshots(diff.before, diff.after) : repaired(diff);

export const evaluatePageDiff = (
  { before, after }: PageDiff,
  policy: DiffPolicy = {},
  kept = false,
): ReadonlyArray<DiffFailureReason> =>
  [
    ...invalidSnapshots([before]),
    ...invalidSnapshots([after]),
    ...pageFailures(diffSnapshots(before, after), kept),
  ].filter((reason) => refused(reason, policy));

export const evaluateReportDiff = (
  input: ReportDiff,
  policy: DiffPolicy = {},
): ReadonlyArray<DiffFailureReason> => {
  const before = [...input.pages.map((page) => page.before), ...input.removed];
  const after = [...input.pages.map((page) => page.after), ...input.added];
  const diff = repaired(input);

  const reasons = [
    ...invalidSnapshots(before),
    ...invalidSnapshots(after),
    ...diff.pages.flatMap((page) => pageFailures(page, false)),
  ];

  for (const snapshot of diff.added) {
    const key = snapshotKey(snapshot);
    reasons.push(DiffFailureReason.cases.PageAdded.make({ key }));

    for (const [index, { finding }] of snapshot.observations.entries()) {
      reasons.push(
        DiffFailureReason.cases.Added.make({ key, index }),
        ...incomplete(finding, key, index),
      );
    }

    if (snapshot.unchecked !== null)
      reasons.push(
        DiffFailureReason.cases.UncheckedStatements.make({ key, because: snapshot.unchecked }),
      );
  }

  for (const snapshot of diff.removed)
    reasons.push(DiffFailureReason.cases.PageRemoved.make({ key: snapshotKey(snapshot) }));

  return reasons.filter((reason) => refused(reason, policy));
};
