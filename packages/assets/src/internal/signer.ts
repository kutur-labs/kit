import type * as Credentials from "@distilled.cloud/aws/Credentials";
import type * as Signer from "@distilled.cloud/aws/Signer";

import * as SigV4 from "@distilled.cloud/aws/SigV4";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Redacted from "effect/Redacted";

import { UnexpectedUrl } from "./addressing.ts";

export type ResolvedCredentials = Effect.Success<(typeof Credentials.Credentials)["Service"]>;

type Sign = (typeof Signer.Signer)["Service"]["sign"];

/** What a `Signer` that is provided failed with. */
export class SigningFailed extends Data.TaggedError("SigningFailed")<{ readonly cause: unknown }> {}

/** A `Signer` whose failures are known. */
export interface SignerService {
  readonly sign: (
    ...input: Parameters<Sign>
  ) => Effect.Effect<SigV4.SignedRequest, SigV4.SigningError | SigningFailed>;
}

/** Signs with the credentials, as the S3 client does without a `Signer`. */
export const make = ({
  accessKeyId,
  secretAccessKey,
  sessionToken,
}: ResolvedCredentials): SignerService => ({
  sign: ({ regionSet, ...request }) => {
    const keyed = {
      ...request,
      accessKeyId: Redacted.value(accessKeyId),
      secretAccessKey,
      sessionToken,
    };

    // Only Multi-Region Access Points are signed for a set of regions.
    return regionSet === undefined ? SigV4.sign(keyed) : SigV4.signV4a({ ...keyed, regionSet });
  },
});

/**
 * What a URL addresses, with its path encoded in one way. An encoded slash
 * stays one, as it is part of a segment. None for a malformed URL, and for one
 * with credentials or a fragment, which no URL to sign has.
 */
const addressIn = (text: string) =>
  Option.fromNullishOr(URL.parse(text)).pipe(
    Option.filter(
      ({ username, password }) => username === "" && password === "" && !text.includes("#"),
    ),
    Option.flatMap(
      Option.liftThrowable(({ origin, pathname }) => {
        const segments = pathname.split("/").map(decodeURIComponent);

        return `${origin}${segments.map(encodeURIComponent).join("/")}`;
      }),
    ),
  );

/** Whether a signed URL is the one to sign, but for the query that signing adds to. */
const isSame = (unsigned: string, signed: string) =>
  Option.exists(
    addressIn(signed),
    (address) => address === Option.getOrUndefined(addressIn(unsigned)),
  );

/**
 * A `Signer` that is provided, such as one in the process that holds the keys.
 * It fails for one that answers with a request to another address.
 */
export const typed = ({ sign }: (typeof Signer.Signer)["Service"]): SignerService => {
  // A `Signer` can fail with anything, which this type says as well.
  const signing: (
    ...input: Parameters<Sign>
  ) => Effect.Effect<SigV4.SignedRequest, NonNullable<unknown> | null | undefined> = sign;

  return {
    sign: (request) =>
      signing(request).pipe(
        Effect.filterOrFail(
          ({ url }) => isSame(request.url, url),
          () => new UnexpectedUrl(),
        ),
        Effect.mapError((cause) => new SigningFailed({ cause })),
      ),
  };
};
