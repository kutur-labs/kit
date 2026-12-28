// Decides whether a release may publish on the CI run that its push started, instead of calling
// ci.yml a second time. It accepts a run of ci.yml for this very push whose latest attempt has
// every job a `release: true` call runs, each succeeded. Anything else, a run that is missing,
// failed, cancelled, still running at the deadline, or that the API does not describe as
// expected, leaves the decision to the full call: the script never answers `verified` on an
// unknown.
//
// The push's run executes at least what the call executes: both see the same push event, so every
// condition on github.event_name, github.ref or the event's payload agrees, and both run every
// Turbo task with nothing restored (TURBO_FORCE). scripts/release-reuse.test.ts holds ci.yml and
// the setup action to that, and release.yml's `verify` and `publish` to their conditions. It lists
// each read of what can differ between the two, the call's inputs and secrets and the workflow's
// name and run, in ci.yml and every local action it uses, so a new read fails it until this
// argument is checked again.
import { execFile } from "node:child_process";
import { appendFile } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";
import { promisify } from "node:util";

import * as Match from "effect/Match";
import * as Schema from "effect/Schema";

import { readWorkflow } from "./workflow-yaml.ts";

const run = promisify(execFile);

export const ciPath = ".github/workflows/ci.yml";

const Scalar = Schema.Union([Schema.String, Schema.Finite, Schema.Boolean]);

// The two forms of a matrix that ci.yml uses: a list of `include` entries, or axes of values. A
// struct ignores keys it does not name, so `legs` counts them.
const Include = Schema.Struct({ include: Schema.Array(Schema.Record(Schema.String, Scalar)) });
const Matrix = Schema.Union([Include, Schema.Record(Schema.String, Schema.Array(Scalar))]);

// The part of ci.yml that names its jobs and says which a release call leaves out.
export const CiWorkflow = Schema.Struct({
  jobs: Schema.Record(
    Schema.String,
    Schema.Struct({
      name: Schema.optional(Schema.String),
      if: Schema.optional(Schema.String),
      strategy: Schema.optional(Schema.Struct({ matrix: Schema.optional(Matrix) })),
    }),
  ),
});

export type CiWorkflow = typeof CiWorkflow.Type;

type CiJob = CiWorkflow["jobs"][string];

export type ReleaseJobs = Readonly<{
  // The names of the jobs a release call runs, as a push's run names them.
  required: ReadonlyArray<string>;
  // The names of the jobs it leaves out. A push's run may hold them with any conclusion.
  skipped: ReadonlyArray<string>;
}>;

// The values of each leg of a matrix. Only a list of `include` entries alone or one axis alone is
// read; any other form would expand in ways this does not follow, so it throws.
function legs(id: string, matrix: typeof Matrix.Type) {
  const keys = Object.keys(matrix);

  if (keys.length !== 1) throw new Error(`The matrix of ${id} has ${keys.length} keys`);

  if (Schema.is(Include)(matrix))
    return matrix.include.map(
      (entry) => new Map(Object.entries(entry).map(([key, value]) => [key, String(value)])),
    );

  return Object.entries(matrix).flatMap(([key, values]) =>
    values.map((value) => new Map([[key, String(value)]])),
  );
}

// The names a push's run gives the job: one, or one per leg of its matrix. A matrix job whose name
// does not hold its values would be named by GitHub's own rule, which this does not follow.
function jobNames(id: string, job: CiJob) {
  const template = job.name ?? id;
  const matrix = job.strategy?.matrix;

  if (matrix === undefined) {
    if (template.includes("${{")) throw new Error(`The name of ${id} has an expression`);

    return [template];
  }

  if (!/\$\{\{\s*matrix\.[\w-]+\s*\}\}/.test(template))
    throw new Error(`The name of ${id} does not hold its matrix`);

  return legs(id, matrix).map((leg) => {
    const name = template.replaceAll(/\$\{\{\s*matrix\.([\w-]+)\s*\}\}/g, (_, key: string) => {
      const value = leg.get(key);

      if (value === undefined) throw new Error(`A leg of ${id} has no ${key}`);

      return value;
    });

    if (name.includes("${{")) throw new Error(`The name of ${id} has an expression`);

    return name;
  });
}

// Whether a release call skips the job. It does where `!inputs.release` is one of the terms the
// condition joins with `&&`, which makes the condition false there. A condition that mentions the
// input in any other way would need an evaluator, so it throws, and the release falls back to the
// full call.
function leftOutOfRelease(id: string, condition: string | undefined) {
  if (condition === undefined || !condition.includes("inputs.release")) return false;
  const expression = condition.trim().replace(/^\$\{\{([\s\S]*)\}\}$/, "$1");
  const terms = expression.split("&&").map((term) => term.trim());

  if (
    !expression.includes("||") &&
    terms.includes("!inputs.release") &&
    terms.filter((term) => term.includes("inputs.release")).length === 1
  )
    return true;
  throw new Error(`The condition of ${id} reads inputs.release in a way this does not follow`);
}

