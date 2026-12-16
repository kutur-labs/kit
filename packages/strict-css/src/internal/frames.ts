// Places of a stack, as files. A stack names a file by a path or by a URL (`file://` in Node's
// ESM loader, `http://` in a browser), and a URL spells a space or a letter outside ASCII with
// `%`: a place is decoded before it is read as a path, or a file in a folder named "my app" is
// one no package.json is above. This module reads nothing of Node, so a browser can load it.

/**
 * The file of a place as a path: a `file://` URL decoded, a path as it is. Another URL (a
 * browser's) is kept whole, decoded, so it is compared with others of its kind.
 */
export const pathOf = (place: string): string => {
  if (!place.startsWith("file://")) return safeDecoded(place);

  // `file:///C:/a` is the Windows path `C:/a`.
  const path = safeDecoded(place.slice("file://".length));

  return /^\/[A-Za-z]:\//.test(path) ? path.slice(1) : path;
};

// A malformed `%` is text, as a path may hold one.
const safeDecoded = (text: string): string => {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
};

// This package's directory, from this module's: src/internal/ as authored, dist/internal/ as
// built. Read from where the module is and not from a pattern of folder names, so an app in a
// folder named strict-css/src is the author's (round ids2: a pattern hid its frames).
const root = pathOf(new URL("../..", import.meta.url).href).replaceAll("\\", "/");

/** Whether a place is this package's own code, as authored or built, or Node's. */
export const isOwnPlace = (place: string): boolean => {
  if (place.startsWith("node:")) return true;

  const file = pathOf(place).replaceAll("\\", "/");

  return file.startsWith(`${root}src/`) || file.startsWith(`${root}dist/`);
};

/** The first place of a stack that is not this package's: where an author's call made a value. */
export const authorFrame = (stack: string | undefined): string | undefined =>
  (stack ?? "")
    .split("\n")
    .slice(1)
    .map((line) => /\(?((?:[a-z]+:\/\/)?[^\s()]+:\d+:\d+)\)?\s*$/.exec(line)?.[1])
    .find((place) => place !== undefined && !isOwnPlace(place));
