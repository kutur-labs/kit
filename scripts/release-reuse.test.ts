// What lets a release publish on the CI run of its push: the jobs it requires of that run, the
// runs it accepts, and the conditions of release.yml's `verify` and `publish`. The runs are those
// GitHub's API gave for this repository, kept in fixtures/release-reuse with the fields the script
// reads, as `gh api` printed them for each run's latest attempt.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

import * as Schema from "effect/Schema";

import {
  CiWorkflow,
  Job,
  Run,
  ciPath,
  judgePush,
  limits,
  observe,
  releaseJobs,
  requestTimeout,
  waitForCi,
  type Api,
  type Observed,
  type ReleaseJobs,
} from "./release-reuse.ts";
import { readWorkflow } from "./workflow-yaml.ts";

const repository = "kutur-labs/kit";

const Fixture = Schema.fromJsonString(
  Schema.Struct({
    run: Run,
    jobs: Schema.Struct({ total_count: Schema.Int, jobs: Schema.Array(Job) }),
  }),
);

// A run as recorded, read as the script reads it. Tests that change a field say why.
const recorded = async (id: number): Promise<Observed> => {
  const { run, jobs } = Schema.decodeSync(Fixture)(
    await readFile(`scripts/fixtures/release-reuse/run-${id}.json`, "utf8"),
  );

  return { run, jobs: jobs.jobs };
};

// A listing of runs or a page of jobs, as GitHub sends it.
const answer = (
  body: Readonly<{
    total_count: number;
    workflow_runs?: ReadonlyArray<object>;
    jobs?: ReadonlyArray<Job>;
  }>,
) => JSON.stringify(body);

// GitHub's API as the script asks it: the runs of ci.yml for a commit, and the jobs of an attempt,
// in pages of `perPage`. It answers what GitHub would to the filters the script passes, and counts
// the requests.
const fakeApi = (runs: ReadonlyArray<Observed>, perPage = 100) => {
  const requests: Array<string> = [];

  const api: Api = async (path) => {
    requests.push(path);
    const url = new URL(path, "https://api.github.com");

    const listing = /^\/repos\/([^/]+\/[^/]+)\/actions\/workflows\/ci\.yml\/runs$/.exec(
      url.pathname,
    );

    if (listing !== null) {
      const workflowRuns = runs.flatMap(({ run }) =>
        run.repository.full_name === listing[1] &&
        run.path === ciPath &&
        run.head_sha === url.searchParams.get("head_sha") &&
        run.event === url.searchParams.get("event") &&
        run.head_branch === url.searchParams.get("branch")
          ? [run]
          : [],
      );

      return answer({ total_count: workflowRuns.length, workflow_runs: workflowRuns });
    }

    const attempt = /\/actions\/runs\/(\d+)\/attempts\/(\d+)\/jobs$/.exec(url.pathname);

    const observed = runs.find(
      ({ run }) => run.id === Number(attempt?.[1]) && run.run_attempt === Number(attempt?.[2]),
    );

    if (observed === undefined) throw new Error(`gh: Not Found (HTTP 404) for ${path}`);
    const page = Number(url.searchParams.get("page") ?? "1");

    return answer({
      total_count: observed.jobs.length,
      jobs: observed.jobs.slice((page - 1) * perPage, page * perPage),
    });
  };

  return { api, requests };
};

const ci = await readWorkflow(ciPath, CiWorkflow);
const current = releaseJobs(ci);

const look = async (runs: ReadonlyArray<Observed>, sha: string, expected = current) => {
  const push = { repository, sha };

  return judgePush(await observe(fakeApi(runs).api, push), push, expected);
};

// The jobs a release call of an older ci.yml ran, by the run's own list: all but `r2`.
const ownJobs = ({ jobs }: Observed): ReleaseJobs => ({
  required: jobs.flatMap(({ name }) => (name === "r2" ? [] : [name])),
  skipped: ["r2"],
});

