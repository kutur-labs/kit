import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { delimiter, join, resolve } from "node:path";
import { test, type TestContext } from "node:test";
import { promisify } from "node:util";

import * as Schema from "effect/Schema";

import {
  dueOperations,
  keepTags,
  pendingChangesets,
  type RegistryPackage,
  releaseSteps,
  selectTags,
  tagOperations,
  versionPackages,
} from "./release.ts";
import { readWorkflow } from "./workflow-yaml.ts";

await test("stable patches and linked alphas can ship together without replaying old notes", async (t) => {
  await mkdir("scratchpad", { recursive: true });
  const root = await mkdtemp("scratchpad/channels-");
  t.after(() => rm(root, { recursive: true, force: true }));
  const put = (file: string, value: string) => writeFile(join(root, file), value);
  const get = (file: string) => readFile(join(root, file), "utf8");
  await mkdir(join(root, ".changeset/pre"), { recursive: true });
  await put("package.json", JSON.stringify({ name: "fixture", private: true }));
  await put("pnpm-workspace.yaml", "packages:\n  - packages/*\n");
  await put(
    ".changeset/config.json",
    JSON.stringify({
      fixed: [["access", "audit"]],
      changelog: "@changesets/cli/changelog",
      format: false,
    }),
  );
  await put(".changeset/pre.json", JSON.stringify({ mode: "pre", tag: "alpha" }));

  for (const name of ["ui", "access", "audit"]) {
    await mkdir(join(root, "packages", name), { recursive: true });
    await put(
      "packages/" + name + "/package.json",
      JSON.stringify({ name, version: name === "ui" ? "0.1.0" : "0.1.0-alpha.6" }),
    );
  }

  await put(".changeset/pre/old.md", "---\naccess: minor\n---\nOld note");
  await put(".changeset/ui.md", "---\nui: patch\n---\nNew button");
  await put(".changeset/access.md", "---\naccess: patch\n---\nNew permission");
  await versionPackages(root);

  const parse = Schema.decodeUnknownSync(
    Schema.fromJsonString(Schema.Struct({ version: Schema.String })),
  );

  const version = async (name: string) =>
    parse(await get("packages/" + name + "/package.json")).version;

  assert.equal(await version("ui"), "0.1.1");
  assert.equal(await version("access"), "0.1.0-alpha.7");
  assert.equal(await version("audit"), "0.1.0-alpha.7");
  assert.match(await get("packages/ui/CHANGELOG.md"), /New button/);
  assert.doesNotMatch(await get("packages/access/CHANGELOG.md"), /Old note/);
  assert.match(await get(".changeset/pre/access.md"), /New permission/);
  await assert.rejects(get(".changeset/ui.md"), { code: "ENOENT" });
  await put(".changeset/mixed.md", "---\nui: patch\naudit: patch\n---\nBoth");
  await assert.rejects(versionPackages(root), /mixed.md/);
  assert.equal(await version("ui"), "0.1.1");
});

await test("publish tags follow the version even when the registry suggests the opposite", () => {
  const plan = [
    [{ kind: "publish", access: "public", name: "ui", version: "0.1.0", tag: "alpha" }],
    [
      {
        kind: "publish",
        access: "public",
        name: "strict",
        version: "0.2.0-alpha.3",
        tag: "latest",
      },
    ],
  ];

  const result = selectTags(JSON.stringify({ version: 1, plan }));
  assert.deepEqual(
    result.plan.flat().map((pkg) => pkg.tag),
    ["latest", "alpha"],
  );
});

await test("archived prerelease notes are not pending, and a new changeset is", async (t) => {
  await mkdir("scratchpad", { recursive: true });
  const root = await mkdtemp("scratchpad/pending-");
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, ".changeset/pre"), { recursive: true });
  await writeFile(join(root, ".changeset/pre/old.md"), "---\naccess: minor\n---\nOld note");
  assert.deepEqual(await pendingChangesets(root), []);

  await writeFile(join(root, ".changeset/access.md"), "---\naccess: patch\n---\nNew permission");
  assert.deepEqual(
    (await pendingChangesets(root)).map(({ id }) => id),
    ["access"],
  );
});

