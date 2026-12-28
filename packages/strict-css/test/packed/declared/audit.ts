// A library's own wrapper of the audit's host: the type of the host is in its declarations.
import * as Audit from "@kutur-kit/strict-css/Audit";
import { Effect } from "effect";

export const wrap = (host: Audit.Host["Service"]) => Audit.Host.of({ ...host, name: "wrapped" });

export const drawn = Effect.gen(function* () {
  yield* Audit.layout;

  return yield* Audit.Host;
});

// A library's own names for the checks of a group, which it does not call: its declarations spell
// out their signatures.
export const checks = { group: Audit.checkGroup, details: Audit.auditGroup };

export const group = Audit.checkGroup;

export const details = Audit.auditGroup;
