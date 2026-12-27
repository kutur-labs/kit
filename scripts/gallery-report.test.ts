// The step of ci.yml's `gallery-report` job that decides which parts' audit reports it joins. It
// runs in the workflow itself, before the repository is checked out, so this test runs the script
// that ci.yml holds, with a `gh` that answers as GitHub's API does.
//
// The script runs in bash and reads the API's answers with jq, which the test takes from the PATH,
// so `pnpm check` fails on a machine that lacks either. GitHub's Ubuntu runners have both, and
// macOS has had jq in /usr/bin since macOS 15.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { test, type TestContext } from "node:test";

import * as Schema from "effect/Schema";

import { readWorkflow } from "./workflow-yaml.ts";

const Step = Schema.Struct({
  id: Schema.optional(Schema.String),
  name: Schema.optional(Schema.String),
  uses: Schema.optional(Schema.String),
  run: Schema.optional(Schema.String),
  env: Schema.optional(Schema.Record(Schema.String, Schema.String)),
  with: Schema.optional(Schema.Record(Schema.String, Schema.Unknown)),
});

const Workflow = Schema.Struct({
  jobs: Schema.Record(
    Schema.String,
    Schema.Struct({
      name: Schema.optional(Schema.String),
      strategy: Schema.optional(
        Schema.Struct({
          matrix: Schema.optional(Schema.Record(Schema.String, Schema.Unknown)),
        }),
      ),
      steps: Schema.optional(Schema.Array(Step)),
    }),
  ),
});

const { jobs: workflowJobs } = await readWorkflow(".github/workflows/ci.yml", Workflow);

const stepsOf = (job: string) => workflowJobs[job]?.steps ?? [];
const reportSteps = stepsOf("gallery-report");
const listing = reportSteps.find(({ id }) => id === "parts");
const upload = stepsOf("gallery").find(({ id }) => id === "audit");

await test("the step checks the parts' uploads by their names, before the checkout", () => {
  assert.ok(listing?.run !== undefined && upload !== undefined);

  // What the script takes for granted of the job that uploads each part.
  assert.equal(workflowJobs["gallery"]?.name, "gallery (${{ matrix.part }})");
  assert.deepEqual(workflowJobs["gallery"]?.strategy?.matrix?.["part"], ["part-1", "part-2"]);
  assert.equal(upload.with?.["name"], "gallery-audit-${{ matrix.part }}");
  assert.equal(listing.env?.["UPLOAD"], upload.name);
  assert.equal(listing.env?.["PART_1"], "${{ needs.gallery.outputs.part-1 }}");
  assert.equal(listing.env?.["PART_2"], "${{ needs.gallery.outputs.part-2 }}");
  assert.equal(listing.env?.["RUN_ATTEMPT"], "${{ github.run_attempt }}");
  assert.equal(listing.env?.["RUN_ID"], "${{ github.run_id }}");
  assert.equal(listing.env?.["GH_REPO"], "${{ github.repository }}");
  assert.equal(listing.env?.["GH_TOKEN"], "${{ github.token }}");

  // The step holds the token: no code of the repository may have run before it.
  const checkout = reportSteps.findIndex(({ uses }) => uses?.startsWith("actions/checkout@"));

  assert.ok(checkout > reportSteps.indexOf(listing));
});

const repository = "kutur-labs/kit";
const runId = 52079592563;
const attempt = 2;
const sha = "a434bd4363044966d93c268d460f75a09995f96e";
const uploadName = upload?.name ?? "";

type JobStep = Readonly<{
  name: string;
  status: string;
  conclusion: string | null;
  number: number;
}>;

type Job = Readonly<{
  id: number;
  run_id: number;
  run_attempt: number;
  name: string;
  status: string;
  conclusion: string | null;
  head_sha: string | null;
  started_at: string;
  steps: ReadonlyArray<JobStep>;
}>;

type Artifact = Readonly<{
  id: number;
  name: string;
  expired: boolean;
  created_at: string;
  workflow_run: Readonly<{ id: number; head_sha: string | null }>;
}>;

let jobIds = 161035440636;

