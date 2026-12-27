// How a report takes the place of an earlier one in a directory that may hold more than reports.
import * as NodeServices from "@effect/platform-node/NodeServices";
import { layer } from "@effect/vitest";
import { Effect, FileSystem, Path } from "effect";

import { type AuditReport, replaceReport, reportIn } from "./report.ts";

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

// Writes the files of a report, each but those whose text is undefined.
const writeParts = Effect.fn(function* (
  report: AuditReport,
  texts: Readonly<{ json?: string; html?: string; screenshot?: string }>,
) {
  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;

  yield* fileSystem.makeDirectory(report.artifacts, { recursive: true });

  const files = [
    [path.join(report.artifacts, "page.png"), texts.screenshot],
    [report.html, texts.html],
    [report.json, texts.json],
  ] as const;

  for (const [file, text] of files) {
    yield* text === undefined ? Effect.void : fileSystem.writeFileString(file, text);
  }
});

// A directory with an earlier report, its run's snapshots, and a file that is no part of it.
const earlier = Effect.fn(function* () {
  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const directory = yield* fileSystem.makeTempDirectoryScoped();
  const report = reportIn(directory);

  yield* writeParts(report, { json: "earlier", html: "earlier", screenshot: "earlier" });
  yield* fileSystem.makeDirectory(report.snapshots);
  yield* fileSystem.writeFileString(path.join(report.snapshots, "run.json"), "earlier");
  yield* fileSystem.writeFileString(path.join(directory, "notes.txt"), "kept");

  return { directory, report, before: yield* filesOf(directory) };
});

layer(NodeServices.layer)("a report put in place of another", (it) => {
  it.effect("replaces each file of the earlier one, and nothing else", ({ expect }) =>
    Effect.gen(function* () {
      const { directory, report } = yield* earlier();

      yield* replaceReport(report, (written) =>
        writeParts(written, { json: "new", html: "new", screenshot: "new" }),
      );

      expect(yield* filesOf(directory)).toEqual(
        new Map([
          ["artifacts", "a directory"],
          ["artifacts/page.png", "new"],
          ["notes.txt", "kept"],
          ["report.html", "new"],
          ["report.json", "new"],
        ]),
      );
    }),
  );

  // The new report lacks its HTML, so the move of its screenshots into place has been made, and
  // that of its HTML fails.
  it.effect("leaves the earlier one as it was where a move into place fails", ({ expect }) =>
    Effect.gen(function* () {
      const { directory, report, before } = yield* earlier();

      const error = yield* Effect.flip(
        replaceReport(report, (written) => writeParts(written, { json: "new", screenshot: "new" })),
      );

      expect(error.message).toContain("report.html");
      expect(yield* filesOf(directory)).toEqual(before);
    }),
  );
});