const alphas = (minor: string, last: number) =>
  Array.from({ length: last + 1 }, (_, index) => `${minor}.0-alpha.${index}`);

// The tags that `tagOperations` moves, as `tag: from -> to`.
const moves = (
  versions: ReadonlyArray<string>,
  tags: Readonly<Record<string, string>>,
  ...published: ReadonlyArray<string>
) =>
  tagOperations({ name: "kit", versions, tags }, published).map(
    ({ tag, from, to }) => `${tag}: ${from} -> ${to}`,
  );

// The versions and tags npm had on 29 December 2026.
await test("the tags that prereleases under latest and first stable releases left behind are repaired", () => {
  assert.deepEqual(
    moves(["0.0.0-stage", ...alphas("0.1", 11)], {
      latest: "0.1.0-alpha.5",
      alpha: "0.1.0-alpha.11",
    }),
    ["latest: 0.1.0-alpha.5 -> 0.1.0-alpha.11"],
    "assets",
  );
  assert.deepEqual(
    moves(["0.0.0-stage", ...alphas("0.1", 10)], {
      latest: "0.1.0-alpha.6",
      alpha: "0.1.0-alpha.10",
    }),
    ["latest: 0.1.0-alpha.6 -> 0.1.0-alpha.10"],
    "access and audit",
  );
  assert.deepEqual(
    moves(["0.0.0-stage", ...alphas("0.1", 9), "0.1.0", "0.1.1", "0.2.0", "0.3.0"], {
      latest: "0.3.0",
      alpha: "0.1.0-alpha.9",
    }),
    ["alpha: 0.1.0-alpha.9 -> undefined"],
    "oxc",
  );
  assert.deepEqual(
    moves(["0.0.0-stage", ...alphas("0.1", 3), "0.1.0"], {
      latest: "0.1.0",
      alpha: "0.1.0-alpha.3",
    }),
    ["alpha: 0.1.0-alpha.3 -> undefined"],
    "tsconfig",
  );
});

await test("tags that are right stay, and so does a tag that is neither latest nor alpha", () => {
  assert.deepEqual(
    moves(["0.0.0-stage", "0.1.0", ...alphas("0.2", 3)], {
      latest: "0.1.0",
      alpha: "0.2.0-alpha.3",
      next: "0.0.0-stage",
    }),
    [],
    "strict: a stable version, and alphas of the next minor",
  );
  assert.deepEqual(moves(["0.0.0-stage"], { latest: "0.0.0-stage" }), [], "a placeholder alone");
  assert.deepEqual(moves([], {}), [], "a package the registry does not know");
});

await test("a prerelease that is no alpha can be latest and never gets the alpha tag", () => {
  assert.deepEqual(
    moves(["0.1.0-alpha.2", "0.1.0-beta.0"], { latest: "0.1.0-alpha.2", alpha: "0.1.0-alpha.2" }),
    ["latest: 0.1.0-alpha.2 -> 0.1.0-beta.0"],
  );
  assert.deepEqual(
    moves(["0.1.0-alpha.2", "0.1.0-alpha.2.1"], {
      latest: "0.1.0-alpha.2",
      alpha: "0.1.0-alpha.2",
    }),
    ["latest: 0.1.0-alpha.2 -> 0.1.0-alpha.2.1"],
    "alpha.N has one number",
  );
});

await test("what this run published counts before the registry serves it", () => {
  const served = alphas("0.1", 9);
  const tags = { latest: "0.1.0-alpha.9", alpha: "0.1.0-alpha.9" };

  assert.deepEqual(moves(served, tags, "0.1.0-alpha.10"), [
    "latest: 0.1.0-alpha.9 -> 0.1.0-alpha.10",
    "alpha: 0.1.0-alpha.9 -> 0.1.0-alpha.10",
  ]);
  assert.deepEqual(moves(served, tags, "0.1.0"), [
    "latest: 0.1.0-alpha.9 -> 0.1.0",
    "alpha: 0.1.0-alpha.9 -> undefined",
  ]);
});

// The next push reads the registry with no word of what the last one published.
await test("an old list of versions does not move a tag back", () => {
  assert.deepEqual(moves(["0.1.0", "0.2.0"], { latest: "0.3.0" }), []);
});