// The jobs a release waits for, read from ci.yml itself so that a job added there is required here
// too.
export function releaseJobs(workflow: CiWorkflow): ReleaseJobs {
  const required: Array<string> = [];
  const skipped: Array<string> = [];

  for (const [id, job] of Object.entries(workflow.jobs))
    (leftOutOfRelease(id, job.if) ? skipped : required).push(...jobNames(id, job));

  const names = [...required, ...skipped];
  const repeated = names.filter((name, index) => names.indexOf(name) !== index);

  if (repeated.length > 0) throw new Error(`ci.yml names more than one job ${repeated.join(", ")}`);

  // With nothing required, any run of the push would pass, even one that has not started.
  if (required.length === 0) throw new Error("ci.yml has no job that a release waits for");

  return { required, skipped };
}

// What GitHub's REST API answers, as much of it as the decision reads. Extra fields are ignored.
export const Run = Schema.Struct({
  id: Schema.Int,
  path: Schema.String,
  event: Schema.String,
  head_branch: Schema.NullOr(Schema.String),
  head_sha: Schema.String,
  status: Schema.NullOr(Schema.String),
  conclusion: Schema.NullOr(Schema.String),
  run_attempt: Schema.Int,
  repository: Schema.Struct({ full_name: Schema.String }),
  head_repository: Schema.NullOr(Schema.Struct({ full_name: Schema.String })),
});

const RunList = Schema.Struct({ total_count: Schema.Int, workflow_runs: Schema.Array(Run) });

export const Job = Schema.Struct({
  id: Schema.Int,
  run_id: Schema.Int,
  run_attempt: Schema.Int,
  name: Schema.String,
  status: Schema.String,
  conclusion: Schema.NullOr(Schema.String),
  head_sha: Schema.String,
});

const JobPage = Schema.Struct({ total_count: Schema.Int, jobs: Schema.Array(Job) });

export type Run = typeof Run.Type;

export type Job = typeof Job.Type;

export type Push = Readonly<{ repository: string; sha: string }>;

// A run with the jobs of its latest attempt.
export type Observed = Readonly<{ run: Run; jobs: ReadonlyArray<Job> }>;

export type Verdict =
  | Readonly<{ kind: "verified"; run: number; attempt: number }>
  // The push's run has not decided yet.
  | Readonly<{ kind: "pending"; reason: string }>
  // No run of the push is listed yet.
  | Readonly<{ kind: "missing"; reason: string }>
  | Readonly<{ kind: "refused"; reason: string }>;

export const isPushRun = (run: Run, push: Push) =>
  run.repository.full_name === push.repository &&
  run.head_repository?.full_name === push.repository &&
  run.path === ciPath &&
  run.event === "push" &&
  run.head_branch === "main" &&
  run.head_sha === push.sha;

// Why a run with no failed job is not verified yet, or undefined where nothing is left.
function unsettledBy(
  unknown: Job | undefined,
  missing: string | undefined,
  running: Job | undefined,
) {
  if (unknown !== undefined) return `it lists a job ${unknown.name} that ci.yml does not name`;

  if (missing !== undefined) return `it lists no job ${missing}`;

  if (running !== undefined) return `${running.name} is ${running.status}`;

  return undefined;
}

