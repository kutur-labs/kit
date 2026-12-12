// The package a file is in: the directory of the nearest package.json above it that names a
// package. The build reads it where two packages part what one would refuse: a surface a library
// writes is the library's, and an app that writes the same is not refused for it (`copiesOf`). A
// package.json with no `name` sets options for a folder (`{ "type": "module" }`) and is no
// package: round ids2 made one in an app's folder, and a copy beside it was taken.

import { readFileSync } from "node:fs";
import path from "node:path";

import * as Predicate from "effect/Predicate";

// Whether a directory's package.json names a package. One that is missing or not JSON names none.
const names = (directory: string): boolean => {
  try {
    const parsed: unknown = JSON.parse(readFileSync(path.join(directory, "package.json"), "utf8"));

    return Predicate.hasProperty(parsed, "name") && Predicate.isString(parsed.name);
  } catch {
    return false;
  }
};

const found = new Map<string, string | undefined>();

const above = (directory: string): string | undefined => {
  if (found.has(directory)) return found.get(directory);

  const parent = path.dirname(directory);

  const held = names(directory) ? directory : parent === directory ? undefined : above(parent);

  found.set(directory, held);

  return held;
};

/** The directory of the package a file is in, or `undefined` where no package is above it. */
export const packageDirectory = (file: string): string | undefined =>
  path.isAbsolute(file) ? above(path.dirname(file)) : undefined;
