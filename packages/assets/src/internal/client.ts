import type { InvalidRegion } from "./access.ts";
import type { InvalidEndpoint, UnaddressableBucket } from "./addressing.ts";
import type { ObjectRefusal } from "./refusals.ts";
import type * as Credentials from "@distilled.cloud/aws/Credentials";
import type { CommonErrors } from "@distilled.cloud/aws/Errors";

import * as Endpoint from "@distilled.cloud/aws/Endpoint";
import * as Retry from "@distilled.cloud/aws/Retry";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as HttpClient from "effect/http/HttpClient";
import * as HttpClientRequest from "effect/http/HttpClientRequest";
import * as Option from "effect/Option";

import { access, awsEndpoint, servicesOf } from "./access.ts";
import { type Addressing, addressOf, readdress } from "./addressing.ts";
import { endingAtRedirects, objectRefused, refusing } from "./refusals.ts";

/** A bucket and where requests name it. */
export interface Location {
  readonly bucket: string;
  readonly addressing: Addressing;
}

/** What a request of the S3 client needs. */
export type Requirements = Credentials.Credentials | HttpClient.HttpClient;

/** Why it is not known where a request goes or whom it is signed for. */
type AccessError =
  | CommonErrors
  | Effect.Error<(typeof Credentials.Credentials)["Service"]>
  | InvalidEndpoint
  | InvalidRegion
  | UnaddressableBucket;

/**
 * What a request fails with besides its own errors: `UnexpectedRange` where the
 * storage answers with a part of an object that it does not name, or that was
 * not asked for, and `SizeNotReported` where it does not say how large it is.
 */
export type SendError = AccessError | ObjectRefusal;

/** Runs a request of the S3 client, once it is known where it goes. */
export interface Send {
  <A, E>(request: Effect.Effect<A, E, Requirements>): Effect.Effect<A, E | SendError>;
}

/** Runs requests of the S3 client. */
export interface Client {
  /** For requests about objects, whose answers say how large the object is. */
  readonly object: Send;
  /** For all others, such as those about the bucket. */
  readonly other: Send;
}

/**
 * Runs requests of the S3 client for a bucket. What it reads from the context
 * is taken when the layer is built, so a caller's credentials or endpoint for
 * another store never reach this bucket, and nothing else is, so a call keeps
 * its caller's other services.
 */
export const client = ({
  bucket,
  addressing,
}: Location): Effect.Effect<Client, never, Requirements> =>
  Effect.gen(function* () {
    const resolve = yield* access;

    const given = yield* HttpClient.HttpClient;
    const init = Option.getOrUndefined(yield* Effect.serviceOption(FetchHttpClient.RequestInit));

    const retry = Option.map(yield* Effect.serviceOption(Retry.Retry), endingAtRedirects);

    const configured = Option.getOrElse(
      yield* Effect.serviceOption(Endpoint.Endpoint),
      () => Effect.undefined,
    );

    const sendWith = (http: HttpClient.HttpClient): Send =>
      Effect.fnUntraced(function* <A, E>(request: Effect.Effect<A, E, Requirements>) {
        const resolved = yield* resolve;
        // Only an endpoint that is not set is AWS's. An empty one is refused.
        const endpoint = (yield* configured) ?? (yield* awsEndpoint(resolved));
        const address = yield* Effect.fromResult(addressOf(endpoint, bucket, addressing));

        // The client puts the bucket in the path under an `Endpoint`, and has
        // no option for the host, so the URL is changed at its last step
        // before the request: signing it.
        const sign = (unsigned: Parameters<typeof resolved.signer.sign>[0]) =>
          Effect.flatMap(Effect.fromResult(readdress(address, unsigned.url)), (url) =>
            resolved.signer.sign({ ...unsigned, url }),
          );

        const access = yield* Effect.fromResult(servicesOf({ ...resolved, signer: { sign } }));

        const services = access.pipe(
          Context.add(HttpClient.HttpClient, http),
          Context.add(Endpoint.Endpoint, Effect.succeed(address.endpoint)),
        );

        return yield* Effect.updateContext(request, (caller: Context.Context<never>) =>
          // Left out where the layer had none, or the caller's would be used.
          caller.pipe(Context.merge(services), Context.addOrOmit(Retry.Retry, retry)),
        ).pipe(Effect.mapError(objectRefused));
      });

    // `fetch` asks for compressed responses and decodes them, which leaves a
    // body of another size than the storage reports.
    const asStored = HttpClient.mapRequest(
      HttpClientRequest.setHeader("accept-encoding", "identity"),
    );

    return {
      object: sendWith(asStored(refusing(given, init, true))),
      other: sendWith(asStored(refusing(given, init, false))),
    };
  });
