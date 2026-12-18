// What a host and the page say to each other: a JSON request in, a JSON response out. Text both
// ways keeps one encoding for a page in the test's own realm and one across Playwright's process
// boundary, so the Vitest tests decode what the Playwright tests do.
import type { Capture } from "./page/pixels.ts";

import * as Schema from "effect/Schema";

import { AuditErrorReason } from "./error.ts";
import { Finding } from "./finding.ts";
import { Manifest } from "./manifest.ts";
import { OptionsSchema } from "./options.ts";

/** The build's statements as a run has them: read, or left unread for a reason. */
const Read: Schema.TaggedStruct<"Read", { readonly manifest: typeof Manifest }> =
  Schema.TaggedStruct("Read", { manifest: Manifest });

const Unread = Schema.TaggedStruct("Unread", { because: Schema.String });

// Annotated, as each schema below is, so the declarations name the schemas they are made of
// instead of writing each out again.
export const StatementsRead: Schema.toTaggedUnion<"_tag", readonly [typeof Read, typeof Unread]> =
  Schema.Union([Read, Unread]).pipe(Schema.toTaggedUnion("_tag"));

export type StatementsRead = typeof StatementsRead.Type;

// The selectors of the call's own options, each of which must match: those of `Defaults` serve
// every page, and a page without what one names is no mistake.
const Own: Schema.Struct<{
  readonly exclude: Schema.NullOr<Schema.String>;
  readonly checkedByEye: Schema.$Array<Schema.String>;
}> = Schema.Struct({
  exclude: Schema.NullOr(Schema.String),
  checkedByEye: Schema.Array(Schema.String),
});

export const Request: Schema.Struct<{
  readonly options: typeof OptionsSchema;
  readonly statements: typeof StatementsRead;
  readonly own: typeof Own;
}> = Schema.Struct({
  options: OptionsSchema,
  statements: StatementsRead,
  own: Own,
});

export type Request = typeof Request.Type;

/** The page a run measured: where it was, and what the browser emulated. */
export const AuditedPage = Schema.Struct({
  /**
   * Where the page was, to reproduce the run: its URL under Playwright; under Vitest, the test
   * file, relative to the project's root, and the instance that ran it.
   */
  where: Schema.String,
  scheme: Schema.Literals(["light", "dark"]),
  reducedMotion: Schema.Boolean,
  forcedColors: Schema.Boolean,
  pointer: Schema.Literals(["fine", "coarse", "none"]),
  /** The viewport's width in CSS px. */
  width: Schema.Finite,
});

export interface AuditedPage extends Schema.Schema.Type<typeof AuditedPage> {}

const Measured: Schema.TaggedStruct<
  "Measured",
  { readonly findings: Schema.$Array<typeof Finding>; readonly page: typeof AuditedPage }
> = Schema.TaggedStruct("Measured", {
  findings: Schema.Array(Finding),
  page: AuditedPage,
});

const Refused: Schema.TaggedStruct<"Refused", { readonly reason: typeof AuditErrorReason }> =
  Schema.TaggedStruct("Refused", { reason: AuditErrorReason });

export const Response: Schema.toTaggedUnion<"_tag", readonly [typeof Measured, typeof Refused]> =
  Schema.Union([Measured, Refused]).pipe(Schema.toTaggedUnion("_tag"));

export const RequestJson: Schema.fromJsonString<typeof Request> = Schema.fromJsonString(Request);

export const ResponseJson: Schema.fromJsonString<typeof Response> = Schema.fromJsonString(Response);

/**
 * The page's program under `globalThis[Symbol.for(key)]`, one per build of the package: a page
 * may hold the programs of two builds, and each host finds its own.
 */
export const keyPrefix = "@kutur-kit/strict-css/audit@";

/** What the page's registry offers a host. */
export interface Registry {
  /**
   * One more holder of the motion recorder; the first starts it. Gives the holders there are
   * now: a host that is not the first refuses to serve the page.
   */
  readonly acquire: () => number;
  /** One holder fewer; the last stops the recorder. */
  readonly release: () => void;
  /**
   * One run: a request as JSON in, a response as JSON out. Never rejects. `host` names the host,
   * whose `capture` gives the page a screenshot of a rectangle of its viewport; `where` says
   * where the page is, where the host knows it better than the page's URL does.
   */
  readonly run: (
    request: string,
    pixels: {
      readonly host: string;
      readonly capture: Capture;
      readonly where?: string | undefined;
    },
    signal?: AbortSignal,
  ) => Promise<string>;
}
