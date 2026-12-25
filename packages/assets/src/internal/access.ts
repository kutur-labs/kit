import * as Credentials from "@distilled.cloud/aws/Credentials";
import * as Endpoint from "@distilled.cloud/aws/Endpoint";
import * as Presign from "@distilled.cloud/aws/Presign";
import * as Region from "@distilled.cloud/aws/Region";
import * as Signer from "@distilled.cloud/aws/Signer";
import * as Context from "effect/Context";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Result from "effect/Result";

import { InvalidEndpoint } from "./addressing.ts";
import * as LocalSigner from "./signer.ts";

/**
 * Whom a request is signed for and by. Resolved once for each operation, so
 * its URL, its headers and its signature agree when a value changes.
 */
export interface Access {
  readonly credentials: LocalSigner.ResolvedCredentials;
  readonly region: string;
  readonly signer: LocalSigner.SignerService;
}

/**
 * Takes the credentials, region and signer from the context, and resolves
 * them for an operation. The region is the `Region`'s where one is provided
 * and the credentials' otherwise, for the S3 client and signed URLs alike.
 */
export const access = Effect.map(
  Effect.all({
    credentials: Credentials.Credentials,
    region: Effect.serviceOption(Region.Region),
    signer: Effect.serviceOption(Signer.Signer),
  }),
  ({ credentials, region, signer }) =>
    Effect.gen(function* () {
      const resolved = yield* credentials;

      const access: Access = {
        credentials: resolved,
        region: yield* Option.getOrElse(region, () => Effect.succeed(resolved.region)),
        signer: Option.match(signer, {
          onNone: () => LocalSigner.make(resolved),
          onSome: LocalSigner.typed,
        }),
      };

      return access;
    }),
);

/**
 * The region is empty, or has characters no region has. It is part of what is
 * signed and, on AWS, of the host.
 */
export class InvalidRegion extends Data.TaggedError("InvalidRegion") {}

/** The services of the SDK that read an operation's `Access`. */
export const servicesOf = ({
  credentials,
  region,
  signer,
}: Omit<Access, "signer"> & { readonly signer: (typeof Signer.Signer)["Service"] }) =>
  /^[\w-]+$/u.test(region)
    ? Result.succeed(
        Context.make(Credentials.Credentials, Effect.succeed(credentials)).pipe(
          Context.add(Region.Region, Effect.succeed(region)),
          Context.add(Signer.Signer, signer),
        ),
      )
    : Result.fail(new InvalidRegion());

const placeholder = "bucket";

/**
 * The address of S3 on AWS for the region, without a bucket. Its domain
 * depends on the region's partition, such as `amazonaws.com.cn` in China,
 * which the SDK knows and tells only in the URL it presigns for a bucket. The
 * URL is not signed here.
 */
export const awsEndpoint = (access: Access) =>
  Effect.gen(function* () {
    const services = yield* Effect.fromResult(
      servicesOf({
        ...access,
        signer: { sign: ({ method = "GET", url }) => Effect.succeed({ method, url, headers: {} }) },
      }),
    );

    const url = yield* Presign.presignS3Url({
      bucket: placeholder,
      key: placeholder,
      region: access.region,
    }).pipe(Effect.provideContext(Context.add(services, Endpoint.Endpoint, Effect.undefined)));

    const { host } = new URL(url);

    return yield* host.startsWith(`${placeholder}.`)
      ? Effect.succeed(`https://${host.slice(placeholder.length + 1)}`)
      : Effect.fail(new InvalidEndpoint());
  });
