import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, type OutgoingHttpHeaders } from "node:http";
import { dirname, join, resolve } from "node:path";
import { test, type TestContext } from "node:test";
import { promisify } from "node:util";

import * as Schema from "effect/Schema";

import { passedTags, releaseSteps } from "./release.ts";
import { readWorkflow } from "./workflow-yaml.ts";

const planOf = (...releases: Array<{ name: string; version: string; tag: string }>) =>
  JSON.stringify({
    version: 1,
    plan: releases.map((release) => [{ kind: "publish", access: "public", ...release }]),
  });

const ui = { name: "ui", version: "0.1.1", tag: "latest" };

await test("a release is verified and published only once its version pull request is merged", () => {
  assert.deepEqual(releaseSteps(0, planOf(ui)), { changesets: false, publish: true });
  assert.deepEqual(releaseSteps(0, planOf()), { changesets: false, publish: false });
  assert.deepEqual(releaseSteps(1, planOf(ui)), { changesets: true, publish: false });
});

// In prerelease mode the notes of a merged version pull request are still counted.
await test("a prerelease and a tag other than latest are refused, with changesets or without", () => {
  for (const changesets of [0, 1]) {
    assert.throws(() => releaseSteps(changesets, planOf(ui, { ...ui, tag: "alpha" })), /\["tag"\]/);
    assert.throws(
      () => releaseSteps(changesets, planOf(ui, { ...ui, version: "0.2.0-alpha.0" })),
      /\["version"\]/,
    );
  }
});

// The first two are what npm had on 29 December 2026, and the others what the first stable versions
// of the four packages leave there.
await test("the alpha that a stable version passed is removed", () => {
  const passed = {
    oxc: { alpha: "0.1.0-alpha.9", latest: "0.3.0" },
    tsconfig: { alpha: "0.1.0-alpha.3", latest: "0.1.0" },
    "access and audit": { latest: "0.1.0", alpha: "0.1.0-alpha.10" },
    assets: { latest: "0.1.0", alpha: "0.1.0-alpha.11" },
    strict: { latest: "0.2.0", alpha: "0.2.0-alpha.3" },
  };

  for (const [name, tags] of Object.entries(passed))
    assert.deepEqual(passedTags(tags), ["alpha"], name);
});

await test("a tag at latest or ahead of it stays", () => {
  assert.deepEqual(passedTags({ latest: "0.1.0", alpha: "0.2.0-alpha.3" }), [], "strict today");
  assert.deepEqual(passedTags({ latest: "0.3.0", stable: "0.3.0" }), []);
  assert.deepEqual(passedTags({ latest: "0.3.0" }), []);
});

await test("versions are compared by semver, also where latest is a prerelease", () => {
  assert.deepEqual(
    passedTags({ latest: "0.1.0-alpha.10", old: "0.1.0-alpha.9", next: "0.1.0-alpha.11" }),
    ["old"],
  );
  assert.deepEqual(passedTags({ latest: "0.10.0", old: "0.9.0", older: "0.2.0" }), [
    "old",
    "older",
  ]);
});

await test("nothing is removed where there is no version to compare", () => {
  assert.deepEqual(passedTags({ latest: "0.3.0", odd: "0.1" }), []);
  assert.deepEqual(passedTags({ latest: "newest", alpha: "0.1.0-alpha.9" }), []);
  assert.deepEqual(passedTags({ alpha: "0.1.0-alpha.9" }), []);
  assert.deepEqual(passedTags({}), [], "a package the registry does not know");
});

interface Answer {
  readonly status: number;
  readonly body?: Schema.Json;
  readonly headers?: OutgoingHttpHeaders;
}

// A server on the loopback address, with the requests it got as `METHOD /path`.
const listen = async (
  t: TestContext,
  answer: (request: string, authorization: string | undefined) => Answer,
) => {
  const requests: Array<string> = [];

  const server = createServer((request, response) => {
    const asked = `${request.method} ${decodeURIComponent(request.url ?? "").replace(/\?.*/, "")}`;
    requests.push(asked);
    const { status, body = {}, headers } = answer(asked, request.headers.authorization);
    response.writeHead(status, { "content-type": "application/json", ...headers });
    response.end(JSON.stringify(body));
  });

  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));

  const { port } = Schema.decodeUnknownSync(Schema.Struct({ port: Schema.Finite }))(
    server.address(),
  );

  t.after(() => server.close());

  return { url: `http://127.0.0.1:${port}`, requests };
};

