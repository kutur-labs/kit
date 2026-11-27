// Pins what the effect-ui-stylex canary and drift workflows test, in the pnpm-workspace.yaml of the
// working directory: the newest commit of Effect-TS/ui's main branch that has a pkg.pr.new snapshot
// of both @effect/ui and @effect/ui-kit, and the newest StyleX within @kutur-kit/effect-ui-stylex's
// peer range. Upstream publishes a commit's snapshots from its CI, so the newest commits may have
// none yet. Both `overrides` get the one commit: @effect/ui-kit is built against the @effect/ui of
// its own commit. Effect stays as pinned unless a snapshot's peer range leaves the pin out; then it
// moves to the lowest release that every range accepts, with the packages Effect releases at the
// same version. pnpm adds an exact minimumReleaseAgeExclude entry for each release younger than
// its minimum age that it installs, so a pin from today installs too. Kit's own pins are the ones
// its READMEs name, so the workflows run this in their checkout only. With --dry-run it prints
// the pins and writes nothing.
//
// It runs git, curl, tar and pnpm and imports nothing from the workspace, so it works whatever
// the catalogs pin. git reads upstream's commits without GitHub's API, whose limit on requests
// without a token the runners of a workflow share.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const file = "pnpm-workspace.yaml";

const repository = "Effect-TS/ui";

const snapshots = ["@effect/ui", "@effect/ui-kit"];

// How many of main's newest commits to look for snapshots in.
const depth = 100;

const dryRun = process.argv.includes("--dry-run");

// The output of a command that must succeed.
const run = (command: string, args: ReadonlyArray<string>) => {
  const { status, stdout, stderr, error } = spawnSync(command, args, { encoding: "utf8" });

  if (status !== 0) {
    throw new Error(`${command} ${args.join(" ")} failed:\n${error?.message ?? stderr}`);
  }

  return stdout.trim();
};

// Prints a field of the newest release that matches a tag or one range, or nothing when that
// release lacks the field.
const view = (name: string, range: string, field: string) =>
  run("pnpm", ["view", `${name}@${range}`, field]);

const unquote = (text: string) => (text.startsWith('"') ? text.slice(1, -1) : text);

// semver's CLI prints the versions every -r range accepts, lowest first; it exits with 1 and prints
// nothing when there are none. --reporter=silent keeps the install progress that pnpm prints to
// stderr on a cold dlx cache out of the failure check.
const accepted = (ranges: ReadonlyArray<string>, versions: ReadonlyArray<string>) => {
  const { status, stdout, stderr } = spawnSync(
    "pnpm",
    [
      "--reporter=silent",
      "dlx",
      "semver@7.8.5",
      ...ranges.flatMap((range) => ["-r", range]),
      ...versions,
    ],
    { encoding: "utf8" },
  );

  if (status !== 0 && stderr.trim() !== "")
    throw new Error(`pnpm dlx semver@7.8.5 failed:\n${stderr}`);

  return status === 0 ? stdout.trim().split("\n") : [];
};

const snapshotUrl = (name: string, commit: string) =>
  `https://pkg.pr.new/${repository}/${name}@${commit}`;

const lines = readFileSync(file, "utf8").split("\n");

// The commit an override line pins a package to: `  "<name>": <snapshot URL>`, with a full
// commit, because a short one, a branch or a pull request number can move.
const overrideOf = (line: string) =>
  snapshots.flatMap((name) => {
    const start = `  "${name}": ${snapshotUrl(name, "")}`;
    const commit = line.startsWith(start) ? line.slice(start.length) : "";

    return /^[0-9a-f]{40}$/.test(commit) ? [{ name, commit }] : [];
  });