// Stands in for the registry that npm's CLI talks to, and for GitHub's identity tokens, which npm
// exchanges for a token of one package. A change needs that token. `fault` can have a request
// answered with a status and without effect: it takes the request and how many like it came before.
const startRegistry = async (
  t: TestContext,
  packages: ReadonlyArray<RegistryPackage>,
  fault: (request: string, before: number) => number | undefined = () => undefined,
) => {
  const tags = new Map(packages.map((pkg) => [pkg.name, new Map(Object.entries(pkg.tags))]));
  const requests: Array<string> = [];

  const server = createServer((request, response) => {
    const answer = (status: number, body: Schema.Json) => {
      response.writeHead(status, { "content-type": "application/json" });
      response.end(JSON.stringify(body));
    };

    const path = decodeURIComponent(request.url ?? "").replace(/\?.*/, "");
    const asked = `${request.method} ${path}`;
    const status = fault(asked, requests.filter((earlier) => earlier === asked).length);
    requests.push(asked);

    if (status !== undefined) return answer(status, { error: `fault ${status}` });

    if (path === "/identity") return answer(200, { value: "workflow" });
    const [, exchanged] = /^\/-\/npm\/v1\/oidc\/token\/exchange\/package\/(.+)$/.exec(path) ?? [];

    if (exchanged !== undefined) return answer(200, { token: `token-of-${exchanged}` });
    const [, name = "", tag] = /^\/-\/package\/(.+)\/dist-tags(?:\/(.+))?$/.exec(path) ?? [];
    const current = tags.get(name);

    if (name === "") {
      const pkg = packages.find((candidate) => path === `/${candidate.name}`);

      if (pkg === undefined) return answer(404, { error: "Not found" });

      return answer(200, {
        name: pkg.name,
        "dist-tags": pkg.tags,
        versions: Object.fromEntries(
          // pnpm takes no version without `dist`.
          pkg.versions.map((version) => [version, { name: pkg.name, version, dist: {} }]),
        ),
      });
    }

    const allowed = request.headers.authorization === `Bearer token-of-${name}`;

    if (current === undefined || (tag !== undefined && !allowed))
      return answer(401, { error: "Unauthorized" });

    if (tag === undefined) return answer(200, Object.fromEntries(current));

    let body = "";
    request.on("data", (chunk: Buffer) => (body += chunk.toString()));
    request.on("end", () => {
      if (request.method === "DELETE") current.delete(tag);
      else current.set(tag, Schema.decodeSync(Schema.fromJsonString(Schema.String))(body));

      return answer(200, {});
    });
  });

  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  t.after(() => server.close());

  const { port } = Schema.decodeUnknownSync(Schema.Struct({ port: Schema.Finite }))(
    server.address(),
  );

  const url = `http://127.0.0.1:${port}`;

  const environment = process.env;
  process.env = {
    ...environment,
    GITHUB_ACTIONS: "true",
    ACTIONS_ID_TOKEN_REQUEST_TOKEN: "runner",
    ACTIONS_ID_TOKEN_REQUEST_URL: `${url}/identity`,
  };
  t.after(() => {
    process.env = environment;
  });

  return {
    url,
    tags: (name: string) => Object.fromEntries(tags.get(name) ?? []),
    changes: () => requests.filter((request) => /^(?:PUT|DELETE) /.test(request)),
  };
};

const assets = {
  name: "@kit/assets",
  versions: ["0.1.0-alpha.0", "0.1.0-alpha.1"],
  tags: { latest: "0.1.0-alpha.0", alpha: "0.1.0-alpha.1" },
};

const oxc = {
  name: "@kit/oxc",
  versions: ["0.1.0-alpha.0", "0.1.0"],
  tags: { latest: "0.1.0", alpha: "0.1.0-alpha.0" },
};

const names = [assets.name, "@kit/unknown", oxc.name];
const inStep = { latest: "0.1.0-alpha.1", alpha: "0.1.0-alpha.1" };
const putLatest = "PUT /-/package/@kit/assets/dist-tags/latest";

// Goes on until the tags are right, or tries once.
const patient = { patience: 60_000, pause: 10 };
const once = { patience: 0, pause: 10 };