// Runs a program in `root` as a job of the workflow with `id-token: write` does. It gets none of
// this process's variables, and npm reads `config` in place of the machine's files.
const runInJob = (
  root: string,
  registry: string,
  config: string,
  file: string,
  args: ReadonlyArray<string>,
) =>
  promisify(execFile)(file, [...args], {
    cwd: root,
    env: {
      // The npm that ships with this Node.
      PATH: dirname(process.execPath),
      HOME: root,
      npm_config_userconfig: config,
      npm_config_globalconfig: join(root, "no-global.npmrc"),
      GITHUB_ACTIONS: "true",
      ACTIONS_ID_TOKEN_REQUEST_TOKEN: "runner",
      ACTIONS_ID_TOKEN_REQUEST_URL: `${registry}/identity`,
    },
  });

type Tags = Readonly<Record<string, string>>;

// Stands in for the registry and for GitHub's identity tokens, which npm exchanges for a token of
// one package. A removal needs that token. `fault` can answer a request in their place, by how many
// like it came before. The workspace has the packages of `published` and a private one.
//
// `elsewhere` is the registry that the machine's npm configuration, a user config and a variable,
// gives for the packages' scope. No npm here may ask it, so that no test can reach a real one.
const startRelease = async (
  t: TestContext,
  published: Readonly<Record<string, Tags | undefined>>,
  fault: (request: string, before: number) => Answer | undefined = () => undefined,
) => {
  const packages = new Map(
    Object.entries({ ...published, "@kit/private": { latest: "0.2.0", alpha: "0.1.0" } }).map(
      ([name, tags]) => [name, tags && new Map(Object.entries(tags))],
    ),
  );

  const registry = await listen(t, (request, authorization) => {
    const fake = fault(
      request,
      registry.requests.filter((earlier) => earlier === request).length - 1,
    );

    if (fake) return fake;

    if (request === "GET /identity")
      return authorization === "Bearer runner"
        ? { status: 200, body: { value: "workflow" } }
        : { status: 401 };

    const [, exchanged] =
      /^POST \/-\/npm\/v1\/oidc\/token\/exchange\/package\/(.+)$/.exec(request) ?? [];

    if (exchanged !== undefined && authorization === "Bearer workflow")
      return { status: 200, body: { token: `token-of-${exchanged}` } };

    const [, method, name = "", tag] =
      /^(\w+) \/-\/package\/(.+)\/dist-tags(?:\/(.+))?$/.exec(request) ?? [];

    const tags = packages.get(name);

    // npm's registry says this of a package it does not know in a scope.
    if (tags === undefined) return { status: 401, body: "Unauthorized" };

    if (method === "GET" && tag === undefined)
      return { status: 200, body: Object.fromEntries(tags) };

    if (method !== "DELETE" || tag === undefined) return { status: 405 };

    if (authorization !== `Bearer token-of-${name}`) return { status: 401 };
    tags.delete(tag);

    return { status: 200 };
  });

  await mkdir("scratchpad", { recursive: true });
  const root = resolve(await mkdtemp("scratchpad/release-"));
  t.after(() => rm(root, { recursive: true, force: true }));

  const elsewhere = await listen(t, () => ({ status: 404 }));
  const machineConfig = join(root, "machine.npmrc");
  await writeFile(machineConfig, `@kit:registry=${elsewhere.url}\n`);
  process.env["npm_config_userconfig"] = machineConfig;
  process.env["npm_config_@kit:registry"] = elsewhere.url;

  const config = join(root, "test.npmrc");
  await writeFile(config, `registry=${registry.url}\n@kit:registry=${registry.url}\n`);
  await writeFile(join(root, "package.json"), JSON.stringify({ name: "fixture", private: true }));
  await writeFile(join(root, "pnpm-workspace.yaml"), "packages:\n  - packages/*/*\n");

  for (const name of packages.keys()) {
    await mkdir(join(root, "packages", name), { recursive: true });
    await writeFile(
      join(root, "packages", name, "package.json"),
      JSON.stringify({ name, version: "0.3.0", private: name === "@kit/private" }),
    );
  }

  const run = async (...args: ReadonlyArray<string>) => {
    const script = [resolve("scripts/release.ts"), ...args, "--registry", registry.url];

    try {
      return await runInJob(root, registry.url, config, process.execPath, script);
    } finally {
      assert.deepEqual(elsewhere.requests, []);
    }
  };

  return {
    requests: registry.requests,
    tags: (name: string) => Object.fromEntries(packages.get(name) ?? []),
    run,
    elsewhere: elsewhere.requests,
    // npm with the machine's configuration in place of the test's.
    runMachineNpm: (...args: ReadonlyArray<string>) =>
      runInJob(root, registry.url, machineConfig, "npm", args),
  };
};

