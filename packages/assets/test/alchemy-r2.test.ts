import * as Cloudflare from "@alchemy.run/cloudflare";
import * as Test from "@alchemy.run/test/Vitest";
import * as Alchemy from "alchemy";
import { Data, Effect, Match, Option, Result, Schedule, Schema, Stream } from "effect";
import * as Arr from "effect/Array";
import {
  FetchHttpClient,
  HttpClient,
  HttpClientRequest,
  type HttpClientResponse,
} from "effect/http";
import { expect, inject } from "vitest";

import * as AssetBucket from "../src/AssetBucket.ts";
import * as AssetSigning from "../src/AssetSigning.ts";
import { AssetBucketContract, AssetSigningContract } from "../src/testing/index.ts";
import { appOrigin, Assets } from "./alchemy/bucket.ts";
import AssetsFixture from "./alchemy/worker.ts";
import { Shown } from "./hostile.ts";
import { bucketOver, Private, r2ClientOf } from "./r2-http.ts";

// Locally by default: alchemy's local providers run the Worker in workerd
// with an emulated bucket, without a Cloudflare account. `TEST_R2_LIVE=1`
// deploys both to the account of the current alchemy profile, or of
// `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` in CI. vitest.config.ts
// reads it, because `Test.make` needs it before any test runs.
declare module "vitest" {
  export interface ProvidedContext {
    readonly r2Live: boolean;
  }
}

const live = inject("r2Live");

const { test, beforeAll, afterAll, deploy, destroy } = Test.make({
  providers: Cloudflare.providers(),
  dev: !live,
});

const Stack = Alchemy.Stack(
  "AssetsR2Test",
  // State in `.alchemy/`; each run destroys what it deployed.
  { providers: Cloudflare.providers(), state: Alchemy.localState() },
  Effect.gen(function* () {
    const worker = yield* AssetsFixture;
    const bucket = yield* Assets;

    return {
      url: worker.url.as<string>(),
      publicDomain: bucket.publicDomain,
      bucketName: bucket.bucketName,
      location: bucket.location,
    };
  }),
);

// The order R2 lists keys in may depend on where it has the bucket, which need not be where the
// hint asks for.
const stack = beforeAll(
  Effect.tap(deploy(Stack), ({ location }) =>
    live
      ? Effect.logInfo(`R2 has the bucket in ${location ?? "a place it does not name"}`)
      : Effect.void,
  ),
  { timeout: 300_000 },
);

afterAll(destroy(Stack), { timeout: 300_000 });

class FixtureFailure extends Data.TaggedError("FixtureFailure")<{
  readonly status: number;
  readonly body: string;
}> {}

/**
 * Sends a request to a fixture route. A fresh deployment may not serve yet,
 * so 404s from the edge are retried; a 500 fails with the Worker's failure.
 */
const send = (path: string) =>
  Effect.gen(function* () {
    const { url } = yield* stack;
    const response = yield* HttpClient.execute(HttpClientRequest.post(`${url}${path}`));
    const failed = response.status === 500 || response.status === 404;

    return yield* failed
      ? Effect.flatMap(response.text, (body) =>
          Effect.fail(new FixtureFailure({ status: response.status, body })),
        )
      : Effect.succeed(response);
  }).pipe(
    Effect.retry({
      while: (error) => error instanceof FixtureFailure && error.status === 404,
      schedule: Schedule.spaced("2 seconds"),
      times: 15,
    }),
  );

const ok = (response: HttpClientResponse.HttpClientResponse) => expect(response.status).toBe(204);

// A fresh deployment takes a few seconds to answer its first request.
const timeout = 60_000;

AssetBucketContract.cases.forEach(({ name }, index) =>
  test(`R2 bucket ${name}`, Effect.map(send(`/bucket/${index}`), ok), { timeout }),
);

AssetSigningContract.cases.forEach(({ name }, index) =>
  test(`R2 signing ${name}`, Effect.map(send(`/signing/${index}`), ok), { timeout }),
);

test(
  "stores the content type and cache control as the HTTP metadata R2 serves",
  Effect.gen(function* () {
    const response = yield* send("/avatar");

    expect(yield* response.json).toEqual({
      contentType: "image/png",
      cacheControl: "public, max-age=31536000, immutable",
    });
  }),
  { timeout },
);

const decodeShown = Schema.decodeUnknownEffect(Schema.Record(Schema.String, Shown));

