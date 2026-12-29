import * as Cloudflare from "@alchemy.run/cloudflare";
import * as Test from "@alchemy.run/test/Vitest";
import * as Alchemy from "alchemy";
import { RuntimeContext } from "alchemy";
import {
  Data,
  Effect,
  Equal,
  Match,
  Option,
  Order,
  Result,
  Schedule,
  Schema,
  Stream,
} from "effect";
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
import { refusalOfBody } from "../src/internal/r2-listing.ts";
import { AssetBucketContract, AssetSigningContract } from "../src/testing/index.ts";
import * as Boundary from "./alchemy/boundary.ts";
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

/** An answer of the API of R2, with what `refusalOfBody` makes of it. */
interface ApiAnswer {
  readonly text: string;
  readonly refusal: ReturnType<typeof refusalOfBody>;
}

/**
 * What an effect ends with, and what the API of R2 answered it, with what `refusalOfBody` makes of
 * each answer. An error is not one of the answers, as the client can ask again after it.
 *
 * The answers to a request with `start_after` are apart from those of the scan, which are to one
 * without it. The layer sends such a request only to confirm that the scan has ended.
 */
const withAnswers = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
  Effect.gen(function* () {
    const fetch = yield* FetchHttpClient.Fetch;

    const scan: Array<ApiAnswer> = [];
    const afterKey: Array<ApiAnswer> = [];

    const result = yield* Effect.provideService(
      effect,
      FetchHttpClient.Fetch,
      async (input, init) => {
        const response = await fetch(input, init);

        if (response.ok) {
          const body = new Uint8Array(await response.clone().arrayBuffer());
          const text = new TextDecoder().decode(body);

          // Cloudflare can send an error with the status 200 too, such as the one with the code 971.
          if (Option.isNone(decodeError(text))) {
            const { searchParams } = new URL(input instanceof Request ? input.url : input);
            const answers = searchParams.has("start_after") ? afterKey : scan;

            answers.push({ text, refusal: refusalOfBody(body) });
          }
        }

        return response;
      },
    );

    return { result, scan, afterKey };
  });

/** The client of alchemy for the API of R2, over the bucket of the stack. */
const apiClient = Effect.gen(function* () {
  const { bucketName } = yield* stack;
  const { accountId, token } = yield* account;

  return r2ClientOf(token, accountId, bucketName);
});

/**
 * The bucket over the API of R2, which is asked for two keys at a time, so that it has to go on. A
 * listing of it comes with the answers R2 gave, to show in a failure what it said.
 */
const overApi = Effect.gen(function* () {
  const client = yield* apiClient;

  const bucket = yield* bucketOver({
    ...client,
    list: (options) => client.list({ ...options, limit: 2 }),
  });

  const listed = (options: AssetBucket.ListOptions) =>
    Effect.map(withAnswers(Effect.result(bucket.list(options))), ({ result, scan, afterKey }) => ({
      page: result,
      scan,
      afterKey,
      shown: [...scan, ...afterKey].map(({ text }) => text).join("\n"),
    }));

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
      const { page, shown } = yield* listed(options);

      expect(page, shown).toEqual(Result.succeed(expected));
    }

    const all = yield* Stream.runCollect(AssetBucket.keys(Private, { prefix, limit: 2 })).pipe(
      Effect.provideService(Private, bucket),
    );

    expect(all).toEqual(keys);
  }),
  { timeout },
);

/** An answer of the API of R2 to a listing, with each field of its info as optional as documented. */
const Answer = Schema.fromJsonString(
  Schema.Struct({
    result: Schema.Array(Schema.Struct({ key: Schema.String })),
    result_info: Schema.optional(
      Schema.NullOr(
        Schema.Struct({
          is_truncated: Schema.optional(Schema.NullOr(Schema.Boolean)),
          cursor: Schema.optional(Schema.NullOr(Schema.String)),
          per_page: Schema.optional(Schema.NullOr(Schema.Finite)),
        }),
      ),
    ),
  }),
);

type Answer = typeof Answer.Type;

const decodeAnswer = Schema.decodeUnknownEffect(Answer);

const decodeAnswers = (answers: ReadonlyArray<ApiAnswer>) =>
  Effect.forEach(answers, ({ text }) => decodeAnswer(text));

const cursorOf = (answer: Answer) =>
  Option.fromNullishOr(answer.result_info?.cursor).pipe(Option.filter((cursor) => cursor !== ""));

/** What R2 says of the listing after an answer. One that goes on needs a cursor and the flag. */
const saysOf = (answer: Answer) => {
  const truncated = answer.result_info?.is_truncated === true;
  const cursor = Option.isSome(cursorOf(answer));

  if (truncated && cursor) return "goes on";

  return truncated || cursor ? "goes on, without the flag or the cursor" : "nothing more";
};

