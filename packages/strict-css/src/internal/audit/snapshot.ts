import type { Options } from "./options.ts";

import * as Effect from "effect/Effect";
import * as Equal from "effect/Equal";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";

import { Finding, FocusReason, RuleName, UnmeasuredWhat } from "./finding.ts";
import { attributeName } from "./options.ts";
import {
  AuditedPage,
  coverageOf,
  Observation,
  RuleCoverage,
  StatementCoverage,
  Subject,
} from "./protocol.ts";
import { variationOf } from "./variation.ts";

const attributes = Schema.Array(Schema.String.check(Schema.isPattern(attributeName)));

const selector = Schema.NullOr(Schema.String);

export const ResolvedOptions = Schema.Struct({
  root: Schema.String,
  level: Schema.Literals(["strict", "AA"]),
  rules: Schema.Array(RuleName).check(Schema.isNonEmpty()),
  exclude: selector,
  hairline: selector,
  disabled: selector,
  settling: attributes,
  states: attributes,
  inline: Schema.Struct({
    sometimes: Schema.Record(Schema.String, Schema.Array(Schema.String).check(Schema.isNonEmpty())),
  }),
  checkedByEye: Schema.Record(
    Schema.String,
    Schema.Array(UnmeasuredWhat).check(Schema.isNonEmpty()),
  ),
});

export type ResolvedOptions = typeof ResolvedOptions.Type;

const sorted = <A extends string>(values: ReadonlyArray<A>) => [...new Set(values)].sort();

const bySelector = <A extends string>(values: Readonly<Record<string, ReadonlyArray<A>>>) =>
  Object.fromEntries(
    Object.keys(values)
      .sort()
      .map((key) => [key, sorted(values[key] ?? [])]),
  );

export const resolveOptions = (options: Options): ResolvedOptions => ({
  root: options.root ?? "body",
  level: options.level ?? "strict",
  rules: RuleName.literals.filter(
    (rule) => options.rules === undefined || options.rules.includes(rule),
  ),
  exclude: options.exclude ?? null,
  hairline: options.hairline ?? null,
  disabled: options.disabled ?? null,
  settling: sorted(options.settling ?? []),
  states: sorted(options.states ?? []),
  inline: { sometimes: bySelector(options.inline?.sometimes ?? {}) },
  checkedByEye: bySelector(options.checkedByEye ?? {}),
});

const counts = Schema.Record(Schema.String, Schema.Int);

export const SnapshotSummary = Schema.Struct({
  findings: Schema.Int,
  byRule: counts,
  byReason: counts,
  byWcag: counts,
  bySubject: counts,
});

export type SnapshotSummary = typeof SnapshotSummary.Type;

// One rule's findings on one subject in two or more snapshots of a report: what a shell every
// page draws owes, which each page would otherwise report as its own.
export const SharedFinding = Schema.Struct({
  rule: Schema.String,
  subject: Subject,
  pseudo: Schema.NullOr(Schema.String),
  count: Schema.Int,
  snapshots: Schema.Array(Schema.String),
  pages: Schema.Array(Schema.String),
});

export interface SharedFinding extends Schema.Schema.Type<typeof SharedFinding> {}

export const ReportSummary = Schema.Struct({
  ...SnapshotSummary.fields,
  pages: Schema.Int,
  passed: Schema.Int,
  unchecked: Schema.Int,
  byPage: counts,
  shared: Schema.Array(SharedFinding),
});

export type ReportSummary = typeof ReportSummary.Type;

const tally = (keys: ReadonlyArray<string>) => {
  const totals = new Map<string, number>();

  for (const key of keys) totals.set(key, (totals.get(key) ?? 0) + 1);

  return Object.fromEntries(totals);
};

export const subjectLabel = (subject: Subject): string =>
  Subject.match(subject, {
    Id: ({ id }) => `#${id}`,
    Selector: ({ selector }) => selector,
    Page: () => "the page",
  });

// An element can owe a visible indicator, sufficient thickness, an unobscured target and a stop for
// the keyboard at once.
export const recurrenceKey = ({ subject, finding }: Observation): string =>
  JSON.stringify([
    Subject.match(subject, {
      Id: ({ id }) => ["Id", id],
      Selector: ({ selector }) => ["Selector", selector],
      Page: () => ["Page"],
    }),
    finding._tag,
    finding.pseudo,
    Finding.match(finding, {
      Edge: ({ part }) => part,
      Focus: ({ reason }) =>
        FocusReason.isAnyOf(["Thin", "Covered", "Unreachable"])(reason) ? reason._tag : "indicator",
      Motion: ({ property }) => property,
      Inline: ({ rule, declared }) => [rule, declared],
      Statement: ({ statement }) => statement,
      Unmeasured: ({ what }) => what,
      Target: () => null,
      Reflow: () => null,
      Clipped: () => null,
      State: () => null,
      Nesting: () => null,
      Flashes: () => null,
    }),
  ]);