for (const { ending, reason, refusal } of [
  { ending: "failure", reason: "R2Error: 10001", refusal: "ConditionalWriteUnsupported" },
  { ending: "defect", reason: "Unknown", refusal: "ConditionalWriteUnsupported" },
])
  test(
    `shows nothing of the key when the R2 client ends with a ${ending}`,
    Effect.gen(function* () {
      const response = yield* send(`/${ending}`);
      const shown = yield* Effect.flatMap(response.json, decodeShown);

      expect(Object.keys(shown)).toEqual(["put", "create", "get", "head", "delete", "list"]);

      for (const [operation, { spans, logs, reports, text, ended }] of Object.entries(shown)) {
        // `create` asks for the native bucket first, which this client refuses.
        const creating = operation === "create";
        const failed = `${operation} failed in bucket ${ending}: ${creating ? refusal : reason}\n`;

        expect(ended).toBe(creating ? "failure" : ending);
        expect(text).toContain(failed);
        expect(spans.map(({ name }) => name)).toEqual(["caller", `AssetBucket.${operation}`]);
        expect(spans[1]?.text).toContain(failed);
        expect([...logs, ...reports]).toEqual([]);
        expect(JSON.stringify([spans, text])).not.toContain("Confidential");
      }
    }),
    { timeout },
  );

test(
  "refuses to create over a client without conditional writes, before it writes",
  Effect.gen(function* () {
    const response = yield* send("/unconditional");

    expect(yield* response.json).toMatchObject({
      operation: "create",
      reason: "ConditionalWriteUnsupported",
    });
  }),
  { timeout },
);

test(
  "records an R2 signature as one span without the key or URL",
  Effect.gen(function* () {
    const response = yield* send("/signature");
    const shown = yield* Effect.flatMap(response.json, Schema.decodeUnknownEffect(Shown));

    expect(shown).toMatchObject({ ended: "success", logs: [], reports: [] });
    expect(shown.spans.map(({ name }) => name)).toEqual(["caller", "AssetBucket.sign"]);
    expect(JSON.stringify(shown)).not.toMatch(/Confidential|http/u);
  }),
  { timeout },
);

// The local S3 endpoint answers any preflight, so only R2 checks the rule.
test.skipIf(!live)(
  "lets browsers on the CORS rule's origins upload with signed URLs",
  Effect.gen(function* () {
    const signed = yield* send("/upload").pipe(
      Effect.flatMap((response) => response.json),
      Effect.flatMap(Schema.decodeUnknownEffect(Schema.toCodecJson(AssetSigning.SignedRequest))),
    );

    const requested = Object.keys(signed.headers);

    // What a browser checks: a 2xx answer that allows the origin and every
    // requested header. R2 answers 204, other S3 stores 200.
    const allows = (origin: string) =>
      Effect.map(
        HttpClient.execute(
          HttpClientRequest.make("OPTIONS")(signed.url).pipe(
            HttpClientRequest.setHeaders({
              origin,
              "access-control-request-method": signed.method,
              "access-control-request-headers": requested.join(","),
            }),
          ),
        ),
        (response) => {
          const allowed = (response.headers["access-control-allow-headers"] ?? "")
            .toLowerCase()
            .split(",")
            .map((header) => header.trim());

          return (
            response.status >= 200 &&
            response.status < 300 &&
            response.headers["access-control-allow-origin"] === origin &&
            requested.every((header) => allowed.includes(header) || allowed.includes("*"))
          );
        },
      );

    expect(yield* allows(appOrigin)).toBe(true);
    expect(yield* allows("https://elsewhere.example.com")).toBe(false);
  }),
  { timeout },
);

// Public domains are served by Cloudflare's edge; alchemy emulates none.
test.skipIf(!live)(
  "serves an object on the bucket's public domain with the cache control stored with it",
  Effect.gen(function* () {
    const { publicDomain } = yield* stack;

    yield* send("/avatar");

    const response = yield* HttpClient.get(`https://${publicDomain}/avatar/ada`);

    expect(response.status).toBe(200);
    expect(response.headers["cache-control"]).toBe("public, max-age=31536000, immutable");
  }),
  { timeout },
);

/** The account that the stack is deployed to, and a token for its API. */
const account = Effect.flatten(Cloudflare.CloudflareEnvironment).pipe(
  Effect.map(({ accountId, ...credentials }) => ({
    accountId,
    token: Match.value(credentials).pipe(
      Match.when({ type: "apiToken" }, ({ apiToken }) => apiToken),
      Match.when({ type: "oauth" }, ({ accessToken }) => accessToken),
      Match.orElse(() => {
        throw new Error("The API of R2 is asked with a token here, and not with a key");
      }),
    ),
  })),
  Effect.provide(Cloudflare.CloudflareApiLive()),
);

const decodeError = Schema.decodeUnknownOption(
  Schema.fromJsonString(Schema.Struct({ success: Schema.Literal(false) })),
);

/**
 * The bucket over the API of R2, which is asked for two keys at a time, so that it has to go on. A
 * listing of it comes with the answers R2 gave, to show in a failure what it said. An error is not
 * one of them, as the client can ask again after it.
 */
