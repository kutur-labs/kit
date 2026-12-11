// The package a file is in: the directory of the nearest package.json above it. The build reads
// it where two packages part what one would refuse: a surface a library writes is the library's,
// and an app that writes the same is not refused for it (`copiesOf`).

import { existsSync } from "node:fs";
import path from "node:path";

const found = new Map<string, string | undefined>();

const above = (directory: string): string | undefined => {
  if (found.has(directory)) return found.get(directory);

  const parent = path.dirname(directory);

  const held = existsSync(path.join(directory, "package.json"))
    ? directory
    : parent === directory
      ? undefined
      : above(parent);

  found.set(directory, held);

  return held;
};

/** The directory of the package a file is in, or `undefined` where no package.json is above it. */
export const packageDirectory = (file: string): string | undefined =>
  path.isAbsolute(file) ? above(path.dirname(file)) : undefined;