/** What R2 has to say of each answer: that it goes on, but for the last. */
const expectedOf = (answers: ReadonlyArray<Answer>) =>
  answers.map((_, index) => (index < answers.length - 1 ? "goes on" : "nothing more"));

/** What an answer has, without a key or a cursor. */
const summaryOf = (answer: Answer) => {
  const { result, result_info: info } = answer;
  const size = `${result.length} keys`;

  if (info === undefined || info === null)
    return `${size} and ${info === null ? "null as" : "no"} result_info`;

  const cursor = Option.isSome(cursorOf(answer)) ? "a cursor" : "no cursor";

  return `${size}, is_truncated ${info.is_truncated}, ${cursor} and per_page ${info.per_page}`;
};

const summariesOf = (answers: ReadonlyArray<Answer>) => answers.map(summaryOf).join(", then ");

/** An answer with what `refusalOfBody` makes of it. */
interface JudgedAnswer extends Answer {
  readonly refusal: ReturnType<typeof refusalOfBody>;
}

/**
 * What an answer has, and whether `refusalOfBody` takes it. That goes by this answer alone. The layer
 * asks R2 again for one refused with `UnconfirmedEnd`, and refuses a listing in which a cursor comes
 * back.
 */
const judgementOf = (answer: JudgedAnswer) => {
  const { refusal } = answer;
  const verdict = refusal === undefined ? "takes" : `refuses with ${refusal._tag}`;

  return `${summaryOf(answer)}, which refusalOfBody ${verdict}`;
};

// The last key here comes in an answer with as many keys as R2 was asked for. On 2026-12-29 R2 sent
// no `result_info` with that answer, and the layer reads one that says nothing as the last if it has
// fewer keys than it can have, as two are. So R2 has to say of every other one that it goes on, and
// where. R2 may also end with an empty answer after the full one, and the case prints what it did.
//
// If R2 says no more than a `per_page` of two with the last one, that answer is full and silent, and
// the layer has to ask for the keys after it. That one more answer has to end the listing.
test.skipIf(!live)(
  "lists all keys over the API of R2, which says of every answer but the last that it goes on",
  Effect.gen(function* () {
    const { listed, store } = yield* overApi;

    const prefix = "over-http-full/";
    const keys = ["a", "b", "c", "d"].map((name) => `${prefix}${name}`);

    yield* store(keys);

    const { page, scan, afterKey, shown } = yield* listed({ prefix });

    expect(page, shown).toEqual(Result.succeed({ keys, next: Option.none() }));

    const read = yield* decodeAnswers(scan);
    const confirming = yield* decodeAnswers(afterKey);

    yield* Effect.logInfo(
      `R2 answered with ${summariesOf(read)}, and to start_after with ${summariesOf(confirming) || "nothing, as it was not asked"}`,
    );

    const withLast = read.filter(({ result }) => result.some(({ key }) => key === `${prefix}d`));

    expect(
      withLast.map(({ result }) => result.length),
      shown,
    ).toEqual([2]);
    expect(read.map(saysOf), shown).toEqual(expectedOf(read));

    const unconfirmed = scan.filter(({ refusal }) => refusal?._tag === "UnconfirmedEnd");

    expect(confirming.map(saysOf), shown).toEqual(unconfirmed.map(() => "nothing more"));
  }),
  { timeout },
);

