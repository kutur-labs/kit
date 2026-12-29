// One run in the page: the rules in order, by phase. The page settles first; Motion reads what
// the recorder logged before the still phase adopts its sheet; the rules that measure the page
// at rest run in one task; Focus's second pass then lets the app hear focus and render; last,
// what the rules left for pixels is read in screenshots.

import type { RuleName } from "../finding.ts";
import type { Manifest } from "../manifest.ts";
import type { Measurement, Request } from "../protocol.ts";
import type { LocatedObservation, Page } from "./dom.ts";
import type { Drawings } from "./drawings.ts";
import type { Recorder } from "./recorder.ts";

import * as Effect from "effect/Effect";
import * as Predicate from "effect/Predicate";

import { AuditError, AuditErrorReason } from "../error.ts";
import { coverageOf, statementCoverageOf, StatementsRead } from "../protocol.ts";
import { ancestry, audited, boxOf, describe, Dom, measure, rendered, scope } from "./dom.ts";
import { drawingsOf } from "./drawings.ts";
import * as Pixels from "./pixels.ts";
import { clipped } from "./rules/clipped.ts";
import { edge } from "./rules/edge.ts";
import { flashes } from "./rules/flashes.ts";
import * as Focus from "./rules/focus.ts";
import { inline } from "./rules/inline.ts";
import { motion } from "./rules/motion.ts";
import { nesting } from "./rules/nesting.ts";
import { reflow } from "./rules/reflow.ts";
import { state } from "./rules/state.ts";
import { statement } from "./rules/statement.ts";
import { target } from "./rules/target.ts";
import { unreachable } from "./rules/unreachable.ts";
import { settle } from "./settle.ts";
import * as Still from "./still.ts";

type Found = LocatedObservation | Pixels.Ask;

const none: ReadonlyArray<Found> = [];

const noElements: ReadonlyArray<Element> = [];

// Under reduced motion at the strict level, why what moved cannot be known, if it cannot.
const unrecorded = (
  page: Page,
  recorder: Recorder | undefined,
): Effect.Effect<void, AuditError> => {
  const older = recorder === undefined ? undefined : page.elements.find(recorder.isOlder);

  const reason =
    recorder === undefined
      ? AuditErrorReason.cases.MotionUnrecorded.make({ by: "notRunning", at: null })
      : !recorder.isListening()
        ? AuditErrorReason.cases.MotionUnrecorded.make({ by: "documentReplaced", at: null })
        : older === undefined
          ? undefined
          : AuditErrorReason.cases.MotionUnrecorded.make({
              by: "startedLate",
              at: describe(older),
            });

  return reason === undefined ? Effect.void : Effect.fail(new AuditError({ reason }));
};

// The build's stylesheet, as a page links it: a page that links one of another build than the
// manifest's was served by another build.
const builtSheet = /\/strict-[\da-f]{8}\.css$/;

const stale = (manifest: Manifest): Effect.Effect<void, AuditError> => {
  const { stylesheet } = manifest;

  if (stylesheet === null) return Effect.void;

  const linked = [...document.querySelectorAll<HTMLLinkElement>("link[rel=stylesheet]")].flatMap(
    (link) => {
      const { pathname } = new URL(link.href, location.href);

      return builtSheet.test(pathname) ? [pathname] : [];
    },
  );

  return linked.length === 0 || linked.includes(new URL(stylesheet, location.href).pathname)
    ? Effect.void
    : Effect.fail(
        new AuditError({
          reason: AuditErrorReason.cases.StatementsStale.make({
            manifest: stylesheet,
            page: linked,
          }),
        }),
      );
};

// Whether an element's drawing waives its focus indicator: every drawing it may be states
// `Focus.waived`, and the build's report lists the reason.
const waivedBy =
  (drawings: Drawings | undefined) =>
  (element: Element): boolean => {
    const candidates = drawings?.of(element) ?? [];

    return (
      candidates.length > 0 && candidates.every((candidate) => candidate.holds.focus === "waived")
    );
  };

