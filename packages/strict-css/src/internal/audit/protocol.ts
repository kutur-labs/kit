// What a host and the page say to each other: a JSON request in, a JSON response out. Text both
// ways keeps one encoding for a page in the test's own realm and one across Playwright's process
// boundary, so the Vitest tests decode what the Playwright tests do.
import type { Capture } from "./page/pixels.ts";

import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";

import { AuditErrorReason } from "./error.ts";
import { Finding, RuleName } from "./finding.ts";
import { Manifest } from "./manifest.ts";
import { type Options, OptionsSchema } from "./options.ts";

/** The build's statements as a run has them: read, or left unread for a reason. */
const Read: Schema.TaggedStruct<"Read", { readonly manifest: typeof Manifest }> =
  Schema.TaggedStruct("Read", { manifest: Manifest });

const Unread = Schema.TaggedStruct("Unread", { because: Schema.String });

// Annotated, as each schema below is, so the declarations name the schemas they are made of
// instead of writing each out again.
export const StatementsRead: Schema.toTaggedUnion<"_tag", readonly [typeof Read, typeof Unread]> =
  Schema.Union([Read, Unread]).pipe(Schema.toTaggedUnion("_tag"));

export type StatementsRead = typeof StatementsRead.Type;

// The selectors of the call's own options, each of which must match: those of `Defaults` serve
// every page, and a page without what one names is no mistake.
const Own: Schema.Struct<{
  readonly exclude: Schema.NullOr<Schema.String>;
  readonly checkedByEye: Schema.$Array<Schema.String>;
}> = Schema.Struct({
  exclude: Schema.NullOr(Schema.String),
  checkedByEye: Schema.Array(Schema.String),
});

export const Request: Schema.Struct<{
  readonly captureBoxes: Schema.optionalKey<Schema.Boolean>;
  readonly options: typeof OptionsSchema;
  readonly statements: typeof StatementsRead;
  readonly own: typeof Own;
}> = Schema.Struct({
  captureBoxes: Schema.optionalKey(Schema.Boolean),
  options: OptionsSchema,
  statements: StatementsRead,
  own: Own,
});

export interface Request extends Schema.Schema.Type<typeof Request> {}

/** The page a run measured: where it was, and what the browser emulated. */
export const AuditedPage = Schema.Struct({
  /**
   * Where the page was, to reproduce the run: its URL under Playwright; under Vitest, the test
   * file, relative to the project's root, and the instance that ran it.
   */
  where: Schema.String,
  scheme: Schema.Literals(["light", "dark"]),
  reducedMotion: Schema.Boolean,
  forcedColors: Schema.Boolean,
  pointer: Schema.Literals(["fine", "coarse", "none"]),
  /** The viewport's width in CSS px, a scrollbar's included, as media queries read it. */
  width: Schema.Finite,
  /** The viewport's height in CSS px. */
  height: Schema.Finite,
});

export interface AuditedPage extends Schema.Schema.Type<typeof AuditedPage> {}

export const Subject = Schema.TaggedUnion({
  Id: { id: Schema.String },
  Selector: { selector: Schema.String },
  Page: {},
});

export type Subject = typeof Subject.Type;

export interface ObservationSchema extends Schema.Struct<{
  readonly subject: typeof Subject;
  readonly finding: typeof Finding;
}> {}

export const Observation: ObservationSchema = Schema.Struct({ subject: Subject, finding: Finding });

export interface Observation extends Schema.Schema.Type<typeof Observation> {}

export const InapplicableReason = Schema.Literals([
  "notStrict",
  "noReducedMotion",
  "noForcedColors",
]);

export type InapplicableReason = typeof InapplicableReason.Type;

const rule = { rule: RuleName };

export const RuleCoverage: Schema.TaggedUnion<{
  readonly Checked: Schema.TaggedStruct<"Checked", typeof rule>;
  readonly Excluded: Schema.TaggedStruct<"Excluded", typeof rule>;
  readonly Inapplicable: Schema.TaggedStruct<
    "Inapplicable",
    {
      readonly rule: typeof RuleName;
      readonly reason: typeof InapplicableReason;
    }
  >;
  readonly Unchecked: Schema.TaggedStruct<
    "Unchecked",
    {
      readonly rule: typeof RuleName;
      readonly because: Schema.String;
    }
  >;
}> = Schema.TaggedUnion({
  Checked: rule,
  Excluded: rule,
  Inapplicable: { ...rule, reason: InapplicableReason },
  Unchecked: { ...rule, because: Schema.String },
});

export type RuleCoverage = typeof RuleCoverage.Type;

