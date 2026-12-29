import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { constants } from "node:fs";
import { access, mkdir, mkdtemp, open, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { createServer, type IncomingHttpHeaders, type OutgoingHttpHeaders } from "node:http";
import { delimiter, dirname, join, resolve } from "node:path";
import { test, type TestContext } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";

import * as Schema from "effect/Schema";

import {
  defaultCallLimit,
  defaultCleanCache,
  defaultTimeLimit,
  passedTags,
  releaseSteps,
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

// The first two are what npm had on 29 December 2026, and the others what the next stable versions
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
      stable: "1.0.0",
      shorter: "1.0.0-alpha",
      longer: "1.0.0-alpha.1.0",
      nonNumeric: "1.0.0-alpha.0a",
      upper: "1.0.0-Alpha.1",
    }),
    ["shorter", "upper"],
  );
  assert.deepEqual(passedTags({ latest: "1.0.0-0a", numeric: "1.0.0-9" }), ["numeric"]);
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
  /** Flush headers without ending the body. */
  readonly open?: true;
  /** Called when the response closes, also where it was never answered. */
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

        if (onClose) response.once("close", onClose);

        if (status === "none") return;

        if (status === "reset") {
          request.socket.destroy();

          return;
        }

        if (open) {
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
  const runInJob = (file: string, args: ReadonlyArray<string>, extraEnv?: NodeJS.ProcessEnv) =>
    promisify(execFile)(file, [...args], {
      cwd: root,
      env: extraEnv ? { ...env, ...extraEnv } : env,
    });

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

  const runScript = (script: string, extraEnv?: NodeJS.ProcessEnv) =>
    assertIsolated(() =>
      runInJob(process.execPath, ["--input-type=module", "-e", script], extraEnv),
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
    runScript,
    npm: (...args: ReadonlyArray<string>) => runInJob("npm", args),
  };
};

const releaseModuleUrl = pathToFileURL(resolve("scripts/release.ts")).href;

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
    "@kit/unknown: skipped, the registry answered 401 on the first read",
    "kit-unknown: skipped, the registry answered 404 on the first read",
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
  assert.deepEqual(await readdir(join(release.root, "scratchpad")), []);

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

