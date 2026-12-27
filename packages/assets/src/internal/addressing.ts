import * as Data from "effect/Data";
import * as Option from "effect/Option";
import * as Result from "effect/Result";

import { readBase } from "./url.ts";

/**
 * Where a request names its bucket: `path` puts it first in the path,
 * `https://host/bucket/key`, and `virtual-hosted` in the host,
 * `https://bucket.host/key`.
 */
export type Addressing = "path" | "virtual-hosted";

/** The endpoint is not an HTTP address that a bucket can be added to. */
export class InvalidEndpoint extends Data.TaggedError("InvalidEndpoint") {
  override readonly message =
    "An endpoint is an http or https URL without credentials, a query and a fragment";
}

/**
 * A bucket's name cannot be where the addressing puts it: in the path, one
 * with characters no bucket has, such as a slash, or in the host, one that is
 * not a DNS name there, such as a name with capitals or one in front of an IP
 * address.
 */
export class UnaddressableBucket extends Data.TaggedError("UnaddressableBucket") {
  override readonly message =
    "The bucket cannot be addressed so: its name is not one a path or a host can have";
}

/** A client or a signer made a URL with another address than it was given. */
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
  const read = readBase(endpoint);

  // A path has no host to send requests to.
  if (Option.isNone(read) || read.value.origin === "") return Result.fail(new InvalidEndpoint());

  const { origin, path } = read.value;
  const { protocol, host, hostname } = new URL(origin);
  const base = `${origin}${path}`;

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
 * The URL of an object, or of the bucket itself, for one the S3 client built
 * under the address's endpoint, where it always puts the bucket in the path.
 */
export const readdress = (
  { byPath, objects }: Address,
  url: string,
): Result.Result<string, UnexpectedUrl> => {
  const rest = url.startsWith(byPath) ? url.slice(byPath.length) : undefined;

  if (rest === undefined || !/^(?:[/?]|$)/u.test(rest)) return Result.fail(new UnexpectedUrl());

  // A request about the bucket has no slash after its name, and a host needs one.
  const separator = rest.startsWith("/") || objects === byPath ? "" : "/";

  return Result.succeed(`${objects}${separator}${rest}`);
};

/**
 * Moves the bucket from the path to the host of a URL the S3 client built under
 * an endpoint, for whatever bucket it names. Another URL stays as it is.
 */
export const moveToHost = (endpoint: string) =>
  Result.map(
    Result.fromOption(
      Option.filter(readBase(endpoint), ({ origin }) => origin !== ""),
      () => new InvalidEndpoint(),
    ),
    (base) =>
      (url: string): Result.Result<string, InvalidEndpoint | UnaddressableBucket> => {
        const { origin, pathname = "", search } = URL.parse(url) ?? {};
        const under = origin === base.origin && pathname.startsWith(`${base.path}/`);

        const [, bucket, key = ""] =
          /^\/+([^/]+)\/?(.*)$/u.exec(under ? pathname.slice(base.path.length) : "") ?? [];

        return bucket === undefined
          ? Result.succeed(url)
          : Result.map(
              addressOf(`${base.origin}${base.path}`, bucket, "virtual-hosted"),
              ({ objects }) => `${objects}/${key}${search}`,
            );
      },
  );
