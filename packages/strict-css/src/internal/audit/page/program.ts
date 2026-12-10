// One run in the page: the rules in order, by phase. The page settles first; Motion reads what
// the recorder logged before the still phase adopts its sheet; the rules that measure the page
// at rest run in one task; Focus's second pass then lets the app hear focus and render.

import type { Finding, RuleName } from "../finding.ts";
import type { Options } from "../options.ts";
import type { Page } from "./dom.ts";
import type { Recorder } from "./recorder.ts";

import * as Effect from "effect/Effect";

import { AuditError, AuditErrorReason } from "../error.ts";
import { describe, Dom, measure, scope } from "./dom.ts";
import { clipped } from "./rules/clipped.ts";
import { edge } from "./rules/edge.ts";
import * as Focus from "./rules/focus.ts";
import { inline } from "./rules/inline.ts";
import { motion } from "./rules/motion.ts";
import { reflow } from "./rules/reflow.ts";
import { state } from "./rules/state.ts";
import { target } from "./rules/target.ts";
import { settle } from "./settle.ts";
import * as Still from "./still.ts";

const none: ReadonlyArray<Finding> = [];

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

export const program = Effect.fn("Audit.page")(function* (
  options: Options,
  recorder: Recorder | undefined,
) {
  const scoped = yield* scope(options);

  yield* settle(scoped);

  // What moved in scope since the last run of it. What moved outside it stays for a run of its
  // own.
  const log = recorder?.log ?? [];
  const moved = log.filter(({ path }) => scoped.isScoped(path));
  log.splice(0, log.length, ...log.filter((entry) => !moved.includes(entry)));

  const page = yield* measure(scoped);
  const isRun = (rule: RuleName) => options.rules === undefined || options.rules.includes(rule);
  const checksMotion = page.isStrict && matchMedia("(prefers-reduced-motion: reduce)").matches;

  yield* checksMotion && isRun("Motion") ? unrecorded(page, recorder) : Effect.void;

  const run = <A extends ReadonlyArray<Finding>, R>(
    rule: RuleName,
    effect: Effect.Effect<A, AuditError, R>,
  ): Effect.Effect<ReadonlyArray<Finding>, AuditError, R> =>
    isRun(rule) ? effect : Effect.succeed(none);

  return yield* Effect.gen(function* () {
    const restoreFocus = Still.focusRestorer();
    const moving = checksMotion ? yield* run("Motion", motion(moved)) : none;

    const { focus, measured } = yield* Still.measure(
      Effect.gen(function* () {
        const first = isRun("Focus") ? yield* Focus.still() : { found: none, waiting: [] };

        return {
          focus: first,
          measured: [
            ...(yield* run("Target", target())),
            ...(yield* run("Edge", edge())),
            ...(yield* run("Reflow", reflow())),
            ...(yield* run("Clipped", clipped())),
            ...(yield* run("State", state())),
            ...(yield* run("Inline", inline())),
          ],
        };
      }),
    );

    const throughApp = yield* Focus.throughApp(focus.waiting);

    if (focus.waiting.length > 0) restoreFocus();

    return [...moving, ...focus.found, ...measured, ...throughApp];
  }).pipe(Effect.provideService(Dom, page));
});