await test("npm moves and removes the tags that are due, and a second run finds nothing to do", async (t) => {
  const registry = await startRegistry(t, [assets, oxc]);
  await keepTags(names, new Map(), registry.url, once);

  assert.deepEqual(registry.tags(assets.name), inStep);
  assert.deepEqual(registry.tags(oxc.name), { latest: "0.1.0" });
  assert.deepEqual(await dueOperations(names, new Map(), registry.url), []);
});

await test("a refused operation names the package and npm's option, and the other packages go on", async (t) => {
  const both = {
    name: "@kit/both",
    versions: ["0.1.0-alpha.0", "0.1.0-alpha.1", "0.1.0"],
    tags: { latest: "0.1.0-alpha.0", alpha: "0.1.0-alpha.1" },
  };

  const registry = await startRegistry(t, [both, oxc], (request) =>
    /^(?:PUT|DELETE) .*@kit\/both/.test(request) ? 403 : undefined,
  );

  await assert.rejects(
    keepTags([both.name, oxc.name], new Map(), registry.url, patient),
    (error: Error) => {
      assert.match(error.message, /@kit\/both: latest 0\.1\.0-alpha\.0 -> 0\.1\.0\n.*E403/);
      assert.match(error.message, /@kit\/both: alpha 0\.1\.0-alpha\.1 -> \(removed\)/);
      assert.match(error.message, /npm needs "Allow npm dist-tag".*@kit\/both/);
      assert.doesNotMatch(error.message, /@kit\/oxc/);

      return true;
    },
  );
  assert.deepEqual(registry.tags(oxc.name), { latest: "0.1.0" });
  assert.deepEqual(
    registry.changes().filter((request) => request.includes(both.name)),
    ["PUT /-/package/@kit/both/dist-tags/latest"],
    "the first refusal is final",
  );
});

await test("a refusal is reported where the tags cannot be read afterwards", async (t) => {
  const registry = await startRegistry(t, [assets, oxc], (request, before) => {
    if (request === putLatest) return 403;

    return request.startsWith("GET /@kit") && before > 0 ? 503 : undefined;
  });

  await assert.rejects(keepTags(names, new Map(), registry.url, once), (error: Error) => {
    assert.match(error.message, /@kit\/assets: latest .*\n.*E403/);
    assert.match(error.message, /npm needs "Allow npm dist-tag".*@kit\/assets/);
    assert.match(error.message, /@kit\/oxc: its tags are not known.*E503/);

    return true;
  });
});

await test("what can pass is tried again: a late version, no credentials and a failed read", async (t) => {
  const late = "0.1.0-alpha.2";

  const failsOnce = new Map([
    [putLatest, 404],
    ["POST /-/npm/v1/oidc/token/exchange/package/@kit/oxc", 503],
    ["GET /@kit/oxc", 503],
  ]);

  const registry = await startRegistry(t, [assets, oxc], (request, before) =>
    before === 0 ? failsOnce.get(request) : undefined,
  );

  await keepTags(names, new Map([[assets.name, late]]), registry.url, patient);

  assert.deepEqual(registry.tags(assets.name), { latest: late, alpha: late });
  assert.deepEqual(registry.tags(oxc.name), { latest: "0.1.0" });
});

await test("a tag that is still wrong when the time is up fails with npm's last answer", async (t) => {
  const registry = await startRegistry(t, [assets, oxc], (request) => {
    if (request === putLatest) return 503;

    return request.includes("/oidc/") && request.endsWith(oxc.name) ? 503 : undefined;
  });

  await assert.rejects(keepTags(names, new Map(), registry.url, once), (error: Error) => {
    assert.match(error.message, /@kit\/assets: latest .*\n.*E503/);
    assert.match(error.message, /@kit\/oxc: alpha .*\n.*E401.*\n.*no valid credentials/);
    assert.doesNotMatch(error.message, /npm needs/);

    return true;
  });
  // npm would send it three times, with a minute of waiting that no limit here counts.
  assert.deepEqual(
    registry.changes().filter((request) => request.includes(assets.name)),
    [putLatest],
  );
});

await test("a change that npm takes and the registry does not show fails", async (t) => {
  const registry = await startRegistry(t, [assets], (request) =>
    request === putLatest ? 200 : undefined,
  );

  await assert.rejects(
    keepTags([assets.name], new Map(), registry.url, once),
    /npm took the change, but the registry does not show it\./,
  );
});

