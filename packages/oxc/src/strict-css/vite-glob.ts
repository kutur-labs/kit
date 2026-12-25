import fs from "node:fs";
import path from "node:path";

import { compileMatcher, escape } from "@globstar/core";
import { globSync } from "@globstar/walk";

import { posixPath } from "../rules/module-sources.ts";

// What `import.meta.glob` matches in `vite build`. Rolldown's plugin `vite-import-glob` expands the
// call there, with the crates globstar and globstar-walk, whose npm packages are used here. The
// paths below are put together as that plugin does it in its utils.rs, down to the directory the
// walk starts in: it decides what a pattern that leaves files out reaches.

/** A call of `import.meta.glob`, with its patterns as written. */
export type ViteGlob = Readonly<{
  filename: string;
  patterns: ReadonlyArray<string>;
  base: string;
  exhaustive: boolean;
  caseSensitive: boolean;
}>;

// The directory a pattern is read in, up to its first wildcard, and the pattern from there on.
type Located = Readonly<{ directory: string; glob: string }>;

// Vite reads any other path from its root, or resolves it as a module's name.
const isFromFile = (written: string) => /^\.\.?\//.test(written);

const isNegated = (pattern: string) => pattern.startsWith("!");

const locate = (from: string, written: string): Located => {
  const resolved = path.posix.join(from, written);
  let same = 0;

  while (same < written.length && resolved.at(-1 - same) === written.at(-1 - same)) same += 1;

  const tail = written.slice(written.length - same);
  const wildcard = tail.search(/[\\*?[\]{}]/);
  const cut = Math.max(0, tail.lastIndexOf("/", wildcard === -1 ? tail.length : wildcard));

  return {
    directory: resolved.slice(0, resolved.length - same + cut) || "/",
    glob: tail.slice(cut).replace(/^\/+/, ""),
  };
};

const isIn = (directory: string, base: string) =>
  directory === base || directory.startsWith(base.endsWith("/") ? base : `${base}/`);

const commonBase = (directories: ReadonlyArray<string>) =>
  directories.reduce((base, directory) => {
    let common = base;

    while (!isIn(directory, common)) common = path.posix.dirname(common);

    return common;
  });

// A located pattern as the walk from `base` takes it. One that starts above it matches nothing.
const below = (base: string, { directory, glob }: Located) => {
  if (!isIn(directory, base)) return [];

  const rest = directory.slice(base.length).replace(/^\//, "");

  return [rest === "" ? glob.replace(/^!/, String.raw`\!`) : `${escape(rest)}/${glob}`];
};

const isDirectory = (name: string) =>
  fs.statSync(name, { throwIfNoEntry: false })?.isDirectory() === true;

/**
 * The files that each pattern of a glob matches, in order, or `undefined` where the linted file does
 * not say: a pattern or the `base` starts from Vite's root or behind an alias, a pattern is not
 * valid or a directory cannot be read. A pattern that leaves files out by such a path is not read, so
 * the files are then more than Vite takes.
 */
export const filesOf = ({
  filename,
  patterns,
  base: written,
  exhaustive,
  caseSensitive,
}: ViteGlob): ReadonlyArray<ReadonlyArray<string>> | undefined => {
  const taking = patterns.filter((pattern) => !isNegated(pattern));
  const leaving = patterns.filter(isNegated).map((pattern) => pattern.slice(1));

  if (!taking.every(isFromFile) || (written !== "" && !isFromFile(written))) return undefined;

  const from = path.posix.join(posixPath(path.dirname(filename)), written);
  const located = taking.map((pattern) => locate(from, pattern));

  if (located.length === 0) return [];

  const base = commonBase(located.map(({ directory }) => directory));

  if (!isDirectory(base)) return taking.map(() => []);

  const ignore = leaving.flatMap((pattern) => {
    if (pattern.startsWith("**")) return [pattern];

    return isFromFile(pattern) ? below(base, locate(from, pattern)) : [];
  });

  try {
    return located.map((each) =>
      // One that names a directory matches no file, and the walk would take every file in it.
      each.glob === "" || each.glob.endsWith("/")
        ? []
        : globSync(below(base, each), {
            cwd: base,
            dot: exhaustive,
            caseInsensitive: !caseSensitive,
            ignore: exhaustive ? ignore : [...ignore, "**/node_modules/**"],
          }).map((file) => path.posix.join(base, file)),
    );
  } catch {
    return undefined;
  }
};

// Each pattern that one with lists stands for, as `./{a,b}.css.{ts,js}`.
const patternsIn = (pattern: string): ReadonlyArray<string> => {
  const [, start = "", list, end = ""] = /^(.*?)\{([^{}]*)\}(.*)$/.exec(pattern) ?? [];

  return list === undefined
    ? [pattern]
    : list.split(",").flatMap((part) => patternsIn(`${start}${part}${end}`));
};

// Whether a name that ends in `ending` can match a pattern without lists: the text after its last
// wildcard is all that a name's end has to agree with.
const canEndIn = (pattern: string, ending: string) => {
  const [text = ""] = /[^*?\]\\/]*$/.exec(pattern) ?? [];
  const before = pattern.at(-1 - text.length);

  return text.endsWith(ending) || (before !== undefined && before !== "/" && ending.endsWith(text));
};

// Whether `**/*…` leaves out every file whose name ends in `ending`, in any directory. Its `*` takes
// the start of any name where it takes none of the ending alone.
const leavesOut = (pattern: string, ending: string, caseSensitive: boolean) => {
  const [, rest] = /^!\*\*\/\*([^/]*)$/.exec(pattern) ?? [];

  if (rest === undefined) return false;

  try {
    return compileMatcher(`*${rest}`, { dot: true, caseInsensitive: !caseSensitive }).match(ending);
  } catch {
    return false;
  }
};

/**
 * Whether a pattern can match a file whose name ends in one of `endings`, by its text alone and so
 * from any root. It answers `true` where it cannot tell.
 */
export const canTake = (
  { patterns, caseSensitive }: ViteGlob,
  pattern: string,
  endings: ReadonlyArray<string>,
) => {
  const fold = (text: string) => (caseSensitive ? text : text.toUpperCase());

  return endings
    .filter((ending) => !patterns.some((other) => leavesOut(other, ending, caseSensitive)))
    .some((ending) => patternsIn(pattern).some((each) => canEndIn(fold(each), fold(ending))));
};
