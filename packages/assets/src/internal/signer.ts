import type * as Credentials from "@distilled.cloud/aws/Credentials";
import type * as Signer from "@distilled.cloud/aws/Signer";

import * as SigV4 from "@distilled.cloud/aws/SigV4";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Redacted from "effect/Redacted";

type ProviderError = Effect.Error<CredentialsService>;

export type CredentialsService = (typeof Credentials.Credentials)["Service"];

type Sign = (typeof Signer.Signer)["Service"]["sign"];

/** What a `Signer` that is provided failed with. */
export class SigningFailed extends Data.TaggedError("SigningFailed")<{ readonly cause: unknown }> {}

/** A `Signer` whose failures are known. */
export interface SignerService {
  readonly sign: (
    ...input: Parameters<Sign>
  ) => Effect.Effect<SigV4.SignedRequest, SigV4.SigningError | SigningFailed | ProviderError>;
}

/** Signs with the credentials, as the S3 client does without a `Signer`. */
export const make = (credentials: CredentialsService): SignerService => ({
  sign: ({ regionSet, ...request }) =>
    Effect.flatMap(credentials, ({ accessKeyId, secretAccessKey, sessionToken }) => {
      const keyed = {
        ...request,
        accessKeyId: Redacted.value(accessKeyId),
        secretAccessKey,
        sessionToken,
      };

      // Only Multi-Region Access Points are signed for a set of regions.
      return regionSet === undefined ? SigV4.sign(keyed) : SigV4.signV4a({ ...keyed, regionSet });
    }),
});

/** A `Signer` that is provided, such as one in the process that holds the keys. */
export const typed = ({ sign }: (typeof Signer.Signer)["Service"]): SignerService => {
  // A `Signer` can fail with anything, which this type says as well.
  const signing: (
    ...input: Parameters<Sign>
  ) => Effect.Effect<SigV4.SignedRequest, NonNullable<unknown> | null | undefined> = sign;

  return {
    sign: (request) => Effect.mapError(signing(request), (cause) => new SigningFailed({ cause })),
  };
};
