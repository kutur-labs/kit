// Joins the audit reports of the browser suite's parts, which CI runs on a runner each, into the
// report a run of the whole suite writes: `node test/join.ts <directory>` reads that directory's
// part-1/ and part-2/ and writes where STRICT_CSS_AUDIT_OUT says.
//
// It refuses what would make a report of less than the suite. CI compares a pull request's report
// with main's, and every page missing from it would read there as removed.
import * as NodeRuntime from "@effect/platform-node/NodeRuntime";
import * as NodeServices from "@effect/platform-node/NodeServices";
import * as Audit from "@kutur-kit/strict-css/Audit";
import { Console, Effect, FileSystem, Path, Predicate, Schema } from "effect";

import { audits } from "./browser/pages.ts";
import { parts } from "./parts.ts";
import { type AuditReport, configured, replaceReport, reportIn, writeReport } from "./report.ts";

export class JoinError extends Schema.TaggedError<JoinError, { readonly brand: unique symbol }>()(
  "JoinError",
  { message: Schema.String },
) {}

const refuse = (message: string) => Effect.fail(new JoinError({ message }));

type Part = Readonly<{
  name: string;
  snapshots: ReadonlyArray<Audit.Snapshot>;
  artifacts: string;
  /** The names of the screenshot files in `artifacts`. */
  files: ReadonlyArray<string>;
}>;

const readPart = Effect.fn(function* (directory: string, name: string) {
  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const { json, artifacts } = reportIn(path.join(directory, name));

  const { snapshots } = yield* Audit.readReport(json).pipe(
    Effect.catchIf(
      ({ reason }) => Predicate.isTagged(reason, "Missing"),
      () =>
        refuse(
          `${name} of the gallery's browser suite left no audit report: its job stopped before the suite ended, or the report it uploaded has expired`,
        ),
    ),
  );

  const files = yield* fileSystem.readDirectory(artifacts);

  return { name, snapshots, artifacts, files } satisfies Part;
});

const label = (name: string, variation: string | undefined) => `${name} (${variation})`;

const auditsOf = ({ snapshots }: Part) =>
  snapshots.map(({ name, page }) => label(name, Audit.variationOf(page)));

// Why no two parts can be joined that hold one thing, where two do.
const sharedIn = (
  parts: ReadonlyArray<Part>,
  kind: string,
  heldBy: (part: Part) => ReadonlyArray<string>,
) => {
  const partOf = new Map<string, string>();

  for (const part of parts) {
    for (const held of heldBy(part)) {
      const other = partOf.get(held);

      if (other !== undefined) return `${other} and ${part.name} both hold the ${kind} ${held}`;

      partOf.set(held, part.name);
    }
  }

  return undefined;
};

const missingIn = (parts: ReadonlyArray<Part>, expected: typeof audits) => {
  const held = new Set(parts.flatMap(auditsOf));

  const missing = expected
    .map(({ name, variation }) => label(name, variation))
    .filter((audit) => !held.has(audit));

  if (missing.length === 0) return undefined;

  const listed = missing.slice(0, 10).join(", ");
  const rest = missing.length > 10 ? ` and ${missing.length - 10} more` : "";

  return `${parts.map(({ name }) => name).join(" and ")} lack ${missing.length} of the suite's ${expected.length} audits, whose tests failed before they ended or did not run: ${listed}${rest}`;
};

// Why the parts are not one whole report, where they are not.
const issueOf = (parts: ReadonlyArray<Part>, expected: typeof audits) =>
  missingIn(parts, expected) ??
  sharedIn(parts, "audit", auditsOf) ??
  sharedIn(parts, "screenshot file", ({ files }) => files);

/**
 * Joins the reports of the parts named, each in a directory of `from`, into `to`, and gives the
 * number of audits in it. Fails, and leaves `to` as it was, where a part left none, where two
 * parts hold one audit or one screenshot file, where none holds one of `expected`, or where a
 * screenshot is missing.
 */
export const joinReports = Effect.fn("joinReports")(function* (
  from: string,
  names: ReadonlyArray<string>,
  expected: typeof audits,
  to: AuditReport,
) {
  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const read = yield* Effect.forEach(names, (name) => readPart(from, name));
  const issue = issueOf(read, expected);

  yield* issue === undefined ? Effect.void : refuse(issue);

  const screenshots = read.flatMap(({ artifacts, files }) =>
    files.map((file) => ({ artifacts, file })),
  );

  const snapshots = read.flatMap((part) => part.snapshots);

  yield* replaceReport(to, (joined) =>
    Effect.forEach(
      screenshots,
      ({ artifacts, file }) =>
        fileSystem.copyFile(path.join(artifacts, file), path.join(joined.artifacts, file)),
      { concurrency: 16, discard: true },
    ).pipe(Effect.andThen(writeReport(joined, snapshots))),
  );

  return snapshots.length;
});

const main = Effect.gen(function* () {
  const from = yield* Effect.fromNullishOr(process.argv[2]);
  const to = yield* Effect.fromNullishOr(yield* configured);
  const names = parts.map(({ name }) => name);
  const joined = yield* joinReports(from, names, audits, to);

  yield* Console.log(`Joined ${joined} audits of ${names.join(" and ")} into ${to.json}`);
}).pipe(
  Effect.catchTag("NoSuchElementError", () =>
    refuse(
      "Expected the directory of the parts' reports, and STRICT_CSS_AUDIT_OUT to name the joined one's.",
    ),
  ),
  // CI shows what a failed join printed on standard output as the job's error, so the reason is all
  // it prints there. A warning of Node's and the trace of a defect go to standard error.
  Effect.tapError(({ message }) => Console.log(message)),
  Effect.tapDefect((defect) => Console.error(defect)),
  Effect.provide(NodeServices.layer),
);

if (import.meta.main) NodeRuntime.runMain(main, { disableErrorReporting: true });
