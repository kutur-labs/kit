import * as Data from "effect/Data";
import * as Option from "effect/Option";
import * as Result from "effect/Result";

/**
 * A key that no bucket has, as no address could hold it: clients and routers
 * read a slash at its start as a host, resolve `.` and `..` segments to
 * another path and join empty ones, and half of a surrogate pair cannot be
 * encoded.
 */
export class UnaddressableKey extends Data.TaggedError("UnaddressableKey") {}

/**
 * The bytes a key can have in UTF-8, as in S3 and R2.
 * https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-keys.html
 * https://developers.cloudflare.com/r2/platform/limits/
 */
export const maxKeyBytes = 1024;

/**
 * Whether text is a key an object can be stored under. The only definition of
 * one: buckets, signers and public URLs all take these keys and no others. The
 * keys of assets are a part of them.
 */
export const isStoredKey = (key: string) =>
  key.split("/").every((segment) => segment !== "" && segment !== "." && segment !== "..") &&
  !/\p{Surrogate}/u.test(key) &&
  new TextEncoder().encode(key).length <= maxKeyBytes;

/** The URL of a key under an address without a slash at its end. */
export const objectUrl = (address: string, key: string): Result.Result<string, UnaddressableKey> =>
  isStoredKey(key)
    ? Result.succeed(`${address}/${key.split("/").map(encodeURIComponent).join("/")}`)
    : Result.fail(new UnaddressableKey());

/** An address that keys are added to. */
export interface Base {
  /** Its scheme, host and port. Empty for a path on the app's own origin. */
  readonly origin: string;
  /** Its path, without a slash at the end: empty for the root. */
  readonly path: string;
}

// An origin, a path or both. Credentials end in `@`, and URLs drop some white
// space, so an origin has neither. Segments are not empty, so a path cannot be
// read as a host, and slashes at the end are left out. URLs keep a `%` that
// encodes nothing, so a path has none.
const written = /^(https?:\/\/[^/\\?#@\s]+)?((?:\/(?:[^/\\?#%]|%[\da-f]{2})+)*)\/*$/iu;

/**
 * Reads an address: an `http` or `https` URL, or a path that starts with one
 * slash. None for text that is something else, or whose path would resolve to
 * another than is written, such as one with `..` segments or with characters
 * that are not encoded. The origin is as URLs write it: in lowercase and
 * without its scheme's port.
 */
export const readBase = (text: string): Option.Option<Base> => {
  const match = written.exec(text);

  if (match === null) return Option.none();

  const [, origin, path = ""] = match;

  // Text without an origin can be empty, or slashes alone.
  if (origin === undefined && !/^\/(?!\/)/u.test(text)) return Option.none();

  const url = URL.parse(`${origin ?? "http://localhost"}${path}`);

  return url === null || url.pathname !== (path === "" ? "/" : path)
    ? Option.none()
    : Option.some({ origin: origin === undefined ? "" : url.origin, path });
};

/** `readBase` for the `baseUrl` of a layer. Throws, as another one is a mistake in the configuration. */
export const parseBase = (baseUrl: string): Base =>
  Option.getOrThrowWith(
    readBase(baseUrl),
    () =>
      new Error(
        "baseUrl must be an http or https URL or a path that starts with one slash, percent-encoded, without credentials, a query, a fragment and empty, `.` or `..` segments",
      ),
  );