// On 2026-12-29, R2 answered for 1001 keys with 1000 and said that it goes on, and for exactly 1000
// keys with all of them and no `result_info`. The layer asks once more after such an answer. R2 is
// first asked without the layer, which would hide what it says. The case prints what each answer
// says, and whether `refusalOfBody` takes it, before it asserts anything. R2 can answer with fewer
// keys than it was asked for. The case then fails, as it has not seen what it is for.
//
// Whatever R2 says there, the layer relies on it to say of each answer but the last that the listing
// goes on, in an answer that the layer takes, and on its cursors to lead to every key once and never
// to come back.
//
// The one more request of the layer has `start_after`. It tells whether a full answer was the last
// only if R2 has there all keys that the answer lacks. The layer also takes others there that the
// answer has, each of them once, but not the last one. The case asserts that R2 has just those that
// the answer lacks, for one key and for none. That is a condition and no proof: these keys are in
// ASCII, in NFC and of one length, so the orders by the bytes, by NFC and of the rule in
// `r2-listing.ts` are the same. It says nothing of other spellings, of a key that others begin with,
// or of another bucket.
//
// The layer then lists the 1000 keys itself, and has to make that request. If R2 begins to say of a
// full answer that it is the last, the layer needs no other, and the case fails to tell of it.
//
// Cloudflare limits the API of R2 to 1200 requests in five minutes for all of an account. So the
// Worker stores the keys through its binding, and only a few requests go to the API.
// https://developers.cloudflare.com/r2/platform/limits/
test.skipIf(!live)(
  "goes on after 1000 of 1001 keys over the API of R2, and ends after exactly 1000",
  Effect.gen(function* () {
    const client = yield* apiClient;
    const { prefix, keys, parts } = Boundary;

    const ask = (options: Cloudflare.R2.ListOptions) =>
      Effect.gen(function* () {
        const listing = client.list({ ...options, prefix, limit: 1000 });

        const { scan, afterKey } = yield* withAnswers(
          Effect.provide(listing, RuntimeContext.phantom),
        );

        const last = [...scan, ...afterKey].at(-1);

        const answer = yield* decodeAnswer(last?.text);

        return { ...answer, refusal: last?.refusal };
      });

    // A listing that never ends must not use up the requests of the account. The last of ten answers
    // then still says that it goes on.
    const answersOfAll = Stream.paginate({}, (options: Cloudflare.R2.ListOptions) =>
      Effect.map(ask(options), (answer) => [
        [answer],
        Option.map(cursorOf(answer), (cursor) => ({ cursor })),
      ]),
    ).pipe(Stream.take(10), Stream.runCollect);

    const keysOf = (answers: ReadonlyArray<Answer>) =>
      answers.flatMap(({ result }) => result.map(({ key }) => key));

    /** Lists the keys, and asks once more for those after the first answer. Prints what R2 said. */
    const measure = (stored: ReadonlyArray<string>) =>
      Effect.gen(function* () {
        const answers = yield* answersOfAll;
        const said = `R2 answered for ${stored.length} keys with ${answers.map(judgementOf).join(", then ")}`;

        yield* Effect.logInfo(said);

        const first = keysOf(answers.slice(0, 1));
        const lacking = Arr.difference(stored, first);

        const past = yield* Effect.forEach(first.slice(-1), (startAfter) => ask({ startAfter }));

        const found = Equal.equals(Arr.sort(keysOf(past), Order.String), lacking)
          ? "just the keys that the answer lacks"
          : "other than the keys that the answer lacks";

        // After fewer keys, R2 can answer with some of the others and go on.
        const judged =
          first.length === 1000 ? found : "not judged, as the first answer does not have 1000 keys";

        const saidPast =
          first.length === 0
            ? `Skipped start_after for ${stored.length} keys, as the first answer had no keys`
            : `With start_after as the last key of the first answer for ${stored.length} keys, R2 answered with ${summariesOf(past)}, ${judged}`;

        yield* Effect.logInfo(saidPast);

        return { stored, answers, first, lacking, past, shown: `${said}\n${saidPast}` };
      });

    const responses = yield* Effect.forEach(parts, (_, index) => send(`/boundary/${index}`), {
      concurrency: 4,
    });

    responses.forEach(ok);

    const above = yield* measure(keys);

    yield* Effect.provide(client.delete(keys.slice(-1)), RuntimeContext.phantom);

    const exact = yield* measure(keys.slice(0, -1));

    const layered = yield* Effect.flatMap(bucketOver(client), (bucket) =>
      withAnswers(Effect.result(bucket.list({ prefix }))),
    );

    const gave = yield* decodeAnswers(layered.scan);
    const confirmed = yield* decodeAnswers(layered.afterKey);
    const saidToLayer = `R2 answered the layer for 1000 keys with ${summariesOf(gave)}, and to start_after with ${summariesOf(confirmed) || "nothing, as it was not asked"}`;

    yield* Effect.logInfo(saidToLayer);

    for (const { stored, answers, first, lacking, past, shown } of [above, exact]) {
      const cursors = Arr.getSomes(answers.map(cursorOf));

      expect(
        first.length,
        `What R2 says after 1000 keys was not observed, as its first answer has another number.\n${shown}`,
      ).toBe(1000);
      expect(answers.map(saysOf), shown).toEqual(expectedOf(answers));
      expect(
        new Set(cursors).size,
        `A cursor came back, and the layer refuses such a listing.\n${shown}`,
      ).toBe(cursors.length);
      expect(Arr.sort(keysOf(answers), Order.String), shown).toEqual(stored);
      expect(keysOf(past), shown).toEqual(lacking);
    }

    expect(
      above.answers.slice(0, 1).map(({ refusal }) => refusal),
      above.shown,
    ).toEqual([undefined]);
    expect(exact.past.map(saysOf), exact.shown).toEqual(["nothing more"]);

    expect(layered.result, saidToLayer).toEqual(
      Result.succeed({ keys: exact.stored, next: Option.none() }),
    );
    expect(
      [layered.scan, layered.afterKey].map((answers) =>
        answers.map(({ refusal }) => refusal?._tag),
      ),
      `The layer did not list with a full answer that says nothing and one more.\n${saidToLayer}`,
    ).toEqual([["UnconfirmedEnd"], [undefined]]);
  }),
  // The Worker takes about half a minute to store the keys if each write takes half a second. That is
  // assumed, and was not measured on R2.
  { timeout: 180_000 },
);
