import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { join } from "node:path";
import { test, type TestContext } from "node:test";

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

await test("a release is verified and published only once its version pull request is merged", () => {
  const plan = (...names: string[]) =>
    JSON.stringify({
      version: 1,
      plan: names.map((name) => [
        { kind: "publish", access: "public", name, version: "0.1.1", tag: "latest" },
      ]),
    });

  assert.deepEqual(releaseSteps(0, plan("ui"), false), {
    changesets: false,
    publish: true,
    tags: false,
  });
  assert.deepEqual(releaseSteps(0, plan(), false), {
    changesets: false,
    publish: false,
    tags: false,
  });
  assert.deepEqual(releaseSteps(1, plan("ui"), false), {
    changesets: true,
    publish: false,
    tags: false,
  });
});

await test("tags out of step get a job of their own in each run that does not publish", () => {
  const nothing = JSON.stringify({ version: 1, plan: [] });

  const unpublished = JSON.stringify({
    version: 1,
    plan: [[{ kind: "publish", access: "public", name: "ui", version: "0.1.1", tag: "latest" }]],
  });

  assert.equal(releaseSteps(0, nothing, true).tags, true);
  assert.equal(releaseSteps(1, unpublished, true).tags, true);
  assert.equal(releaseSteps(0, unpublished, true).tags, false);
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
// exchanges for a token of one package. A change needs that token. The version `late` cannot be
// tagged the first time, and the trusted publisher of the package `refuses` may do nothing with
// tags.
const startRegistry = async (
  t: TestContext,
  packages: ReadonlyArray<RegistryPackage>,
  { late = "", refuses = "" } = {},
) => {
  const tags = new Map(packages.map((pkg) => [pkg.name, new Map(Object.entries(pkg.tags))]));
  const identified: Array<string> = [];
  let asked = false;

  const server = createServer((request, response) => {
    const answer = (status: number, body: Schema.Json) => {
      response.writeHead(status, { "content-type": "application/json" });
      response.end(JSON.stringify(body));
    };

    const path = decodeURIComponent(request.url ?? "");

    if (path.startsWith("/identity")) return answer(200, { value: "workflow" });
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
        versions: Object.fromEntries(pkg.versions.map((version) => [version, { version }])),
      });
    }

    const allowed = request.headers.authorization === `Bearer token-of-${name}`;

    if (current === undefined || (tag !== undefined && !allowed))
      return answer(401, { error: "Unauthorized" });

    if (allowed) identified.push(`${request.method} ${name}`);

    if (allowed && name === refuses) return answer(403, { error: "cannot manage dist-tags" });

    if (tag === undefined) return answer(200, Object.fromEntries(current));

    let body = "";
    request.on("data", (chunk: Buffer) => (body += chunk.toString()));
    request.on("end", () => {
      if (request.method === "DELETE") {
        current.delete(tag);

        return answer(200, {});
      }

      const version = Schema.decodeSync(Schema.fromJsonString(Schema.String))(body);

      if (version === late && !asked) {
        asked = true;

        return answer(404, { error: "version not found" });
      }

      current.set(tag, version);

      return answer(200, {});
    });
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());

  const { port } = Schema.decodeUnknownSync(Schema.Struct({ port: Schema.Finite }))(
    server.address(),
  );

  const registry = `http://127.0.0.1:${port}`;

  const environment = process.env;
  process.env = {
    ...environment,
    GITHUB_ACTIONS: "true",
    ACTIONS_ID_TOKEN_REQUEST_TOKEN: "runner",
    ACTIONS_ID_TOKEN_REQUEST_URL: `${registry}/identity`,
  };
  t.after(() => {
    process.env = environment;
  });

  return {
    options: { registry, attempts: 3, pause: 10 },
    tags: (name: string) => Object.fromEntries(tags.get(name) ?? []),
    identified,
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

await test("npm moves and removes the tags that are due, and a second run finds nothing to do", async (t) => {
  const registry = await startRegistry(t, [assets, oxc]);
  await keepTags(names, new Map(), registry.options);

  assert.deepEqual(registry.tags(assets.name), {
    latest: "0.1.0-alpha.1",
    alpha: "0.1.0-alpha.1",
  });
  assert.deepEqual(registry.tags(oxc.name), { latest: "0.1.0" });
  assert.deepEqual(await dueOperations(names, new Map(), registry.options.registry), []);
});

await test("a refused operation names the package and npm's option, and the other packages go on", async (t) => {
  const registry = await startRegistry(t, [assets, oxc], { refuses: assets.name });

  await assert.rejects(keepTags(names, new Map(), registry.options), (error: Error) => {
    assert.match(error.message, /@kit\/assets: latest 0\.1\.0-alpha\.0 -> 0\.1\.0-alpha\.1/);
    assert.match(error.message, /E403.*cannot manage dist-tags/);
    assert.match(error.message, /"Allow npm dist-tag".*@kit\/assets/);
    assert.doesNotMatch(error.message, /@kit\/oxc/);

    return true;
  });
  assert.deepEqual(registry.tags(oxc.name), { latest: "0.1.0" });
  assert.deepEqual(
    registry.identified.filter((request) => request.includes(assets.name)),
    ["GET @kit/assets"],
    "the first refusal is final",
  );
});

await test("a version the registry does not take yet is tried again", async (t) => {
  const late = "0.1.0-alpha.2";
  const registry = await startRegistry(t, [assets], { late });
  await keepTags([assets.name], new Map([[assets.name, late]]), registry.options);

  assert.deepEqual(registry.tags(assets.name), { latest: late, alpha: late });
});

await test("a tag that is still wrong when the time is up fails", async (t) => {
  const late = "0.1.0-alpha.2";
  const registry = await startRegistry(t, [assets], { late });

  await assert.rejects(
    keepTags([assets.name], new Map([[assets.name, late]]), { ...registry.options, attempts: 1 }),
    /latest 0\.1\.0-alpha\.0 -> 0\.1\.0-alpha\.2\n.*E404/,
  );
});

const ReleaseWorkflow = Schema.Struct({
  jobs: Schema.Record(
    Schema.String,
    Schema.Struct({
      environment: Schema.optional(Schema.String),
      permissions: Schema.optional(Schema.Record(Schema.String, Schema.String)),
      steps: Schema.optional(
        Schema.Array(
          Schema.Struct({
            id: Schema.optional(Schema.String),
            uses: Schema.optional(Schema.String),
            run: Schema.optional(Schema.String),
            env: Schema.optional(Schema.Record(Schema.String, Schema.String)),
          }),
        ),
      ),
    }),
  ),
});

// npm takes the identity of this workflow in this environment and no other. A job without them
// would fail on main alone.
await test("each job that sets tags can identify itself to npm, and one that publishes says what", async () => {
  const { jobs } = await readWorkflow(".github/workflows/release.yml", ReleaseWorkflow);

  const setting = Object.entries(jobs).flatMap(([job, { environment, permissions, steps = [] }]) =>
    steps
      .filter(({ run }) => run?.startsWith("node scripts/release.ts tags"))
      .map(({ env, run }) => {
        const action = steps.find(({ uses }) => uses?.startsWith("changesets/action@"));

        return {
          job,
          environment,
          token: permissions?.["id-token"],
          run,
          published: env?.["PUBLISHED_PACKAGES"],
          publishes: action?.id,
        };
      }),
  );

  assert.deepEqual(setting.map(({ job }) => job).sort(), ["publish", "tags"]);

  for (const { job, environment, token, run, published, publishes } of setting) {
    assert.equal(environment, "npm", job);
    assert.equal(token, "write", job);

    if (publishes === undefined) assert.equal(run, "node scripts/release.ts tags", job);
    else {
      assert.equal(run, 'node scripts/release.ts tags "$PUBLISHED_PACKAGES"', job);
      assert.equal(published, `\${{ steps.${publishes}.outputs.published-packages }}`, job);
    }
  }
});
