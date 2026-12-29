// The audit's artifacts as text: for a terminal, and as Markdown for a pull request or a CI
// summary. Both print the same facts in the same order whatever order a run found them in, so
// two outputs of one artifact are equal byte for byte.
import type { Finding } from "./finding.ts";
import type { ScreenshotDiff, ScreenshotDiffSummary, ScreenshotStatus } from "./screenshots.ts";
import type * as Formatter from "effect/Formatter";

import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";

import {
  type ContextChange,
  type CoverageChange,
  DiffFailureReason,
  type DiffSummary,
  type FieldDelta,
  FindingDiff,
  type OptionChange,
  PageDiff,
  ReportDiff,
  type StatementDiff,
} from "./diff.ts";
import {
  type AuditedPage,
  type Observation,
  RuleCoverage,
  type StatementCoverage,
} from "./protocol.ts";
import {
  recurrenceKey,
  Report,
  type SharedFinding,
  sharedBy,
  variationKey,
  Snapshot,
  snapshotKey,
  subjectLabel,
} from "./snapshot.ts";
import { variations } from "./variation.ts";

// Annotated, as the schemas of protocol.ts are, so the declarations name the classes.
export const Reportable: Schema.toTaggedUnion<
  "_tag",
  readonly [typeof Snapshot, typeof Report, typeof PageDiff, typeof ReportDiff]
> = Schema.Union([Snapshot, Report, PageDiff, ReportDiff]).pipe(Schema.toTaggedUnion("_tag"));

export type Reportable = typeof Reportable.Type;

export const ReportableJson: Schema.fromJsonString<typeof Reportable> = Schema.fromJsonString(
  Reportable,
  { space: 2 },
);

// Words

export const plural = (count: number, one: string, many = `${one}s`): string =>
  `${count} ${count === 1 ? one : many}`;

/** What the browser emulated, as `light, reduced motion, fine pointer, 1280×720px`. */
export const emulated = ({
  scheme,
  reducedMotion,
  forcedColors,
  pointer,
  width,
  height,
}: AuditedPage): string =>
  [
    scheme,
    ...(reducedMotion ? ["reduced motion"] : []),
    ...(forcedColors ? ["forced colors"] : []),
    `${pointer} pointer`,
    `${width}×${height}px`,
  ].join(", ");

const columnOf = ({ page }: Snapshot): string => variationKey(page);

/** A snapshot by its name and variation, as `account · dark`: what its key holds. */
export const snapshotLabel = (snapshot: Snapshot): string => {
  const column = columnOf(snapshot);

  return column === snapshot.name ? snapshot.name : `${snapshot.name} · ${column}`;
};

const placeOf = ({ page, host }: Snapshot): string =>
  `${page.where} (${emulated(page)}), ${host} host`;

const wcagOf = ({ wcag }: Finding, escape = (text: string) => text): string =>
  wcag.length === 0 ? "" : ` (WCAG ${[...new Set(wcag)].sort().map(escape).join(", ")})`;

export const subjectOf = ({ subject, finding }: Observation): string =>
  `${subjectLabel(subject)}${finding.pseudo ?? ""}`;

export const reasonOf = ({ _tag, reason }: Finding): string => `${_tag}.${reason._tag}`;

const headOf = (observation: Observation): string =>
  `${subjectOf(observation)} ${reasonOf(observation.finding)}${wcagOf(observation.finding)}`;

// Most first, then by name: the order a count is read in.
export const ranked = (
  counts: Readonly<Record<string, number>>,
): ReadonlyArray<readonly [string, number]> =>
  Object.entries(counts).sort(([a, first], [b, second]) => second - first || (a < b ? -1 : 1));

const tallied = (counts: Readonly<Record<string, number>>): string =>
  ranked(counts)
    .map(([key, count]) => `${key} ${count}`)
    .join(", ");

const inapplicable = {
  notStrict: "level AA",
  noReducedMotion: "no reduced motion",
  noForcedColors: "no forced colors",
} as const;

export const coverageOf = (entry: RuleCoverage): string =>
  RuleCoverage.match(entry, {
    Checked: () => "checked",
    Excluded: () => "excluded by rules",
    Inapplicable: ({ reason }) => `not applicable (${inapplicable[reason]})`,
    Unchecked: ({ because }) => `not checked (${because})`,
  });

export const statementsOf = (statements: StatementCoverage): string =>
  Predicate.isTagged(statements, "Read")
    ? `read${statements.stylesheet === null ? "" : ` (${statements.stylesheet})`}`
    : `not checked: ${statements.because}`;

// The rules a snapshot did not check, each with why: what a count of findings is silent about.
export const gapsOf = ({ coverage }: Snapshot): ReadonlyArray<string> =>
  coverage.flatMap((entry) =>
    Predicate.isTagged(entry, "Checked") ? [] : [`${entry.rule} ${coverageOf(entry)}`],
  );

// Deltas

const units = new Map([
  ["reason.contrast", ":1"],
  ["reason.edgeContrast", ":1"],
  ["reason.fillContrast", ":1"],
  ["reason.width", "px"],
  ["reason.drawn", "px"],
  ["reason.fontSize", "px"],
  ["reason.area", "px²"],
  ["reason.changed", "px²"],
  ["reason.overflowX", "px"],
  ["reason.overflowY", "px"],
  ["reach", "px"],
  ["viewport", "px"],
  ["required", "px"],
  ["duration", "ms"],
]);

// The field each reason's `required` bounds: the measure a reader holds against it.
const bounded = new Map([
  ["LowContrast", "reason.contrast"],
  ["Sampled", "reason.contrast"],
  ["KeptLow", "reason.contrast"],
  ["FaintFill", "reason.fillContrast"],
  ["Thin", "reason.width"],
  ["SmallChange", "reason.area"],
  ["DrawnSmaller", "reason.drawn"],
]);

const trimmed = (text: string): string =>
  text.includes(".") ? text.replace(/0+$/, "").replace(/\.$/, "") : text;

// A ratio keeps two decimals, as `2.40:1`; any other number drops its trailing zeros.
const digits = (value: number, decimals: number, unit: string): string =>
  unit === ":1" ? value.toFixed(decimals) : trimmed(value.toFixed(decimals));

