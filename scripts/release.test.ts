import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { constants } from "node:fs";
import { access, mkdir, mkdtemp, open, rm, writeFile } from "node:fs/promises";
import { createServer, type IncomingHttpHeaders, type OutgoingHttpHeaders } from "node:http";
import { delimiter, dirname, join, resolve } from "node:path";
import { test, type TestContext } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { promisify } from "node:util";

import * as Schema from "effect/Schema";

import {
  defaultCallLimit,
  defaultTimeLimit,
  passedTags,
  releaseSteps,
  tags,
  type TagOptions,
} from "./release.ts";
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
  // Every version is in the registry until the version pull request raises some.
  assert.deepEqual(releaseSteps(4, planOf()), { changesets: true, publish: false });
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
  assert.deepEqual(
    passedTags({
      latest: "1.0.0-alpha.1",
      shorter: "1.0.0-alpha",
      longer: "1.0.0-alpha.1.0",
      nonNumeric: "1.0.0-alpha.beta",
      upper: "1.0.0-Alpha.1",
    }),
    ["shorter", "upper"],
  );
  assert.deepEqual(
    passedTags({
      latest: "1.0.0-alpha",
      numeric: "1.0.0-9007199254740994",
      upper: "1.0.0-Z",
      after: "1.0.0-beta",
    }),
    ["numeric", "upper"],
  );
  assert.deepEqual(
    passedTags({
      latest: "1.0.0-9007199254740993",
      below: "1.0.0-9007199254740992",
      equal: "1.0.0-9007199254740993",
      above: "1.0.0-9007199254740994",
    }),
    ["below"],
  );
  assert.deepEqual(
    passedTags({
      latest: "1.0.0-9007199254740992.b",
      lower: "1.0.0-9007199254740992.a",
      higher: "1.0.0-9007199254740993.a",
    }),
    ["lower"],
  );
});

await test("nothing is removed where there is no version to compare", () => {
  assert.deepEqual(passedTags({ latest: "0.3.0", odd: "0.1" }), []);
  assert.deepEqual(passedTags({ latest: "newest", alpha: "0.1.0-alpha.9" }), []);
  assert.deepEqual(passedTags({ alpha: "0.1.0-alpha.9" }), []);
  assert.deepEqual(passedTags({}), [], "a package the registry does not know");
});

interface Answer {
  /** With `none`, the request is left without an answer, and with `reset` its connection ends. */
  readonly status: number | "none" | "reset";
  readonly body?: Schema.Json;
  readonly headers?: OutgoingHttpHeaders;
  /** Flush headers without ending the body, and call `onClose` when the socket closes. */
  readonly open?: true;
  readonly onClose?: () => void;
}

// A server on the loopback address, with the requests it got as `METHOD /path` and their headers.
const listen = async (
  t: TestContext,
  answer: (request: string, authorization: string | undefined) => Answer | Promise<Answer>,
) => {
  const requests: Array<string> = [];
  const received: Array<IncomingHttpHeaders> = [];

  const server = createServer((request, response) => {
    const asked = `${request.method} ${decodeURIComponent(request.url ?? "").replace(/\?.*/, "")}`;
    requests.push(asked);
    received.push(request.headers);

    void Promise.resolve(answer(asked, request.headers.authorization)).then(
      ({ status, body = {}, headers, open, onClose }) => {
        if (response.destroyed || response.writableEnded) return;

        if (status === "none") return;

        if (status === "reset") {
          request.socket.destroy();

          return;
        }

        if (open) {
          if (onClose) response.once("close", onClose);
          response.writeHead(status, { "content-type": "application/json", ...headers });
          response.flushHeaders();

          return;
        }

        response.writeHead(status, { "content-type": "application/json", ...headers });
        response.end(JSON.stringify(body));
      },
    );
  });

  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));

  const { port } = Schema.decodeUnknownSync(Schema.Struct({ port: Schema.Finite }))(
    server.address(),
  );

  t.after(() => {
    server.close();
    server.closeAllConnections();
  });

  return { url: `http://127.0.0.1:${port}`, requests, received };
};

type Tags = Readonly<Record<string, string>>;

