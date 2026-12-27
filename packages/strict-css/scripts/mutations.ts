// Run each mutation against one regression test in an isolated copy. The page
// bundle and the host must come from the same source, including on failure.
import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { Schema } from "effect";

const host = "src/Audit.ts";

const page = "src/internal/audit/page/";

const text = page + "text-contract.ts";

const ink = page + "state-paint.ts";

const keys = "both directions across the tablist";

const panels = "rejects clipped panels";

const gradient = "rejects faint ink";

const mutations = [
  [
    "nested action",
    "deeply wrapped actions",
    page + "controls.ts",
    "includeWrapped(scope, groups, controls);",
    "",
  ],
  [
    "excluded member",
    "honors exclusions",
    page + "controls.ts",
    "group.exclude ? root.querySelectorAll(group.items) : items",
    "items",
  ],
  [
    "native label",
    "native action input ink in light",
    page + "optical.ts",
    "node.matches(inputAction) ||",
    "",
  ],
  ["icon key", "narrow shortcut glyphs", page + "controls.ts", "helper(parent) ||", ""],
  [
    "key width",
    "discovers shortcut keys",
    page + "controls.ts",
    "Math.abs(width - height) > tolerance",
    "false",
  ],
  ["coverage", "discovers shortcut keys", host, "uncovered.push(entry);", ""],
  [
    "ink center",
    "measures ink centering",
    page + "optical.ts",
    "Math.abs(delta) > (options.tolerance ?? 2)",
    "false",
  ],
  ["ink density", "measures ink centering", page + "optical.ts", "ratio < minimum", "false"],
  ["opacity group", "composited label ink", ink, 'style.opacity !== "1" ||', ""],
  ["opaque cover", "detects an opaque cover", text, "!bounds || uncovered(boxes)", "true"],
  [
    "covered suffix",
    "throughout a partially covered",
    ink,
    "glyphs.length ? glyphs : labelBoxes(item)",
    "labelBoxes(item)",
  ],
  [
    "empty graphic",
    "declared text, icon",
    page + "geometry-pixels.ts",
    "if (!painted)",
    "if (false)",
  ],
  ["entry focus", keys, host, "entry?.focused &&", "entry &&"],
  [
    "entry selection",
    keys,
    host,
    "yield* keySelection(before, after, stop, false, false, false, enter);",
    "",
  ],
  ["exit trap", keys, host, "yield* trapped ? keyboardFailure", "yield* false ? keyboardFailure"],
  ["stop cleanup", keys, host, "await documentRoot.evaluate(removeStops);", ""],
  [
    "reverse traversal",
    "every reverse arrow edge",
    host,
    "for (const target of reverse)",
    "for (const target of reverse.slice(0, 1))",
  ],
  ["clip path", panels, text, "!path || reachesPath(node, shown, full)", "true"],
  ["clip bounds", panels, text, "return area(shown) &&", "return true &&"],
  ["matched range", "matched panel fragment", text, "!visiblePanelBox(node, box, true)", "false"],
  [
    "opacity",
    "vanished label",
    text,
    "opacityProperty: true }) &&",
    "opacityProperty: false }) &&",
  ],
  [
    "missing icon",
    "declared text, icon",
    text,
    "graphics(item).length > 0 && matches(accessible)",
    "matches(accessible)",
  ],
  [
    "peak contrast",
    gradient,
    ink,
    "glyphsOf(box, image, bare, ink, probe)?.contrast ?? 1",
    "peakContrast(image, box)",
  ],
  [
    "missing glyphs",
    gradient,
    ink,
    "glyphsOf(box, image, bare, ink, probe)",
    "glyphsOf(box, image, bare, ink)",
  ],
  [
    "two-pixel intrusion",
    "one or two painted pixels",
    page + "geometry-pixels.ts",
    "!repeated.some((other) => other._tag === issue._tag && other.at === issue.at)",
    "true",
  ],
] as const;

