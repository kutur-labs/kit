import * as Arr from "effect/Array";

export const prefix = "over-http-boundary/";

/** One key more than R2 lists in an answer. */
export const keys = Array.from({ length: 1001 }, (_, index) => `${prefix}${1e4 + index}`);

/**
 * The keys that each request to the fixture stores. On the free plan, a request to a Worker has 10 ms
 * of CPU time, and Cloudflare ends a Worker that is often over it. What a write takes of that on
 * Cloudflare was not measured, so a part has about as many writes as the listing case of the
 * contract, which stores and deletes 14 keys in one request and passes on R2.
 *
 * https://developers.cloudflare.com/workers/platform/limits/#cpu-time
 */
export const parts = Arr.chunksOf(keys, 20);
