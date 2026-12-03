// Pins what the effect-ui canary workflow tests, in the pnpm-workspace.yaml of the working
// directory: the newest effect and the newest StyleX within the peer ranges of
// @kutur-kit/effect-ui and @kutur-kit/effect-ui-stylex. effect/ui is `@stability unstable`, so a
// release inside the range may change what the packages draw. The packages Effect releases at
// effect's version move with it. pnpm adds an exact minimumReleaseAgeExclude entry for each
// release younger than its minimum age that it installs, so a pin from today installs too. Kit's
// own pins are the ones it is released with, so the workflow runs this in its checkout only. With
// --dry-run it prints the pins and writes nothing.
//
// It runs pnpm and imports nothing from the workspace, so it works whatever the catalogs pin.
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const file = "pnpm-workspace.yaml";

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

const lines = readFileSync(file, "utf8").split("\n");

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

const entries: Array<{ index: number; catalog: string; key: string; name: string; value: string }> =
  [];

let section = "";

let catalog = "";

for (const [index, line] of lines.entries()) {
  if (/^[^\s#]/.test(line)) section = line;
  else if (/^\s*(#|$)/.test(line)) continue;
  else if (section === "catalogs:") {
    const entry = entryOf(line, index);

    if ("heading" in entry) catalog = entry.heading;
    else entries.push({ index, catalog, ...entry });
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

const effectRange = peerRange("effect");

const effect = view("effect", effectRange, "version");

const stylexRange = peerRange("@stylexjs/stylex");

// Effect releases effect and the @effect packages of its repository together at one version, so
// the entries that share effect's pin move with it. @effect/tsgo does not.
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

for (const { index, key, pin } of bumps) lines[index] = `    ${key}: ${pin}`;

if (!dryRun) writeFileSync(file, lines.join("\n"));

console.log(
  [
    `effect ${effectRange}: ${effect} is the newest release.`,
    ...bumps.map(({ catalog, name, value, pin }) => `${catalog}: ${name} ${value} -> ${pin}`),
    bumps.length === 0
      ? `${file} already pins the newest versions.`
      : `${dryRun ? "Dry run: left" : "Rewrote"} ${file}.`,
  ].join("\n"),
);
