// WCAG 2.3.3, at the strict level under reduced motion: what moved since the last run of this
// scope, as the recorder logged it, and transitions declared on `::details-content`.

import type { Moved } from "../recorder.ts";

import * as Effect from "effect/Effect";

import { Motion, MotionReason } from "../../finding.ts";
import { describe, Dom, style } from "../dom.ts";

// Fades and color changes move nothing.
const isMovement = (property: string) =>
  ![
    "opacity",
    "visibility",
    "display",
    "overlay",
    "content-visibility",
    "interactivity",
    "fill",
    "stroke",
  ].includes(property) && !/(^|-)color$/.test(property);

const millisecondsOf = (time: string) =>
  time.endsWith("ms") ? Number.parseFloat(time) : Number.parseFloat(time) * 1000;

const advice =
  "under prefers-reduced-motion: reduce, which can make people sick (WCAG 2.3.3). Hold the value or use 0s under that query; opacity fades may stay.";

// A transition of `::details-content` starts no transitionrun in Chromium and is in no
// getAnimations(), so the recorder never logs it: its declared transition is read instead, a
// movement of more than a frame that opening the element would start.
const detailsMotion = (isInScope: (element: Element) => boolean) =>
  CSS.supports("selector(::details-content)")
    ? [...document.querySelectorAll("details")].filter(isInScope).flatMap((details) => {
        const { transitionProperty, transitionDuration } = style(details, "::details-content");
        const durations = transitionDuration.split(",").map((time) => millisecondsOf(time.trim()));

        return transitionProperty.split(",").flatMap((name, index) => {
          const property = name.trim();
          const duration = durations[index % durations.length] ?? 0;

          return duration > 16 && isMovement(property) ? [{ details, property, duration }] : [];
        });
      })
    : [];

export const motion = Effect.fn("Audit.rule.Motion")(function* (moved: ReadonlyArray<Moved>) {
  const page = yield* Dom;
  const reported = new Set<string>();
  const found: Array<Motion> = [];
  const wcag = ["2.3.3"];

  for (const { details, property, duration } of detailsMotion(page.isInScope)) {
    const at = describe(details);
    const pseudo = "::details-content";

    if (reported.has(`${at}${pseudo} ${property}`)) continue;
    reported.add(`${at}${pseudo} ${property}`);
    found.push(
      new Motion({
        at,
        pseudo,
        wcag,
        property,
        from: null,
        to: null,
        duration,
        reason: MotionReason.cases.DetailsContent.make({}),
        message: `${at}${pseudo} moves (${property}, ${duration}ms) when it opens ${advice}`,
      }),
    );
  }

  for (const { path, pseudo, property, from, to, duration } of moved) {
    const [target] = path;

    if (!(target instanceof Element) || !isMovement(property)) continue;
    const at = describe(target);

    if (reported.has(`${at}${pseudo} ${property}`)) continue;
    reported.add(`${at}${pseudo} ${property}`);
    // A transition's keyframes may read the same at both ends; see the recorder.
    const values = from === to ? "" : ` ${from} → ${to}`;

    found.push(
      new Motion({
        at,
        pseudo: pseudo === "" ? null : pseudo,
        wcag,
        property,
        from,
        to,
        duration,
        reason: MotionReason.cases.Recorded.make({}),
        message: `${at}${pseudo} moved (${property}${values}, ${duration}ms) ${advice}`,
      }),
    );
  }

  return found;
});