await test("a package is unknown only where the registry says so for its versions and its tags", async (t) => {
  // Its `latest` is a version that the list lacks, for which `npm view` answers E404 too.
  const incomplete = { ...assets, tags: { latest: "0.1.0-alpha.9" } };

  const registry = await startRegistry(t, [incomplete, oxc], (request) =>
    request === "GET /@kit/oxc" ? 403 : undefined,
  );

  assert.deepEqual(await dueOperations(["@kit/unknown"], new Map(), registry.url), []);
  await assert.rejects(
    dueOperations([oxc.name], new Map(), registry.url),
    /npm cannot read @kit\/oxc: npm answered E403/,
  );
  await assert.rejects(
    dueOperations([assets.name], new Map(), registry.url),
    /npm cannot read @kit\/assets: npm answered E404/,
  );
});

const releasePlan = (...packages: ReadonlyArray<string>) =>
  JSON.stringify({
    version: 1,
    plan: packages.map((name) => [
      { kind: "publish", access: "public", name, version: "0.1.1", tag: "latest" },
    ]),
  });

await test("a push publishes only without changesets, and sets tags only where it does not publish", async (t) => {
  const { url } = await startRegistry(t, [assets, { ...oxc, tags: { latest: "0.1.0" } }]);

  const steps = (changesets: number, plan: string, name: string) =>
    releaseSteps(changesets, plan, [name], url);

  const wait = { changesets: false, publish: false, tags: false };

  assert.deepEqual(await steps(0, releasePlan(), oxc.name), wait);
  assert.deepEqual(await steps(0, releasePlan(), assets.name), { ...wait, tags: true });
  assert.deepEqual(await steps(1, releasePlan("ui"), oxc.name), { ...wait, changesets: true });
  assert.deepEqual(await steps(1, releasePlan("ui"), assets.name), {
    changesets: true,
    publish: false,
    tags: true,
  });
  assert.deepEqual(await steps(0, releasePlan("ui"), assets.name), { ...wait, publish: true });
});

await test("tags that cannot be read hold up neither the version pull request nor a publish", async (t) => {
  const { url } = await startRegistry(t, [assets], (request) =>
    request.endsWith("/dist-tags") ? 503 : undefined,
  );

  assert.deepEqual(await releaseSteps(1, releasePlan("ui"), [assets.name], url), {
    changesets: true,
    publish: false,
    tags: true,
  });
  assert.deepEqual(await releaseSteps(0, releasePlan("ui"), [assets.name], url), {
    changesets: false,
    publish: true,
    tags: false,
  });
});

// Runs scripts/release.ts as the workflow does, in a workspace that has the package `assets`.
const startCommand = async (t: TestContext, registry: string) => {
  await mkdir("scratchpad", { recursive: true });
  const root = await mkdtemp("scratchpad/command-");
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, ".changeset"), { recursive: true });
  await mkdir(join(root, "packages/assets"), { recursive: true });

  const files = {
    "package.json": { name: "fixture", private: true },
    ".changeset/config.json": { changelog: false, format: false },
    "packages/assets/package.json": {
      name: assets.name,
      version: "0.1.0-alpha.1",
      publishConfig: { access: "public" },
    },
  };

  for (const [file, value] of Object.entries(files))
    await writeFile(join(root, file), JSON.stringify(value));
  await writeFile(join(root, "pnpm-workspace.yaml"), "packages:\n  - packages/*\n");
  // For `changeset publish-plan`, which asks pnpm.
  await writeFile(join(root, ".npmrc"), `registry=${registry}\n`);

  const { PATH = "" } = process.env;

  return async (...args: ReadonlyArray<string>) => {
    const { stdout } = await promisify(execFile)(
      process.execPath,
      [resolve("scripts/release.ts"), ...args, "--registry", registry],
      {
        cwd: root,
        env: {
          ...process.env,
          PATH: [resolve("node_modules/.bin"), PATH].join(delimiter),
        },
        timeout: 60_000,
      },
    );

    return stdout;
  };
};

