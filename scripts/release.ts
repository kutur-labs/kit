import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";

import { readChangesets } from "@changesets/read";
import * as Schema from "effect/Schema";

// Every package has one release channel, so the plan is refused for a prerelease or for another tag
// than `latest`, which `changeset pre enter` would bring back.
const readPlan = Schema.decodeUnknownSync(
  Schema.fromJsonString(
    Schema.Struct({
      version: Schema.Literal(1),
      plan: Schema.Array(
        Schema.Array(
          Schema.Struct({
            kind: Schema.Literal("publish"),
            name: Schema.String,
            version: Schema.String.check(Schema.isPattern(/^\d+\.\d+\.\d+$/)),
            access: Schema.Literal("public"),
            tag: Schema.Literal("latest"),
          }),
        ),
      ),
    }),
  ),
  { onExcessProperty: "error" },
);

// What a push to main has the release workflow do. Pending changesets go into the version pull
// request and nothing is published until it is merged. `json` is the plan `changeset publish-plan`
// writes: the public packages whose version is not in the registry. It is read whatever the count:
// in prerelease mode the notes of a merged version pull request stay in .changeset/pre and are
// counted here, while changesets/action leaves them out.
export function releaseSteps(changesets: number, json: string) {
  const { plan } = readPlan(json);

  return {
    changesets: changesets > 0,
    publish: changesets === 0 && plan.some((group) => group.length > 0),
  };
}

// Prints the steps as the lines GITHUB_OUTPUT takes. The CLI's own output goes to stderr.
async function pending() {
  await mkdir("scratchpad", { recursive: true });
  const dir = await mkdtemp("scratchpad/pending-");
  const file = join(dir, "plan.json");

  try {
    execFileSync("changeset", ["publish-plan", "--output", file], { stdio: ["ignore", 2, 2] });
    const changes = await readChangesets(process.cwd());
    const steps = releaseSteps(changes.length, await readFile(file, "utf8"));

    for (const [name, value] of Object.entries(steps))
      process.stdout.write(`${name}=${String(value)}\n`);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  const { positionals } = parseArgs({ allowPositionals: true });

  if (positionals.length !== 1 || positionals[0] !== "pending") {
    throw new Error("Expected pending");
  }

  await pending();
}