// Two numbers at the fewest decimals, from two, that tell them apart: 2 and 2.0001 are not both
// `2.00`.
const decimalsFor = (before: number, after: number, unit: string): number => {
  for (let decimals = 2; decimals < 6; decimals += 1) {
    if (digits(before, decimals, unit) !== digits(after, decimals, unit)) return decimals;
  }

  return 6;
};

const valueOf = (value: Schema.Json | undefined, decimals: number, unit: string): string => {
  if (value === undefined) return "(absent)";

  return Predicate.isNumber(value)
    ? `${digits(value, decimals, unit)}${unit}`
    : JSON.stringify(value);
};

const requiredOf = ({ reason }: Finding, field: string, unit: string): string =>
  bounded.get(reason._tag) === field && "required" in reason
    ? ` (required ${trimmed(String(reason.required))}${unit})`
    : "";

export const deltaOf = (finding: Finding, { field, before, after }: FieldDelta): string => {
  const measure = field === "reason.required" ? bounded.get(finding.reason._tag) : field;
  const unit = units.get(measure ?? "") ?? "";

  const decimals =
    Predicate.isNumber(before) && Predicate.isNumber(after) ? decimalsFor(before, after, unit) : 2;

  const name = field === "reason._tag" ? "reason" : field.replace(/^reason\./, "");

  return `${name}: ${valueOf(before, decimals, unit)} → ${valueOf(after, decimals, unit)}${requiredOf(finding, field, unit)}`;
};

const axes = {
  where: "page",
  scheme: "scheme",
  reducedMotion: "reduced motion",
  forcedColors: "forced colors",
  pointer: "pointer",
  width: "width",
  height: "height",
} as const;

const contextValue = (value: ContextChange["before"], axis: ContextChange["axis"]): string => {
  if (Predicate.isBoolean(value)) return value ? "on" : "off";

  return axis === "width" || axis === "height" ? `${value}px` : String(value);
};

const contextOf = ({ axis, before, after }: ContextChange): string =>
  `${axes[axis]}: ${contextValue(before, axis)} → ${contextValue(after, axis)}`;

const optionOf = ({ option, before, after }: OptionChange): string =>
  `${option}: ${JSON.stringify(before)} → ${JSON.stringify(after)}`;

const coverageChangeOf = ({ before, after }: CoverageChange): string =>
  `${before.rule}: ${coverageOf(before)} → ${coverageOf(after)}`;

// A stylesheet of another name is the same statements read: only an unread side is a warning.
const statementsWarning = ({ before, after }: StatementDiff): string | undefined => {
  if (Predicate.isTagged(before, "Read") && Predicate.isTagged(after, "Read")) return undefined;

  return Predicate.isTagged(before, "Unread") &&
    Predicate.isTagged(after, "Unread") &&
    before.because === after.because
    ? `not checked on either side: ${before.because}`
    : `${statementsOf(before)} → ${statementsOf(after)}`;
};

export const isCrossPage = ({ before, after }: PageDiff): boolean =>
  before.name !== after.name || before.page.where !== after.page.where;

export const diffTitle = (diff: PageDiff): string =>
  isCrossPage(diff)
    ? `${snapshotLabel(diff.before)} → ${snapshotLabel(diff.after)}`
    : snapshotLabel(diff.before);

// Why two sides are not one page measured twice, a line each.
export const incompatibilities = (diff: PageDiff): ReadonlyArray<readonly [string, string]> => {
  const statements = statementsWarning(diff.statements);

  return [
    ...diff.context.map((change) => ["context", contextOf(change)] as const),
    ...(diff.before.host === diff.after.host
      ? []
      : [["host", `${diff.before.host} → ${diff.after.host}`] as const]),
    ...diff.options.map((change) => ["option", optionOf(change)] as const),
    ...diff.coverage.map((change) => ["coverage", coverageChangeOf(change)] as const),
    ...(statements === undefined ? [] : [["statements", statements] as const]),
  ];
};

// Each side's findings as the sum the diff accounts for them by, so none is lost or counted
// twice.
export const conservation = (
  { unchanged, changed, removed, added, ambiguousBefore, ambiguousAfter }: DiffSummary,
  side: "before" | "after",
): string => {
  const [moved, word, ambiguous] =
    side === "before"
      ? ([removed, "removed", ambiguousBefore] as const)
      : ([added, "added", ambiguousAfter] as const);

  return `${plural(unchanged + changed + moved + ambiguous, "finding")} = ${unchanged} unchanged + ${changed} changed + ${moved} ${word} + ${ambiguous} ambiguous`;
};

const trendsOf = ({ improved, worsened, differs }: DiffSummary): string =>
  `${improved} improved, ${worsened} worsened, ${differs} ${differs === 1 ? "differs" : "differ"}`;

// A diff's changes in a few characters, for a cell: `+1 -2 ↑1`, or `=` where nothing changed.
export const cellOf = ({
  added,
  removed,
  improved,
  worsened,
  differs,
  ambiguous,
}: DiffSummary): string => {
  const parts = [
    [added, "+"],
    [removed, "-"],
    [improved, "↑"],
    [worsened, "↓"],
    [differs, "~"],
    [ambiguous, "?"],
  ] as const;

  const shown = parts.flatMap(([count, sign]) => (count === 0 ? [] : [`${sign}${count}`]));

  return shown.length === 0 ? "=" : shown.join(" ");
};

const legend =
  "Legend: + added, - removed, ↑ improved, ↓ worsened, ~ differs, ? ambiguous, = unchanged";

// Changes

const kinds = ["Added", "Worsened", "Differs", "Ambiguous", "Improved", "Removed"] as const;

export type Kind = (typeof kinds)[number];

const trendKinds = { improved: "Improved", worsened: "Worsened", differs: "Differs" } as const;

interface Change {
  readonly kind: Kind;
  /** The observation the change is named by: the after side where there is one. */
  readonly shown: Observation;
  readonly head: string;
  readonly deltas: ReadonlyArray<string>;
  /** The messages, each with the side it is of where a change has several. */
  readonly messages: ReadonlyArray<string>;
}

const sided = (side: string, observations: ReadonlyArray<Observation>): ReadonlyArray<string> =>
  observations.map(({ finding }) => `${side}: ${finding.message}`);

