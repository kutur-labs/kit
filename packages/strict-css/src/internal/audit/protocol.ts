// What a host and the page say to each other: a JSON request in, a JSON response out. Text both
// ways keeps one encoding for a page in the test's own realm and one across Playwright's process
// boundary, so the Vitest tests decode what the Playwright tests do.
import * as Schema from "effect/Schema";

import { AuditErrorReason } from "./error.ts";
import { Finding } from "./finding.ts";
import { OptionsSchema } from "./options.ts";

export const Request = Schema.Struct({ options: OptionsSchema });

export const Response = Schema.Union([
  Schema.TaggedStruct("Measured", { findings: Schema.Array(Finding) }),
  Schema.TaggedStruct("Refused", { reason: AuditErrorReason }),
]).pipe(Schema.toTaggedUnion("_tag"));

export const RequestJson = Schema.fromJsonString(Request);

export const ResponseJson = Schema.fromJsonString(Response);

/**
 * The page's program under `globalThis[Symbol.for(key)]`, one per build of the package: a page
 * may hold the programs of two builds, and each host finds its own.
 */
export const keyPrefix = "@kutur-kit/strict-css/audit@";

/** What the page's registry offers a host. */
export interface Registry {
  /** One more holder of the motion recorder; the first starts it. */
  readonly acquire: () => void;
  /** One holder fewer; the last stops the recorder. */
  readonly release: () => void;
  /** One run: a request as JSON in, a response as JSON out. Never rejects. */
  readonly run: (request: string, signal?: AbortSignal) => Promise<string>;
}