await test("the tags command sets the tags of the workspace, and a dry run only prints them", async (t) => {
  const registry = await startRegistry(t, [assets]);
  const release = await startCommand(t, registry.url);

  assert.equal(
    await release("tags", "--dry-run"),
    "@kit/assets: latest 0.1.0-alpha.0 -> 0.1.0-alpha.1\n",
  );
  assert.deepEqual(registry.changes(), []);

  await release("tags");
  assert.deepEqual(registry.tags(assets.name), inStep);

  const published = [{ name: assets.name, version: "0.1.0-alpha.2" }];
  await release("tags", JSON.stringify(published));
  assert.deepEqual(registry.tags(assets.name), {
    latest: "0.1.0-alpha.2",
    alpha: "0.1.0-alpha.2",
  });

  // The action's output, where its name is wrong.
  await assert.rejects(release("tags", ""));
});

await test("the pending command prints the outputs that the plan job hands on", async (t) => {
  const { url } = await startRegistry(t, [assets]);
  const release = await startCommand(t, url);

  assert.equal(await release("pending"), "changesets=false\npublish=false\ntags=true\n");
});

const ReleaseWorkflow = Schema.Struct({
  jobs: Schema.Record(
    Schema.String,
    Schema.Struct({
      needs: Schema.optional(Schema.Union([Schema.String, Schema.Array(Schema.String)])),
      if: Schema.optional(Schema.String),
      outputs: Schema.optional(Schema.Record(Schema.String, Schema.String)),
      environment: Schema.optional(Schema.String),
      permissions: Schema.optional(Schema.Record(Schema.String, Schema.String)),
      steps: Schema.optional(
        Schema.Array(
          Schema.Struct({
            id: Schema.optional(Schema.String),
            if: Schema.optional(Schema.String),
            uses: Schema.optional(Schema.String),
            run: Schema.optional(Schema.String),
            env: Schema.optional(Schema.Record(Schema.String, Schema.String)),
          }),
        ),
      ),
    }),
  ),
});

const readRelease = () => readWorkflow(".github/workflows/release.yml", ReleaseWorkflow);
const setsTags = "node scripts/release.ts tags";

// npm takes the identity of this workflow in this environment and no other. A job without them
// would fail on main alone.
await test("each job that sets tags can identify itself to npm", async () => {
  const { jobs } = await readRelease();

  const setting = Object.entries(jobs).filter(([, { steps = [] }]) =>
    steps.some(({ run }) => run?.startsWith(setsTags)),
  );

  assert.deepEqual(setting.map(([job]) => job).sort(), ["publish", "tags"]);

  for (const [job, { environment, permissions }] of setting) {
    assert.equal(environment, "npm", job);
    assert.equal(permissions?.["id-token"], "write", job);
  }
});

// A job that is skipped leaves the run green, so a broken link here would show nowhere.
await test("a push with nothing to publish sets the tags that plan finds out of step", async () => {
  const { plan, tags } = (await readRelease()).jobs;
  const pending = plan?.steps?.find(({ id }) => id === "pending");

  assert.match(pending?.run ?? "", /release\.ts pending \| tee -a "\$GITHUB_OUTPUT"$/);
  assert.equal(pending?.if, undefined);
  assert.equal(plan?.outputs?.["tags"], "${{ steps.pending.outputs.tags }}");
  assert.equal(tags?.needs, "plan");
  assert.equal(tags?.if, "needs.plan.outputs.tags == 'true'");
  assert.deepEqual(
    tags?.steps?.flatMap((step) => (step.run === undefined ? [] : [[step.run, step.if]])),
    [[setsTags, undefined]],
  );
});

await test("a publish sets the tags after the action, by what it published and where it failed too", async () => {
  const steps = (await readRelease()).jobs["publish"]?.steps ?? [];
  const action = steps.findIndex(({ uses }) => uses?.startsWith("changesets/action@"));
  const setting = steps.findIndex(({ run }) => run?.startsWith(setsTags));
  const id = steps[action]?.id;

  assert.ok(action !== -1 && action < setting);
  assert.deepEqual(steps[setting], {
    if: `steps.${id}.outcome != 'skipped' && !cancelled()`,
    env: { PUBLISHED_PACKAGES: `\${{ steps.${id}.outputs.published-packages }}` },
    run: `${setsTags} "$PUBLISHED_PACKAGES"`,
  });
});