// A job as the API lists it: one kept from an earlier attempt has that attempt's steps and times.
const job = (
  name: string,
  {
    started = "2026-12-27T08:18:24Z",
    uploaded,
  }: Readonly<{ started?: string; uploaded?: Partial<JobStep> }> = {},
): Job => ({
  id: jobIds++,
  run_id: runId,
  run_attempt: attempt,
  name,
  status: "completed",
  conclusion: "failure",
  head_sha: sha,
  started_at: started,
  steps: [
    { name: "Set up job", status: "completed", conclusion: "success", number: 1 },
    {
      name: uploadName,
      status: "completed",
      conclusion: "success",
      number: 10,
      ...uploaded,
    },
  ],
});

const artifact = (id: number, part: string, fields: Partial<Artifact> = {}): Artifact => ({
  id,
  name: `gallery-audit-${part}`,
  expired: false,
  created_at: "2026-12-27T08:26:27Z",
  workflow_run: { id: runId, head_sha: sha },
  ...fields,
});

const part1 = 17963254699;
const part2 = 17964328929;

// Part 1 kept from attempt 1, part 2 run again in this one, beside jobs of other names.
const kept = job("gallery (part-1)", { started: "2026-12-27T08:11:14Z" });
const browser = job("browser (gallery)");
const report = job("gallery-report", { uploaded: { name: "Other" } });

const keptArtifact = artifact(part1, "part-1", { created_at: "2026-12-27T08:12:04Z" });
const artifacts = [keptArtifact, artifact(part2, "part-2")];

type Listing = Readonly<{
  /** Each page of the attempt's jobs, or none where the list fails. */
  pages?: ReadonlyArray<ReadonlyArray<Job>> | undefined;
  /** The total each page gives, where it is not the number of the jobs. */
  total?: number;
  artifacts?: ReadonlyArray<Artifact>;
  /** The ids of artifacts that the API answers with a page that is no JSON. */
  unreadable?: ReadonlyArray<number>;
  /** Ids that the API answers with another artifact. */
  answers?: ReadonlyArray<readonly [number, Artifact]>;
  parts?: readonly [string, string];
}>;

const fixture = (request: string) => request.replaceAll(/[^\w-]/g, "_");

// Runs the step's script as the runner does, where `gh` answers each request it has a fixture
// for, and gives what it wrote to the step's outputs and the annotations it printed.
const listParts = async (t: TestContext, listing: Listing) => {
  const { run = "" } = reportSteps.find(({ id }) => id === "parts") ?? {};
  await mkdir("scratchpad", { recursive: true });
  const root = resolve(await mkdtemp("scratchpad/gallery-report-"));
  t.after(() => rm(root, { recursive: true, force: true }));

  const fixtures = join(root, "fixtures");
  const bin = join(root, "bin");
  const output = join(root, "output");

  await mkdir(fixtures);
  await mkdir(bin);
  await writeFile(output, "");
  await writeFile(join(root, "step.sh"), run);
  await writeFile(
    join(bin, "gh"),
    [
      "#!/bin/sh",
      `file="$GH_FIXTURES/$(printf '%s' "$*" | tr -c 'A-Za-z0-9_-' '_')"`,
      'if [ -f "$file" ]; then cat "$file"; else echo "gh: Not Found (HTTP 404)" >&2; exit 1; fi',
      "",
    ].join("\n"),
  );
  await chmod(join(bin, "gh"), 0o755);

  const { pages } = listing;

  if (pages !== undefined) {
    const total = listing.total ?? pages.flat().length;

    await writeFile(
      join(
        fixtures,
        fixture(
          `api --paginate --slurp repos/${repository}/actions/runs/${runId}/attempts/${attempt}/jobs?per_page=100`,
        ),
      ),
      JSON.stringify(pages.map((jobs) => ({ total_count: total, jobs }))),
    );
  }

  const bodies = [
    ...(listing.artifacts ?? artifacts).map((body) => [body.id, JSON.stringify(body)] as const),
    ...(listing.unreadable ?? []).map((id) => [id, "<html>"] as const),
    ...(listing.answers ?? []).map(([id, body]) => [id, JSON.stringify(body)] as const),
  ];

  for (const [id, body] of bodies) {
    await writeFile(
      join(fixtures, fixture(`api repos/${repository}/actions/artifacts/${id}`)),
      body,
    );
  }

  const [first, second] = listing.parts ?? [`${part1}`, `${part2}`];

  // The `gh` above first on the PATH, and bash and jq where the PATH has them.
  const script = 'PATH="$GH_BIN:$PATH" exec bash -e "$0"';

  const result = spawnSync("bash", ["-c", script, join(root, "step.sh")], {
    encoding: "utf8",
    env: {
      ...process.env,
      GH_BIN: bin,
      GH_FIXTURES: fixtures,
      GITHUB_OUTPUT: output,
      GH_TOKEN: "unused",
      GH_REPO: repository,
      RUN_ID: `${runId}`,
      RUN_ATTEMPT: `${attempt}`,
      PART_1: first,
      PART_2: second,
      UPLOAD: uploadName,
    },
  });

  const written = await readFile(output, "utf8");

  return {
    status: result.status,
    ids: /^ids=(.*)$/m.exec(written)?.[1],
    annotations: result.stdout.split("\n").filter((line) => line.startsWith("::")),
  };
};

