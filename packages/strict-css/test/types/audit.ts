import type { Effect } from "effect";
// The audit's public types: a Playwright page fits the host's structural page, `run` requires a
// Host, a tag narrows a finding, and the options and variations refuse names they do not know.
// Each refused program is under a `@ts-expect-error`, beside one that compiles.
import type { Page } from "playwright";

import * as Audit from "../../src/Audit.ts";

declare const page: Page;

// playwright 1.65's Page is what the host calls, and so is the page an effect-playwright `Page`
// holds, which is the same class.
export const host = Audit.layerPlaywright(page);

// @ts-expect-error -- a page that cannot add an init script is no host
Audit.layerPlaywright({ evaluate: page.evaluate.bind(page) });

// A run needs a host, and the program names it.
export const program: Effect.Effect<
  ReadonlyArray<Audit.Finding>,
  Audit.AuditError,
  Audit.Host
> = Audit.run();

export const checked: Effect.Effect<void, Audit.AuditFailed | Audit.AuditError, Audit.Host> =
  Audit.check({ level: "AA" });

// @ts-expect-error -- `kit` is no level
export const kit = Audit.run({ level: "kit" });

// @ts-expect-error -- `Unknown` is no rule
export const unknown = Audit.run({ rules: ["Unknown"] });

// A tag narrows a finding to its class, and its reason to the reasons of that rule.
declare const findings: ReadonlyArray<Audit.Finding>;

export const targets: ReadonlyArray<Audit.Target> = findings.filter(Audit.is(["Target"]));

export const reached: ReadonlyArray<number> = findings.flatMap((found) =>
  Audit.Finding.guards.Target(found) ? [found.reached] : [],
);

export const crowders: ReadonlyArray<string> = targets.flatMap(({ reason }) =>
  Audit.TargetReason.guards.Crowded(reason) ? [reason.crowder] : [],
);

export const edges: ReadonlyArray<Audit.Edge> = findings.filter(Audit.is(["Edge"]));

// @ts-expect-error -- an edge has no `reached`
export type Unreached = Audit.Edge["reached"];

// The error's reason narrows by its tag.
declare const error: Audit.AuditError;

export const root: string | undefined = Audit.AuditErrorReason.guards.RootNotFound(error.reason)
  ? error.reason.root
  : undefined;

// Variations: a name of the seven, and a list a config may extend with its own.
export const dark: Audit.Variation<"dark"> = Audit.variation("dark");

// @ts-expect-error -- `sepia` is no variation
Audit.variation("sepia");

export const extended: ReadonlyArray<Audit.Variation> = [
  ...Audit.variations,
  {
    name: "wide",
    context: { ...Audit.variation("light").context, viewport: { width: 1920, height: 1080 } },
  },
];
