import * as Audit from "@kutur-kit/strict-css/Audit";
// A library's own wrapper of the audit's host: the type of the host is in its declarations.
import { Effect } from "effect";

export const wrap = (host: Audit.Host["Service"]) => Audit.Host.of({ ...host, name: "wrapped" });

export const drawn = Effect.gen(function* () {
  yield* Audit.layout;

  return yield* Audit.Host;
});