export const changeOf = (change: FindingDiff): Change | undefined =>
  FindingDiff.match(change, {
    Unchanged: () => undefined,
    Added: ({ after }): Change => ({
      kind: "Added",
      shown: after,
      head: headOf(after),
      deltas: [],
      messages: [after.finding.message],
    }),
    Removed: ({ before }): Change => ({
      kind: "Removed",
      shown: before,
      head: headOf(before),
      deltas: [],
      messages: [],
    }),
    Changed: ({ before, after, deltas, trend }): Change => ({
      kind: trendKinds[trend],
      shown: after,
      head:
        before.finding.reason._tag === after.finding.reason._tag
          ? headOf(after)
          : `${subjectOf(after)} ${reasonOf(before.finding)} → ${reasonOf(after.finding)}${wcagOf(after.finding)}`,
      deltas: deltas.map((delta) => deltaOf(after.finding, delta)),
      messages: [after.finding.message],
    }),
    Ambiguous: ({ before, after }): Change | undefined => {
      const [shown] = [...after, ...before];

      return shown === undefined
        ? undefined
        : {
            kind: "Ambiguous",
            shown,
            head: `${subjectOf(shown)} ${shown.finding._tag}: ${before.length} before and ${after.length} after, which nothing pairs without a guess`,
            deltas: [],
            messages: [...sided("before", before), ...sided("after", after)],
          };
    },
  });

const changesOf = (diff: PageDiff): ReadonlyArray<Change> =>
  diff.findings.flatMap((change) => changeOf(change) ?? []);

const ofKind = (changes: ReadonlyArray<Change>, kind: Kind): ReadonlyArray<Change> =>
  changes.filter((change) => change.kind === kind);

// Changes of one kind to one rule's findings on one subject, in two or more pages of a report's
// diff: what changed in a shell the pages share.
interface SharedChange {
  readonly key: string;
  readonly kind: Kind;
  readonly head: string;
  readonly pages: ReadonlyArray<string>;
}

export const sharedChangeKey = ({ kind, shown }: Change): string =>
  JSON.stringify([kind, recurrenceKey(shown)]);

export const sharedChanges = (diff: ReportDiff): ReadonlyArray<SharedChange> => {
  const groups = new Map<string, { readonly first: Change; readonly pages: Map<string, string> }>();

  for (const page of diff.pages) {
    for (const change of changesOf(page)) {
      const key = sharedChangeKey(change);
      const group = groups.get(key) ?? { first: change, pages: new Map() };
      group.pages.set(snapshotKey(page.before), diffTitle(page));
      groups.set(key, group);
    }
  }

  return [...groups.entries()].flatMap(([key, { first, pages }]) =>
    pages.size > 1
      ? [
          {
            key,
            kind: first.kind,
            head: `${subjectOf(first.shown)} ${first.shown.finding._tag}`,
            pages: [...pages.values()],
          },
        ]
      : [],
  );
};

const labelsIn = (snapshots: ReadonlyArray<Snapshot>): Map<string, string> =>
  new Map(snapshots.map((snapshot) => [snapshotKey(snapshot), snapshotLabel(snapshot)]));

const sharedHead = ({ rule, subject, pseudo }: SharedFinding): string =>
  `${subjectLabel(subject)}${pseudo ?? ""} ${rule}`;

const sharedSpread = ({ count, snapshots, pages }: SharedFinding): string =>
  `${plural(count, "finding")} in ${plural(snapshots.length, "snapshot")} of ${plural(pages.length, "page")}`;

// The findings of a report no other snapshot repeats, by snapshot.
const specific = (
  report: Report,
): ReadonlyArray<readonly [Snapshot, ReadonlyArray<Observation>]> => {
  const shared = sharedBy(report.snapshots);

  return report.snapshots.map((snapshot) => [
    snapshot,
    snapshot.observations.filter((observation) => !shared.has(recurrenceKey(observation))),
  ]);
};

// Pages by variation

const known: ReadonlyArray<string> = variations.map(({ name }) => name);

// The variations in their own order, then the places of contexts that are none.
export const columnsOf = (snapshots: ReadonlyArray<Snapshot>): ReadonlyArray<string> => {
  const found = new Set(snapshots.map(columnOf));

  return [
    ...known.filter((name) => found.has(name)),
    ...[...found].filter((column) => !known.includes(column)).sort(),
  ];
};

// One row a page and one column a variation, with `cell` of each snapshot there and `absent`
// where a page has none.
const matrixOf = <A>(
  items: ReadonlyArray<A>,
  snapshotOf: (item: A) => Snapshot,
  cell: (item: A) => string,
  absent: string,
): ReadonlyArray<ReadonlyArray<string>> => {
  const columns = columnsOf(items.map(snapshotOf));
  const names = [...new Set(items.map((item) => snapshotOf(item).name))].sort();

  return [
    ["Page", ...columns],
    ...names.map((name) => [
      name,
      ...columns.map((column) => {
        const cells = items.flatMap((item) =>
          snapshotOf(item).name === name && columnOf(snapshotOf(item)) === column
            ? [cell(item)]
            : [],
        );

        return cells.length === 0 ? absent : cells.join(", ");
      }),
    ]),
  ];
};

type Paged =
  | { readonly state: "compared"; readonly diff: PageDiff }
  | { readonly state: "added" | "removed"; readonly snapshot: Snapshot };

const pagedOf = (diff: ReportDiff): ReadonlyArray<Paged> => [
  ...diff.pages.map((page) => ({ state: "compared", diff: page }) as const),
  ...diff.added.map((snapshot) => ({ state: "added", snapshot }) as const),
  ...diff.removed.map((snapshot) => ({ state: "removed", snapshot }) as const),
];

const diffMatrix = (diff: ReportDiff, absent: string): ReadonlyArray<ReadonlyArray<string>> =>
  matrixOf(
    pagedOf(diff),
    (paged) => (paged.state === "compared" ? paged.diff.before : paged.snapshot),
    (paged) => (paged.state === "compared" ? cellOf(paged.diff.summary) : paged.state),
    absent,
  );

const reportMatrix = (report: Report, absent: string): ReadonlyArray<ReadonlyArray<string>> =>
  matrixOf(
    report.snapshots,
    (snapshot) => snapshot,
    (snapshot) => String(snapshot.observations.length),
    absent,
  );

