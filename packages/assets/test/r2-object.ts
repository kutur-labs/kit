import type * as R2 from "@alchemy.run/cloudflare/R2";

import { DateTime, Effect, Stream } from "effect";

const unused = () => Effect.die("unused");

const encode = (text: string) => new TextEncoder().encode(text);

/** An object as a Worker's binding answers with it. */
export const objectOf = (
  body: string,
  size: number,
  range?: R2.R2Object["range"],
  key = "a",
): R2.ObjectBody => ({
  key,
  version: "",
  size,
  etag: "",
  httpEtag: "",
  checksums: { toJSON: () => ({}) },
  uploaded: DateTime.toDateUtc(DateTime.makeUnsafe(0)),
  storageClass: "Standard",
  ...(range !== undefined && { range }),
  httpMetadata: { contentType: "video/mp4" },
  writeHttpMetadata: unused,
  body: Stream.make(encode(body)),
  bodyUsed: false,
  arrayBuffer: unused,
  bytes: unused,
  text: unused,
  json: unused,
  blob: unused,
});