export const program: (
  request: Request,
  recorder: Recorder | undefined,
  where?: string,
) => Effect.Effect<Measurement, AuditError, Pixels.Pixels> = Effect.fn("Audit.page")(function* (
  { options, statements, own, captureBoxes = true }: Request,
  recorder: Recorder | undefined,
  where?: string,
) {
  const scoped = yield* scope(options, own);

  const manifest = StatementsRead.match(statements, {
    Read: (read) => read.manifest,
    Unread: () => undefined,
  });

  yield* manifest === undefined ? Effect.void : stale(manifest);

  yield* settle(scoped);
  yield* rendered(scoped);

  // What moved in scope since the last run of it. What moved outside it stays for a run of its
  // own.
  const log = recorder?.log ?? [];
  const moved = log.filter(({ path }) => scoped.isScoped(path));
  log.splice(0, log.length, ...log.filter((entry) => !moved.includes(entry)));

  const page = yield* measure(scoped);
  const context = audited(where);
  const coverage = coverageOf(options, context, statementCoverageOf(statements));

  const isRun = (rule: RuleName) =>
    coverage.some((entry) => entry.rule === rule && Predicate.isTagged(entry, "Checked"));

  yield* isRun("Motion") ? unrecorded(page, recorder) : Effect.void;

  const run = <A extends ReadonlyArray<Found>, R>(
    rule: RuleName,
    effect: Effect.Effect<A, AuditError, R>,
  ): Effect.Effect<ReadonlyArray<Found>, AuditError, R> =>
    isRun(rule) ? effect : Effect.succeed(none);

  return yield* Effect.gen(function* () {
    const restoreFocus = Still.focusRestorer();
    const moving = yield* run("Motion", motion(moved));
    const flashing = yield* run("Flashes", flashes());

    // Shown elements in scope, disabled ones too: a statement may hold of a disabled control.
    const shown = page.regions
      .flatMap((region) => [region, ...region.querySelectorAll("*")])
      .filter((element) => !page.isExcluded(element) && element.checkVisibility());

    const unreached = yield* run("Focus", unreachable());
    const held = isRun("Focus") ? yield* Focus.trapped() : new Set<Element>();

    const { focus, measured, drawings } = yield* Still.measure(
      Effect.gen(function* () {
        const drawn =
          manifest === undefined
            ? undefined
            : // The boxes around the scope too: what the scope's text lies on may be one.
              drawingsOf(
                manifest,
                [...new Set([...page.regions.flatMap(ancestry), ...shown])],
                (sheet) => {
                  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
                },
              );

        const first = isRun("Focus")
          ? yield* Focus.still(waivedBy(drawn), held)
          : { found: none, waiting: [], covered: noElements };

        return {
          drawings: drawn,
          focus: first,
          measured: [
            ...(yield* run("Target", target(first.covered))),
            ...(yield* run("Edge", edge())),
            ...(yield* run("Reflow", reflow())),
            ...(yield* run("Clipped", clipped())),
            ...(yield* run("State", state())),
            ...(yield* run("Inline", inline())),
            ...(drawn === undefined ? none : yield* run("Statement", statement(drawn, shown))),
            ...(drawn === undefined ? none : yield* run("Nesting", nesting(drawn, shown))),
          ],
        };
      }),
    );

    const throughApp = yield* Focus.throughApp(focus.waiting, waivedBy(drawings));

    if (focus.waiting.length > 0) restoreFocus();

    const found = [
      ...moving,
      ...flashing,
      ...unreached,
      ...focus.found,
      ...measured,
      ...throughApp,
    ];

    const asks = found.filter(Pixels.isAsk);
    const read = yield* Pixels.answer(asks);

    // Each question's findings where it was asked, so findings keep the rules' order. Of an
    // element Focus found covered, pixels see what covers it: Covered says so once, and no
    // Unmeasured finding asks for a check by eye beside it.
    const isCovered = (ask: Pixels.Ask) => focus.covered.includes(ask.element);

    const located = found.flatMap((each) =>
      Pixels.isAsk(each)
        ? (read[asks.indexOf(each)] ?? []).filter(
            ({ finding }) => !(isCovered(each) && Predicate.isTagged(finding, "Unmeasured")),
          )
        : [each],
    );

    return {
      viewport: { width: window.innerWidth, height: window.innerHeight },
      boxes: located.map(({ element, finding }) => {
        if (!captureBoxes) return null;

        if (Predicate.isTagged(finding, "Flashes")) return finding.reason.field;

        return element === null ? null : boxOf(element);
      }),
      observations: located.map(({ subject, finding }) => ({ subject, finding })),
      coverage,
      page: context,
    };
  }).pipe(Effect.provideService(Dom, page));
});