const expected: Record<(typeof mutations)[number][0], RegExp> = {
  "nested action": /expected .*to deeply equal .*#field/,
  "excluded member": /expected .*kind: .group.*to deeply equal/,
  "native label": /visible ink expected 1, measured 0/,
  "icon key": /Audit missed stretched icon key/,
  "key width": /Audit missed stretched keycap|to contain .Keycap./,
  coverage: /Audit missed undeclared toolbar/,
  "ink center": /Audit missed off-center icon ink/,
  "ink density": /Audit missed sparse icon/,
  "opacity group": /Audit missed low composited contrast/,
  "opaque cover": /Audit missed #first/,
  "covered suffix": /expected .*to include .LabelContrast./,
  "empty graphic": /Audit missed b.firstChild.innerHTML/,
  "entry focus": /Tab enters/,
  "entry selection": /Tab selection/,
  "exit trap": /Tab leaves/,
  "stop cleanup": /Keyboard audit already active/,
  "reverse traversal": /Audit missed ArrowRight|expected .*#c.*to deeply equal/i,
  "clip path": /Audit missed #first\{clip-path|controlled panel visible/,
  "clip bounds": /controlled panel visible|Audit missed section\{overflow/,
  "matched range": /Audit missed width:/,
  opacity: /opacity:0.*LabelVisibility/,
  "missing icon": /Audit missed b\.firstChild/,
  "peak contrast": /half of H is black on black/,
  "missing glyphs": /half of H is black on black/,
  "two-pixel intrusion": /Audit missed paint intrusion/,
};

const results = Schema.decodeSync(
  Schema.fromJsonString(
    Schema.Struct({
      testResults: Schema.Array(
        Schema.Struct({
          assertionResults: Schema.Array(
            Schema.Struct({
              fullName: Schema.String,
              status: Schema.String,
              failureMessages: Schema.Array(Schema.String),
            }),
          ),
        }),
      ),
    }),
  ),
);

const root = path.join(import.meta.dirname, "..");

const scratch = path.join(root, "scratchpad");

mkdirSync(scratch, { recursive: true });

const copy = mkdtempSync(path.join(scratch, "mutations-"));

const vitest = fileURLToPath(new URL("./vitest.mjs", import.meta.resolve("vitest/package.json")));

const report = path.join(copy, "report.json");

const run = (tests: readonly string[]) => {
  const build = spawnSync(process.execPath, ["scripts/audit-page.ts", "dist"], {
    cwd: copy,
    stdio: "inherit",
    timeout: 60_000,
    killSignal: "SIGKILL",
  });

  if (build.status !== 0) throw build.error ?? new Error("Could not build the page audit");
  rmSync(report, { force: true });

  const result = spawnSync(
    process.execPath,
    [
      vitest,
      "run",
      "--config",
      "vitest.built.config.ts",
      "--reporter=json",
      "--outputFile",
      report,
      "-t",
      "chromium.*(" + tests.join("|") + ")",
    ],
    { cwd: copy, encoding: "utf8", timeout: 180_000, killSignal: "SIGKILL" },
  );

  if (result.error) throw result.error;
  const diagnostic = [result.signal, result.stderr, result.stdout].filter(Boolean).join("\n");

  if (result.signal || !existsSync(report) || (result.status !== 0 && result.status !== 1))
    throw new Error("Vitest could not run " + tests.join(", ") + "\n" + diagnostic);

  const ran = results(readFileSync(report, "utf8"))
    .testResults.flatMap((suite) => suite.assertionResults)
    .filter((entry) => entry.status === "passed" || entry.status === "failed");

  if (
    ran.length !== tests.length ||
    !tests.every((name) => ran.some((entry) => entry.fullName.includes(name)))
  )
    throw new Error(
      "Missing or ambiguous mutation test: " +
        tests.join(", ") +
        "\n" +
        diagnostic +
        "\n" +
        readFileSync(report, "utf8").slice(-1800),
    );
  const failures = ran.filter((entry) => entry.status === "failed");

  if (result.status !== Number(failures.length > 0))
    throw new Error(result.stderr || "Unexpected Vitest exit");

  if (failures.some((entry) => !entry.failureMessages.length))
    throw new Error("Vitest supplied no failure message");

  return failures.flatMap((entry) => entry.failureMessages);
};

try {
  for (const name of [
    "package.json",
    "src",
    "scripts/audit-page.ts",
    "vitest.built.config.ts",
    "test/built/audit-driver.ts",
    "test/built/audit-host.ts",
    "test/built/audit-host-chromium.test.ts",
    "test/untyped.ts",
  ])
    cpSync(path.join(root, name), path.join(copy, name), { recursive: true });
  mkdirSync(path.join(copy, "dist"));
  const baseline = run([...new Set(mutations.map(([, test]) => test))]);

  if (baseline.length) throw new Error("Baseline failed: " + baseline.join("\n"));
  const survivors: string[] = [];

  for (const [name, test, file, from, to] of mutations) {
    const target = path.join(copy, file);
    const original = readFileSync(target, "utf8");

    if (original.split(from).length !== 2) throw new Error("Stale or ambiguous mutation: " + name);
    writeFileSync(target, original.replace(from, to));
    const failures = run([test]);
    writeFileSync(target, original);

    if (!failures.length) survivors.push(name);
    else if (!failures.every((message) => expected[name].test(message.split("\n    at ")[0] ?? "")))
      throw new Error("Unexpected failure for " + name + ": " + failures.join("\n"));
    process.stdout.write((failures.length ? "Detected " : "Survived ") + name + "\n");
  }

  if (survivors.length) throw new Error("Surviving mutations: " + survivors.join(", "));
} finally {
  rmSync(copy, { recursive: true, force: true });
}