await test("a part's report counts where this attempt's job of it uploaded it, kept or run again", async (t) => {
  // Over two pages, as the API gives more than a hundred jobs.
  const accepted = await listParts(t, {
    pages: [
      [kept, browser],
      [job("gallery (part-2)"), report],
    ],
  });

  assert.deepEqual(accepted, { status: 0, ids: `${part1},${part2}`, annotations: [] });

  // In a run of release.yml, which calls ci.yml from its job `verify`.
  const released = await listParts(t, {
    pages: [
      [
        job("verify / gallery (part-1)"),
        job("verify / gallery (part-2)"),
        job("verify / gallery-report"),
      ],
    ],
    artifacts: [artifact(part1, "part-1"), artifact(part2, "part-2")],
  });

  assert.deepEqual(released, { status: 0, ids: `${part1},${part2}`, annotations: [] });
});

// Each is a job of part 2 whose output kept the id of its earlier attempt, or whose artifact is
// not the one its upload made.
await test("a part's id is left out where this attempt does not show its upload made it", async (t) => {
  const lost = { ...job("gallery (part-2)"), steps: [] };

  const cases: ReadonlyArray<readonly [string, Listing, RegExp]> = [
    ["a lost runner listed no steps", { pages: [[kept, lost]] }, /lists 0 steps named/],
    [
      // As GitHub listed it in 52085564858, attempt 2, once it had cancelled the job.
      "a lost runner left the upload pending",
      {
        pages: [
          [kept, job("gallery (part-2)", { uploaded: { status: "pending", conclusion: null } })],
        ],
      },
      /upload in this attempt is pending, with no conclusion/,
    ],
    [
      "the upload was skipped",
      { pages: [[kept, job("gallery (part-2)", { uploaded: { conclusion: "skipped" } })]] },
      /upload in this attempt is completed, skipped/,
    ],
    [
      "the upload was cancelled",
      { pages: [[kept, job("gallery (part-2)", { uploaded: { conclusion: "cancelled" } })]] },
      /completed, cancelled/,
    ],
    [
      "no job is of the part",
      { pages: [[kept, browser, report]] },
      /has 0 jobs named gallery \(part-2\)/,
    ],
    [
      "two jobs are of the part",
      { pages: [[kept, job("gallery (part-2)"), job("verify / gallery (part-2)")]] },
      /has 2 jobs named gallery \(part-2\)/,
    ],
    [
      "the artifact is gone",
      { pages: [[kept, job("gallery (part-2)")]], artifacts: [keptArtifact] },
      /artifact 17964328929 could not be looked up/,
    ],
    [
      "the artifact was made before the job started",
      {
        pages: [[kept, job("gallery (part-2)")]],
        artifacts: [
          keptArtifact,
          artifact(part2, "part-2", { created_at: "2026-12-27T08:16:46Z" }),
        ],
      },
      /made at 2026-12-27T08:16:46Z, before its job started at 2026-12-27T08:18:24Z/,
    ],
    [
      "the artifact is of the other part",
      {
        pages: [[kept, job("gallery (part-2)")]],
        artifacts: [keptArtifact, artifact(part2, "part-1")],
      },
      /is named gallery-audit-part-1/,
    ],
    [
      "the artifact has expired",
      {
        pages: [[kept, job("gallery (part-2)")]],
        artifacts: [keptArtifact, artifact(part2, "part-2", { expired: true })],
      },
      /has expired/,
    ],
    [
      "the artifact is of another run",
      {
        pages: [[kept, job("gallery (part-2)")]],
        artifacts: [
          keptArtifact,
          artifact(part2, "part-2", { workflow_run: { id: 1, head_sha: sha } }),
        ],
      },
      /is of run 1\./,
    ],
    [
      "the artifact is of another commit",
      {
        pages: [[kept, job("gallery (part-2)")]],
        artifacts: [
          keptArtifact,
          artifact(part2, "part-2", { workflow_run: { id: runId, head_sha: "b" } }),
        ],
      },
      /is of commit b, and its job of a434bd/,
    ],
    [
      "the lookup gives another artifact",
      {
        pages: [[kept, job("gallery (part-2)")]],
        artifacts: [keptArtifact],
        answers: [[part2, artifact(1, "part-2")]],
      },
      /lookup of its artifact 17964328929 gave artifact 1\./,
    ],
    [
      // Where neither names one, the two would be equal.
      "the job names no commit",
      {
        pages: [[kept, { ...job("gallery (part-2)"), head_sha: null }]],
        artifacts: [
          keptArtifact,
          artifact(part2, "part-2", { workflow_run: { id: runId, head_sha: null } }),
        ],
      },
      /job in this attempt gives no commit/,
    ],
    [
      "the artifact cannot be read",
      {
        pages: [[kept, job("gallery (part-2)")]],
        artifacts: [keptArtifact],
        unreadable: [part2],
      },
      /Its job and artifact could not be checked/,
    ],
    [
      "the id is not a number",
      { pages: [[kept, job("gallery (part-2)")]], parts: [`${part1}`, "17964328929,1"] },
      /gave "17964328929,1" as the id/,
    ],
  ];

  for (const [name, listing, reason] of cases) {
    const { status, ids, annotations } = await listParts(t, listing);

    assert.equal(status, 0, name);
    assert.equal(ids, `${part1}`, name);
    assert.equal(annotations.length, 1, name);
    assert.match(
      annotations[0] ?? "",
      /^::warning title=The audit report of part-2 was left out::/,
    );
    assert.match(annotations[0] ?? "", reason, name);
  }
});