const summarize = (observations: ReadonlyArray<Observation>): SnapshotSummary => ({
  findings: observations.length,
  byRule: tally(observations.map(({ finding }) => finding._tag)),
  byReason: tally(observations.map(({ finding }) => `${finding._tag}.${finding.reason._tag}`)),
  byWcag: tally(observations.flatMap(({ finding }) => [...new Set(finding.wcag)])),
  bySubject: tally(observations.map(({ subject }) => subjectLabel(subject))),
});

type SnapshotFields = {
  readonly version: Schema.Literal<1>;
  readonly name: Schema.String;
  readonly host: Schema.String;
  readonly page: typeof AuditedPage;
  readonly options: typeof ResolvedOptions;
  readonly statements: typeof StatementCoverage;
  readonly coverage: Schema.$Array<typeof RuleCoverage>;
  readonly observations: Schema.$Array<typeof Observation>;
};

export class Snapshot extends Schema.TaggedClass<Snapshot, { readonly brand: unique symbol }>()<
  "Snapshot",
  SnapshotFields
>("Snapshot", {
  version: Schema.Literal(1),
  name: Schema.String,
  page: AuditedPage,
  host: Schema.String,
  options: ResolvedOptions,
  statements: StatementCoverage,
  coverage: Schema.Array(RuleCoverage),
  observations: Schema.Array(Observation),
}) {
  get findings(): ReadonlyArray<Finding> {
    return this.observations.map(({ finding }) => finding);
  }
  get unchecked(): string | null {
    return Predicate.isTagged(this.statements, "Unread") ? this.statements.because : null;
  }
  get summary(): SnapshotSummary {
    return summarize(this.observations);
  }
  /** The name and the variation, as one string: what pairs it in a diff and names its files. */
  get key(): string {
    return snapshotKey(this);
  }
}

export const variationKey = (page: AuditedPage): string =>
  variationOf(page) ??
  `${page.scheme}-${page.width}x${page.height}px-${page.pointer}${page.reducedMotion ? "-reduced" : ""}${page.forcedColors ? "-forced" : ""}`;

export const snapshotKey = ({ name, page }: Snapshot): string =>
  JSON.stringify([name, variationKey(page)]);

interface Recurrence {
  readonly first: Observation;
  count: number;
  readonly snapshots: Set<string>;
  readonly pages: Set<string>;
}

export const sharedBy = (
  snapshots: ReadonlyArray<Snapshot>,
): ReadonlyMap<string, SharedFinding> => {
  const groups = new Map<string, Recurrence>();

  for (const snapshot of snapshots) {
    for (const observation of snapshot.observations) {
      const key = recurrenceKey(observation);

      const group = groups.get(key) ?? {
        first: observation,
        count: 0,
        snapshots: new Set(),
        pages: new Set(),
      };

      group.count += 1;
      group.snapshots.add(snapshotKey(snapshot));
      group.pages.add(snapshot.name);
      groups.set(key, group);
    }
  }

  return new Map(
    [...groups.entries()]
      .filter(([, group]) => group.snapshots.size > 1)
      .sort(
        ([first, a], [second, b]) =>
          b.pages.size - a.pages.size ||
          b.snapshots.size - a.snapshots.size ||
          (first < second ? -1 : 1),
      )
      .map(([key, { first, count, snapshots: keys, pages }]) => [
        key,
        {
          rule: first.finding._tag,
          subject: first.subject,
          pseudo: first.finding.pseudo,
          count,
          snapshots: [...keys],
          pages: [...pages],
        },
      ]),
  );
};

export class Report extends Schema.TaggedClass<Report, { readonly brand: unique symbol }>()(
  "Report",
  {
    version: Schema.Literal(1),
    snapshots: Schema.Array(Snapshot),
  },
) {
  get summary(): ReportSummary {
    const byPage = new Map<string, number>();

    for (const { name, observations } of this.snapshots)
      byPage.set(name, (byPage.get(name) ?? 0) + observations.length);

    return {
      ...summarize(this.snapshots.flatMap((snapshot) => snapshot.observations)),
      pages: this.snapshots.length,
      passed: this.snapshots.filter(
        (snapshot) =>
          snapshot.observations.length === 0 &&
          snapshot.unchecked === null &&
          snapshot.coverage.some(RuleCoverage.guards.Checked),
      ).length,
      unchecked: this.snapshots.filter((snapshot) => snapshot.unchecked !== null).length,
      byPage: Object.fromEntries(byPage),
      shared: [...sharedBy(this.snapshots).values()],
    };
  }
}