// Stands in for the registry and for GitHub's identity tokens, which npm exchanges for a token of
// one package. A removal needs that token. `fault` can answer a request in their place, by how many
// like it came before. The workspace has the packages of `published` and a private one.
//
// Two more servers stand for the registries that npm would ask by itself. `machine` is the one that
// the user's npm configuration names. `parent` is the one that the configuration of an npm workspace
// above the fixture names, and its proxy too. The command may ask neither, whatever a test does.
const startRelease = async (
  t: TestContext,
  published: Readonly<Record<string, Tags | undefined>>,
  fault: (
    request: string,
    before: number,
  ) => Answer | undefined | Promise<Answer | undefined> = () => undefined,
) => {
  const packages = new Map(
    Object.entries({ ...published, "@kit/private": { latest: "0.2.0", alpha: "0.1.0" } }).map(
      ([name, tags]) => [name, tags && new Map(Object.entries(tags))],
    ),
  );

  const registry = await listen(t, async (request, authorization) => {
    const fake = await fault(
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

    // What npm's registry says of a package it does not know, in a scope and outside.
    if (tags === undefined)
      return name.startsWith("@")
        ? { status: 401, body: "Unauthorized" }
        : { status: 404, body: "Not Found" };

    if (method === "GET" && tag === undefined)
      return { status: 200, body: Object.fromEntries(tags) };

    if (method !== "DELETE" || tag === undefined) return { status: 405 };

    if (authorization !== `Bearer token-of-${name}`) return { status: 401 };
    tags.delete(tag);

    return { status: 200 };
  });

  const machine = await listen(t, () => ({ status: 404 }));
  const parent = await listen(t, () => ({ status: 404 }));

  await mkdir("scratchpad", { recursive: true });
  const above = resolve(await mkdtemp("scratchpad/release-"));
  // Where a test ran out of time, npm can still be writing its cache here.
  t.after(() => rm(above, { recursive: true, force: true, maxRetries: 10 }));

  await writeFile(
    join(above, "package.json"),
    JSON.stringify({ name: "parent", private: true, workspaces: ["fixture"] }),
  );
  await writeFile(join(above, ".npmrc"), `@kit:registry=${parent.url}\nproxy=${parent.url}\n`);

  const root = join(above, "fixture");
  await mkdir(root);
  await writeFile(join(root, "package.json"), JSON.stringify({ name: "fixture", private: true }));
  await writeFile(
    join(root, "pnpm-workspace.yaml"),
    "packages:\n  - packages/*\n  - packages/*/*\n",
  );

  for (const name of packages.keys()) {
    await mkdir(join(root, "packages", name), { recursive: true });
    await writeFile(
      join(root, "packages", name, "package.json"),
      JSON.stringify({ name, version: "0.3.0", private: name === "@kit/private" }),
    );
  }

  // The machine also sets a default scope, clears any built-in proxy settings and has a login at
  // the test's registry.
  const machineConfig = join(root, "machine.npmrc");
  await writeFile(
    machineConfig,
    [
      `registry=${machine.url}`,
      "scope=@kit",
      `@kit:registry=${machine.url}`,
      "proxy=",
      "https-proxy=",
      `${registry.url.replace("http:", "")}/:_authToken=machine`,
    ].join("\n"),
  );

  const env: NodeJS.ProcessEnv = {
    // The fixture's programs, and the npm that ships with this Node.
    PATH: [join(root, "bin"), dirname(process.execPath)].join(delimiter),
    HOME: root,
    npm_config_userconfig: machineConfig,
    npm_config_globalconfig: join(root, "no-global.npmrc"),
    GITHUB_ACTIONS: "true",
    ACTIONS_ID_TOKEN_REQUEST_TOKEN: "runner",
    ACTIONS_ID_TOKEN_REQUEST_URL: `${registry.url}/identity`,
  };

  // Runs a program in `root` as a job of the workflow with `id-token: write` does. It gets none of
  // this process's variables.
  const runInJob = (file: string, args: ReadonlyArray<string>) =>
    promisify(execFile)(file, [...args], { cwd: root, env });

  const assertIsolated = async <A>(action: () => Promise<A>) => {
    const asked = [machine, parent].map(({ requests }) => requests.length);

    try {
      return await action();
    } finally {
      assert.deepEqual(
        [machine, parent].map(({ requests }) => requests.length),
        asked,
        "npm asked a registry that its configuration names",
      );
    }
  };

  const run = (...args: ReadonlyArray<string>) =>
    assertIsolated(() =>
      runInJob(process.execPath, [
        resolve("scripts/release.ts"),
        "--registry",
        registry.url,
        ...args,
      ]),
    );

  const runTags = (options: Omit<TagOptions, "registry" | "cwd" | "env">) =>
    assertIsolated(() =>
      tags({
        ...options,
        registry: registry.url,
        cwd: root,
        env,
      }),
    );

  return {
    root,
    registry,
    machine,
    parent,
    tags: (name: string) => Object.fromEntries(packages.get(name) ?? []),
    set: (name: string, tag: string, version: string) => packages.get(name)?.set(tag, version),
    remove: (name: string, tag: string) => packages.get(name)?.delete(tag),
    run,
    runTags,
    npm: (...args: ReadonlyArray<string>) => runInJob("npm", args),
  };
};

const tagsOf = (name: string) => `/-/package/${name}/dist-tags`;

const oxc = { alpha: "0.1.0-alpha.9", latest: "0.3.0" };

await test("a dry run prints the passed tags, removes none and sends no credentials", async (t) => {
  const release = await startRelease(t, {
    "@kit/oxc": { ...oxc, beta: "0.2.0-beta.0" },
    "@kit/unknown": undefined,
    "kit-unknown": undefined,
  });

  const { stdout } = await release.run("tags", "--dry-run");

  assert.deepEqual(stdout.trim().split("\n").sort(), [
    "@kit/oxc: remove alpha 0.1.0-alpha.9, latest is 0.3.0",
    "@kit/oxc: remove beta 0.2.0-beta.0, latest is 0.3.0",
    "@kit/unknown: skipped, the registry knows no public package of this name",
    "kit-unknown: skipped, the registry knows no public package of this name",
  ]);
  assert.deepEqual([...release.registry.requests].sort(), [
    `GET ${tagsOf("@kit/oxc")}`,
    `GET ${tagsOf("@kit/unknown")}`,
    `GET ${tagsOf("kit-unknown")}`,
  ]);

  // The machine has a login that npm would send, and a store may answer unless it is told not to.
  for (const headers of release.registry.received) {
    assert.equal(headers.authorization, undefined);
    assert.equal(headers["cache-control"], "no-cache");
  }
});

await test("npm removes each passed tag after a read of its own, and the tags are read back", async (t) => {
  const release = await startRelease(t, {
    // npm takes `--force` for an option of its own, unless it is told that no more options come.
    "@kit/oxc": { ...oxc, "--force": "0.2.0-beta.0", next: "0.4.0-next.0" },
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

  assert.deepEqual(release.registry.requests, [
    read,
    ...removal("alpha"),
    read,
    ...removal("--force"),
    read,
  ]);

  release.registry.requests.length = 0;
  assert.equal((await release.run("tags")).stdout, "");
  assert.deepEqual(release.registry.requests, [read]);
});

// npm prints this version with `***` in place of its last part.
await test("a version that npm would hide a part of is compared whole", async (t) => {
  const version = "0.3.0-rc.12345678-1234-1234-1234-123456789abc";
  const release = await startRelease(t, { "@kit/oxc": { latest: "0.3.0", rc: version } });

  const { stdout } = await release.run("tags");

  assert.equal(stdout, `@kit/oxc: remove rc ${version}, latest is 0.3.0\n`);
  assert.deepEqual(release.tags("@kit/oxc"), { latest: "0.3.0" });
});

await test("a confirming read decides later removals and logs only tags actually removed", async (t) => {
  const moved = "@kit/oxc";
  const lowered = "@kit/lowered";
  const dropped = "@kit/dropped";

  const release = await startRelease(
    t,
    {
      [moved]: { ...oxc, beta: "0.2.0-beta.0" },
      [lowered]: { ...oxc, beta: "0.2.0" },
      [dropped]: { ...oxc, beta: "0.4.0" },
    },
    (request) => {
      if (request === `DELETE ${tagsOf(moved)}/alpha`) release.set(moved, "beta", "0.4.0-beta.0");

      if (request === `DELETE ${tagsOf(lowered)}/alpha`) release.set(lowered, "latest", "0.1.0");

      if (request === `DELETE ${tagsOf(dropped)}/alpha`) release.set(dropped, "beta", "0.2.0");

      return undefined;
    },
  );

  const { stdout } = await release.run("tags");

  assert.deepEqual(release.tags(moved), { latest: "0.3.0", beta: "0.4.0-beta.0" });
  assert.deepEqual(release.tags(lowered), { latest: "0.1.0", beta: "0.2.0" });
  assert.deepEqual(release.tags(dropped), { latest: "0.3.0" });
  assert.deepEqual(stdout.trim().split("\n").sort(), [
    "@kit/dropped: remove alpha 0.1.0-alpha.9, latest is 0.3.0",
    "@kit/dropped: remove beta 0.2.0, latest is 0.3.0",
    "@kit/lowered: remove alpha 0.1.0-alpha.9, latest is 0.3.0",
    "@kit/oxc: remove alpha 0.1.0-alpha.9, latest is 0.3.0",
  ]);

  for (const name of [moved, lowered]) {
    assert.deepEqual(
      release.registry.requests.filter((request) => request.startsWith(`DELETE ${tagsOf(name)}/`)),
      [`DELETE ${tagsOf(name)}/alpha`],
    );
    assert.equal(
      release.registry.requests.filter((request) => request.includes(tagsOf(name))).at(-1),
      `GET ${tagsOf(name)}`,
    );
  }

  assert.deepEqual(
    release.registry.requests.filter((request) => request.startsWith(`DELETE ${tagsOf(dropped)}/`)),
    [`DELETE ${tagsOf(dropped)}/alpha`, `DELETE ${tagsOf(dropped)}/beta`],
  );
  assert.equal(
    release.registry.requests.filter((request) => request.includes(tagsOf(dropped))).at(-1),
    `GET ${tagsOf(dropped)}`,
  );
});

// `run` holds this for every test. This one shows that npm would ask each of the two: the machine's
// without the registry of the scope (or `--scope=` for an unscoped name), and the parent's without
// `--workspaces=false`.
await test("npm asks the test's registry where its configuration names others", async (t) => {
  const release = await startRelease(t, { "@kit/oxc": oxc, "kit-unscoped": oxc });
  const list = ["dist-tag", "ls", "@kit/oxc"];

  await release.run("tags");
  assert.deepEqual(release.tags("@kit/oxc"), { latest: "0.3.0" });
  assert.deepEqual(release.tags("kit-unscoped"), { latest: "0.3.0" });

  await assert.rejects(release.npm("--workspaces=false", ...list), /E404/);
  assert.equal(release.machine.requests.at(-1), `GET ${tagsOf("@kit/oxc")}`);
  assert.deepEqual(release.parent.requests, []);

  // Without `--scope=`, npm routes an unscoped package through its configured default scope.
  await assert.rejects(
    release.npm(
      "--workspaces=false",
      `--registry=${release.registry.url}`,
      "dist-tag",
      "ls",
      "kit-unscoped",
    ),
    /E404/,
  );
  assert.equal(release.machine.requests.at(-1), `GET ${tagsOf("kit-unscoped")}`);
  assert.deepEqual(release.parent.requests, []);

  // The proxy gets the whole address.
  await assert.rejects(release.npm(...list), /E404/);
  assert.equal(release.parent.requests.at(-1), `GET ${release.parent.url}${tagsOf("@kit/oxc")}`);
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
    {
      "@kit/forbidden": two,
      "@kit/otp": oxc,
      "@kit/address": oxc,
      "@kit/tokenless": oxc,
      "@kit/oxc": oxc,
    },
    (request) => {
      if (request.startsWith(`DELETE ${tagsOf("@kit/forbidden")}`)) return { status: 403 };

      // What npm reads as a request for a one-time password.
      if (request.startsWith(`DELETE ${tagsOf("@kit/otp")}`))
        return { status: 401, headers: { "www-authenticate": "OTP" } };

      if (request.startsWith(`DELETE ${tagsOf("@kit/address")}`))
        return { status: 401, headers: { "www-authenticate": "ipaddress" } };

      return request.endsWith("/exchange/package/@kit/tokenless") ? { status: 403 } : undefined;
    },
  );

  const message = await failureOf(release.run("tags"));

  const option = (name: string) =>
    `\\n {2}Check that "Allow npm dist-tag" is selected for release\\.yml .* settings of ${name} `;

  const refused = [
    ["@kit/forbidden", "alpha, beta", "E403"],
    ["@kit/otp", "alpha", "EOTP"],
    ["@kit/address", "alpha", "EAUTHIP"],
    ["@kit/tokenless", "alpha", "E401"],
  ] as const;

  for (const [name, tags, code] of refused) {
    assert.match(
      message,
      new RegExp(`- ${name}: ${tags} not removed\\. ${code}: .*${option(name)}`),
    );
    assert.deepEqual(
      release.registry.requests.filter((request) => request.includes(`/${name}/dist-tags`)),
      [`GET ${tagsOf(name)}`, `GET ${tagsOf(name)}`, `DELETE ${tagsOf(name)}/alpha`],
      "the first refusal ends the package",
    );
  }

  assert.doesNotMatch(message, /- @kit\/oxc:/);
  assert.deepEqual(release.tags("@kit/oxc"), { latest: "0.3.0" });
});

await test(
  "delayed cache cleanup preserves a received refusal and stays within the shared deadline",
  { timeout: 30_000 },
  async (t) => {
    const name = "@kit/forbidden";

    // Case A: cleanup crosses `callLimit` after npm already received E403, while staying within
    // `timeLimit` so the refusal is preserved and the cache directory is still removed.
    let cacheDir = "";

    const crossingCallLimit = await startRelease(t, { [name]: oxc }, async (request) => {
      if (request === `DELETE ${tagsOf(name)}/alpha`) {
        await sleep(250);

        return { status: 403 };
      }

      return undefined;
    });

    const callLimitMessage = await failureOf(
      crossingCallLimit.runTags({
        dryRun: false,
        callLimit: 2,
        timeLimit: 8,
        cleanCache: async (cache) => {
          cacheDir = cache;
          await sleep(2200);
          await rm(cache, { recursive: true, force: true, maxRetries: 5 });
        },
      }),
    );

    assert.match(
      callLimitMessage,
      /- @kit\/forbidden: alpha not removed\. E403: .*\n {2}Check that "Allow npm dist-tag" is selected/,
    );
    assert.deepEqual(
      crossingCallLimit.registry.requests.filter((request) =>
        request.includes(`/${name}/dist-tags`),
      ),
      [`GET ${tagsOf(name)}`, `GET ${tagsOf(name)}`, `DELETE ${tagsOf(name)}/alpha`],
    );
    assert.notEqual(cacheDir, "");
    await assert.rejects(access(cacheDir), { code: "ENOENT" });

    // Case B: cleanup crosses `timeLimit` after npm already received E403; the refusal is preserved
    // and the command returns around the deadline instead of waiting for cleanup.
    const slowCleanup = new AbortController();
    t.after(() => slowCleanup.abort());

    const crossingTimeLimit = await startRelease(t, { [name]: oxc }, async (request) => {
      if (request === `DELETE ${tagsOf(name)}/alpha`) {
        await sleep(250);

        return { status: 403 };
      }

      return undefined;
    });

    const started = performance.now();

    const timeLimitMessage = await failureOf(
      crossingTimeLimit.runTags({
        dryRun: false,
        callLimit: 8,
        timeLimit: 2,
        cleanCache: async (cache) => {
          try {
            await sleep(5000, undefined, { ref: false, signal: slowCleanup.signal });
            await rm(cache, { recursive: true, force: true, maxRetries: 5 });
          } catch {
            // Aborted in teardown or already removed with the fixture directory.
          }
        },
      }),
    );

    const elapsed = performance.now() - started;

    assert.match(
      timeLimitMessage,
      /- @kit\/forbidden: alpha not removed\. E403: .*\n {2}Check that "Allow npm dist-tag" is selected/,
    );
    assert.deepEqual(
      crossingTimeLimit.registry.requests.filter((request) =>
        request.includes(`/${name}/dist-tags`),
      ),
      [`GET ${tagsOf(name)}`, `GET ${tagsOf(name)}`, `DELETE ${tagsOf(name)}/alpha`],
    );
    assert.ok(elapsed < 3500, `expected return near 2 s deadline, took ${Math.round(elapsed)} ms`);
  },
);

await test("any other failure is reported as npm gives it, after one try", async (t) => {
  const fails = `DELETE ${tagsOf("@kit/down")}/alpha`;

  const release = await startRelease(
    t,
    {
      "@kit/down": oxc,
      "@kit/unread": oxc,
      "@kit/empty": oxc,
      "@kit/odd": oxc,
      "@kit/kept": oxc,
      "@kit/lost": oxc,
      "@kit/half": { ...oxc, beta: "0.2.0-beta.0" },
      "@kit/oxc": oxc,
    },
    (request, before) => {
      if (request === fails || request === `GET ${tagsOf("@kit/unread")}`) return { status: 503 };

      if (request === `GET ${tagsOf("@kit/empty")}`) return { status: 200, body: {} };

      if (request === `GET ${tagsOf("@kit/odd")}`)
        return { status: 200, body: { latest: "newest" } };

      if (request === `DELETE ${tagsOf("@kit/kept")}/alpha`) return { status: 200 };

      if (request === `DELETE ${tagsOf("@kit/lost")}/alpha`) return { status: 500 };

      // npm fails, but the next read shows that the tag is gone. The one after `beta` then fails.
      if (request === `DELETE ${tagsOf("@kit/half")}/alpha`) {
        release.remove("@kit/half", "alpha");

        return { status: 500 };
      }

      if (request === `GET ${tagsOf("@kit/half")}` && before === 4) return { status: 503 };

      // The read after the removal, which itself has one read by the script and one by npm.
      return request === `GET ${tagsOf("@kit/lost")}` && before === 2 ? { status: 401 } : undefined;
    },
  );

  const message = await failureOf(release.run("tags"));

  assert.match(message, /- @kit\/down: alpha not removed\. E503: /);
  assert.match(message, /- @kit\/unread: its tags could not be read\. The registry answered 503\./);
  assert.match(
    message,
    /- @kit\/empty: its tags could not be read\. .*no list of tags: Missing key/,
  );
  assert.match(
    message,
    /- @kit\/odd: its tags could not be read\. .*no list of tags: Expected a version/,
  );
  assert.match(message, /- @kit\/kept: alpha not removed\. npm took the removal, but/);
  assert.match(
    message,
    /- @kit\/lost: its tags could not be read\. The registry answered 401\.\n {2}Before that, the removal of alpha failed\. E500: /,
  );
  assert.match(message, /- @kit\/half: its tags could not be read\. The registry answered 503\.$/m);
  assert.doesNotMatch(message, /@kit\/half: .*\n {2}Before that/, "the last read showed it gone");
  assert.doesNotMatch(message, /Allow npm dist-tag/);
  assert.deepEqual(release.tags("@kit/oxc"), { latest: "0.3.0" });
  assert.deepEqual(
    release.registry.requests.filter((request) => request === fails),
    [fails],
  );
});

await test("an answer that npm kept stands in for no request that fails", async (t) => {
  const release = await startRelease(
    t,
    { "@kit/oxc": { ...oxc, beta: "0.2.0-beta.0" }, "@kit/unread": oxc },
    (request, before) =>
      // npm's own read before the second removal, and the script's after npm has read them once.
      (request === `GET ${tagsOf("@kit/oxc")}` && before === 3) ||
      (request === `GET ${tagsOf("@kit/unread")}` && before > 0)
        ? { status: "reset" }
        : undefined,
  );

  const { url } = release.registry;

  await release.npm(
    "--workspaces=false",
    `--registry=${url}`,
    `--@kit:registry=${url}`,
    "dist-tag",
    "ls",
    "@kit/unread",
  );

  const message = await failureOf(release.run("tags"));

  assert.match(message, /- @kit\/oxc: beta not removed\. ECONNRESET: /);
  assert.match(message, /- @kit\/unread: its tags could not be read\. .*fetch failed: /);
  assert.deepEqual(
    release.registry.requests.filter((request) => request.startsWith("DELETE")),
    [`DELETE ${tagsOf("@kit/oxc")}/alpha`],
  );
});

await test("a removal that npm fails is no failure where the tag is gone", async (t) => {
  const name = "@kit/oxc";

  const release = await startRelease(
    t,
    { [name]: { ...oxc, beta: "0.2.0-beta.0" } },
    (request, before) => {
      // The registry removes the tag, and its answer is lost.
      if (request === `DELETE ${tagsOf(name)}/alpha`) {
        release.remove(name, "alpha");

        return { status: 503 };
      }

      // Another client removes the tag between the script's read and npm's.
      if (request === `GET ${tagsOf(name)}` && before === 3) release.remove(name, "beta");

      return undefined;
    },
  );

  await release.run("tags");
  assert.deepEqual(release.tags(name), { latest: "0.3.0" });
  assert.equal(release.registry.requests.at(-1), `GET ${tagsOf(name)}`);
  assert.ok(!release.registry.requests.includes(`DELETE ${tagsOf(name)}/beta`));
});

// The test's own limit is below the script's default, so it also ends where the script does not keep
// the limit that it is given.
await test(
  "a call that hangs ends at the limit, and what it did is read back",
  { timeout: 50_000 },
  async (t) => {
    const release = await startRelease(
      t,
      { "@kit/hung": oxc, "@kit/taken": oxc, "@kit/unread": oxc, "@kit/oxc": oxc },
      (request) => {
        // The registry removes the tag and does not say so.
        if (request === `DELETE ${tagsOf("@kit/taken")}/alpha`)
          release.remove("@kit/taken", "alpha");

        return request.endsWith("/exchange/package/@kit/hung") ||
          request === `DELETE ${tagsOf("@kit/taken")}/alpha` ||
          request === `GET ${tagsOf("@kit/unread")}`
          ? { status: "none" }
          : undefined;
      },
    );

    const message = await failureOf(release.run("tags", "--call-limit", "10"));

    assert.deepEqual(message.match(/^- .*$/gm)?.sort(), [
      "- @kit/hung: alpha not removed. npm did not end within 10 seconds.",
      "- @kit/unread: its tags could not be read. The registry did not answer within 10 seconds.",
    ]);
    assert.deepEqual(release.tags("@kit/oxc"), { latest: "0.3.0" });
  },
);

await test(
  "the command ends when its time runs out over many calls, and names what is left",
  { timeout: 50_000 },
  async (t) => {
    const name = "@kit/many";

    const many = Object.fromEntries(
      Array.from({ length: 200 }, (_, index) => [`old-${index}`, "0.1.0"]),
    );

    const release = await startRelease(
      t,
      { [name]: { ...many, latest: "0.3.0" }, "@kit/unread": oxc, "@kit/oxc": oxc },
      (request) => (request === `GET ${tagsOf("@kit/unread")}` ? { status: "none" } : undefined),
    );

    const message = await failureOf(release.run("tags", "--time-limit", "12"));

    const [, named = ""] =
      /^- @kit\/many: the 12 seconds of the command ran out with (.*) there at the last read\.$/m.exec(
        message,
      ) ?? [];

    assert.match(
      message,
      /^- @kit\/unread: the 12 seconds .* ran out before its tags were read\.$/m,
    );
    assert.doesNotMatch(message, /@kit\/oxc/);

    // The registry may have taken the removal that was under way.
    const { latest, ...left } = release.tags(name);
    const due = named.split(", ");

    assert.equal(latest, "0.3.0");
    assert.ok(due.length < 199, "npm removed two or more");
    assert.ok(Object.keys(left).length > 0);
    assert.deepEqual(due.slice(-Object.keys(left).length), Object.keys(left));
    assert.ok(due.length - Object.keys(left).length <= 1);
  },
);

await test("a redirect fails the read before npm runs and never contacts its target", async (t) => {
  const target = await listen(t, (request) =>
    request === `GET ${tagsOf("@kit/redir-ok")}` ? { status: 200, body: oxc } : { status: 404 },
  );

  const release = await startRelease(
    t,
    { "@kit/redir-ok": oxc, "kit-redir-404": oxc, "@kit/oxc": oxc },
    (request) => {
      if (request === `GET ${tagsOf("@kit/redir-ok")}`)
        return { status: 302, headers: { location: `${target.url}${tagsOf("@kit/redir-ok")}` } };

      if (request === `GET ${tagsOf("kit-redir-404")}`)
        return { status: 307, headers: { location: `${target.url}${tagsOf("kit-redir-404")}` } };

      return undefined;
    },
  );

  const message = await failureOf(release.run("tags"));

  assert.match(message, /- @kit\/redir-ok: its tags could not be read\./);
  assert.match(message, /- kit-redir-404: its tags could not be read\./);
  assert.deepEqual(target.requests, []);
  assert.deepEqual(
    release.registry.requests
      .filter((request) => request.includes("@kit/redir-ok") || request.includes("kit-redir-404"))
      .sort(),
    [`GET ${tagsOf("@kit/redir-ok")}`, `GET ${tagsOf("kit-redir-404")}`],
  );
  assert.deepEqual(release.tags("@kit/oxc"), { latest: "0.3.0" });
});

await test("a skipped response with an open body closes its socket right away", async (t) => {
  const closed = new Set<string>();
  let resolveClosed: (() => void) | undefined;

  const bothClosed = new Promise<void>((resolve) => {
    resolveClosed = resolve;
  });

  const markClosed = (name: string) => {
    closed.add(name);

    if (closed.size === 2) resolveClosed?.();
  };

  const release = await startRelease(
    t,
    { "@kit/open-401": undefined, "kit-open-404": undefined, "@kit/oxc": { latest: "0.3.0" } },
    async (request) => {
      if (request === `GET ${tagsOf("@kit/open-401")}`)
        return { status: 401, open: true, onClose: () => markClosed("@kit/open-401") };

      if (request === `GET ${tagsOf("kit-open-404")}`)
        return { status: 404, open: true, onClose: () => markClosed("kit-open-404") };

      // Hold the third package until both skipped sockets close while the command is still running.
      if (request === `GET ${tagsOf("@kit/oxc")}`) {
        await bothClosed;

        return undefined;
      }

      return undefined;
    },
  );

  const { stdout } = await release.run("tags", "--call-limit", "5", "--time-limit", "8");

  assert.deepEqual(stdout.trim().split("\n").sort(), [
    "@kit/open-401: skipped, the registry knows no public package of this name",
    "kit-open-404: skipped, the registry knows no public package of this name",
  ]);
  assert.deepEqual([...closed].sort(), ["@kit/open-401", "kit-open-404"]);
});

const delayWorkspaceDiscovery = async (t: TestContext, root: string, delayMs: number) => {
  const workspaceFile = join(root, "pnpm-workspace.yaml");
  const content = "packages:\n  - packages/*\n  - packages/*/*\n";
  await rm(workspaceFile);
  await promisify(execFile)("mkfifo", [workspaceFile]);

  let cancelled = false;
  const controller = new AbortController();

  const writer = (async () => {
    if (cancelled) return;

    const handle = await open(workspaceFile, "w");

    try {
      if (cancelled) return;

      await sleep(delayMs, undefined, { signal: controller.signal });
      await rm(workspaceFile, { force: true });
      await writeFile(workspaceFile, content);
      await handle.writeFile(content);
    } finally {
      await handle.close();
    }
  })();

  let finished: Promise<void> | undefined;

  const finish = () => {
    finished ??= (async () => {
      cancelled = true;
      controller.abort();

      // A write-only FIFO open blocks until a reader arrives; opening a temporary nonblocking
      // reader releases a stranded writer if the child failed before discovery.
      const reader = await open(workspaceFile, constants.O_RDONLY | constants.O_NONBLOCK).catch(
        () => undefined,
      );

      try {
        await writer.catch(() => undefined);
      } finally {
        await reader?.close();
        await rm(workspaceFile, { force: true });
      }
    })();

    return finished;
  };

  t.after(finish);

  return finish;
};

await test(
  "one deadline covers workspace discovery and every package together",
  { timeout: 30_000 },
  async (t) => {
    // Discovery takes 2 s of a 4 s budget, leaving 2 s; the read takes 2.8 s, so it must time out.
    const shared = await startRelease(t, { "@kit/oxc": { latest: "0.3.0" } }, async (request) => {
      if (request === `GET ${tagsOf("@kit/oxc")}`) await sleep(2800);

      return undefined;
    });

    const finishShared = await delayWorkspaceDiscovery(t, shared.root, 2000);
    let sharedMessage = "";

    try {
      sharedMessage = await failureOf(
        shared.run("tags", "--time-limit", "4", "--call-limit", "10"),
      );
    } finally {
      await finishShared();
    }

    assert.match(
      sharedMessage,
      /- @kit\/oxc: the 4 seconds of the command ran out before its tags were read\./,
    );

    // Discovery alone exceeds the 1 s budget, so no registry request is sent.
    const exceeded = await startRelease(t, { "@kit/oxc": oxc });
    const finishExceeded = await delayWorkspaceDiscovery(t, exceeded.root, 1500);
    let exceededMessage = "";

    try {
      exceededMessage = await failureOf(
        exceeded.run("tags", "--time-limit", "1", "--call-limit", "10"),
      );
    } finally {
      await finishExceeded();
    }

    assert.match(exceededMessage, /The 1 seconds of the command ran out while reading workspace/);
    assert.deepEqual(exceeded.registry.requests, []);
    assert.deepEqual(exceeded.tags("@kit/oxc"), oxc);
  },
);

await test("a cache setup failure stays with its packages and names each", async (t) => {
  const release = await startRelease(t, {
    "@kit/first": oxc,
    "@kit/second": oxc,
    "@kit/clean": { latest: "0.3.0" },
  });

  await writeFile(join(release.root, "scratchpad"), "");

  const message = await failureOf(release.run("tags"));

  assert.match(message, /The tags that a release has passed are not all removed:/);
  assert.match(
    message,
    /- @kit\/first: alpha not removed\. Could not create npm's cache directory:/,
  );
  assert.match(
    message,
    /- @kit\/second: alpha not removed\. Could not create npm's cache directory:/,
  );
  assert.doesNotMatch(message, /@kit\/clean/);
  assert.deepEqual(
    release.registry.requests.filter((request) => request.startsWith("DELETE")),
    [],
  );
});

await test("a command or a limit that the script does not know fails", async (t) => {
  const release = await startRelease(t, { "@kit/oxc": oxc });

  await assert.rejects(release.run(), /Expected pending or tags/);
  await assert.rejects(release.run("nothing"), /Expected pending or tags/);
  await assert.rejects(release.run("tags", "dry-run"), /Expected pending or tags/);
  await assert.rejects(release.run("tags", "--", "--dry-run"), /Expected pending or tags/);
  await assert.rejects(release.run("pending", "extra"), /Expected pending or tags/);
  await assert.rejects(release.run("tags", "--call-limit", "0"), /greater than 0/);
  await assert.rejects(release.run("tags", "--time-limit", "0"), /greater than 0/);
  assert.deepEqual(release.registry.requests, []);
  assert.deepEqual(release.tags("@kit/oxc"), oxc);
});

await test("the pending command prints the outputs that the plan job hands on", async (t) => {
  const release = await startRelease(t, {});
  const changeset = join(release.root, "bin/changeset");
  await mkdir(dirname(changeset));
  await mkdir(join(release.root, ".changeset"));

  // Stands in for `changeset publish-plan --output <file>`, which asks the registry through pnpm.
  // It takes these arguments alone.
  await writeFile(
    changeset,
    [
      "#!/bin/sh",
      '[ $# -eq 3 ] && [ "$1 $2" = "publish-plan --output" ] || exit 64',
      `printf '%s' '${planOf(ui)}' > "$3"`,
    ].join("\n"),
    { mode: 0o755 },
  );
  assert.equal((await release.run("pending")).stdout, "changesets=false\npublish=true\n");
});

const { jobs } = await readWorkflow(
  ".github/workflows/release.yml",
  Schema.Struct({
    jobs: Schema.Record(
      Schema.String,
      Schema.Struct({
        needs: Schema.optional(Schema.Union([Schema.String, Schema.Array(Schema.String)])),
        if: Schema.optional(Schema.String),
        outputs: Schema.optional(Schema.Record(Schema.String, Schema.String)),
        environment: Schema.optional(Schema.String),
        permissions: Schema.optional(Schema.Record(Schema.String, Schema.String)),
        "timeout-minutes": Schema.optional(Schema.Finite),
        "continue-on-error": Schema.optional(Schema.Unknown),
        steps: Schema.optional(Schema.Array(Schema.Record(Schema.String, Schema.Unknown))),
      }),
    ),
  }),
);

// With no outputs, nothing would be published and the run would be green.
await test("the plan job hands on what the pending command prints", () => {
  assert.deepEqual(jobs["plan"]?.outputs, {
    publish: "${{ steps.pending.outputs.publish }}",
  });
  assert.equal(jobs["verify"]?.if, "needs.plan.outputs.publish == 'true'");
  assert.deepEqual(
    jobs["plan"]?.steps?.find(({ id }) => id === "pending"),
    {
      id: "pending",
      shell: "bash",
      run: 'pnpm exec node scripts/release.ts pending | tee -a "$GITHUB_OUTPUT"',
    },
  );
});

// npm takes the identity of this workflow in this environment and no other, so a step elsewhere
// would fail on main alone.
await test("the publish job alone removes passed tags, after the action and where it failed too", () => {
  const removes = Object.entries(jobs).flatMap(([job, { steps = [] }]) =>
    steps.filter(({ run }) => /release\.ts\W+tags\b/.test(String(run))).map(() => job),
  );

  assert.deepEqual(removes, ["publish"]);

  const { publish } = jobs;
  const steps = publish?.steps ?? [];
  const action = steps.findIndex(({ uses }) => String(uses).startsWith("changesets/action@"));

  // What is not verified is neither published nor followed by a removal.
  assert.deepEqual(publish?.needs, ["plan", "verify"]);
  assert.equal(publish.if, "needs.plan.outputs.publish == 'true'");

  assert.equal(publish.environment, "npm");
  assert.equal(publish.permissions?.["id-token"], "write");

  const publishStep = Schema.decodeUnknownSync(
    Schema.Struct({
      id: Schema.String,
      if: Schema.optional(Schema.Unknown),
      with: Schema.Struct({ "publish-script": Schema.String }),
    }),
  )(steps[action]);

  assert.equal(publishStep.id, "publish");
  assert.equal(publishStep.if, undefined);
  assert.equal(publishStep.with["publish-script"], "pnpm release:publish");

  assert.deepEqual(steps.slice(action + 1), [
    {
      if: "steps.publish.outcome != 'skipped' && !cancelled()",
      run: "node scripts/release.ts tags",
    },
  ]);

  // Where a failure is let pass, a refusal shows nowhere.
  for (const part of [publish, ...steps]) assert.equal(part["continue-on-error"], undefined);

  // The build and publish need the job's time too. A removal that hangs has a read before it and one
  // after, which then need time of the command's.
  assert.ok(defaultTimeLimit / 60 <= (publish["timeout-minutes"] ?? 0) / 5);
  assert.ok(3 * defaultCallLimit < defaultTimeLimit);
});
