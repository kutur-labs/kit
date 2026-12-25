import { Data, Schema } from "effect";
import { expect, it } from "vitest";

import * as AssetBucket from "../src/AssetBucket.ts";
import { printed } from "./observe.ts";

it("names buckets by their id, apart from their service key", () => {
  class Public extends AssetBucket.Service<Public>()("public") {}

  expect(Public.id).toBe("public");
  expect(Public.key).toBe("@kutur-kit/assets/AssetBucket/public");
});

class StoreError extends Data.TaggedError("StoreError")<{
  readonly message?: string;
  readonly cause?: unknown;
  readonly response?: { readonly status: number };
  readonly status?: number;
}> {}

it("names what a store failed with by its tags, codes and status alone", () => {
  const wrapped = new StoreError({
    message: "GET https://storage.test/avatar/ada",
    cause: Object.assign(new RangeError("/data/avatar/ada"), { code: 10_001 }),
  });

  const cyclic = new TypeError("avatar/ada");

  cyclic.cause = cyclic;

  const reasons: ReadonlyArray<readonly [cause: unknown, described: object]> = [
    [wrapped, { reason: "StoreError: RangeError: 10001" }],
    [new StoreError({ response: { status: 503 } }), { reason: "StoreError", status: 503 }],
    [new StoreError({ cause: { status: 404 } }), { reason: "StoreError", status: 404 }],
    // A code that is not one, such as a path or a sentence.
    [{ name: "avatar/ada", code: "no such key: ada" }, { reason: "Unknown" }],
    [cyclic, { reason: "TypeError" }],
    [new Error("avatar/ada"), { reason: "Unknown" }],
    ["avatar/ada", { reason: "Unknown" }],
  ];

  for (const [cause, described] of reasons) {
    const error = AssetBucket.failure("public", "get")(cause);

    expect(error).toMatchObject({ operation: "get", bucket: "public", ...described });
    expect(printed(error)).not.toContain("ada");
  }
});

it("encodes store failures with the operation, bucket and reason", () => {
  const codec = Schema.toCodecJson(AssetBucket.AssetBucketError);

  const failure = (operation: AssetBucket.AssetBucketError["operation"]) =>
    AssetBucket.failure("public", operation)(new StoreError({ status: 403 }));

  const encoded = Schema.encodeSync(codec)(failure("head"));

  expect(encoded).toHaveProperty("_tag", "AssetBucketError");
  expect(encoded).toMatchObject({
    operation: "head",
    bucket: "public",
    reason: "StoreError",
    status: 403,
  });
  expect(failure("head").message).toBe("head failed in bucket public: StoreError (403)");

  for (const operation of ["put", "create", "get", "head", "delete", "sign"] as const)
    expect(Schema.decodeSync(codec)(Schema.encodeSync(codec)(failure(operation)))).toHaveProperty(
      "operation",
      operation,
    );

  expect(() =>
    Schema.decodeSync(codec)(Object.assign({}, encoded, { operation: "list" })),
  ).toThrow();
});
