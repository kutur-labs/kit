import * as Data from "effect/Data";
import * as Result from "effect/Result";

/** A key in a URL path: segments encoded, slashes kept. */
export const encodeKey = (key: string) => key.split("/").map(encodeURIComponent).join("/");

/**
 * A key no URL can hold as it is: an empty one names the whole bucket, and
 * clients resolve `.` and `..` segments to another path.
 */
export class UnaddressableKey extends Data.TaggedError("UnaddressableKey") {}

/** `encodeKey` for a key that is not checked yet, before its URL is signed. */
export const checkedKey = (key: string): Result.Result<string, UnaddressableKey> => {
  const resolved = key.split("/").some((segment) => segment === "." || segment === "..");

  return key === "" || resolved
    ? Result.fail(new UnaddressableKey())
    : // Half of a surrogate pair cannot be encoded.
      Result.try({ try: () => encodeKey(key), catch: () => new UnaddressableKey() });
};

export interface Base {
  /** What URLs under it start with, without a slash at the end. */
  readonly href: string;
  /** Its path, without a slash at the end: empty for the root. */
  readonly path: string;
}

/**
 * Reads a base URL: absolute, or a path on the app's own origin. Throws for
 * one that no key can follow, as it is a mistake in the configuration.
 */
export const parseBase = (baseUrl: string): Base => {
  const url = URL.parse(baseUrl, "http://localhost");

  if (url === null || url.host === "" || url.username !== "" || url.password !== "")
    throw new Error("baseUrl must be a path or an absolute URL without credentials");

  if (/[?#]/u.test(baseUrl)) throw new Error("baseUrl must have no query or fragment");

  const path = url.pathname.replace(/\/+$/u, "");

  if (URL.canParse(baseUrl)) return { href: `${url.protocol}//${url.host}${path}`, path };

  return { href: baseUrl.startsWith("//") ? `//${url.host}${path}` : path, path };
};
