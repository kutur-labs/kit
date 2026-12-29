import type { RuntimeContext } from "alchemy";

import * as Cloudflare from "@alchemy.run/cloudflare";
import {
  ByteSize,
  Cause,
  Duration,
  Effect,
  Exit,
  Layer,
  Record,
  Schedule,
  Schema,
  Stream,
} from "effect";
import { FetchHttpClient } from "effect/http";
import { HttpServerRequest } from "effect/http/HttpServerRequest";
import * as HttpServerResponse from "effect/http/HttpServerResponse";

import * as AssetsR2 from "../../src/alchemy/r2.ts";
import * as Asset from "../../src/Asset.ts";
import * as AssetBucket from "../../src/AssetBucket.ts";
import * as AssetSigning from "../../src/AssetSigning.ts";
import { AssetBucketContract, AssetSigningContract } from "../../src/testing/index.ts";
import { type Ending, key, leak, leaked, operations, show } from "../hostile.ts";
import * as Boundary from "./boundary.ts";
import { Assets } from "./bucket.ts";

const { ContractBucket } = AssetBucketContract;

const Avatar = Asset.make("avatar", {
  bucket: ContractBucket,
  contentTypes: ["image/png"],
  maxSize: "1 KiB",
  cacheControl: "public, max-age=31536000, immutable",
});

/** An R2 bucket behind clients that leak the key, and end as their id says. */
class Failing extends AssetBucket.Service<Failing>()("failure") {}

class Dying extends AssetBucket.Service<Dying>()("defect") {}

/** An R2 bucket behind a client without conditional writes, as `ReadWriteBucketHttp` is. */
class Unconditional extends AssetBucket.Service<Unconditional>()("unconditional") {}

const clientOf = (
  write: (key: string) => Effect.Effect<never, Cloudflare.R2.R2Error>,
  raw: Cloudflare.R2.ReadWriteBucketClient["raw"],
): Cloudflare.R2.ReadWriteBucketClient => ({
  raw,
  put: write,
  get: write,
  head: write,
  delete: () => write(key),
  list: (options) => write(options?.prefix ?? ""),
  createMultipartUpload: write,
  resumeMultipartUpload: write,
});

const failed = (text: string) =>
  new Cloudflare.R2.R2Error({ message: text, cause: leaked(text), code: 10_001 });

const leaking = <Self>(bucket: AssetBucket.Tag<Self, Ending>) =>
  AssetsR2.layer(bucket, Assets).pipe(
    Layer.provide(
      Layer.succeed(Cloudflare.R2.ReadWriteBucket, () =>
        Effect.succeed(
          clientOf(
            (text) => leak(text, bucket.id, failed(text)),
            leak(key, bucket.id, failed(key)).pipe(Effect.orDie),
          ),
        ),
      ),
    ),
  );

const unconditional = AssetsR2.layer(Unconditional, Assets).pipe(
  Layer.provide(
    Layer.succeed(Cloudflare.R2.ReadWriteBucket, () =>
      Effect.succeed(
        clientOf(
          () => Effect.die(new Error("a write without its condition")),
          Effect.die(failed("does not expose a native bucket")),
        ),
      ),
    ),
  ),
);

/** What R2 answered the listings of a contract case with, for one that fails. */
const answers: Array<string> = [];

/** The bucket of the contracts, whose answers are cut after a few keys, as R2 may do. */
const contracted = AssetsR2.layer(ContractBucket, Assets).pipe(
  Layer.provide(
    Layer.effect(
      Cloudflare.R2.ReadWriteBucket,
      Effect.map(
        Cloudflare.R2.ReadWriteBucket(Assets),
        (client) => () =>
          Effect.succeed({
            ...client,
            list: (options) =>
              Effect.tap(client.list({ ...options, limit: 4 }), ({ objects, truncated }) =>
                Effect.sync(() => {
                  const { prefix, cursor } = options ?? {};
                  const place = cursor === undefined ? "from the start" : "from a cursor";
                  const keys = objects.map(({ key }) => key);

                  answers.push(JSON.stringify({ prefix, place, keys, truncated }));
                }),
              ),
          }),
      ),
    ),
  ),
);

/** Stores a part of the keys in `boundary.ts`. */
const storePart = (raw: Cloudflare.R2.ReadWriteBucketClient, index: string | undefined) => {
  const part = Boundary.parts[Number(index)];

  if (part === undefined) return Effect.die(new Error(`No part ${index}`));

  // At most six connections of a request to a Worker wait for response headers at a time, and more
  // are queued. One of so many writes can fail, so a failed one is tried again, with the same byte
  // for the same key.
  // https://developers.cloudflare.com/workers/platform/limits/#simultaneous-open-connections
  return Effect.forEach(
    part,
    (key) =>
      Effect.retry(raw.put(key, new Uint8Array([1])), {
        schedule: Schedule.spaced("1 second"),
        times: 3,
      }),
    { concurrency: 6, discard: true },
  ).pipe(Effect.orDie);
};

const contractCase = <R>(
  cases: ReadonlyArray<{ readonly run: Effect.Effect<void, never, R> }>,
  index: string | undefined,
) => cases[Number(index)]?.run ?? Effect.die(new Error(`No case ${index}`));

