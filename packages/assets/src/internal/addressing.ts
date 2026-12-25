import * as Data from "effect/Data";
import * as Result from "effect/Result";

/**
 * Where a request names its bucket: `path` puts it first in the path,
 * `https://host/bucket/key`, and `virtual-hosted` in the host,
 * `https://bucket.host/key`.
 */
export type Addressing = "path" | "virtual-hosted";

/**
 * A bucket's name cannot be part of the endpoint's host, such as a name with
 * capitals or an endpoint that is an IP address.
 */
export class UnaddressableBucket extends Data.TaggedError("UnaddressableBucket") {}

/** The endpoint as given, without the slashes it ends with. */
export const trimEndpoint = (endpoint: string) => endpoint.replace(/\/+$/u, "");

/** The URL under which a bucket's objects are, without a slash at the end. */
export const bucketUrl = (
  endpoint: string,
  bucket: string,
  addressing: Addressing,
): Result.Result<string, UnaddressableBucket> => {
  const base = trimEndpoint(endpoint);

  if (addressing === "path") return Result.succeed(`${base}/${bucket}`);

  const url = base.replace("://", `://${bucket}.`);
  const parsed = URL.parse(url);

  // Parsing lowercases the host and ends it at a delimiter, so a bucket that
  // changes there would address another one.
  return parsed?.hostname === `${bucket}.${URL.parse(base)?.hostname}`
    ? Result.succeed(url)
    : Result.fail(new UnaddressableBucket());
};

/** Moves a bucket from the host of an AWS URL to its path, unless it is there already. */
export const toPathStyle = (url: string, bucket: string): string => {
  const hosted = `https://${bucket}.`;

  if (!url.startsWith(hosted)) return url;

  const { protocol, host, pathname, search } = new URL(url);

  return `${protocol}//${host.slice(bucket.length + 1)}/${bucket}${pathname}${search}`;
};