const overApi = Effect.gen(function* () {
  const { bucketName } = yield* stack;
  const { accountId, token } = yield* account;
  const client = r2ClientOf(token, accountId, bucketName);

  const bucket = yield* bucketOver({
    ...client,
    list: (options) => client.list({ ...options, limit: 2 }),
  });

  const fetch = yield* FetchHttpClient.Fetch;

  const listed = (options: AssetBucket.ListOptions) =>
    Effect.gen(function* () {
      const answers: Array<string> = [];

      const page = yield* bucket.list(options).pipe(
        Effect.provideService(FetchHttpClient.Fetch, async (input, init) => {
          const response = await fetch(input, init);

          const body = await response.clone().text();

          // Cloudflare can send an error with the status 200 too, such as the one with the code 971.
          if (response.ok && Option.isNone(decodeError(body))) answers.push(body);

          return response;
        }),
        Effect.result,
      );

      return { page, answers };
    });

  const store = (keys: ReadonlyArray<string>) =>
    Effect.forEach(keys, (key) =>
      bucket.put({ key, contentType: "text/plain", body: Stream.make(new Uint8Array([1])) }),
    );

  return { bucket, listed, store };
});

// The emulated bucket has no such API. What R2 says of a page there is documented as optional, so
// the pages are read from R2 itself.
test.skipIf(!live)(
  "lists an empty prefix, a page and the last one over the API of R2, which cuts its answers",
  Effect.gen(function* () {
    const { bucket, listed, store } = yield* overApi;

    const [prefix, keys] = ["over-http/", ["over-http/a", "over-http/b", "over-http/c"]];

    const pages = [
      { options: { prefix: `${prefix}none/` }, expected: { keys: [], next: Option.none() } },
      {
        options: { prefix, limit: 2 },
        expected: { keys: keys.slice(0, 2), next: Option.some("over-http/b") },
      },
      {
        options: { prefix, limit: 2, after: "over-http/b" },
        expected: { keys: keys.slice(2), next: Option.none() },
      },
    ];

    yield* store(keys);

    for (const { options, expected } of pages) {
      const { page, answers } = yield* listed(options);

      expect(page, answers.join("\n")).toEqual(Result.succeed(expected));
    }

    const all = yield* Stream.runCollect(AssetBucket.keys(Private, { prefix, limit: 2 })).pipe(
      Effect.provideService(Private, bucket),
    );

    expect(all).toEqual(keys);
  }),
  { timeout },
);

const decodeAnswer = Schema.decodeUnknownOption(
  Schema.fromJsonString(
    Schema.Struct({
      result: Schema.Array(Schema.Struct({ key: Schema.String })),
      result_info: Schema.optional(
        Schema.Struct({
          is_truncated: Schema.optional(Schema.Boolean),
          cursor: Schema.optional(Schema.NullOr(Schema.String)),
        }),
      ),
    }),
  ),
);

// The last key here comes in an answer with as many keys as R2 was asked for, as it can in a
// listing of 1000 keys. On 2026-12-29 R2 sent no `result_info` with that answer, and the layer takes
// one without it for the last. So R2 has to say of every other one that it goes on, and where. R2
// may also end with an empty answer after the full one, and the case prints what it did.
test.skipIf(!live)(
  "lists all keys over the API of R2, which says of every answer but the last that it goes on",
  Effect.gen(function* () {
    const { listed, store } = yield* overApi;

    const prefix = "over-http-full/";
    const keys = ["a", "b", "c", "d"].map((name) => `${prefix}${name}`);

    yield* store(keys);

    const { page, answers } = yield* listed({ prefix });
    const shown = answers.join("\n");

    const read = Arr.getSomes(answers.map((answer) => decodeAnswer(answer))).map(
      ({ result, result_info: info }) => ({
        keys: result.map(({ key }) => key),
        says:
          info === undefined
            ? "no result_info"
            : `is_truncated ${info.is_truncated} and ${info.cursor ? "a" : "no"} cursor`,
      }),
    );

    yield* Effect.logInfo(
      `R2 answered with ${read.map((answer) => `${answer.keys.length} keys and ${answer.says}`).join(", then ")}`,
    );

    expect(page, shown).toEqual(Result.succeed({ keys, next: Option.none() }));
    expect(read.length, shown).toBe(answers.length);
    expect(
      read.filter((answer) => answer.keys.includes(`${prefix}d`)).map(({ keys }) => keys.length),
      shown,
    ).toEqual([2]);

    const said = read.map(({ says }) => says);

    expect(new Set(said.slice(0, -1)), shown).toEqual(new Set(["is_truncated true and a cursor"]));
    expect(["no result_info", "is_truncated false and no cursor"], shown).toContain(said.at(-1));
  }),
  { timeout },
);