await test("a confirming read decides later removals and logs only the removals it tries", async (t) => {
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
  "delayed or failing cache cleanup preserves refusals and exits at the shared deadline",
  { timeout: 90_000 },
  async (t) => {
    const forbidden = "@kit/forbidden";

    const delayedForbidden = async () =>
      startRelease(t, { [forbidden]: oxc }, async (request) => {
        if (request === `DELETE ${tagsOf(forbidden)}/alpha`) {
          await sleep(250);

          return { status: 403 };
        }

        return undefined;
      });

    const referencedCleanupScript = (
      registryUrl: string,
      callLimit: number,
      timeLimit: number,
      telemetryFile?: string,
    ) => `
      import { writeFileSync } from "node:fs";
      import { tags } from ${JSON.stringify(releaseModuleUrl)};

      const startedAt = performance.now();
      const telemetry = {
        calls: 0,
        abortedAtStart: null,
        aborted: false,
        abortElapsedMs: null,
      };

      try {
        await tags({
          registry: ${JSON.stringify(registryUrl)},
          dryRun: false,
          callLimit: ${callLimit},
          timeLimit: ${timeLimit},
          cleanCache: (_cache, signal) =>
            new Promise((resolve) => {
              telemetry.calls += 1;
              telemetry.abortedAtStart = signal.aborted;
              if (signal.aborted) {
                resolve();
                return;
              }
              const timer = setTimeout(resolve, 60_000);
              signal.addEventListener(
                "abort",
                () => {
                  clearTimeout(timer);
                  telemetry.aborted = true;
                  telemetry.abortElapsedMs = performance.now() - startedAt;
                  resolve();
                },
                { once: true },
              );
            }),
        });
      } finally {
        if (${JSON.stringify(telemetryFile ?? null)} !== null) {
          writeFileSync(${JSON.stringify(telemetryFile ?? "")}, JSON.stringify(telemetry));
        }
      }
    `;

    const [crossingCallLimit, crossingTimeLimit, successCrossingTimeLimit, rejectingCleanup] =
      await Promise.all([
        delayedForbidden(),
        delayedForbidden(),
        startRelease(t, { "@kit/oxc": oxc }),
        startRelease(t, { [forbidden]: oxc }, (request) =>
          request === `DELETE ${tagsOf(forbidden)}/alpha` ? { status: 403 } : undefined,
        ),
      ]);

    // Case A: cleanup crosses `callLimit` after npm already received E403, while staying within
    // `timeLimit` so the refusal is preserved and the cache directory is still removed.
    const caseA = async () => {
      const markerFile = join(crossingCallLimit.root, "cache-dir.txt");

      const message = await failureOf(
        crossingCallLimit.runScript(`
          import { rm, writeFile } from "node:fs/promises";
          import { setTimeout as sleep } from "node:timers/promises";
          import { tags } from ${JSON.stringify(releaseModuleUrl)};

          await tags({
            registry: ${JSON.stringify(crossingCallLimit.registry.url)},
            dryRun: false,
            callLimit: 5,
            timeLimit: 12,
            cleanCache: async (cache) => {
              await writeFile(${JSON.stringify(markerFile)}, cache);
              await sleep(5500);
              await rm(cache, { recursive: true, force: true, maxRetries: 5 });
            },
          });
        `),
      );

      assert.match(
        message,
        /- @kit\/forbidden: alpha not removed\. E403: .*\n {2}Check that "Allow npm dist-tag" is selected/,
      );
      assert.deepEqual(
        crossingCallLimit.registry.requests.filter((request) =>
          request.includes(`/${forbidden}/dist-tags`),
        ),
        [
          `GET ${tagsOf(forbidden)}`,
          `GET ${tagsOf(forbidden)}`,
          `DELETE ${tagsOf(forbidden)}/alpha`,
        ],
      );

      const cacheDir = (await readFile(markerFile, "utf8")).trim();
      assert.notEqual(cacheDir, "");
      await assert.rejects(access(cacheDir), { code: "ENOENT" });
    };

    // Case B: referenced cleanup crosses `timeLimit` after E403; the refusal is preserved and the
    // child exits around the deadline instead of waiting 60 seconds.
    const caseB = async () => {
      const started = performance.now();

      const message = await failureOf(
        crossingTimeLimit.runScript(referencedCleanupScript(crossingTimeLimit.registry.url, 12, 5)),
      );

      const elapsed = performance.now() - started;

      assert.match(
        message,
        /- @kit\/forbidden: alpha not removed\. E403: .*\n {2}Check that "Allow npm dist-tag" is selected/,
      );
      assert.deepEqual(
        crossingTimeLimit.registry.requests.filter((request) =>
          request.includes(`/${forbidden}/dist-tags`),
        ),
        [
          `GET ${tagsOf(forbidden)}`,
          `GET ${tagsOf(forbidden)}`,
          `DELETE ${tagsOf(forbidden)}/alpha`,
        ],
      );
      assert.ok(
        elapsed < 25_000,
        `expected exit near 5 s deadline, took ${Math.round(elapsed)} ms`,
      );
    };

    // Case C: referenced cleanup crosses `timeLimit` after a successful removal; cleanup starts
    // with a live signal, observes its abort near the 5 s deadline and exits with code 0 instead
    // of holding the CLI open for 60 seconds.
    const caseC = async () => {
      const telemetryFile = join(successCrossingTimeLimit.root, "cleanup-telemetry.json");
      const started = performance.now();

      await successCrossingTimeLimit.runScript(
        referencedCleanupScript(successCrossingTimeLimit.registry.url, 12, 5, telemetryFile),
      );

      const elapsed = performance.now() - started;

      const telemetry = Schema.decodeSync(
        Schema.fromJsonString(
          Schema.Struct({
            calls: Schema.Finite,
            abortedAtStart: Schema.NullOr(Schema.Boolean),
            aborted: Schema.Boolean,
            abortElapsedMs: Schema.NullOr(Schema.Finite),
          }),
        ),
      )(await readFile(telemetryFile, "utf8"));

      assert.deepEqual(successCrossingTimeLimit.tags("@kit/oxc"), { latest: "0.3.0" });
      assert.equal(telemetry.calls, 1);
      assert.equal(telemetry.abortedAtStart, false);
      assert.equal(telemetry.aborted, true);
      assert.ok(
        telemetry.abortElapsedMs !== null &&
          telemetry.abortElapsedMs >= 3500 &&
          telemetry.abortElapsedMs < 10_000,
        `expected cleanup abort near 5 s deadline, got ${String(telemetry.abortElapsedMs)} ms`,
      );
      assert.ok(
        elapsed < 25_000,
        `expected exit near 5 s deadline, took ${Math.round(elapsed)} ms`,
      );
    };

    // Case D: a rejecting cleanup never turns into a defect that loses a received refusal.
    const caseD = async () => {
      let stderr = "";

      await assert.rejects(
        rejectingCleanup.runScript(`
          import { tags } from ${JSON.stringify(releaseModuleUrl)};

          await tags({
            registry: ${JSON.stringify(rejectingCleanup.registry.url)},
            dryRun: false,
            callLimit: 12,
            timeLimit: 5,
            cleanCache: async () => {
              throw new Error("EACCES");
            },
          });
        `),
        (error: Error & { readonly stderr?: string }) => {
          stderr = error.stderr ?? error.message;

          return true;
        },
      );

      assert.match(
        stderr,
        /- @kit\/forbidden: alpha not removed\. E403: .*\n {2}Check that "Allow npm dist-tag" is selected/,
      );
      assert.doesNotMatch(stderr, /EACCES/);
      assert.deepEqual(
        rejectingCleanup.registry.requests.filter((request) =>
          request.includes(`/${forbidden}/dist-tags`),
        ),
        [
          `GET ${tagsOf(forbidden)}`,
          `GET ${tagsOf(forbidden)}`,
          `DELETE ${tagsOf(forbidden)}/alpha`,
        ],
      );
    };

    await Promise.all([caseA(), caseB(), caseC(), caseD()]);
  },
);

await test(
  "defaultCleanCache removes directories, skips aborted signals and kills and unrefs on abort",
  { timeout: 45_000 },
  async (t) => {
    await mkdir("scratchpad", { recursive: true });
    const dir = resolve(await mkdtemp("scratchpad/clean-cache-"));
    const stopFile = join(dir, "stop");

    t.after(async () => {
      await writeFile(stopFile, "").catch(() => undefined);
      await rm(dir, { recursive: true, force: true, maxRetries: 10 });
    });

    const isAlive = (pid: number) => {
      try {
        process.kill(pid, 0);

        return true;
      } catch {
        return false;
      }
    };

    const runAbortedHelper = async (label: string, ignoreSigterm: boolean) => {
      const target = join(dir, `${label}-target`);
      const pidFile = join(dir, `${label}.pid`);
      const preload = join(dir, `${label}-preload.mjs`);
      await mkdir(target, { recursive: true });

      await writeFile(
        preload,
        [
          'import { existsSync, renameSync, writeFileSync } from "node:fs";',
          ...(ignoreSigterm ? ['process.on("SIGTERM", () => {});'] : []),
          `writeFileSync(${JSON.stringify(`${pidFile}.tmp`)}, String(process.pid));`,
          `renameSync(${JSON.stringify(`${pidFile}.tmp`)}, ${JSON.stringify(pidFile)});`,
          "await new Promise((resolve) => {",
          "  const deadline = setTimeout(resolve, 60_000);",
          "  const poll = setInterval(() => {",
          `    if (existsSync(${JSON.stringify(stopFile)}) || !existsSync(${JSON.stringify(dir)})) {`,
          "      clearTimeout(deadline);",
          "      clearInterval(poll);",
          "      resolve();",
          "    }",
          "  }, 25);",
          "  poll.unref();",
          "});",
          `if (existsSync(${JSON.stringify(stopFile)}) || !existsSync(${JSON.stringify(dir)})) process.exit(0);`,
        ].join("\n"),
      );

      const started = performance.now();

      await promisify(execFile)(
        process.execPath,
        [
          "--input-type=module",
          "-e",
          `
            import { readFile } from "node:fs/promises";
            import { setTimeout as sleep } from "node:timers/promises";
            import { defaultCleanCache } from ${JSON.stringify(releaseModuleUrl)};

            process.env.NODE_OPTIONS = ${JSON.stringify(`--import=${pathToFileURL(preload).href}`)};
            const controller = new AbortController();
            const cleaning = defaultCleanCache(${JSON.stringify(target)}, controller.signal);

            for (let attempt = 0; attempt < 400; attempt++) {
              const text = await readFile(${JSON.stringify(pidFile)}, "utf8").catch(() => "");
              if (text.trim() !== "") break;
              await sleep(25);
            }

            controller.abort();
            await cleaning;
          `,
        ],
        { cwd: dir, signal: t.signal },
      );

      const elapsed = performance.now() - started;
      const pid = Number((await readFile(pidFile, "utf8")).trim());
      assert.ok(Number.isInteger(pid) && pid > 0);

      return { elapsed, pid };
    };

    // Normal removal deletes a non-empty directory.
    const normalCase = async () => {
      const target = join(dir, "normal");
      await mkdir(join(target, "nested"), { recursive: true });
      await writeFile(join(target, "nested", "file.txt"), "cached");

      await defaultCleanCache(target, new AbortController().signal);
      await assert.rejects(access(target), { code: "ENOENT" });
    };

    // An already-aborted signal skips spawning cleanup.
    const alreadyAbortedCase = async () => {
      const target = join(dir, "already-aborted");
      await mkdir(target, { recursive: true });
      const controller = new AbortController();
      controller.abort();

      await defaultCleanCache(target, controller.signal);
      await access(target);
    };

    // Aborting a running helper terminates its child process.
    const killCase = async () => {
      const { elapsed, pid } = await runAbortedHelper("kill", false);
      assert.ok(elapsed < 15_000, `expected exit on abort, took ${Math.round(elapsed)} ms`);

      for (let attempt = 0; attempt < 120 && isAlive(pid); attempt++) await sleep(25);
      assert.equal(isAlive(pid), false, "expected aborted cleanup helper to be killed");
    };

    // Aborting a helper that ignores SIGTERM unrefs it so the CLI exits promptly.
    const unrefCase = async () => {
      const { elapsed } = await runAbortedHelper("unref", true);
      assert.ok(elapsed < 15_000, `expected exit on abort, took ${Math.round(elapsed)} ms`);
    };

    await Promise.all([normalCase(), alreadyAbortedCase(), killCase(), unrefCase()]);
  },
);

await test(
  "cache directory creation is interruptible and skips mkdtemp after abort",
  { timeout: 30_000 },
  async (t) => {
    const slowMkdir = await startRelease(t, { "@kit/oxc": oxc });

    const { stdout } = await slowMkdir.runScript(`
      import assert from "node:assert/strict";
      import fs from "node:fs";
      import { syncBuiltinESMExports } from "node:module";
      import { setTimeout as sleep } from "node:timers/promises";

      const origMkdir = fs.promises.mkdir;
      const origMkdtemp = fs.promises.mkdtemp;
      let mkdtempCalled = false;
      let mkdirDone = Promise.resolve();
      let releaseMkdir = () => {};
      const mkdirGate = new Promise((resolve) => {
        releaseMkdir = resolve;
      });
      const mkdirController = new AbortController();

      fs.promises.mkdir = (...args) => {
        const run = (async () => {
          await Promise.race([
            mkdirGate,
            sleep(10_000, undefined, { signal: mkdirController.signal }).catch(() => undefined),
          ]);
          return origMkdir(...args);
        })();
        mkdirDone = run.then(() => undefined, () => undefined);
        return run;
      };
      fs.promises.mkdtemp = (...args) => {
        mkdtempCalled = true;
        return origMkdtemp(...args);
      };
      syncBuiltinESMExports();

      const { tags } = await import(${JSON.stringify(releaseModuleUrl)});
      const started = performance.now();
      let message = "";

      try {
        await tags({
          registry: ${JSON.stringify(slowMkdir.registry.url)},
          dryRun: false,
          timeLimit: 2,
          callLimit: 10,
        });
      } catch (error) {
        message = error instanceof Error ? error.message : String(error);
      }

      const elapsed = performance.now() - started;
      releaseMkdir();
      mkdirController.abort();
      await mkdirDone;
      await new Promise((resolve) => setImmediate(resolve));

      assert.match(
        message,
        /- @kit\\/oxc: the 2 seconds of the command ran out with alpha there at the last read\\./,
      );
      assert.ok(elapsed < 6000, \`expected timeout near 2 s, took \${Math.round(elapsed)} ms\`);
      assert.equal(mkdtempCalled, false, "mkdtemp must not run after abort");
      console.log("ok");
    `);

    assert.equal(stdout, "@kit/oxc: remove alpha 0.1.0-alpha.9, latest is 0.3.0\nok\n");
  },
);

await test(
  "loopback reads ignore inherited proxy settings unless enabled in the child environment",
  { timeout: 20_000 },
  async (t) => {
    const decoyProxy = await listen(t, () => ({ status: 502, body: { error: "proxied" } }));

    const proxyKeys = [
      "NODE_USE_ENV_PROXY",
      "HTTP_PROXY",
      "http_proxy",
      "HTTPS_PROXY",
      "https_proxy",
      "NO_PROXY",
      "no_proxy",
    ] as const;

    const originalEnv = { ...process.env };
    const saved = new Map(proxyKeys.map((key) => [key, originalEnv[key]]));

    const restoreEnv = () => {
      for (const [key, value] of saved) {
        if (value === undefined) Reflect.deleteProperty(process.env, key);
        else process.env[key] = value;
      }
    };

    t.after(restoreEnv);

    try {
      for (const key of proxyKeys) Reflect.deleteProperty(process.env, key);
      process.env["NODE_USE_ENV_PROXY"] = "1";
      process.env["HTTP_PROXY"] = decoyProxy.url;

      const release = await startRelease(t, { "@kit/oxc": oxc });

      const dryRunScript = `
        import { tags } from ${JSON.stringify(releaseModuleUrl)};

        await tags({
          registry: ${JSON.stringify(release.registry.url)},
          dryRun: true,
          timeLimit: 10,
          callLimit: 5,
        });
      `;

      // Both `run` and `runScript` use the fixture's isolated environment, so neither routes
      // loopback reads through the parent process's proxy settings.
      await release.run("tags", "--dry-run");
      await release.runScript(dryRunScript);
      assert.deepEqual(decoyProxy.requests, []);

      // Control: enabling the env proxy in the child routes loopback GETs through the decoy proxy.
      const message = await failureOf(
        release.runScript(dryRunScript, {
          NODE_USE_ENV_PROXY: "1",
          HTTP_PROXY: decoyProxy.url,
        }),
      );

      assert.match(
        message,
        /- @kit\/oxc: its tags could not be read\. The registry answered 502\./,
      );
      assert.deepEqual(decoyProxy.requests, [`GET ${release.registry.url}${tagsOf("@kit/oxc")}`]);
    } finally {
      restoreEnv();
    }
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

  let message = "";
  let stdout = "";

  await assert.rejects(
    release.run("tags"),
    (error: Error & { readonly stderr?: string; readonly stdout?: string }) => {
      message = error.stderr ?? error.message;
      stdout = error.stdout ?? "";

      return true;
    },
  );

  assert.equal(
    stdout
      .split("\n")
      .filter((line) => line === "@kit/down: remove alpha 0.1.0-alpha.9, latest is 0.3.0").length,
    1,
  );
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

const closeSignal = () => {
  let mark: () => void = () => undefined;

  const closed = new Promise<void>((done) => {
    mark = done;
  });

  return { closed, mark };
};

const awaitClosed = async (closed: Promise<void>, ms = 3000) => {
  const controller = new AbortController();

  try {
    return await Promise.race([
      closed.then(() => true),
      sleep(ms, false, { signal: controller.signal }).catch(() => false),
    ]);
  } finally {
    controller.abort();
  }
};

// The test's own limit is below the script's default, so it also ends where the script does not keep
// the limit that it is given.
await test(
  "a call that hangs ends at the limit, and what it did is read back",
  { timeout: 50_000 },
  async (t) => {
    let hungStarted = false;
    const { closed: hungClosed, mark: markHungClosed } = closeSignal();

    const release = await startRelease(
      t,
      { "@kit/hung": oxc, "@kit/taken": oxc, "@kit/unread": oxc, "@kit/oxc": oxc },
      (request) => {
        // The registry removes the tag and does not say so.
        if (request === `DELETE ${tagsOf("@kit/taken")}/alpha`)
          release.remove("@kit/taken", "alpha");

        if (request.endsWith("/exchange/package/@kit/hung")) {
          hungStarted = true;

          return { status: "none", onClose: markHungClosed };
        }

        return request === `DELETE ${tagsOf("@kit/taken")}/alpha` ||
          request === `GET ${tagsOf("@kit/unread")}`
          ? { status: "none" }
          : undefined;
      },
    );

    const message = await failureOf(release.run("tags", "--call-limit", "10"));

    assert.equal(hungStarted, true);
    assert.equal(await awaitClosed(hungClosed), true, "hung npm exchange did not close on timeout");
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
    let hungStarted = false;
    const { closed: hungClosed, mark: markHungClosed } = closeSignal();

    const many = Object.fromEntries(
      Array.from({ length: 200 }, (_, index) => [`old-${index}`, "0.1.0"]),
    );

    const release = await startRelease(
      t,
      {
        [name]: { ...many, latest: "0.3.0" },
        "@kit/unread": oxc,
        "@kit/hung": oxc,
        "@kit/errored": oxc,
        "@kit/oxc": oxc,
      },
      (request, before) => {
        if (request.endsWith("/exchange/package/@kit/hung")) {
          hungStarted = true;

          return { status: "none", onClose: markHungClosed };
        }

        if (request === `DELETE ${tagsOf("@kit/errored")}/alpha`) return { status: 503 };

        if (request === `GET ${tagsOf("@kit/errored")}` && before === 2) return { status: "none" };

        return request === `GET ${tagsOf("@kit/unread")}` ? { status: "none" } : undefined;
      },
    );

    const message = await failureOf(release.run("tags", "--time-limit", "12"));

    assert.equal(hungStarted, true);
    assert.equal(await awaitClosed(hungClosed), true, "hung npm exchange did not close on timeout");

    const [, named = ""] =
      /^- @kit\/many: the 12 seconds of the command ran out with (.*) there at the last read\.$/m.exec(
        message,
      ) ?? [];

    assert.match(
      message,
      /^- @kit\/unread: the 12 seconds .* ran out before its tags were read\.$/m,
    );
    assert.match(
      message,
      /^- @kit\/hung: the 12 seconds of the command ran out with alpha there at the last read\.$/m,
    );
    assert.match(
      message,
      /^- @kit\/errored: the 12 seconds of the command ran out with alpha there at the last read\.\n {2}Before that, the removal of alpha failed\. E503: /m,
    );
    assert.deepEqual(release.tags("@kit/hung"), oxc);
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
    "@kit/open-401: skipped, the registry answered 401 on the first read",
    "kit-open-404: skipped, the registry answered 404 on the first read",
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