export const reportDiffHead = ({ pages, added, removed }: ReportDiff): string =>
  `${plural(pages.length, "page")} compared, ${added.length} added, ${removed.length} removed`;

const totalsOf = (summary: DiffSummary): string =>
  `${summary.added} added, ${summary.removed} removed, ${summary.changed} changed (${trendsOf(summary)}), ${summary.unchanged} unchanged, ${plural(summary.ambiguous, "ambiguous group")}`;

// Why a report's diff is not of the same pages measured the same way.
export const unalike = ({ pages, added, removed }: ReportDiff): string => {
  const measured = pages.filter((page) => !page.comparable).length;

  return [
    ...(added.length === 0 ? [] : [`${plural(added.length, "page")} added`]),
    ...(removed.length === 0 ? [] : [`${plural(removed.length, "page")} removed`]),
    ...(measured === 0 ? [] : [`${plural(measured, "page")} not measured alike`]),
  ].join(", ");
};

const isQuiet = (diff: PageDiff): boolean =>
  changesOf(diff).length === 0 && incompatibilities(diff).length === 0;

// Text

// A page's name on the one line it is listed on, whatever the page named itself.
const oneLine = (text: string): string => text.replaceAll(/\r\n?|\n/g, " ");

// A control character as its code. A page names itself, and a terminal obeys an escape sequence
// in a name as it does the program's own: one may clear the screen or rewrite the lines above.
const visible = (text: string): string =>
  text.replaceAll(
    /\p{Cc}/gu,
    (character) => `\\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );

// A page's name as a terminal prints it, wherever the text names the page: in a heading, a
// row of a table, a list and a refusal.
const inert = (text: string): string => visible(oneLine(text));

const inertLabel = (snapshot: Snapshot): string => inert(snapshotLabel(snapshot));

const inertTitle = (diff: PageDiff): string => inert(diffTitle(diff));

// A table by page, whose first cell of each row is a page's name.
const inertGrid = (table: ReadonlyArray<ReadonlyArray<string>>): ReadonlyArray<string> =>
  grid(table.map((row) => row.map(inert)));

const indent = (lines: ReadonlyArray<string>, by = "  "): ReadonlyArray<string> =>
  lines.map((line) => `${by}${line}`);

// Keys in one column and values in the next.
const rows = (pairs: ReadonlyArray<readonly [string, string]>): ReadonlyArray<string> => {
  const width = Math.max(...pairs.map(([key]) => key.length));

  return pairs.map(([key, value]) => `  ${key.padEnd(width)}  ${value}`);
};

const grid = (table: ReadonlyArray<ReadonlyArray<string>>): ReadonlyArray<string> => {
  const widths = (table[0] ?? []).map((_, column) =>
    Math.max(...table.map((row) => (row[column] ?? "").length)),
  );

  return table.map((row) =>
    `  ${row.map((cell, column) => cell.padEnd(widths[column] ?? 0)).join("  ")}`.trimEnd(),
  );
};

// Blocks with an empty line between them.
const blocks = (parts: ReadonlyArray<ReadonlyArray<string>>): string =>
  parts.flatMap((part) => (part.length === 0 ? [] : [part.join("\n")])).join("\n\n");

const bySubject = (
  observations: ReadonlyArray<Observation>,
): ReadonlyArray<readonly [string, ReadonlyArray<Observation>]> => {
  const groups = new Map<string, Array<Observation>>();

  for (const observation of observations) {
    const subject = subjectOf(observation);
    groups.set(subject, [...(groups.get(subject) ?? []), observation]);
  }

  return [...groups];
};

const findingsText = (
  observations: ReadonlyArray<Observation>,
): ReadonlyArray<ReadonlyArray<string>> =>
  bySubject(observations).map(([subject, found]) => [
    subject,
    ...found.flatMap(({ finding }) => [
      `  ${reasonOf(finding)}${wcagOf(finding)}`,
      `    ${finding.message}`,
    ]),
  ]);

const snapshotRows = (snapshot: Snapshot): ReadonlyArray<readonly [string, string]> => {
  const { summary } = snapshot;
  const gaps = gapsOf(snapshot);

  return [
    ["page", placeOf(snapshot)],
    [
      "findings",
      summary.findings === 0
        ? "none"
        : `${summary.findings} on ${plural(Object.keys(summary.bySubject).length, "subject")}`,
    ],
    ...(summary.findings === 0
      ? []
      : ([
          ["by rule", tallied(summary.byRule)],
          ["by WCAG", tallied(summary.byWcag)],
        ] as const)),
    ["statements", statementsOf(snapshot.statements)],
    ...(gaps.length === 0 ? [] : ([["not checked", gaps.join("; ")]] as const)),
  ];
};

const snapshotText = (snapshot: Snapshot, title = "Audit snapshot: "): string =>
  blocks([
    [`${title}${inertLabel(snapshot)}`, ...rows(snapshotRows(snapshot))],
    ...findingsText(snapshot.observations),
  ]);

const sharedText = (report: Report): ReadonlyArray<string> => {
  const { shared } = report.summary;
  const labels = labelsIn(report.snapshots);

  return shared.length === 0
    ? []
    : [
        `Shared by two or more snapshots (${plural(shared.length, "group")}): fix each once, in what the pages share`,
        ...shared.flatMap((group) => [
          `  ${sharedHead(group)}: ${sharedSpread(group)}`,
          `    ${group.snapshots.map((key) => inert(labels.get(key) ?? key)).join(", ")}`,
        ]),
      ];
};

const specificText = (report: Report): ReadonlyArray<string> => {
  const own = specific(report).filter(([, observations]) => observations.length > 0);

  return report.summary.shared.length === 0 || own.length === 0
    ? []
    : [
        "Page-specific findings",
        ...rows(
          own.map(([snapshot, observations]) => [
            inertLabel(snapshot),
            String(observations.length),
          ]),
        ),
      ];
};

const reportText = (report: Report): string => {
  const { summary } = report;

  return blocks([
    [
      `Audit report: ${plural(summary.pages, "snapshot")} of ${plural(Object.keys(summary.byPage).length, "page")}, ${plural(summary.findings, "finding")}`,
      ...rows([
        ["passed", `${summary.passed} of ${summary.pages}`],
        ...(summary.unchecked === 0
          ? []
          : ([["statements", `not checked in ${plural(summary.unchecked, "snapshot")}`]] as const)),
        ...(summary.findings === 0
          ? []
          : ([
              ["by rule", tallied(summary.byRule)],
              ["by WCAG", tallied(summary.byWcag)],
            ] as const)),
      ]),
    ],
    report.snapshots.length === 0
      ? []
      : ["Findings by page and variation", ...inertGrid(reportMatrix(report, "-"))],
    sharedText(report),
    specificText(report),
    ...report.snapshots.map((snapshot) => [snapshotText(snapshot, "Snapshot: ")]),
  ]);
};

const changeText = ({ head, deltas, messages }: Change): ReadonlyArray<string> => [
  `  ${head}`,
  ...indent([...deltas, ...messages], "    "),
];

const changesText = (diff: PageDiff): ReadonlyArray<ReadonlyArray<string>> => {
  const changes = changesOf(diff);

  return kinds.map((kind) => {
    const found = ofKind(changes, kind);

    return found.length === 0 ? [] : [`${kind} (${found.length})`, ...found.flatMap(changeText)];
  });
};

const sidesRows = (diff: PageDiff): ReadonlyArray<readonly [string, string]> =>
  isCrossPage(diff)
    ? [
        ["before", `${inertLabel(diff.before)}: ${placeOf(diff.before)}`],
        ["after", `${inertLabel(diff.after)}: ${placeOf(diff.after)}`],
      ]
    : [["page", placeOf(diff.before)]];

const pageDiffText = (diff: PageDiff, title = "Audit diff: "): string => {
  const { summary } = diff;
  const cross = isCrossPage(diff);

  return blocks([
    [
      `${title}${inertTitle(diff)}`,
      ...rows([
        ...sidesRows(diff),
        ...incompatibilities(diff),
        [cross ? "before has" : "before", conservation(summary, "before")],
        [cross ? "after has" : "after", conservation(summary, "after")],
        ...(summary.changed === 0 ? [] : ([["changed", trendsOf(summary)]] as const)),
        [
          "comparable",
          diff.comparable
            ? "yes"
            : "no: the two sides were not measured alike, so a change may be the measurement's",
        ],
      ]),
    ],
    ...changesText(diff),
  ]);
};

const sharedChangesText = (diff: ReportDiff): ReadonlyArray<string> => {
  const shared = sharedChanges(diff);

  return shared.length === 0
    ? []
    : [
        `Changed alike in two or more pages (${plural(shared.length, "group")})`,
        ...shared.flatMap(({ kind, head, pages }) => [
          `  ${kind}: ${head}`,
          `    ${pages.map(inert).join(", ")}`,
        ]),
      ];
};

const listed = (title: string, snapshots: ReadonlyArray<Snapshot>): ReadonlyArray<string> =>
  snapshots.length === 0
    ? []
    : [
        `${title} (${snapshots.length})`,
        ...snapshots.map(
          (snapshot) =>
            `  ${inertLabel(snapshot)}: ${plural(snapshot.observations.length, "finding")}`,
        ),
      ];

const reportDiffText = (diff: ReportDiff): string => {
  const { summary } = diff;
  const quiet = diff.pages.filter(isQuiet);

  return blocks([
    [
      `Audit diff: ${reportDiffHead(diff)}`,
      ...rows([
        ["findings", totalsOf(summary)],
        ["comparable", diff.comparable ? "yes" : `no: ${unalike(diff)}`],
      ]),
    ],
    pagedOf(diff).length === 0
      ? []
      : ["Changes by page and variation", ...inertGrid(diffMatrix(diff, "-")), `  ${legend}`],
    sharedChangesText(diff),
    ...diff.pages.flatMap((page) => (isQuiet(page) ? [] : [[pageDiffText(page, "Page: ")]])),
    quiet.length === 0
      ? []
      : [`Unchanged (${quiet.length})`, ...quiet.map((page) => `  ${inertTitle(page)}`)],
    listed("Pages added", diff.added),
    listed("Pages removed", diff.removed),
  ]);
};

export const screenshotCounts = ({
  compared,
  identical,
  differing,
  notCompared,
}: ScreenshotDiffSummary): string =>
  `${plural(compared, "pair")} compared, ${identical} identical, ${differing} ${differing === 1 ? "differs" : "differ"}, ${notCompared} not compared`;

const withStatus = ({ pages }: ScreenshotDiff, status: ScreenshotStatus): ReadonlyArray<string> =>
  pages.flatMap((page) => (page.status === status ? [inert(page.label)] : []));

// The headings name the files: under a diff, `Differs (1)` is a kind of finding change.
const screenshotsText = (diff: ScreenshotDiff): string => {
  const differing = withStatus(diff, "Differs");
  const notCompared = withStatus(diff, "NotCompared");

  return blocks([
    [`Screenshot files: ${screenshotCounts(diff.summary)}`],
    differing.length === 0
      ? []
      : [`Screenshot files differ (${differing.length})`, ...indent(differing)],
    notCompared.length === 0
      ? []
      : [
          `Screenshot files not compared (${notCompared.length}): a side kept no screenshot of the page`,
          ...indent(notCompared),
        ],
  ]);
};

/**
 * A snapshot, a report or a diff as text for a terminal: what was measured and where, the counts,
 * then each finding or change with its message. A `ScreenshotDiff` is its counts on one line,
 * then the pages whose screenshot files differ and those not compared, by name.
 */
export const formatText: Formatter.Formatter<Reportable | ScreenshotDiff> = (value) =>
  Predicate.isTagged(value, "ScreenshotDiff")
    ? screenshotsText(value)
    : Reportable.match(value, {
        Snapshot: (snapshot) => snapshotText(snapshot),
        Report: reportText,
        PageDiff: (diff) => pageDiffText(diff),
        ReportDiff: reportDiffText,
      });

// Markdown

// Text a renderer shows as it is written: no emphasis from a selector's `*`, no tag from `<`, and
// on GitHub no mention from `@`, no struck text from `~` and no entity from `&`.
const prose = (text: string): string => oneLine(text).replaceAll(/[\\*_`[\]()|<>#@~&]/g, "\\$&");

// A code span that holds any text: its fence is longer than the text's longest run of backticks.
// The runs are counted one at a time, since a call takes only so many arguments and a name may
// hold more runs than that. A renderer takes one space off each end of a span that has one at
// both and is not spaces alone, so a text is padded where a backtick at an end would join the
// fence and where its own two spaces would be taken. A span of nothing cannot be written: two
// backticks begin a span, so an empty text is a span of one space.
const code = (value: string): string => {
  const text = oneLine(value);
  let longest = 0;

  for (const [run] of text.matchAll(/`+/g)) longest = Math.max(longest, run.length);

  const fence = "`".repeat(longest + 1);
  const spaced = text.startsWith(" ") && text.endsWith(" ") && text.trim() !== "";
  const pad = text === "" || text.startsWith("`") || text.endsWith("`") || spaced ? " " : "";

  return text === "" ? `${fence} ${fence}` : `${fence}${pad}${text}${pad}${fence}`;
};

const tableCode = (text: string): string => code(text).replaceAll("|", "\\|");

const table = (
  header: ReadonlyArray<string>,
  body: ReadonlyArray<ReadonlyArray<string>>,
): ReadonlyArray<string> => [
  `| ${header.join(" | ")} |`,
  `| ${header.map(() => "---").join(" | ")} |`,
  ...body.map((row) => `| ${row.join(" | ")} |`),
];

const section = (title: string, lines: ReadonlyArray<string>): ReadonlyArray<string> =>
  lines.length === 0 ? [] : [title, "", ...lines];

const matrixTable = (matrix: ReadonlyArray<ReadonlyArray<string>>): ReadonlyArray<string> =>
  table(
    (matrix[0] ?? []).map(prose),
    matrix.slice(1).map((row) => row.map(prose)),
  );

const countsTable = (
  name: string,
  counts: Readonly<Record<string, number>>,
): ReadonlyArray<string> =>
  Object.keys(counts).length === 0
    ? []
    : table(
        [name, "Findings"],
        ranked(counts).map(([key, count]) => [prose(key), String(count)]),
      );

const headMarkdown = (observation: Observation): string =>
  `${code(subjectOf(observation))} **${reasonOf(observation.finding)}**${wcagOf(observation.finding, prose)}`;

const findingsMarkdown = (observations: ReadonlyArray<Observation>): ReadonlyArray<string> =>
  observations.map(
    (observation) => `- ${headMarkdown(observation)}: ${prose(observation.finding.message)}`,
  );

const coverageRow = (snapshot: Snapshot): ReadonlyArray<string> => {
  const gaps = gapsOf(snapshot);

  return [
    prose(snapshotLabel(snapshot)),
    prose(snapshot.page.where),
    emulated(snapshot.page),
    prose(snapshot.host),
    prose(statementsOf(snapshot.statements)),
    gaps.length === 0 ? "none" : prose(gaps.join("; ")),
  ];
};

const coverageTable = (snapshots: ReadonlyArray<Snapshot>): ReadonlyArray<string> =>
  table(
    ["Snapshot", "Page", "Emulated", "Host", "Statements", "Rules not checked"],
    snapshots.map(coverageRow),
  );

const breakdowns = (
  summary: Pick<Snapshot["summary"], "byRule" | "byWcag">,
): ReadonlyArray<ReadonlyArray<string>> => [
  section("## By rule", countsTable("Rule", summary.byRule)),
  section("## By WCAG criterion", countsTable("Criterion", summary.byWcag)),
];

const snapshotMarkdown = (snapshot: Snapshot): string =>
  blocks([
    [`# Audit snapshot: ${prose(snapshotLabel(snapshot))}`],
    table(
      ["Findings", "Subjects", "Statements"],
      [
        [
          String(snapshot.summary.findings),
          String(Object.keys(snapshot.summary.bySubject).length),
          prose(statementsOf(snapshot.statements)),
        ],
      ],
    ),
    ...breakdowns(snapshot.summary),
    section("## Coverage", coverageTable([snapshot])),
    section("## Findings", findingsMarkdown(snapshot.observations)),
  ]);

const sharedMarkdown = (report: Report): ReadonlyArray<string> => {
  const labels = labelsIn(report.snapshots);

  return report.summary.shared.length === 0
    ? []
    : table(
        ["Subject", "Rule", "Findings", "Pages", "Snapshots"],
        report.summary.shared.map((group) => [
          tableCode(`${subjectLabel(group.subject)}${group.pseudo ?? ""}`),
          group.rule,
          String(group.count),
          String(group.pages.length),
          prose(group.snapshots.map((key) => labels.get(key) ?? key).join(", ")),
        ]),
      );
};

const specificMarkdown = (report: Report): ReadonlyArray<string> =>
  report.summary.shared.length === 0
    ? []
    : table(
        ["Snapshot", "Findings of its own"],
        specific(report).map(([snapshot, observations]) => [
          prose(snapshotLabel(snapshot)),
          String(observations.length),
        ]),
      );

const reportMarkdown = (report: Report): string => {
  const { summary } = report;

  return blocks([
    ["# Audit report"],
    table(
      ["Snapshots", "Pages", "Findings", "Passed", "Statements not checked"],
      [
        [
          String(summary.pages),
          String(Object.keys(summary.byPage).length),
          String(summary.findings),
          String(summary.passed),
          String(summary.unchecked),
        ],
      ],
    ),
    section(
      "## Findings by page and variation",
      report.snapshots.length === 0 ? [] : matrixTable(reportMatrix(report, "")),
    ),
    section("## Shared across pages", sharedMarkdown(report)),
    section("## Page-specific findings", specificMarkdown(report)),
    ...breakdowns(summary),
    section("## Coverage", report.snapshots.length === 0 ? [] : coverageTable(report.snapshots)),
    ...report.snapshots.map((snapshot) =>
      section(
        `## ${prose(snapshotLabel(snapshot))}`,
        snapshot.observations.length === 0
          ? ["No findings."]
          : findingsMarkdown(snapshot.observations),
      ),
    ),
  ]);
};

const countColumns = [
  "Added",
  "Removed",
  "Improved",
  "Worsened",
  "Differs",
  "Unchanged",
  "Ambiguous",
];

const countCells = (summary: Omit<DiffSummary, "byRule">): ReadonlyArray<string> =>
  [
    summary.added,
    summary.removed,
    summary.improved,
    summary.worsened,
    summary.differs,
    summary.unchanged,
    summary.ambiguous,
  ].map(String);

const byRuleTable = ({ byRule }: DiffSummary): ReadonlyArray<string> =>
  Object.keys(byRule).length === 0
    ? []
    : table(
        ["Rule", ...countColumns],
        Object.keys(byRule)
          .sort()
          .flatMap((rule) => {
            const counts = byRule[rule];

            return counts === undefined ? [] : [[rule, ...countCells(counts)]];
          }),
      );

// Each criterion's findings on either side: unchanged, changed and ambiguous ones are on both.
const byWcagTable = (diffs: ReadonlyArray<PageDiff>): ReadonlyArray<string> => {
  const counts = new Map<string, { before: number; after: number }>();

  for (const side of ["before", "after"] as const) {
    for (const criterion of diffs.flatMap((diff) =>
      diff[side].findings.flatMap(({ wcag }) => [...new Set(wcag)]),
    )) {
      const count = counts.get(criterion) ?? { before: 0, after: 0 };
      count[side] += 1;
      counts.set(criterion, count);
    }
  }

  return counts.size === 0
    ? []
    : table(
        ["Criterion", "Before", "After"],
        [...counts]
          .sort(([a], [b]) => (a < b ? -1 : 1))
          .map(([criterion, { before, after }]) => [
            prose(criterion),
            String(before),
            String(after),
          ]),
      );
};

const compatibilityRow = (diff: PageDiff): ReadonlyArray<string> => {
  const found = incompatibilities(diff);

  return [
    prose(diffTitle(diff)),
    diff.comparable ? "yes" : "no",
    found.length === 0 ? "" : prose(found.map(([what, change]) => `${what} ${change}`).join("; ")),
  ];
};

const compatibilityTable = (diffs: ReadonlyArray<PageDiff>): ReadonlyArray<string> =>
  diffs.length === 0
    ? []
    : table(["Page", "Comparable", "Differences"], diffs.map(compatibilityRow));

const changeMarkdown = ({ shown, kind, head, deltas, messages }: Change): ReadonlyArray<string> => [
  kind === "Ambiguous" ? `- ${prose(head)}` : `- ${headMarkdown(shown)}`,
  ...indent([...deltas.map(code), ...messages.map(prose)].map((line) => `- ${line}`)),
];

const changesMarkdown = (diff: PageDiff, level: string): ReadonlyArray<ReadonlyArray<string>> => {
  const changes = changesOf(diff);

  return kinds.map((kind) => {
    const found = ofKind(changes, kind);

    return section(
      `${level} ${kind} (${found.length})`,
      found.length === 0 ? [] : found.flatMap(changeMarkdown),
    );
  });
};

const sidesTable = ({ before, after, summary }: PageDiff): ReadonlyArray<string> =>
  table(
    ["", "Before", "After"],
    [
      ["Snapshot", prose(snapshotLabel(before)), prose(snapshotLabel(after))],
      ["Page", prose(before.page.where), prose(after.page.where)],
      ["Emulated", emulated(before.page), emulated(after.page)],
      ["Host", prose(before.host), prose(after.host)],
      ["Statements", prose(statementsOf(before.statements)), prose(statementsOf(after.statements))],
      ["Findings", conservation(summary, "before"), conservation(summary, "after")],
    ],
  );

const pageDiffMarkdown = (diff: PageDiff): string =>
  blocks([
    [`# Audit diff: ${prose(diffTitle(diff))}`],
    sidesTable(diff),
    table(countColumns, [countCells(diff.summary)]),
    section("## By rule", byRuleTable(diff.summary)),
    section("## By WCAG criterion", byWcagTable([diff])),
    section("## Compatibility", compatibilityTable([diff])),
    ...changesMarkdown(diff, "##"),
  ]);

const sharedChangesMarkdown = (diff: ReportDiff): ReadonlyArray<string> => {
  const shared = sharedChanges(diff);

  return shared.length === 0
    ? []
    : table(
        ["Change", "Finding", "Pages"],
        shared.map(({ kind, head, pages }) => [kind, tableCode(head), prose(pages.join(", "))]),
      );
};

// The changes of each page that no other page repeats.
const specificChangesMarkdown = (diff: ReportDiff): ReadonlyArray<string> => {
  const shared = new Set(sharedChanges(diff).map(({ key }) => key));

  return shared.size === 0
    ? []
    : table(
        ["Page", "Changes of its own"],
        diff.pages.map((page) => [
          prose(diffTitle(page)),
          String(changesOf(page).filter((change) => !shared.has(sharedChangeKey(change))).length),
        ]),
      );
};

const listedMarkdown = (snapshots: ReadonlyArray<Snapshot>): ReadonlyArray<string> =>
  snapshots.map(
    (snapshot) =>
      `- ${prose(snapshotLabel(snapshot))}: ${plural(snapshot.observations.length, "finding")}`,
  );

const reportDiffMarkdown = (diff: ReportDiff): string =>
  blocks([
    ["# Audit diff"],
    table(
      ["Pages compared", "Pages added", "Pages removed", "Comparable"],
      [
        [
          String(diff.pages.length),
          String(diff.added.length),
          String(diff.removed.length),
          diff.comparable ? "yes" : "no",
        ],
      ],
    ),
    table(countColumns, [countCells(diff.summary)]),
    section(
      "## Changes by page and variation",
      pagedOf(diff).length === 0 ? [] : [...matrixTable(diffMatrix(diff, "")), "", prose(legend)],
    ),
    section("## Shared across pages", sharedChangesMarkdown(diff)),
    section("## Page-specific changes", specificChangesMarkdown(diff)),
    section("## By rule", byRuleTable(diff.summary)),
    section("## By WCAG criterion", byWcagTable(diff.pages)),
    section("## Compatibility", compatibilityTable(diff.pages)),
    ...diff.pages.flatMap((page) =>
      isQuiet(page) ? [] : [[`## ${prose(diffTitle(page))}`], ...changesMarkdown(page, "###")],
    ),
    section("## Pages added", listedMarkdown(diff.added)),
    section("## Pages removed", listedMarkdown(diff.removed)),
  ]);

// A second-level section, so that printed after a diff it is one of the diff's own. Each page is
// in a code span: escaped as prose, a name such as `1. Alerts` would begin a list in its item,
// and GitHub would link an address in one.
const screenshotsMarkdown = (diff: ScreenshotDiff): string => {
  const listed = (status: ScreenshotStatus) =>
    withStatus(diff, status).map((label) => `- ${code(label)}`);

  const differing = listed("Differs");
  const notCompared = listed("NotCompared");

  return blocks([
    ["## Screenshot files"],
    [screenshotCounts(diff.summary)],
    section(`### Differ (${differing.length})`, differing),
    section(
      `### Not compared (${notCompared.length})`,
      notCompared.length === 0
        ? []
        : ["A side kept no screenshot of the page.", "", ...notCompared],
    ),
  ]);
};

/**
 * A snapshot, a report or a diff as Markdown, for a pull request or a CI summary: the counts as
 * tables, pages by variation, what the pages share apart from what is each page's own, then each
 * finding or change. A `ScreenshotDiff` is a section of its counts on one line, then the pages
 * whose screenshot files differ and those not compared, by name.
 */
export const formatMarkdown: Formatter.Formatter<Reportable | ScreenshotDiff> = (value) =>
  Predicate.isTagged(value, "ScreenshotDiff")
    ? screenshotsMarkdown(value)
    : Reportable.match(value, {
        Snapshot: snapshotMarkdown,
        Report: reportMarkdown,
        PageDiff: pageDiffMarkdown,
        ReportDiff: reportDiffMarkdown,
      });

// Refusals

const pageOf = (diff: PageDiff | ReportDiff, key: string): PageDiff | Snapshot | undefined =>
  diff instanceof PageDiff
    ? diff
    : (diff.pages.find((page) => snapshotKey(page.before) === key) ??
      diff.added.find((snapshot) => snapshotKey(snapshot) === key));

// The finding a refusal names by its place in the page's diff.
const refusedFinding = (page: PageDiff | Snapshot | undefined, index: number): string => {
  if (page instanceof Snapshot) {
    const shown = page.observations[index];

    return shown === undefined
      ? `finding ${index}`
      : `${subjectOf(shown)} ${reasonOf(shown.finding)}`;
  }

  const change = page?.findings[index];

  if (change === undefined) return `finding ${index}`;

  const [shown] = FindingDiff.match(change, {
    Added: ({ after }) => [after],
    Removed: ({ before }) => [before],
    Unchanged: ({ after }) => [after],
    Changed: ({ after }) => [after],
    Ambiguous: ({ before, after }) => [...after, ...before],
  });

  return shown === undefined
    ? `finding ${index}`
    : `${subjectOf(shown)} ${reasonOf(shown.finding)}`;
};

const refusalOf = (reason: DiffFailureReason, page: PageDiff | Snapshot | undefined): string => {
  const finding = (index: number) => refusedFinding(page, index);

  return DiffFailureReason.match(reason, {
    Added: ({ index }) => `a finding was added: ${finding(index)}`,
    Removed: ({ index }) =>
      `the kept snapshot lists a finding the page no longer has, so it is stale: ${finding(index)}. Update the snapshot.`,
    Worsened: ({ index }) => `a finding worsened: ${finding(index)}`,
    Differs: ({ index }) => `a finding differs, and nothing proves it improved: ${finding(index)}`,
    Ambiguous: ({ index }) => `findings cannot be paired without a guess: ${finding(index)}`,
    Unmeasured: ({ index }) => `a finding is still left to a person: ${finding(index)}`,
    Unidentified: ({ index }) => `a drawing is still unidentified: ${finding(index)}`,
    ContextChanged: ({ change }) => `the context changed: ${contextOf(change)}`,
    HostChanged: ({ before, after }) => `the host changed: ${before} → ${after}`,
    OptionChanged: ({ change }) => `an option changed: ${optionOf(change)}`,
    CoverageChanged: ({ change }) => `a rule's coverage changed: ${coverageChangeOf(change)}`,
    StatementsChanged: ({ change }) =>
      `the statements' coverage changed: ${statementsOf(change.before)} → ${statementsOf(change.after)}`,
    UncheckedStatements: ({ because }) => `the build's statements were not checked: ${because}`,
    InvalidSnapshot: ({ issue }) => issue,
    DuplicateSnapshotKey: () => "multiple snapshots have this name and variation",
    PageAdded: () => "the page was added",
    PageRemoved: () => "the page was removed",
  });
};

const labelsOf = (diff: PageDiff | ReportDiff): Map<string, string> =>
  labelsIn(
    diff instanceof PageDiff
      ? [diff.before]
      : [...diff.pages.map((page) => page.before), ...diff.added, ...diff.removed],
  );

/** What a policy refused of a diff, a line each: the reason's tag, the page, and what it names. */
export const formatRefusals = (
  diff: PageDiff | ReportDiff,
  reasons: ReadonlyArray<DiffFailureReason>,
): string => {
  const labels = labelsOf(diff);

  return [
    `Refused (${reasons.length})`,
    ...rows(
      reasons.map((reason) => [
        reason._tag,
        `${inert(labels.get(reason.key) ?? reason.key)}: ${refusalOf(reason, pageOf(diff, reason.key))}`,
      ]),
    ),
  ].join("\n");
};

type AuditDiffFailedFields = {
  readonly diff: Schema.Union<readonly [typeof PageDiff, typeof ReportDiff]>;
  readonly reasons: Schema.$Array<typeof DiffFailureReason>;
};

// Here and not in diff.ts, which this module reads: the message is the diff as text.
export class AuditDiffFailed extends Schema.TaggedError<
  AuditDiffFailed,
  { readonly brand: unique symbol }
>()<"AuditDiffFailed", AuditDiffFailedFields>("AuditDiffFailed", {
  diff: Schema.Union([PageDiff, ReportDiff]),
  reasons: Schema.Array(DiffFailureReason),
}) {
  /** The diff as `formatText` prints it, then each reason the policy refused it for. */
  override get message(): string {
    return `${formatText(this.diff)}\n\n${formatRefusals(this.diff, this.reasons)}`;
  }
}
