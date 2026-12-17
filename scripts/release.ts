import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { applyReleasePlan } from "@changesets/apply-release-plan";
import { assembleReleasePlan } from "@changesets/assemble-release-plan";
import { readConfig } from "@changesets/config";
import { readChangesets } from "@changesets/read";
import { getPackages } from "@manypkg/get-packages";
import * as Schema from "effect/Schema";

const readPre = Schema.decodeUnknownSync(
  Schema.fromJsonString(
    Schema.Struct({ mode: Schema.Literal("pre"), tag: Schema.Literal("alpha") }),
  ),
);

const readPlan = Schema.decodeUnknownSync(
  Schema.fromJsonString(
    Schema.Struct({
      version: Schema.Literal(1),
      plan: Schema.Array(
        Schema.Array(
          Schema.Struct({
            kind: Schema.Literal("publish"),
            name: Schema.String,
            version: Schema.String,
            access: Schema.Literal("public"),
            tag: Schema.String,
          }),
        ),
      ),
    }),
  ),
  { onExcessProperty: "error" },
);

function channel(version: string) {
  if (/^\d+\.\d+\.\d+-alpha\.\d+$/.test(version)) return "alpha";

  if (/^\d+\.\d+\.\d+$/.test(version)) return "latest";
  throw new Error(`Unsupported release version ${version}`);
}

export async function versionPackages(root: string) {
  const workspace = await getPackages(root);
  const { config, errors } = await readConfig(workspace.rootDir, workspace);

  if (errors) throw new Error(errors.join("\n"));
  const pre = readPre(await readFile(join(root, ".changeset/pre.json"), "utf8"));

  const channels = new Map(
    workspace.packages
      .filter((pkg) => !pkg.packageJson.private)
      .map(({ packageJson: { name, version } }) => [
        name,
        version === "0.0.0" ? "alpha" : channel(version),
      ]),
  );

  const pending: Record<"latest" | "alpha", Awaited<ReturnType<typeof readChangesets>>> = {
    latest: [],
    alpha: [],
  };

  for (const change of await readChangesets(root)) {
    if (change.id.startsWith("pre/")) continue;
    const tags = new Set(change.releases.map(({ name }) => channels.get(name)));

    if (tags.has(undefined)) throw new Error(`Unknown or private package in ${change.id}.md`);

    if (tags.size > 1)
      throw new Error(`Split ${change.id}.md into separate stable and alpha changesets`);
    pending[tags.has("alpha") ? "alpha" : "latest"].push(change);
  }

  // Check both plans before consuming any files, including implicit dependent bumps.
  const plans = (["latest", "alpha"] as const).map((tag) => {
    const plan = assembleReleasePlan(
      pending[tag],
      workspace,
      config,
      tag === "alpha" ? pre : undefined,
    );

    for (const release of plan.releases) {
      if (release.type !== "none" && channels.get(release.name) !== tag)
        throw new Error(`Cross-channel dependency bump for ${release.name}`);
    }

    return plan;
  });

  for (const plan of plans) {
    if (plan.changesets.length) await applyReleasePlan(plan, workspace, config);
  }
}

export function selectTags(json: string) {
  const data = readPlan(json);

  return {
    ...data,
    plan: data.plan.map((group) =>
      group.map((entry) => ({ ...entry, tag: channel(entry.version) })),
    ),
  };
}

async function publish(preview: boolean) {
  await mkdir("scratchpad", { recursive: true });
  const dir = await mkdtemp("scratchpad/publish-");
  const file = join(dir, "plan.json");
  const changeset = (...args: string[]) => execFileSync("changeset", args, { stdio: "inherit" });

  try {
    changeset("publish-plan", "--output", file);
    const data = selectTags(await readFile(file, "utf8"));
    await writeFile(file, JSON.stringify(data));
    process.stdout.write(JSON.stringify(data.plan, null, 2) + "\n");
    changeset("pack", "--from-publish-plan", file, "--out-dir", dir);

    if (!preview) changeset("publish", "--from-pack-dir", dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  const command = process.argv[2];

  if (command === "version") await versionPackages(process.cwd());
  else if (command === "preview" || command === "publish") await publish(command === "preview");
  else throw new Error("Expected version, preview or publish");
}