export const StatementCoverage = Schema.Union([
  Schema.TaggedStruct("Read", {
    version: Schema.Literal(1),
    stylesheet: Schema.NullOr(Schema.String),
  }),
  Unread,
]).pipe(Schema.toTaggedUnion("_tag"));

export type StatementCoverage = typeof StatementCoverage.Type;

export const statementCoverageOf = (statements: StatementsRead): StatementCoverage =>
  StatementsRead.match(statements, {
    Read: ({ manifest }) =>
      StatementCoverage.cases.Read.make({
        version: manifest.version,
        stylesheet: manifest.stylesheet,
      }),
    Unread: (unread) => unread,
  });

// Both the program and the report validator use these predicates.
export const coverageOf = (
  options: Pick<Options, "level"> & { readonly rules?: ReadonlyArray<RuleName> | undefined },
  page: Pick<AuditedPage, "reducedMotion" | "forcedColors">,
  statements: StatementCoverage,
): ReadonlyArray<RuleCoverage> =>
  RuleName.literals.map((rule) => {
    const cases = RuleCoverage.cases;

    if (options.rules !== undefined && !options.rules.includes(rule))
      return cases.Excluded.make({ rule });

    if (rule === "Motion") {
      if (options.level === "AA") return cases.Inapplicable.make({ rule, reason: "notStrict" });

      if (!page.reducedMotion) return cases.Inapplicable.make({ rule, reason: "noReducedMotion" });
    }

    if (rule === "State" && !page.forcedColors)
      return cases.Inapplicable.make({ rule, reason: "noForcedColors" });

    if ((rule === "Nesting" || rule === "Statement") && Predicate.isTagged(statements, "Unread")) {
      return cases.Unchecked.make({ rule, because: statements.because });
    }

    return cases.Checked.make({ rule });
  });

export const Box = Schema.Struct({
  x: Schema.Finite,
  y: Schema.Finite,
  width: Schema.Finite,
  height: Schema.Finite,
});

export type Box = typeof Box.Type;

export const Viewport = Schema.Struct({ width: Schema.Finite, height: Schema.Finite });

const Measured: Schema.TaggedStruct<
  "Measured",
  {
    readonly viewport: typeof Viewport;
    readonly boxes: Schema.$Array<Schema.NullOr<typeof Box>>;
    readonly observations: Schema.$Array<typeof Observation>;
    readonly coverage: Schema.$Array<typeof RuleCoverage>;
    readonly page: typeof AuditedPage;
  }
> = Schema.TaggedStruct("Measured", {
  viewport: Viewport,
  boxes: Schema.Array(Schema.NullOr(Box)),
  observations: Schema.Array(Observation),
  coverage: Schema.Array(RuleCoverage),
  page: AuditedPage,
}).check(
  Schema.makeFilter(
    ({ boxes, observations }) =>
      boxes.length === observations.length || "Expected one box per observation.",
  ),
);

const Refused: Schema.TaggedStruct<"Refused", { readonly reason: typeof AuditErrorReason }> =
  Schema.TaggedStruct("Refused", { reason: AuditErrorReason });

export type Measurement = Omit<typeof Measured.Type, "_tag">;

export const Response: Schema.toTaggedUnion<"_tag", readonly [typeof Measured, typeof Refused]> =
  Schema.Union([Measured, Refused]).pipe(Schema.toTaggedUnion("_tag"));

export const RequestJson: Schema.fromJsonString<typeof Request> = Schema.fromJsonString(Request);

export const ResponseJson: Schema.fromJsonString<typeof Response> = Schema.fromJsonString(Response);

/**
 * The page's program under `globalThis[Symbol.for(key)]`, one per build of the package: a page
 * may hold the programs of two builds, and each host finds its own.
 */
export const keyPrefix = "@kutur-kit/strict-css/audit@";

/** What the page's registry offers a host. */
export interface Registry {
  /**
   * One more holder of the motion recorder; the first starts it. Gives the holders there are
   * now: a host that is not the first refuses to serve the page.
   */
  readonly acquire: () => number;
  /** One holder fewer; the last stops the recorder. */
  readonly release: () => void;
  /**
   * One run: a request as JSON in, a response as JSON out. Never rejects. `host` names the host,
   * whose `capture` gives the page a screenshot of a rectangle of its viewport; `where` says
   * where the page is, where the host knows it better than the page's URL does.
   */
  readonly run: (
    request: string,
    pixels: {
      readonly host: string;
      readonly capture: Capture;
      readonly where?: string | undefined;
    },
    signal?: AbortSignal,
  ) => Promise<string>;
}