// Judges one run by the jobs of its latest attempt. A job that an attempt re-ran keeps its id
// from that attempt; one kept from an earlier attempt is listed in the latest with that attempt's
// number too, as GitHub listed run 52106529059's attempt 2.
export function judgeRun(observed: Observed, push: Push, expected: ReleaseJobs): Verdict {
  const { run, jobs } = observed;
  const label = `run ${run.id}, attempt ${run.run_attempt}`;

  if (!isPushRun(run, push))
    return { kind: "refused", reason: `${label} is not ci.yml's run of the push to main` };

  const foreign = jobs.find(
    (job) =>
      job.run_id !== run.id || job.run_attempt !== run.run_attempt || job.head_sha !== push.sha,
  );

  if (foreign !== undefined)
    return {
      kind: "refused",
      reason: `${label} lists job ${foreign.id} of run ${foreign.run_id}, attempt ${foreign.run_attempt}, commit ${foreign.head_sha}`,
    };
  const completed = run.status === "completed";
  const byName = (name: string) => jobs.filter((job) => job.name === name);

  const repeated = expected.required.find((name) => byName(name).length > 1);

  if (repeated !== undefined)
    return { kind: "refused", reason: `${label} has more than one job named ${repeated}` };

  const failed = jobs.find(
    (job) =>
      expected.required.includes(job.name) &&
      job.status === "completed" &&
      job.conclusion !== "success",
  );

  if (failed !== undefined)
    return {
      kind: "refused",
      reason: `${label}: ${failed.name} is ${failed.conclusion ?? "completed with no conclusion"}`,
    };

  // A run that waits for its concurrency group lists no jobs, and one that has not expanded a
  // matrix yet lists the job under its template's name: both may yet become the expected shape.
  const known = [...expected.required, ...expected.skipped];
  const unknown = jobs.find((job) => !known.includes(job.name));
  const missing = expected.required.find((name) => byName(name).length === 0);

  const running = jobs.find(
    (job) => expected.required.includes(job.name) && job.status !== "completed",
  );

  const unsettled = unsettledBy(unknown, missing, running);

  if (unsettled === undefined) return { kind: "verified", run: run.id, attempt: run.run_attempt };

  return completed
    ? { kind: "refused", reason: `${label} completed, and ${unsettled}` }
    : { kind: "pending", reason: `${label} is ${run.status ?? "of no status"}, and ${unsettled}` };
}

// Judges every run listed for the push. Each is judged alone, so any one that is verified is
// enough: a run is verified only by its own jobs.
export function judgePush(
  observed: ReadonlyArray<Observed>,
  push: Push,
  expected: ReleaseJobs,
): Verdict {
  const runs = observed.filter(({ run }) => isPushRun(run, push));

  if (runs.length === 0)
    return { kind: "missing", reason: `no run of ci.yml is listed for the push of ${push.sha}` };
  const verdicts = runs.map((run) => judgeRun(run, push, expected));
  const verified = verdicts.find((verdict) => verdict.kind === "verified");

  if (verified !== undefined) return verified;
  const reasons = verdicts.map((verdict) => ("reason" in verdict ? verdict.reason : "")).join("; ");

  return verdicts.some((verdict) => verdict.kind === "pending")
    ? { kind: "pending", reason: reasons }
    : { kind: "refused", reason: reasons };
}

// Asks one path of GitHub's REST API and gives the answer's text, which is decoded where it is
// read. A request that GitHub refuses rejects.
export type Api = (path: string) => Promise<string>;

// The longest one request may take before it counts as a failed look.
export const requestTimeout = 60_000;

// `gh` reads the token from GH_TOKEN and is on GitHub's runners.
export const githubApi: Api = async (path) => {
  const { stdout } = await run("gh", ["api", path], { timeout: requestTimeout });

  return stdout;
};

const read = async <A>(api: Api, path: string, schema: Schema.Decoder<A>): Promise<A> =>
  Schema.decodeSync(Schema.fromJsonString(schema))(await api(path));

// Every job of the run's latest attempt, from as many pages as that takes. The pages must agree on
// the count and hold each job once, or the list could be missing a job that failed.
async function attemptJobs(api: Api, repository: string, run: Run) {
  const jobs: Array<Job> = [];

  for (let page = 1; page <= 10; page++) {
    const answer = await read(
      api,
      `/repos/${repository}/actions/runs/${run.id}/attempts/${run.run_attempt}/jobs?per_page=100&page=${page}`,
      JobPage,
    );

    jobs.push(...answer.jobs);
    const ids = new Set(jobs.map(({ id }) => id));

    if (ids.size !== jobs.length) throw new Error(`The jobs of run ${run.id} repeat a job`);

    if (jobs.length === answer.total_count) return jobs;

    if (answer.jobs.length === 0 || jobs.length > answer.total_count)
      throw new Error(`The pages of the jobs of run ${run.id} disagree on their count`);
  }

  throw new Error(`Run ${run.id} lists more than 1000 jobs`);
}

// The runs of ci.yml for the push, with the jobs of each one's latest attempt.
export async function observe(api: Api, push: Push): Promise<ReadonlyArray<Observed>> {
  const query = new URLSearchParams({
    head_sha: push.sha,
    event: "push",
    branch: "main",
    per_page: "100",
  });

  const listing = await read(
    api,
    `/repos/${push.repository}/actions/workflows/ci.yml/runs?${query.toString()}`,
    RunList,
  );

  if (listing.total_count !== listing.workflow_runs.length)
    throw new Error(`GitHub counts ${listing.total_count} runs of the push and listed fewer`);
  const observed: Array<Observed> = [];

  for (const run of listing.workflow_runs.filter((run) => isPushRun(run, push)))
    observed.push({ run, jobs: await attemptJobs(api, push.repository, run) });

  return observed;
}