const tagsOf = (name: string) => `/-/package/${name}/dist-tags`;

const oxc = { alpha: "0.1.0-alpha.9", latest: "0.3.0" };

await test("a dry run prints the passed tags, removes none and asks for no identity", async (t) => {
  const release = await startRelease(t, { "@kit/oxc": oxc, "@kit/unknown": undefined });
  const { stdout } = await release.run("tags", "--dry-run");

  assert.deepEqual(stdout.trim().split("\n").sort(), [
    "@kit/oxc: remove alpha 0.1.0-alpha.9, latest is 0.3.0",
    "@kit/unknown: not in the registry",
  ]);
  assert.deepEqual([...release.requests].sort(), [
    `GET ${tagsOf("@kit/oxc")}`,
    `GET ${tagsOf("@kit/unknown")}`,
  ]);
});

await test("npm removes each passed tag after a read of its own, and the tags are read back", async (t) => {
  const release = await startRelease(t, {
    "@kit/oxc": { ...oxc, beta: "0.2.0-beta.0", next: "0.4.0-next.0" },
  });

  await release.run("tags");
  assert.deepEqual(release.tags("@kit/oxc"), { latest: "0.3.0", next: "0.4.0-next.0" });

  const read = `GET ${tagsOf("@kit/oxc")}`;

  // npm takes an identity for each removal, and reads the tags itself too.
  const removal = (tag: string) => [
    "GET /identity",
    "POST /-/npm/v1/oidc/token/exchange/package/@kit/oxc",
    read,
    `DELETE ${tagsOf("@kit/oxc")}/${tag}`,
  ];

  assert.deepEqual(release.requests, [read, ...removal("alpha"), read, ...removal("beta"), read]);

  release.requests.length = 0;
  assert.equal((await release.run("tags")).stdout, "");
  assert.deepEqual(release.requests, [read]);
});

// `run` holds this for every test. This one shows that npm would ask there.
await test("npm asks the test's registry where the machine's configuration names another", async (t) => {
  const release = await startRelease(t, { "@kit/oxc": oxc });

  await release.run("tags");
  assert.deepEqual(release.tags("@kit/oxc"), { latest: "0.3.0" });

  await assert.rejects(release.runMachineNpm("dist-tag", "ls", "@kit/oxc"), /E404/);
  assert.ok(release.elsewhere.includes(`GET ${tagsOf("@kit/oxc")}`));
});

const failureOf = async (run: Promise<unknown>) => {
  let message = "";

  await assert.rejects(run, (error: Error) => {
    message = error.message;

    return true;
  });

  return message;
};