await test("a release requires every job of ci.yml but r2, by the names a push's run gives them", () => {
  assert.deepEqual(
    { required: [...current.required].sort(), skipped: current.skipped },
    {
      required: [
        "browser (docs)",
        "browser (effect-ui-part-1)",
        "browser (effect-ui-part-2)",
        "browser (strict-css-built)",
        "browser (strict-css-drawn)",
        "browser (strict-css-mutation)",
        "check",
        "gallery (part-1)",
        "gallery (part-2)",
        "gallery-report",
      ],
      skipped: ["r2"],
    },
  );
});

await test("a job added to ci.yml is required unless its condition leaves it out of a release", () => {
  const added = releaseJobs({
    jobs: {
      ...ci.jobs,
      lint: {},
      bench: { name: "bench (${{ matrix.size }})", strategy: { matrix: { size: [1, 2] } } },
      deploy: { if: "${{ github.ref == 'refs/heads/main' && !inputs.release }}" },
    },
  });

  assert.deepEqual(
    added.required.filter((name) => !current.required.includes(name)),
    ["lint", "bench (1)", "bench (2)"],
  );
  assert.deepEqual(added.skipped, ["r2", "deploy"]);
});

await test("a job whose name or condition the script cannot read makes it throw", () => {
  const cases: ReadonlyArray<readonly [string, CiWorkflow["jobs"][string], RegExp]> = [
    ["an `||`", { if: "!inputs.release || github.ref == 'refs/heads/main'" }, /inputs\.release/],
    ["a comparison", { if: "inputs.release == false" }, /inputs\.release/],
    ["a negated group", { if: "!(inputs.release)" }, /inputs\.release/],
    ["an expression", { name: "lint ${{ github.ref }}" }, /expression/],
    ["a nameless matrix", { strategy: { matrix: { size: [1, 2] } } }, /does not hold its matrix/],
    [
      "two axes",
      { name: "x (${{ matrix.a }})", strategy: { matrix: { a: [1], b: [2] } } },
      /2 keys/,
    ],
    [
      "a value the name does not have",
      { name: "x (${{ matrix.b }})", strategy: { matrix: { include: [{ a: 1 }] } } },
      /no b/,
    ],
  ];

  for (const [label, job, error] of cases)
    assert.throws(() => releaseJobs({ jobs: { ...ci.jobs, extra: job } }), error, label);

  assert.throws(
    () => releaseJobs({ jobs: { ...ci.jobs, other: { name: "check" } } }),
    /more than one job check/,
  );

  // A ci.yml whose jobs a release all leaves out would accept a run that has not started.
  const { r2 } = ci.jobs;

  assert.ok(r2 !== undefined);
  assert.throws(() => releaseJobs({ jobs: { r2 } }), /no job that a release waits for/);
});

