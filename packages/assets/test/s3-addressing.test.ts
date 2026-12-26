import * as Credentials from "@distilled.cloud/aws/Credentials";
import * as Endpoint from "@distilled.cloud/aws/Endpoint";
import * as Region from "@distilled.cloud/aws/Region";
import * as S3 from "@distilled.cloud/aws/s3";
import { it } from "@effect/vitest";
import * as RustfsContainer from "@kutur-kit/testcontainers/RustfsContainer";
import { rustfs } from "@kutur-kit/testcontainers/vitest";
import { Cause, Effect, Exit, Layer, Redacted } from "effect";
import { HttpClient, HttpClientResponse } from "effect/http";
import { expect, it as test } from "vitest";

import * as S3Assets from "../src/s3.ts";
import { isSigned } from "./sigv4.ts";

const secret = "secret access key";

const endpoint = "https://storage.example.com:8443/s3";

const signer = S3Assets.virtualHostedSigner({ endpoint });

/** What the S3 client itself sends for a request, with its signature checked, and how it ends. */
const sending = <A, E>(
  request: Effect.Effect<A, E, Credentials.Credentials | HttpClient.HttpClient>,
  at = endpoint,
) =>
  Effect.gen(function* () {
    const urls: Array<string> = [];

    const client = HttpClient.make((asked, url) =>
      Effect.sync(() => {
        expect(
          isSigned({ method: asked.method, url: url.href, headers: asked.headers }, secret),
        ).toBe(true);
        urls.push(url.href);

        return HttpClientResponse.fromWeb(asked, new Response(""));
      }),
    );

    const exit = yield* request.pipe(
      Effect.exit,
      Effect.provide([
        signer,
        Layer.succeed(HttpClient.HttpClient, client),
        Endpoint.of(at),
        Region.of("auto"),
        Credentials.fromCredentials(
          { accessKeyId: Redacted.make("key id"), secretAccessKey: Redacted.make(secret) },
          "auto",
        ),
      ]),
    );

    return { urls, exit };
  });

const sent = (...request: Parameters<typeof sending>) =>
  Effect.map(sending(...request), ({ urls }) => urls);

const Bucket = "films";

it.effect("puts the bucket of requests that Kit does not make in the host, and signs for it", () =>
  Effect.gen(function* () {
    const cors = S3.getBucketCors({ Bucket });
    const object = S3.deleteObject({ Bucket, Key: "a/b (1)+ü.mp4" });

    expect(yield* sent(cors)).toEqual(["https://films.storage.example.com:8443/s3/?cors"]);
    expect(yield* sent(object)).toEqual([
      "https://films.storage.example.com:8443/s3/a/b%20%281%29%2B%C3%BC.mp4?x-id=DeleteObject",
    ]);
  }),
);

it.effect("leaves requests alone that name no bucket or go to another address", () =>
  Effect.gen(function* () {
    const other = "https://elsewhere.example.com";

    expect((yield* sent(S3.listBuckets({})))[0]).toMatch(
      /^https:\/\/storage\.example\.com:8443\/s3\/\?/u,
    );
    expect(yield* sent(S3.getBucketCors({ Bucket }), other)).toEqual([`${other}/films?cors`]);
  }),
);

it.effect("sends nothing for a bucket whose name no host can have", () =>
  Effect.gen(function* () {
    const { urls, exit } = yield* sending(S3.getBucketCors({ Bucket: "My_Films" }));

    expect(urls).toEqual([]);
    expect(Exit.isFailure(exit) && Cause.pretty(exit.cause)).toContain("UnaddressableBucket");
  }),
);

test("gives the address of a bucket, and throws where it has none", () => {
  expect(S3Assets.bucketUrl({ endpoint, bucket: Bucket, addressing: "virtual-hosted" })).toBe(
    "https://films.storage.example.com:8443/s3",
  );
  expect(S3Assets.bucketUrl({ endpoint, bucket: Bucket, addressing: "path" })).toBe(
    "https://storage.example.com:8443/s3/films",
  );
  expect(() =>
    S3Assets.bucketUrl({ endpoint, bucket: "My_Films", addressing: "virtual-hosted" }),
  ).toThrow("The bucket cannot be addressed so");
  expect(() => S3Assets.bucketUrl({ endpoint: "", bucket: Bucket, addressing: "path" })).toThrow(
    "An endpoint is",
  );
  expect(() => S3Assets.virtualHostedSigner({ endpoint: "storage.example.com" })).toThrow(
    "An endpoint is",
  );
});

it.live("reaches a storage that has the bucket in the host", () =>
  Effect.gen(function* () {
    const server = yield* RustfsContainer.RustfsContainer;
    const name = yield* RustfsContainer.bucket;

    const rules = yield* Effect.gen(function* () {
      yield* S3.putBucketCors({
        Bucket: name,
        CORSConfiguration: {
          CORSRules: [{ AllowedOrigins: ["https://app.example.com"], AllowedMethods: ["PUT"] }],
        },
      });

      return yield* S3.getBucketCors({ Bucket: name });
    }).pipe(Effect.provide(S3Assets.virtualHostedSigner(server)));

    expect(rules.CORSRules?.[0]?.AllowedOrigins).toEqual(["https://app.example.com"]);
  }).pipe(Effect.scoped, Effect.provide(Layer.provideMerge(RustfsContainer.aws, rustfs))),
);