// Each catalog is a `  <catalog>:` heading over `    name: version` lines, with names that start
// with @ and ranges with spaces quoted. Any other line fails, so no entry goes unpinned unseen.
const entryOf = (line: string, index: number) => {
  const [, heading] = /^ {2}(\S+):$/.exec(line) ?? [];
  const [, key, value] = /^ {4}("[^"]+"|[^\s"]+): ("[^"]*"|\S+)$/.exec(line) ?? [];

  if (heading !== undefined) return { heading };

  if (key === undefined || value === undefined) {
    throw new Error(`${file}:${index + 1} is not a catalog entry: ${line}`);
  }

  return { key, name: unquote(key), value: unquote(value) };
};

const overrides: Array<{ index: number; name: string; commit: string }> = [];

const entries: Array<{ index: number; catalog: string; key: string; name: string; value: string }> =
  [];

let section = "";

let catalog = "";

for (const [index, line] of lines.entries()) {
  if (/^[^\s#]/.test(line)) section = line;
  else if (/^\s*(#|$)/.test(line)) continue;
  else if (section === "overrides:") {
    overrides.push(...overrideOf(line).map((override) => ({ index, ...override })));
  } else if (section === "catalogs:") {
    const entry = entryOf(line, index);

    if ("heading" in entry) catalog = entry.heading;
    else entries.push({ index, catalog, ...entry });
  }
}

for (const name of snapshots) {
  if (overrides.filter((override) => override.name === name).length !== 1) {
    throw new Error(
      `${file} needs one override of ${name}, to ${snapshotUrl(name, "<the 40 characters of a commit>")}.`,
    );
  }
}

const peers = new Map(
  entries.flatMap(({ catalog, name, value }) => (catalog === "peers" ? [[name, value]] : [])),
);

const pinned = entries.filter(({ catalog }) => catalog !== "peers");

const peerRange = (name: string) => {
  const range = peers.get(name);

  if (range === undefined) throw new Error(`The peers catalog has no ${name} range.`);

  return range;
};

const pinnedEffect = pinned.find(({ name }) => name === "effect")?.value;

if (pinnedEffect === undefined) throw new Error("No catalog pins effect.");

// Holds upstream's commits and the snapshots this reads. Nothing in it is unpacked or run.
const scratch = mkdtempSync(path.join(tmpdir(), "pin-effect-ui-"));

// The range of effect that a commit's snapshot of a package asks for, or nothing for a commit
// without that snapshot. npm has no copy to ask, so this reads package.json out of the tarball,
// which tar prints without unpacking anything. curl tries again after a timeout or a 5xx. Any
// status but 200 and 404 then stops the run: taking it for a missing snapshot would pin an older
// commit and report it as the newest.
const effectPeer = (name: string, commit: string) => {
  const url = snapshotUrl(name, commit);
  const tarball = path.join(scratch, `${commit}-${name.replaceAll(/[^a-z-]/g, "")}.tgz`);

  const status = run("curl", [
    "--silent",
    "--show-error",
    "--location",
    "--retry",
    "3",
    "--max-time",
    "120",
    "--output",
    tarball,
    "--write-out",
    "%{http_code}",
    url,
  ]);

  if (status === "404") return [];

  if (status !== "200") throw new Error(`GET ${url} returned ${status}.`);

  // SAFETY: the package.json of a packed package maps each peer's name to its range.
  const manifest = JSON.parse(run("tar", ["-xzOf", tarball, "package/package.json"])) as {
    readonly peerDependencies?: Readonly<Record<string, string>>;
  };

  const range = manifest.peerDependencies?.["effect"];

  if (range === undefined) throw new Error(`${url} declares no effect peer.`);

  return [{ source: `${name}@${commit.slice(0, 7)}`, range }];
};

// The newest commit with a snapshot of both packages, with what each asks of effect.
const newest = () => {
  const clone = path.join(scratch, "upstream.git");

  // Commits only: with no trees or files, a hundred of them come to about 200 kB.
  run("git", [
    "clone",
    "--quiet",
    "--bare",
    "--single-branch",
    "--branch=main",
    `--depth=${depth}`,
    "--filter=tree:0",
    `https://github.com/${repository}.git`,
    clone,
  ]);

  // Newest first.
  const commits = run("git", ["--git-dir", clone, "rev-list", "HEAD"]).split("\n");

  for (const [skipped, commit] of commits.entries()) {
    const ranges = snapshots.flatMap((name) => effectPeer(name, commit));

    if (ranges.length === snapshots.length) return { commit, skipped, ranges };
  }

  throw new Error(
    `None of the newest ${commits.length} commits of ${repository}'s main branch has a snapshot of both ${snapshots.join(" and ")}. Upstream's publish job may be failing or may have moved.`,
  );
};

const snapshot = (() => {
  try {
    return newest();
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
})();

// Where each range of effect comes from: kit's peers catalog and both snapshots.
const effectRanges = [
  { source: "kit's peers catalog", range: peerRange("effect") },
  ...snapshot.ranges,
];

// The lowest release every range accepts, when the pinned one is not among them.
const alignedEffect = () => {
  const ranges = effectRanges.map(({ range }) => range);

  if (accepted(ranges, [pinnedEffect]).length > 0) return pinnedEffect;

  // SAFETY: pnpm prints a package's `versions` as a JSON array of version strings.
  const published = JSON.parse(view("effect", "latest", "versions")) as ReadonlyArray<string>;

  // pnpm view returns the newest match of one range only, and for space-joined ranges that share
  // no version it returns one outside them.
  const [lowest] = accepted(ranges, published);

  if (lowest === undefined) {
    throw new Error(
      [
        "No effect release satisfies every range:",
        ...effectRanges.map(({ source, range }) => `  ${range} from ${source}`),
        "If kit's range is the one that leaves out the Effect the snapshots ask for, widen kit's effect peer once kit supports that Effect.",
      ].join("\n"),
    );
  }

  return lowest;
};

const effect = alignedEffect();

const stylexRange = peerRange("@stylexjs/stylex");

// Effect releases effect and the @effect packages of its repository together at one version, so
// the entries that share effect's pin move with it. @effect/ui and @effect/tsgo do not.
const pinOf = ({ name, value }: { readonly name: string; readonly value: string }) => {
  if (name.startsWith("@stylexjs/")) return view(name, stylexRange, "version");

  return (name === "effect" || name.startsWith("@effect/")) && value === pinnedEffect
    ? effect
    : value;
};

const bumps = pinned.flatMap((entry) => {
  const pin = pinOf(entry);

  return pin === entry.value ? [] : [{ ...entry, pin }];
});

const moved = overrides.filter(({ commit }) => commit !== snapshot.commit);

for (const { index, key, pin } of bumps) lines[index] = `    ${key}: ${pin}`;

for (const { index, name } of moved) {
  lines[index] = `  "${name}": ${snapshotUrl(name, snapshot.commit)}`;
}

if (!dryRun) writeFileSync(file, lines.join("\n"));

const [from] = moved;

const behind =
  snapshot.skipped === 0
    ? ""
    : `; ${snapshot.skipped} newer ${snapshot.skipped === 1 ? "commit has" : "commits have"} none`;

console.log(
  [
    `${repository} main: ${snapshot.commit} is the newest commit with both snapshots${behind}.`,
    ...effectRanges.map(({ source, range }) => `effect ${range} from ${source}`),
    ...moved.map(({ name, commit }) => `overrides: ${name} ${commit} -> ${snapshot.commit}`),
    ...bumps.map(({ catalog, name, value, pin }) => `${catalog}: ${name} ${value} -> ${pin}`),
    ...(from === undefined
      ? []
      : [`https://github.com/${repository}/compare/${from.commit}...${snapshot.commit}`]),
    moved.length === 0 && bumps.length === 0
      ? `${file} already pins the newest snapshot and versions.`
      : `${dryRun ? "Dry run: left" : "Rewrote"} ${file}.`,
  ].join("\n"),
);