// The local actions and called workflows that a file uses, and those they use in turn.
async function localUses(file: string, found: Set<string> = new Set()): Promise<Set<string>> {
  for (const [, path] of (await readFile(file, "utf8")).matchAll(
    /^\s*(?:-\s+)?uses:\s*["']?\.\/([^\s"'@]+)/gm,
  )) {
    const used = /\.ya?ml$/.test(path ?? "") ? `${path}` : `${path}/action.yml`;

    if (!found.has(used)) {
      found.add(used);
      await localUses(used, found);
    }
  }

  return found;
}

// The push's run and the call see the same push event, so a condition on github.event_name,
// github.ref or the event agrees in both. What differs is what the call passes, its inputs and
// secrets, and the workflow's name and run. This lists each read of them, in any syntax, in ci.yml
// and in every local action it uses, with the job of ci.yml that reads it. A new read needs the
// argument in release-reuse.ts checked again.
await test("the release input and the workflow's name change only Turbo's cache and r2", async () => {
  const actions = await localUses(ciPath);

  assert.ok(actions.has(".github/actions/setup/action.yml"), [...actions].join(", "));

  const differing = [
    /\bgithub\s*(?:\.|\[\s*['"])\s*(?:workflow|run_)/i,
    /\bGITHUB_(?:WORKFLOW|RUN_)/i,
    /\bsecrets\b/,
    /\b(?:github|inputs|secrets)\s*\[/,
    /\(\s*(?:github|inputs|secrets)\s*\)/,
  ];

  const uses: Array<string> = [];

  for (const file of [ciPath, ...[...actions].sort()]) {
    // In ci.yml, the job whose lines these are, or none above its jobs.
    let jobs = false;
    let where = file;

    for (const line of (await readFile(file, "utf8")).split("\n")) {
      if (/^\s*#/.test(line)) continue;

      if (file === ciPath && /^\S/.test(line)) {
        jobs = /^jobs:/.test(line);
        where = file;
      }
      const id = /^ {2}([\w-]+):/.exec(line);

      if (jobs && id !== null) where = `${file} jobs.${id[1]}`;

      // ci.yml's `inputs` are the call's. An action's are what ci.yml passes it, listed there.
      if (
        differing.some((pattern) => pattern.test(line)) ||
        (file === ciPath && /\binputs\b/.test(line))
      )
        uses.push(`${where}: ${line.trim()}`);
    }
  }

  assert.deepEqual(uses, [
    `${ciPath}: inputs:`,
    `${ciPath}: group: \${{ github.workflow }}-\${{ github.ref }}`,
    `${ciPath} jobs.check: turbo-cache: \${{ !inputs.release }}`,
    `${ciPath} jobs.browser: turbo-cache: \${{ !inputs.release }}`,
    `${ciPath} jobs.gallery: turbo-cache: \${{ !inputs.release }}`,
    `${ciPath} jobs.gallery-report: RUN_ID: \${{ github.run_id }}`,
    `${ciPath} jobs.gallery-report: RUN_ATTEMPT: \${{ github.run_attempt }}`,
    `${ciPath} jobs.r2: if: github.event_name != 'pull_request' && !inputs.release && github.ref == 'refs/heads/main'`,
    `${ciPath} jobs.r2: CLOUDFLARE_ACCOUNT_ID: \${{ secrets.CLOUDFLARE_ACCOUNT_ID }}`,
    `${ciPath} jobs.r2: CLOUDFLARE_API_TOKEN: \${{ secrets.CLOUDFLARE_API_TOKEN }}`,
    ".github/actions/setup/action.yml: PREFIX: turbo-${{ runner.os }}-${{ runner.arch }}-${{ github.workflow }}-${{ github.job }}${{ inputs.cache-scope && format('-{0}', inputs.cache-scope) || '' }}@",
    '.github/actions/setup/action.yml: echo "key=$PREFIX$GITHUB_SHA-$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT" >> "$GITHUB_OUTPUT"',
  ]);
});

const Steps = Schema.Array(
  Schema.Struct({
    id: Schema.optional(Schema.String),
    if: Schema.optional(Schema.String),
    uses: Schema.optional(Schema.String),
    env: Schema.optional(Schema.Record(Schema.String, Schema.String)),
  }),
);

// The push's run turns Turbo's cache on where the call turns it off. It still restores nothing and
// executes every task, as the call does: both run with TURBO_FORCE.
await test("a push's run restores no Turbo result and forces every task", async () => {
  const workflow = await readWorkflow(
    ciPath,
    Schema.Struct({
      env: Schema.Record(Schema.String, Schema.String),
      jobs: Schema.Record(
        Schema.String,
        Schema.Struct({
          env: Schema.optional(Schema.Record(Schema.String, Schema.String)),
          steps: Steps,
        }),
      ),
    }),
  );

  assert.equal(workflow.env["TURBO_FORCE"], "${{ github.event_name != 'pull_request' }}");

  for (const [id, job] of Object.entries(workflow.jobs)) {
    assert.equal(job.env?.["TURBO_FORCE"], undefined, id);

    for (const step of job.steps) assert.equal(step.env?.["TURBO_FORCE"], undefined, id);
  }

  const setup = await readWorkflow(
    ".github/actions/setup/action.yml",
    Schema.Struct({ runs: Schema.Struct({ steps: Steps }) }),
  );

  const restores = setup.runs.steps.filter(({ uses }) =>
    uses?.startsWith("actions/cache/restore@"),
  );

  const [newest, ...after] = restores;

  assert.equal(newest?.id, "newest");
  assert.match(newest?.if ?? "", /&& env\.TURBO_FORCE != 'true'$/);
  assert.ok(after.length > 0);

  for (const step of after)
    assert.match(step.if ?? "", /^steps\.newest\.outputs\.cache-matched-key != ''/);
});

await test("a push's run whose jobs a release waits for all succeeded is verified, whatever r2 did", async () => {
  // 52099308695 succeeded. In 52297939253 r2 failed, so the run did, and the release jobs passed.
  for (const id of [52099308695, 52297939253]) {
    const run = await recorded(id);

    assert.deepEqual(await look([run], run.run.head_sha), {
      kind: "verified",
      run: id,
      attempt: 1,
    });
  }

  const failed = await recorded(52297939253);

  assert.equal(failed.run.conclusion, "failure");
  assert.equal(failed.jobs.find(({ name }) => name === "r2")?.conclusion, "failure");
});

await test("a push's run with a job that failed or was cancelled is refused at once", async () => {
  // 51864956321's browser (docs) failed. 51866656581's browser (strict-css-built) was cancelled at
  // its time limit. Both ran an older ci.yml, so each is judged by its own jobs too.
  const cases = [
    [51864956321, /browser \(docs\) is failure/],
    [51866656581, /browser \(strict-css-built\) is cancelled/],
  ] as const;

  for (const [id, reason] of cases) {
    const run = await recorded(id);

    for (const expected of [current, ownJobs(run)]) {
      const verdict = await look([run], run.run.head_sha, expected);

      assert.equal(verdict.kind, "refused");
      assert.match("reason" in verdict ? verdict.reason : "", reason);
    }
  }

  // A job that fails while others still run decides the run.
  const run = await recorded(51864956321);

  const running = {
    run: { ...run.run, status: "in_progress", conclusion: null },
    jobs: run.jobs.map((job) =>
      job.name === "check" ? { ...job, status: "in_progress", conclusion: null } : job,
    ),
  };

  assert.equal((await look([running], run.run.head_sha, ownJobs(run))).kind, "refused");
});

await test("a required job that was skipped, or a job ci.yml does not name, is not a pass", async () => {
  const green = await recorded(52099308695);
  const sha = green.run.head_sha;

  const skipped = {
    run: green.run,
    jobs: green.jobs.map((job) => (job.name === "check" ? { ...job, conclusion: "skipped" } : job)),
  };

  const verdict = await look([skipped], sha);

  assert.equal(verdict.kind, "refused");
  assert.match("reason" in verdict ? verdict.reason : "", /check is skipped/);

  // A job of a newer ci.yml, which a release at this commit cannot know it waits for.
  const check = green.jobs.find(({ name }) => name === "check");

  assert.ok(check !== undefined);
  const extra = { ...check, id: 1, name: "lint" };
  const completed = { run: green.run, jobs: [...green.jobs, extra] };
  const unknown = await look([completed], sha);

  assert.equal(unknown.kind, "refused");
  assert.match("reason" in unknown ? unknown.reason : "", /lint that ci\.yml does not name/);

  const running = { ...completed, run: { ...green.run, status: "in_progress", conclusion: null } };

  assert.equal((await look([running], sha)).kind, "pending");
});

await test("a run of an older ci.yml is refused for the jobs it lacks or has besides", async () => {
  // 51866656581 has `browser (effect-ui)` and `browser (gallery)` and no gallery-report.
  const run = await recorded(51866656581);

  const passed = {
    run: { ...run.run, conclusion: "success" },
    jobs: run.jobs.map((job) => ({ ...job, conclusion: "success" })),
  };

  const verdict = await look([passed], run.run.head_sha);

  assert.equal(verdict.kind, "refused");
  assert.match("reason" in verdict ? verdict.reason : "", /does not name|lists no job/);
  // By its own jobs the same run would pass, so the refusal is for the jobs alone.
  assert.equal((await look([passed], run.run.head_sha, ownJobs(passed))).kind, "verified");
});

await test("a run that is not ci.yml's for this push to main counts as none", async () => {
  // 52106529059 was started by hand on a branch and run again; its jobs of the release passed.
  const dispatched = await recorded(52106529059);

  assert.equal((await look([dispatched], dispatched.run.head_sha)).kind, "missing");

  const green = await recorded(52099308695);
  const sha = green.run.head_sha;

  const others: ReadonlyArray<readonly [string, Run]> = [
    ["of another commit", { ...green.run, head_sha: "0".repeat(40) }],
    ["of another workflow", { ...green.run, path: ".github/workflows/release.yml" }],
    ["of another event", { ...green.run, event: "workflow_dispatch" }],
    ["of another branch", { ...green.run, head_branch: "ci/other" }],
    ["of another repository", { ...green.run, repository: { full_name: "someone/kit" } }],
    ["of a fork", { ...green.run, head_repository: { full_name: "someone/kit" } }],
  ];

  for (const [label, run] of others) {
    // The listing's own filters are trusted with nothing: the script checks what it lists.
    const push = { repository, sha };

    const listed: Api = async (path) =>
      answer(
        path.includes("/actions/workflows/")
          ? { total_count: 1, workflow_runs: [run] }
          : { total_count: green.jobs.length, jobs: green.jobs },
      );

    assert.equal(judgePush(await observe(listed, push), push, current).kind, "missing", label);
  }
});

await test("a run's latest attempt counts with the jobs it kept from an earlier one", async () => {
  // 52106529059's attempt 2 ran r2 and check again and kept the other jobs of attempt 1, which it
  // lists under attempt 2 with their first start times. As if it were a push's run to main:
  const { run, jobs } = await recorded(52106529059);
  const pushed = { run: { ...run, event: "push", head_branch: "main" }, jobs };

  assert.equal(run.run_attempt, 2);
  assert.deepEqual(await look([pushed], run.head_sha), {
    kind: "verified",
    run: run.id,
    attempt: 2,
  });

  // A job listed as of another attempt, run or commit is not this attempt's.
  const strays: ReadonlyArray<readonly [string, Partial<Job>]> = [
    ["attempt", { run_attempt: 1 }],
    ["run", { run_id: 1 }],
    ["commit", { head_sha: "0".repeat(40) }],
  ];

  for (const [label, change] of strays) {
    const stray = {
      ...pushed,
      jobs: jobs.map((job) => (job.name === "check" ? { ...job, ...change } : job)),
    };

    assert.equal((await look([stray], run.head_sha)).kind, "refused", label);
  }

  const check = jobs.find(({ name }) => name === "check");

  assert.ok(check !== undefined);
  const twice = { ...pushed, jobs: [...jobs, { ...check, id: 1 }] };

  assert.equal((await look([twice], run.head_sha)).kind, "refused");
});

await test("a run cancelled by a newer push, or before it started, is refused", async () => {
  // 52112671694 was cancelled 14 seconds in by its concurrency group. As if a push's run:
  const { run, jobs } = await recorded(52112671694);
  const superseded = { run: { ...run, event: "push", head_branch: "main" }, jobs };

  assert.equal((await look([superseded], run.head_sha)).kind, "refused");

  // A run replaced while it waited for its group completes with no jobs.
  const replaced = { run: superseded.run, jobs: [] };

  assert.equal((await look([replaced], run.head_sha)).kind, "refused");
  // The same run while it waits may yet run them.
  const waiting = { run: { ...superseded.run, status: "pending", conclusion: null }, jobs: [] };

  assert.equal((await look([waiting], run.head_sha)).kind, "pending");
});

await test("a run that has not decided is waited for, and two runs of the push are judged apart", async () => {
  const green = await recorded(52099308695);
  const sha = green.run.head_sha;

  const running = {
    run: { ...green.run, id: green.run.id + 1, status: "in_progress", conclusion: null },
    jobs: green.jobs.map((job) =>
      job.name === "gallery-report"
        ? { ...job, run_id: green.run.id + 1, status: "queued", conclusion: null }
        : { ...job, run_id: green.run.id + 1 },
    ),
  };

  // A matrix not yet expanded is listed by its template's name.
  const template = running.jobs.find(({ name }) => name.startsWith("browser"));

  assert.ok(template !== undefined);

  const unexpanded = {
    run: running.run,
    jobs: [
      ...running.jobs.filter(({ name }) => !name.startsWith("browser")),
      { ...template, name: "browser (${{ matrix.suite }})", status: "queued", conclusion: null },
    ],
  };

  const failed = await recorded(51864956321);

  const failedHere = {
    run: { ...failed.run, id: 3, head_sha: sha },
    jobs: failed.jobs.map((job) => ({ ...job, run_id: 3, head_sha: sha })),
  };

  assert.equal((await look([running], sha)).kind, "pending");
  assert.equal((await look([unexpanded], sha)).kind, "pending");
  assert.equal((await look([failedHere, running], sha)).kind, "pending");
  assert.equal((await look([failedHere], sha)).kind, "refused");
  assert.equal((await look([failedHere, green], sha)).kind, "verified");
});

await test("the jobs of an attempt are read from every page, and pages that disagree are an error", async () => {
  const green = await recorded(52099308695);
  const push = { repository, sha: green.run.head_sha };
  const paged = fakeApi([green], 4);

  assert.equal(judgePush(await observe(paged.api, push), push, current).kind, "verified");
  assert.equal(paged.requests.filter((path) => path.includes("/jobs")).length, 3);

  const shrinking: Api = async (path) =>
    answer(
      path.includes("/actions/workflows/")
        ? { total_count: 1, workflow_runs: [green.run] }
        : { total_count: green.jobs.length + 1, jobs: path.endsWith("page=1") ? green.jobs : [] },
    );

  await assert.rejects(observe(shrinking, push), /disagree/);

  const malformed: Api = async () => answer({ total_count: 1, workflow_runs: [{ id: "x" }] });

  await assert.rejects(observe(malformed, push));

  const refused: Api = async () => {
    throw new Error("gh: Bad Gateway (HTTP 502)");
  };

  await assert.rejects(observe(refused, push), /HTTP 502/);

  await assert.rejects(observe(async () => "<html>", push));
});

// A clock that sleeps by moving its time on.
const fakeClock = () => {
  let time = 0;
  const sleeps: Array<number> = [];

  return {
    sleeps,
    clock: {
      now: () => time,
      sleep: async (ms: number) => {
        sleeps.push(ms);
        time += ms;
      },
    },
  };
};

await test("waiting ends verified once the run decides, and refused at the deadline or without a run", async () => {
  const green = await recorded(52099308695);
  const push = { repository, sha: green.run.head_sha };

  const running = {
    run: { ...green.run, status: "in_progress", conclusion: null },
    jobs: green.jobs.map((job) =>
      job.name === "check" ? { ...job, status: "in_progress", conclusion: null } : job,
    ),
  };

  // The run as GitHub lists it on each look: running for three looks, then decided.
  let looks = 0;

  const deciding: Api = async (path) => {
    if (path.includes("/actions/workflows/")) looks += 1;

    return fakeApi([looks > 3 ? green : running]).api(path);
  };

  const decides = fakeClock();

  assert.deepEqual(await waitForCi(deciding, push, current, { clock: decides.clock }), {
    kind: "verified",
    run: green.run.id,
    attempt: 1,
  });
  assert.deepEqual(decides.sleeps, [limits.interval, limits.interval, limits.interval]);

  const stuck = fakeClock();
  const late = await waitForCi(fakeApi([running]).api, push, current, { clock: stuck.clock });

  assert.equal(late.kind, "refused");
  assert.match("reason" in late ? late.reason : "", /did not decide in 1800 seconds/);
  assert.equal(stuck.sleeps.length, limits.deadline / limits.interval);

  const none = fakeClock();
  const missing = await waitForCi(fakeApi([]).api, push, current, { clock: none.clock });

  assert.equal(missing.kind, "refused");
  assert.equal(none.sleeps.length, limits.grace / limits.interval);
});

await test("failed looks are retried a few times in a row, and never verify", async () => {
  const green = await recorded(52099308695);
  const push = { repository, sha: green.run.head_sha };
  const healthy = fakeApi([green]).api;

  // Fails the first `count` looks, then answers.
  const failing = (count: number): Api => {
    let failures = 0;

    return async (path) => {
      if (path.includes("/actions/workflows/") && failures < count) {
        failures += 1;
        throw new Error("GitHub answered 502");
      }

      return healthy(path);
    };
  };

  const recovers = await waitForCi(failing(limits.errors - 1), push, current, {
    clock: fakeClock().clock,
  });

  assert.equal(recovers.kind, "verified");

  const fails = await waitForCi(failing(limits.errors), push, current, {
    clock: fakeClock().clock,
  });

  assert.equal(fails.kind, "refused");
  assert.match("reason" in fails ? fails.reason : "", /502, 3 times in a row/);
});

// GitHub's expressions as release.yml's conditions use them: `!`, `&&`, `||`, `==`, `!=`, groups,
// string literals, `needs` and the status functions. Strings compare without regard to case.
type Context = Readonly<{
  cancelled: boolean;
  needs: Record<string, Readonly<{ result: string; outputs: Record<string, string> }>>;
}>;

function evaluate(source: string, context: Context): boolean {
  const tokens =
    source
      .trim()
      .replace(/^\$\{\{([\s\S]*)\}\}$/, "$1")
      .match(/'[^']*'|&&|\|\||==|!=|!|\(|\)|[\w.-]+\(\)|[\w.-]+/g) ?? [];

  let position = 0;
  const next = () => tokens[position++];
  const peek = () => tokens[position];
  const truthy = (value: string | boolean) => value !== "" && value !== false;
  const needs = Object.values(context.needs);

  const primary = (): string | boolean => {
    const token = next();

    if (token === "(") {
      const value = or();

      assert.equal(next(), ")");

      return value;
    }

    if (token === "!") return !truthy(primary());

    if (token?.startsWith("'")) return token.slice(1, -1);

    if (token === "cancelled()") return context.cancelled;

    if (token === "success()")
      return !context.cancelled && needs.every(({ result }) => result === "success");

    if (token === "always()") return true;
    const path = /^needs\.([\w-]+)\.(result|outputs\.([\w-]+))$/.exec(token ?? "");

    assert.ok(path !== null, `unknown token ${token}`);
    const need = context.needs[path[1] ?? ""];

    assert.ok(need !== undefined, `no need ${path[1]}`);

    return path[3] === undefined ? need.result : (need.outputs[path[3]] ?? "");
  };

  const comparison = (): string | boolean => {
    const left = primary();
    const operator = peek();

    if (operator !== "==" && operator !== "!=") return left;
    next();
    const right = primary();
    const equal = String(left).toLowerCase() === String(right).toLowerCase();

    return operator === "==" ? equal : !equal;
  };

  const and = (): string | boolean => {
    let value = comparison();

    while (peek() === "&&") {
      next();
      const right = comparison();

      value = truthy(value) && truthy(right);
    }

    return value;
  };

  const or = (): string | boolean => {
    let value = and();

    while (peek() === "||") {
      next();
      const right = and();

      value = truthy(value) || truthy(right);
    }

    return value;
  };

  const value = or();

  assert.equal(position, tokens.length, `unread tokens in ${source}`);

  return truthy(value);
}

// A job's condition with GitHub's rule: one with no status function is joined to `success()`.
const runs = (condition: string, context: Context) =>
  evaluate(
    /\b(success|failure|cancelled|always)\(\)/.test(condition)
      ? condition
      : `success() && (${condition.replace(/^\$\{\{([\s\S]*)\}\}$/, "$1")})`,
    context,
  );

const ReleaseWorkflow = Schema.Struct({
  jobs: Schema.Record(
    Schema.String,
    Schema.Struct({
      needs: Schema.optional(Schema.Union([Schema.String, Schema.Array(Schema.String)])),
      if: Schema.optional(Schema.String),
      environment: Schema.optional(Schema.String),
      permissions: Schema.optional(Schema.Record(Schema.String, Schema.String)),
      "timeout-minutes": Schema.optional(Schema.Int),
      outputs: Schema.optional(Schema.Record(Schema.String, Schema.String)),
      uses: Schema.optional(Schema.String),
      with: Schema.optional(Schema.Record(Schema.String, Schema.Unknown)),
      secrets: Schema.optional(Schema.Unknown),
    }),
  ),
});

const release = await readWorkflow(".github/workflows/release.yml", ReleaseWorkflow);

const job = (id: string) => {
  const found = release.jobs[id];

  assert.ok(found !== undefined, id);

  return found;
};

// What the call can pass: one input, and no secret, so the push's run has every secret it has.
await test("a release calls ci.yml with its one input and no secret", async () => {
  const called = await readWorkflow(
    ciPath,
    Schema.Struct({
      on: Schema.Struct({
        workflow_call: Schema.Struct({
          inputs: Schema.Record(Schema.String, Schema.Unknown),
          secrets: Schema.optional(Schema.Unknown),
        }),
      }),
    }),
  );

  assert.deepEqual(Object.keys(called.on.workflow_call.inputs), ["release"]);
  assert.equal(called.on.workflow_call.secrets, undefined);

  const verify = job("verify");

  assert.equal(verify.uses, `./${ciPath}`);
  assert.deepEqual(verify.with, { release: true });
  assert.equal(verify.secrets, undefined);
});

await test("publish keeps its permissions and environment, and reuse reads no more than it needs", () => {
  assert.deepEqual(job("publish").permissions, { contents: "write", "id-token": "write" });
  assert.equal(job("publish").environment, "npm");
  assert.deepEqual(job("publish").needs, ["plan", "reuse", "verify"]);
  assert.deepEqual(job("verify").needs, ["plan", "reuse"]);
  assert.equal(job("reuse").needs, "plan");
  assert.deepEqual(job("reuse").permissions, { contents: "read", actions: "read" });
  assert.equal(job("reuse").outputs?.["verified"], "${{ steps.ci.outputs.verified }}");
  // The script gives up before the job's limit, so a slow wait ends in the full call and not in a
  // job that timed out. Its last look starts within an interval of the deadline and makes up to
  // three requests where the push has two runs; five minutes are left for the setup.
  assert.ok(
    (job("reuse")["timeout-minutes"] ?? 0) * 60_000 >=
      limits.deadline + limits.interval + 3 * requestTimeout + 5 * 60_000,
  );
});

await test("publish runs only on a verified reuse or a successful verify, for every result of its jobs", () => {
  const planResults = [
    { result: "success", outputs: { publish: "true" } },
    { result: "success", outputs: { publish: "false" } },
    // `pending` set its output and a later step failed.
    { result: "failure", outputs: { publish: "true" } },
    { result: "failure", outputs: {} },
    { result: "cancelled", outputs: {} },
  ];

  const reuseResults = [
    { result: "success", outputs: { verified: "true" } },
    { result: "success", outputs: { verified: "false" } },
    // The script failed before it printed.
    { result: "success", outputs: {} },
    { result: "failure", outputs: { verified: "true" } },
    { result: "failure", outputs: {} },
    { result: "cancelled", outputs: {} },
  ];

  const ranResults = ["success", "failure", "cancelled"];

  // Every state the four can be in, each job's result following from its own condition.
  const states = [false, true].flatMap((cancelled) =>
    planResults.flatMap((plan) => {
      const reuseRuns = runs(job("reuse").if ?? "", { cancelled, needs: { plan } });

      return (reuseRuns ? reuseResults : [{ result: "skipped", outputs: {} }]).flatMap((reuse) => {
        const verifyRuns = runs(job("verify").if ?? "", { cancelled, needs: { plan, reuse } });

        return (verifyRuns ? ranResults : ["skipped"]).map((result) => ({
          cancelled,
          plan,
          reuse,
          verifyRuns,
          verify: { result, outputs: {} },
        }));
      });
    }),
  );

  const outcomes = new Set<string>();

  for (const { cancelled, plan, reuse, verifyRuns, verify } of states) {
    const verified = reuse.result === "success" && reuse.outputs.verified === "true";
    const planned = plan.result === "success" && plan.outputs.publish === "true";

    const publishes = runs(job("publish").if ?? "", {
      cancelled,
      needs: { plan, reuse, verify },
    });

    const label = JSON.stringify({ cancelled, plan, reuse, verify });

    // Where the release would publish and the reuse is not verified, the full call runs.
    assert.equal(verifyRuns, !cancelled && planned && !verified, label);
    assert.equal(
      publishes,
      !cancelled &&
        planned &&
        ((verified && verify.result === "skipped") || verify.result === "success"),
      label,
    );
    outcomes.add(String(publishes));
  }

  assert.deepEqual([...outcomes].sort(), ["false", "true"]);
  assert.ok(states.length > 20);
});
