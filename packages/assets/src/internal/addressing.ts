import * as Data from "effect/Data";
import * as Result from "effect/Result";

/**
 * Where a request names its bucket: `path` puts it first in the path,
 * `https://host/bucket/key`, and `virtual-hosted` in the host,
 * `https://bucket.host/key`.
 */
export type Addressing = "path" | "virtual-hosted";

/** The endpoint is not an HTTP address that a bucket can be added to. */
export class InvalidEndpoint extends Data.TaggedError("InvalidEndpoint") {}

/**
 * A bucket's name cannot be where the addressing puts it: in the path, one
 * with characters no bucket has, such as a slash, or in the host, one that is
 * not a DNS name there, such as a name with capitals or one in front of an IP
 * address.
 */
export class UnaddressableBucket extends Data.TaggedError("UnaddressableBucket") {}

/** A client built a URL that is not under the endpoint and bucket it was given. */
export class UnexpectedUrl extends Data.TaggedError("UnexpectedUrl") {}

/** Where a bucket's objects are. */
export interface Address {
  /** The storage, without a bucket and without a slash at the end. */
  readonly endpoint: string;
  /** What the URLs of its objects start with when the bucket is in the path. */
  readonly byPath: string;
  /** What the URLs of the bucket's objects start with, without a slash at the end. */
  readonly objects: string;
}

// The names S3 allows, those of its older buckets included, and the colon of
// alchemy's local buckets, `dev:<name>`.
// https://docs.aws.amazon.com/AmazonS3/latest/userguide/bucketnamingrules.html
const pathName = /^(?!\.{1,2}$)[\w.:-]{1,255}$/u;

const label = "[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?";

const hostName = new RegExp(`^${label}(?:\\.${label})*$`, "u");

/** The address of a bucket, built from the endpoint's parts. */
export const addressOf = (
  endpoint: string,
  bucket: string,
  addressing: Addressing,
): Result.Result<Address, InvalidEndpoint | UnaddressableBucket> => {
  const url = URL.parse(endpoint);

  if (
    url === null ||
    !/^https?:$/u.test(url.protocol) ||
    url.username !== "" ||
    url.password !== "" ||
    /[?#]/u.test(endpoint)
  )
    return Result.fail(new InvalidEndpoint());

  const { protocol, host, hostname } = url;
  const path = url.pathname.replace(/\/+$/u, "");
  const base = `${protocol}//${host}${path}`;

  const byPath = `${base}/${encodeURIComponent(bucket)}`;

  if (addressing === "path")
    return pathName.test(bucket)
      ? Result.succeed({ endpoint: base, byPath, objects: byPath })
      : Result.fail(new UnaddressableBucket());

  const objects = `${protocol}//${bucket}.${host}${path}`;

  const addressable =
    hostName.test(bucket) &&
    // A wildcard certificate, such as AWS's, covers one label.
    !(protocol === "https:" && bucket.includes(".")) &&
    // An IP address has no names under it: a URL with one is invalid, or is
    // another address.
    URL.parse(objects)?.hostname === `${bucket}.${hostname}`;

  return addressable
    ? Result.succeed({ endpoint: base, byPath, objects })
    : Result.fail(new UnaddressableBucket());
};

/**
 * The URL of an object for one the S3 client built under the address's
 * endpoint, where it always puts the bucket in the path.
 */
export const readdress = (
  { byPath, objects }: Address,
  url: string,
): Result.Result<string, UnexpectedUrl> =>
  url.startsWith(`${byPath}/`)
    ? Result.succeed(`${objects}${url.slice(byPath.length)}`)
    : Result.fail(new UnexpectedUrl());