export type Limits = Readonly<{
  // How long to wait for the push's run to decide.
  deadline: number;
  // How long to wait for the run to be listed at all.
  grace: number;
  // The time between two looks.
  interval: number;
  // Failed looks in a row, after which the decision is left to the full call.
  errors: number;
}>;

// On main, every task's run of ci.yml for a push decided its required jobs 375 to 775 seconds
// after the push in the runs from 52099308695 to 52297939253, the first with the jobs ci.yml has
// now, and in 406 to 1121 seconds in the 30 such runs that succeeded before them. A run waits for
// the one before it in its concurrency group, which made up to 347 seconds of those. The deadline
// is above all of them, and counts from the script's start, a minute or two after the push; past
// it, the release calls ci.yml, which takes about as long again. A run is listed in the second of
// its push, as the release run is, so a few minutes without one mean there is none.
export const limits: Limits = {
  deadline: 30 * 60_000,
  grace: 3 * 60_000,
  interval: 30_000,
  errors: 3,
};

export type Clock = Readonly<{ now: () => number; sleep: (ms: number) => Promise<void> }>;

const realClock: Clock = { now: () => performance.now(), sleep: (ms) => sleep(ms) };

// Looks at the push's runs until one is verified or the decision is left to the full call.
export async function waitForCi(
  api: Api,
  push: Push,
  expected: ReleaseJobs,
  options: Readonly<{ limits?: Limits; clock?: Clock; log?: (line: string) => void }> = {},
): Promise<Extract<Verdict, { kind: "verified" | "refused" }>> {
  const { limits: bounds = limits, clock = realClock, log = () => {} } = options;
  const start = clock.now();
  let failures = 0;

  for (;;) {
    let verdict: Verdict;

    try {
      verdict = judgePush(await observe(api, push), push, expected);
      failures = 0;
    } catch (error) {
      failures += 1;
      const reason = `looking at the push's runs failed: ${String(error)}`;

      if (failures >= bounds.errors)
        return { kind: "refused", reason: `${reason}, ${failures} times in a row` };
      verdict = { kind: "pending", reason };
    }

    if (verdict.kind === "verified" || verdict.kind === "refused") return verdict;
    const waited = clock.now() - start;

    if (verdict.kind === "missing" && waited >= bounds.grace)
      return { kind: "refused", reason: `${verdict.reason} after ${waited / 1000} seconds` };

    if (waited >= bounds.deadline)
      return {
        kind: "refused",
        reason: `the push's run did not decide in ${waited / 1000} seconds: ${verdict.reason}`,
      };
    log(verdict.reason);
    await clock.sleep(bounds.interval);
  }
}

const summary = (verdict: Verdict, push: Push) =>
  Match.value(verdict).pipe(
    Match.discriminatorsExhaustive("kind")({
      verified: ({ run, attempt }) =>
        `The release reuses run ${run}, attempt ${attempt}: each job it waits for succeeded on ${push.sha}.`,
      refused: ({ reason }) => `The release calls ci.yml: ${reason}.`,
      pending: ({ reason }) => `Not decided yet: ${reason}.`,
      missing: ({ reason }) => `Not decided yet: ${reason}.`,
    }),
  );

// Prints `verified=true` or `verified=false` for GITHUB_OUTPUT, and the reason to stderr and the
// job's summary. A local run reads GITHUB_REPOSITORY, GITHUB_SHA and GH_TOKEN too; with `--once`
// it looks once and prints the verdict as it stands.
async function main() {
  const { GH_TOKEN, GITHUB_REPOSITORY, GITHUB_SHA, GITHUB_STEP_SUMMARY } = process.env;

  if (!GH_TOKEN || !GITHUB_REPOSITORY || !GITHUB_SHA)
    throw new Error("Set GH_TOKEN, GITHUB_REPOSITORY and GITHUB_SHA");
  const push = { repository: GITHUB_REPOSITORY, sha: GITHUB_SHA };
  const expected = releaseJobs(await readWorkflow(ciPath, CiWorkflow));
  const api = githubApi;
  const log = (line: string) => process.stderr.write(`${line}\n`);

  log(`Required jobs: ${expected.required.join(", ")}`);

  const verdict = process.argv.includes("--once")
    ? judgePush(await observe(api, push), push, expected)
    : await waitForCi(api, push, expected, { log });

  const line = summary(verdict, push);

  log(`${verdict.kind}: ${line}`);

  if (GITHUB_STEP_SUMMARY) await appendFile(GITHUB_STEP_SUMMARY, `${line}\n`);
  process.stdout.write(`verified=${String(verdict.kind === "verified")}\n`);
}

if (import.meta.main) await main();
