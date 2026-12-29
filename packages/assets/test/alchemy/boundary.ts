import * as Arr from "effect/Array";

export const prefix = "over-http-boundary/";

/** One key more than R2 lists in an answer. */
export const keys = Array.from({ length: 1001 }, (_, index) => `${prefix}${1e4 + index}`);

/**
 * The keys that each request to the fixture stores. On the free plan, one request to a Worker can
 * make 1000 calls of R2 at most, and has 10 ms of CPU time.
 *
 * https://developers.cloudflare.com/workers/platform/limits/
 */
export const parts = Arr.chunksOf(keys, 100);