await test("a part that gave no id is left to the join, which names it", async (t) => {
  for (const missing of ["none", ""]) {
    assert.deepEqual(
      await listParts(t, {
        pages: [[kept, job("gallery (part-2)")]],
        parts: [`${part1}`, missing],
      }),
      { status: 0, ids: `${part1}`, annotations: [] },
    );
  }

  assert.deepEqual(
    await listParts(t, { pages: [[kept, job("gallery (part-2)")]], parts: ["none", "none"] }),
    { status: 0, ids: "", annotations: [] },
  );
});

await test("the step fails, and lists no part, where it cannot list every job", async (t) => {
  const jobs = [kept, job("gallery (part-2)")];

  const cases: ReadonlyArray<readonly [string, Listing, RegExp]> = [
    ["the list fails", { pages: undefined }, /could not be listed/],
    ["a page is missing", { pages: [jobs], total: 3 }, /is incomplete/],
    ["a job is on two pages", { pages: [jobs, [kept]], total: 3 }, /is incomplete/],
  ];

  for (const [name, listing, reason] of cases) {
    const { status, ids, annotations } = await listParts(t, listing);

    assert.notEqual(status, 0, name);
    assert.equal(ids, undefined, name);
    assert.match(annotations.join("\n"), reason, name);
  }
});