type Services =
  | AssetBucketContract.ContractBucket
  | AssetSigning.SigningOf<AssetBucketContract.ContractBucket>
  | Failing
  | Dying
  | Unconditional;

const shownOf = <Self>(bucket: AssetBucket.Tag<Self>) =>
  Effect.flatMap(bucket, (store) => Effect.all(Record.map(operations(store), show))).pipe(
    Effect.flatMap(HttpServerResponse.json),
    Effect.orDie,
  );

/**
 * Runs the asset contracts where an app on alchemy runs them: in a Worker,
 * on the bucket's binding, signing with the S3 credentials alchemy binds.
 * Each route answers 204, or 500 with the failure:
 *
 * - `/bucket/:index` and `/signing/:index` run a contract case. The failure has
 *   what R2 answered the listings of the case with, as an error names no key.
 * - `/boundary/:index` stores a part of the keys in `boundary.ts`.
 * - `/avatar` stores `avatar/ada` and answers with the HTTP metadata R2
 *   stored with it.
 * - `/failure` and `/defect` run each operation over a client that leaks the
 *   key and ends so, and answer with what a program shows of them.
 * - `/unconditional` answers with what `create` fails with over a client
 *   without conditional writes.
 * - `/signature` answers with what a program shows of a signature.
 * - `/upload` signs an upload of a one-byte PNG and answers with it, as
 *   `AssetSigning.SignedRequest` in JSON.
 */
export default class AssetsFixture extends Cloudflare.Worker<AssetsFixture>()(
  "AssetsFixture",
  { main: import.meta.url },
  Effect.gen(function* () {
    const raw = yield* Cloudflare.R2.ReadWriteBucket(Assets);

    const services = yield* Effect.context<Services>();

    const route = (
      path: ReadonlyArray<string>,
    ): Effect.Effect<HttpServerResponse.HttpServerResponse, never, Services | RuntimeContext> => {
      const [kind = "", index] = path;

      switch (kind) {
        case "bucket":
          return Effect.suspend(() => {
            answers.length = 0;

            return contractCase(AssetBucketContract.cases, index);
          }).pipe(
            Effect.as(HttpServerResponse.empty({ status: 204 })),
            Effect.catchCause((cause) =>
              Effect.succeed(
                HttpServerResponse.text([Cause.pretty(cause), ...answers].join("\n"), {
                  status: 500,
                }),
              ),
            ),
          );
        case "signing":
          return Effect.as(
            Effect.provide(contractCase(AssetSigningContract.cases, index), FetchHttpClient.layer),
            HttpServerResponse.empty({ status: 204 }),
          );
        case "boundary":
          return Effect.as(storePart(raw, index), HttpServerResponse.empty({ status: 204 }));
        case "avatar":
          return Effect.gen(function* () {
            yield* Avatar.put(Asset.Key.make("ada"), Stream.make(new Uint8Array([1])), {
              contentType: "image/png",
            });

            const stored = yield* raw.head("avatar/ada");

            return yield* HttpServerResponse.json(stored?.httpMetadata ?? null);
          }).pipe(Effect.orDie);
        case Failing.id:
          return shownOf(Failing);
        case Dying.id:
          return shownOf(Dying);
        case Unconditional.id:
          return Effect.flatMap(Unconditional, (store) =>
            Effect.flip(operations(store).create),
          ).pipe(Effect.flatMap(HttpServerResponse.json), Effect.orDie);
        case "signature":
          return Effect.flatMap(AssetSigning.of(ContractBucket), (signer) =>
            show(signer.signGet({ key, expiresIn: Duration.minutes(5) })),
          ).pipe(Effect.flatMap(HttpServerResponse.json), Effect.orDie);
        case "upload":
          return Effect.flatMap(AssetSigning.of(ContractBucket), (signer) =>
            signer.signPut({
              key: "a.png",
              contentType: "image/png",
              contentLength: ByteSize.bytes(1),
              cacheControl: "no-cache",
              expiresIn: Duration.minutes(5),
            }),
          ).pipe(
            Effect.flatMap(Schema.encodeEffect(Schema.toCodecJson(AssetSigning.SignedRequest))),
            Effect.flatMap(HttpServerResponse.json),
            Effect.orDie,
          );
        default:
          return Effect.succeed(HttpServerResponse.empty({ status: 404 }));
      }
    };

    return {
      fetch: Effect.gen(function* () {
        const request = yield* HttpServerRequest;
        const path = new URL(request.url, "http://fixture").pathname.split("/").slice(1);
        const exit = yield* Effect.exit(Effect.provide(route(path), services));

        return Exit.isSuccess(exit)
          ? exit.value
          : HttpServerResponse.text(Cause.pretty(exit.cause), { status: 500 });
      }),
    };
  }).pipe(
    Effect.provide(
      Layer.mergeAll(
        contracted,
        AssetsR2.signing(ContractBucket, Assets),
        leaking(Failing),
        leaking(Dying),
        unconditional,
      ).pipe(Layer.provideMerge(Cloudflare.R2.ReadWriteBucketBinding)),
    ),
  ),
) {}