await test("a refusal names the package, its tags and npm's option, and holds up no other package", async (t) => {
  const two = { ...oxc, beta: "0.2.0-beta.0" };

  const release = await startRelease(
    t,
    { "@kit/forbidden": two, "@kit/otp": oxc, "@kit/tokenless": oxc, "@kit/oxc": oxc },
    (request) => {
      if (request.startsWith(`DELETE ${tagsOf("@kit/forbidden")}`)) return { status: 403 };

      // What npm reads as a request for a one-time password.
      if (request.startsWith(`DELETE ${tagsOf("@kit/otp")}`))
        return { status: 401, headers: { "www-authenticate": "OTP" } };

      return request.endsWith("/exchange/package/@kit/tokenless") ? { status: 403 } : undefined;
    },
  );

  const message = await failureOf(release.run("tags"));

  const option = (name: string) =>
    `\\n {2}Check that "Allow npm dist-tag" is selected for release\\.yml .* settings of ${name} `;

  assert.match(
    message,
    new RegExp(`- @kit/forbidden: alpha, beta not removed\\. E403: .*${option("@kit/forbidden")}`),
  );
  assert.match(
    message,
    new RegExp(`- @kit/otp: alpha not removed\\. EOTP: .*${option("@kit/otp")}`),
  );
  assert.match(
    message,
    new RegExp(`- @kit/tokenless: alpha not removed\\. E401: .*${option("@kit/tokenless")}`),
  );
  assert.doesNotMatch(message, /- @kit\/oxc:/);
  assert.deepEqual(release.tags("@kit/oxc"), { latest: "0.3.0" });
  assert.deepEqual(
    release.requests.filter((request) => request.startsWith("DELETE") && /forbidden/.test(request)),
    [`DELETE ${tagsOf("@kit/forbidden")}/alpha`],
    "the first refusal ends the package",
  );
});

await test("any other failure is reported as npm gives it, after one try", async (t) => {
  const fails = `DELETE ${tagsOf("@kit/down")}/alpha`;

  const release = await startRelease(
    t,
    { "@kit/down": oxc, "@kit/unread": oxc, "@kit/kept": oxc, "@kit/lost": oxc, "@kit/oxc": oxc },
    (request, before) => {
      if (request === fails || request === `GET ${tagsOf("@kit/unread")}`) return { status: 503 };

      if (request === `DELETE ${tagsOf("@kit/kept")}/alpha`) return { status: 200 };

      // The read after the removal, which itself has one read by the script and one by npm.
      return request === `GET ${tagsOf("@kit/lost")}` && before === 2 ? { status: 401 } : undefined;
    },
  );

  const message = await failureOf(release.run("tags"));

  assert.match(message, /- @kit\/down: alpha not removed\. E503: /);
  assert.match(message, /- @kit\/unread: its tags could not be read\. E503: /);
  assert.match(message, /- @kit\/kept: alpha not removed\. npm took the removal, but/);
  assert.match(message, /- @kit\/lost: its tags could not be read\. E401: /);
  assert.doesNotMatch(message, /Allow npm dist-tag/);
  assert.deepEqual(release.tags("@kit/oxc"), { latest: "0.3.0" });
  assert.deepEqual(
    release.requests.filter((request) => request === fails),
    [fails],
  );
});

// npm takes the identity of this workflow in this environment and no other, so a step elsewhere
// would fail on main alone. The steps are compared whole: `continue-on-error` would hide a refusal.
await test("the publish job alone removes passed tags, after the action and where it failed too", async () => {
  const { jobs } = await readWorkflow(
    ".github/workflows/release.yml",
    Schema.Struct({
      jobs: Schema.Record(
        Schema.String,
        Schema.Struct({
          environment: Schema.optional(Schema.String),
          permissions: Schema.optional(Schema.Record(Schema.String, Schema.String)),
          steps: Schema.optional(Schema.Array(Schema.Record(Schema.String, Schema.Unknown))),
        }),
      ),
    }),
  );

  const removes = Object.entries(jobs).filter(([, { steps = [] }]) =>
    steps.some(({ run }) => String(run).includes("release.ts tags")),
  );

  assert.deepEqual(
    removes.map(([job]) => job),
    ["publish"],
  );

  const { environment, permissions, steps = [] } = jobs["publish"] ?? {};
  const action = steps.findIndex(({ uses }) => String(uses).startsWith("changesets/action@"));

  assert.equal(environment, "npm");
  assert.equal(permissions?.["id-token"], "write");
  assert.equal(steps[action]?.["id"], "publish");

  assert.deepEqual(steps.slice(action + 1), [
    {
      if: "steps.publish.outcome != 'skipped' && !cancelled()",
      run: "node scripts/release.ts tags",
    },
  ]);
});
