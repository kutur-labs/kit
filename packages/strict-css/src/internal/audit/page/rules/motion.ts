// WCAG 2.3.3, at the strict level under reduced motion: what moved since the last run of this
// scope, as the recorder logged it, transitions declared on `::details-content`, and the Web
// Animations a script started that still run.

import type { Subject } from "../../protocol.ts";
import type { LocatedObservation } from "../dom.ts";
import type { Moved } from "../recorder.ts";

import * as Effect from "effect/Effect";

import { Motion, MotionReason } from "../../finding.ts";
import { subjectOf, describe, Dom, style } from "../dom.ts";
import { changes, frame } from "../recorder.ts";

// Fades and color changes move nothing.
const isMoving = (property: string) =>
  ![
    "opacity",
    "visibility",
    "display",
    "display-visibility",
    "overlay",
    "content-visibility",
    "interactivity",
    "fill",
    "stroke",
  ].includes(property) && !/(^|-)color$/.test(property);

// The lengths of a shadow list or filter, colors left out: `rgb(0, 0, 255) 0px 0px 4px 2px`
// gives its offsets, blur and spread.
const lengthsOf = (value: string): ReadonlyArray<ReadonlyArray<number>> =>
  value === "none"
    ? []
    : value
        .replaceAll(/[a-z-]*\([^()]*(?:\([^()]*\)[^()]*)*\)/gi, (call) =>
          /^drop-shadow\(/i.test(call) ? call.slice("drop-shadow(".length, -1) : "",
        )
        .split(/,(?![^(]*\))/)
        .map((layer) =>
          [...layer.matchAll(/(-?[\d.]+(?:e-?\d+)?)px/g)].map(([, length = "0"]) =>
            Number.parseFloat(length),
          ),
        );

// Of a shadow, the offsets and the spread move it and the blur does not: WCAG 2.3.3's motion
// animation leaves out changes of color and blurring. A layer one end lacks counts as zeros.
const shadowMoves = (from: string, to: string) => {
  const [first, second] = [lengthsOf(from), lengthsOf(to)];

  return Array.from({ length: Math.max(first.length, second.length) }, (_, layer) => layer).some(
    (layer) =>
      [0, 1, 3].some((index) => (first[layer]?.[index] ?? 0) !== (second[layer]?.[index] ?? 0)),
  );
};

// What changing `property` from `from` to `to` moves. A filter moves only where a drop shadow's
// offsets change: blur, brightness and the color functions change color or blurring alone. A
// transition whose ends read alike, as Chromium writes some, counts as movement.
const isMovement = (property: string, from: string | null, to: string | null) => {
  if (!isMoving(property)) return false;

  if (from === null || to === null || from === to) return true;

  if (property === "box-shadow" || property === "text-shadow") return shadowMoves(from, to);

  if (property === "filter" || property === "backdrop-filter") {
    const drops = (value: string) =>
      [...value.matchAll(/drop-shadow\([^()]*(?:\([^()]*\)[^()]*)*\)/gi)]
        .map(([call]) => call)
        .join(",");

    return shadowMoves(drops(from), drops(to));
  }

  return true;
};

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

          return duration > 16 && isMovement(property, null, null)
            ? [{ details, property, duration }]
            : [];
        });
      })
    : [];

// The Web Animations a script started, `element.animate()`, running in scope and longer than a
// frame: no event tells the recorder of them. CSS animations and transitions are the recorder's.
const scripted = (page: {
  readonly regions: ReadonlyArray<Element>;
  readonly isInScope: (element: Element) => boolean;
}) =>
  page.regions
    .flatMap((region) => region.getAnimations({ subtree: true }))
    .flatMap((animation) => {
      const { effect } = animation;

      if (
        animation instanceof CSSAnimation ||
        animation instanceof CSSTransition ||
        animation.playState !== "running" ||
        !(effect instanceof KeyframeEffect) ||
        effect.target === null ||
        !page.isInScope(effect.target) ||
        Number(effect.getComputedTiming().duration) <= frame
      ) {
        return [];
      }

      const { target, pseudoElement } = effect;
      const duration = Number(effect.getComputedTiming().duration);

      return changes(effect, false).map((change) => ({
        target,
        pseudo: pseudoElement ?? "",
        duration,
        ...change,
      }));
    });

// Whether a movement was reported before, given what the element is called now and was called as
// it moved.
type Reported = (
  element: Element,
  subject: Subject,
  movement: {
    readonly pseudo: string;
    readonly property: string;
    readonly duration: number;
    readonly recorded?: Subject;
  },
) => boolean;

// A finding for each script's animation that moves, once an element, pseudo-element and
// property.
const scriptedMotion = (
  page: Parameters<typeof scripted>[0],
  reported: Reported,
): ReadonlyArray<LocatedObservation> =>
  scripted(page).flatMap(({ target, pseudo, property, from, to, duration }) => {
    const at = describe(target);

    const subject = subjectOf(target);

    if (
      !isMovement(property, from, to) ||
      reported(target, subject, { pseudo, property, duration })
    )
      return [];

    return [
      {
        element: target,
        subject,
        finding: new Motion({
          at,
          pseudo: pseudo === "" ? null : pseudo,
          wcag: ["2.3.3"],
          property,
          from,
          to,
          duration,
          reason: MotionReason.cases.Scripted.make({}),
          message: `${at}${pseudo} moves (${property} ${from} → ${to}, ${duration}ms), animated by a script, ${advice}`,
        }),
      },
    ];
  });

export const motion = Effect.fn("Audit.rule.Motion")(function* (moved: ReadonlyArray<Moved>) {
  const page = yield* Dom;
  const properties = new Map<Element, Set<string>>();

  // An app that remounts an element moves it again as another one: the two are one finding, where
  // one of them left the page and both moved alike under one subject. Two elements on the page
  // are two findings, even where one took the other's place among its siblings.
  const moving = new Map<string, Array<Element>>();

  const reported: Reported = (
    element,
    subject,
    { pseudo, property, duration, recorded = subject },
  ) => {
    const seen = properties.get(element) ?? new Set<string>();
    const key = JSON.stringify([pseudo, property]);

    const identity = JSON.stringify([recorded, subject, pseudo, property, duration]);
    const alike = moving.get(identity) ?? [];

    const duplicate =
      seen.has(key) || alike.some((other) => !other.isConnected || !element.isConnected);

    moving.set(identity, [...alike, element]);
    seen.add(key);
    properties.set(element, seen);

    return duplicate;
  };

  const found: Array<LocatedObservation> = [];
  const wcag = ["2.3.3"];

  found.push(...scriptedMotion(page, reported));

  for (const { details, property, duration } of detailsMotion(page.isInScope)) {
    const at = describe(details);
    const pseudo = "::details-content";

    const subject = subjectOf(details);

    if (reported(details, subject, { pseudo, property, duration })) continue;
    found.push({
      element: details,
      subject,
      finding: new Motion({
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
    });
  }

  for (const { subject: recorded, path, pseudo, property, from, to, duration } of moved) {
    const [target] = path;

    if (!(target instanceof Element) || !isMovement(property, from, to)) continue;
    const at = describe(target);

    const subject = target.isConnected ? subjectOf(target) : recorded;

    if (reported(target, subject, { pseudo, property, duration, recorded })) continue;
    // A transition's keyframes may read the same at both ends; see the recorder.
    const values = from === to ? "" : ` ${from} → ${to}`;

    found.push({
      element: target,
      subject,
      finding: new Motion({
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
    });
  }

  return found;
});