export const reportOf = (snapshots: Iterable<Snapshot>): Report =>
  new Report({
    version: 1,
    snapshots: [...snapshots].sort((a, b) => {
      const first = snapshotKey(a);
      const second = snapshotKey(b);

      return first < second ? -1 : first > second ? 1 : 0;
    }),
  });

export const SnapshotJson = Schema.fromJsonString(Snapshot, { space: 2 });

export const ReportJson = Schema.fromJsonString(Report, { space: 2 });

const failure = { path: Schema.String, issue: Schema.String };

export const AuditReportErrorReason = Schema.TaggedUnion({
  Missing: { path: Schema.String, baseline: Schema.optionalKey(Schema.String) },
  Unreadable: failure,
  Undecoded: failure,
  Unwritable: failure,
  InvalidInvariant: { issue: Schema.String },
});

export type AuditReportErrorReason = typeof AuditReportErrorReason.Type;

type AuditReportErrorFields = { readonly reason: typeof AuditReportErrorReason };

export class AuditReportError extends Schema.TaggedError<
  AuditReportError,
  { readonly brand: unique symbol }
>()<"AuditReportError", AuditReportErrorFields>("AuditReportError", {
  reason: AuditReportErrorReason,
}) {
  override get message(): string {
    const { reason } = this;

    if (Predicate.isTagged(reason, "Missing")) {
      if (reason.baseline === undefined) return `No audit artifact at ${reason.path}.`;
      const location = reason.path === reason.baseline ? "" : ` at ${reason.path}`;

      return `No audit baseline for ${reason.baseline}${location}. Run with { update: true } to record it.`;
    }

    if (Predicate.isTagged(reason, "InvalidInvariant")) return reason.issue;

    return `${reason._tag} audit artifact at ${reason.path}: ${reason.issue}`;
  }
}

const invalid = (issue: string) =>
  Effect.fail(
    new AuditReportError({ reason: AuditReportErrorReason.cases.InvalidInvariant.make({ issue }) }),
  );

const sourceRule = (finding: Finding): RuleName =>
  Predicate.isTagged(finding, "Unmeasured")
    ? (
        { edge: "Edge", mark: "Edge", text: "Nesting", focus: "Focus", flashes: "Flashes" } as const
      )[finding.what]
    : finding._tag;

export const snapshotIssue = (snapshot: Snapshot): string | undefined => {
  const { name, options, page, statements, coverage, observations } = snapshot;

  if (!Equal.equals(coverage, coverageOf(options, page, statements)))
    return `${name} must record each rule once in declaration order with its actual coverage.`;

  if (
    !Equal.equals(
      options.rules,
      RuleName.literals.filter((rule) => options.rules.includes(rule)),
    ) ||
    [
      options.states,
      options.settling,
      ...Object.values(options.inline.sometimes),
      ...Object.values(options.checkedByEye),
    ].some((values) => !Equal.equals(values, sorted(values)))
  )
    return `${name} has noncanonical options.`;

  for (const { subject, finding } of observations) {
    if (
      Predicate.isTagged(subject, "Page") !== Predicate.isTagged(finding, "Flashes") ||
      (Predicate.isTagged(subject, "Id") && subject.id === "") ||
      (Predicate.isTagged(subject, "Selector") && subject.selector === "")
    )
      return `${name} has an invalid subject for ${finding._tag}.`;

    // Nine points of nine reached is a target of full size, which the rule does not report.
    if (
      Predicate.isTagged(finding, "Target") &&
      (!Number.isInteger(finding.reached) || finding.reached < 0 || finding.reached > 8)
    )
      return `${name} must report an integer from 0 to 8 for Target.reached.`;
    const rule = sourceRule(finding);

    if (!coverage.some((entry) => entry.rule === rule && Predicate.isTagged(entry, "Checked")))
      return `${name} contains a finding for ${rule}, which was not checked.`;
  }

  return undefined;
};

export const validateSnapshot = (snapshot: Snapshot): Effect.Effect<Snapshot, AuditReportError> => {
  const issue = snapshotIssue(snapshot);

  return issue === undefined ? Effect.succeed(snapshot) : invalid(issue);
};

export const validateReport = (report: Report): Effect.Effect<Report, AuditReportError> =>
  Effect.gen(function* () {
    const keys = new Set<string>();

    for (const snapshot of report.snapshots) {
      const key = snapshotKey(snapshot);
      yield* keys.has(key)
        ? invalid(`Duplicate audit snapshot ${key}.`)
        : validateSnapshot(snapshot);
      keys.add(key);
    }

    return report;
  });
