// The motion recorder: logs the CSS transitions and animations that start while it runs and last
// longer than a frame, which the Motion rule reads. By the time a run reads one it has ended, and
// getAnimations() no longer lists it. `element.animate()` fires no event to log: the Motion rule
// reads those still running when a run starts, and one that ended before goes unseen, as smooth
// scrolling does.
//
// It is acquired with a host's layer and released with its scope. `document.open()`, which
// Playwright's `setContent` runs, erases the window's listeners; a MutationObserver on the
// document is no listener and stays, and adds them again when the document element is replaced,
// before the new content's first transition starts.

import type { Subject } from "../protocol.ts";
import type * as Scope from "effect/Scope";

import * as Effect from "effect/Effect";

import { subjectOf, unshadowed } from "./dom.ts";

/** One property a transition or animation changed, with its values when it started. */
export interface Moved {
  readonly subject: Subject;
  /** The event's composed path, so a run can scope an element that has since left the page. */
  readonly path: ReadonlyArray<EventTarget>;
  readonly pseudo: string;
  readonly property: string;
  readonly from: string;
  readonly to: string;
  readonly duration: number;
}

export interface Recorder {
  /** What moved, less what runs took. */
  readonly log: Array<Moved>;
  /** Whether an element was in the document when the recorder started. */
  readonly isOlder: (element: Element) => boolean;
  /** Whether its listeners are on the window now. */
  readonly isListening: () => boolean;
}

/** The event a run asks the recorder whether it listens with. */
export const channel = "kutur-kit:audit-motion";

const isTiming = (key: string) => ["offset", "easing", "composite", "computedOffset"].includes(key);

const kebab = (key: string) => key.replaceAll(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

// One entry per property an animation's keyframes change; a keyframe that leaves a property out
// takes the element's own value there. A transition always changes its property, since equal
// values start none, even where its keyframes read the same: Chromium writes a
// grid-template-rows of 0fr and of 1fr both as the 0px it starts at.
export const changes = (effect: KeyframeEffect, isTransition: boolean) => {
  const keyframes = effect.getKeyframes();
  const keys = [...new Set(keyframes.flatMap((keyframe) => Object.keys(keyframe)))];

  return keys
    .filter((key) => !isTiming(key))
    .flatMap((key) => {
      const values = keyframes.map((keyframe) =>
        keyframe[key] === undefined ? "its own value" : String(keyframe[key]),
      );

      return isTransition || new Set(values).size > 1
        ? [{ property: kebab(key), from: values[0] ?? "", to: values.at(-1) ?? "" }]
        : [];
    });
};

// A frame or less shows no movement, which is what the common reduced-motion reset of 0.01ms
// durations relies on.
export const frame = 16;

const isRunning = (
  animation: Animation,
  target: Element,
  pseudo: string,
  name: string,
): animation is CSSTransition | CSSAnimation =>
  animation.effect instanceof KeyframeEffect &&
  animation.effect.target === target &&
  (animation.effect.pseudoElement ?? "") === pseudo &&
  (animation instanceof CSSTransition
    ? animation.transitionProperty === name
    : animation instanceof CSSAnimation && animation.animationName === name);

const start = () => {
  const log: Array<Moved> = [];
  const older = new WeakSet<Element>();

  // What was drawn before the recorder ran. The document's own element, head and body hold
  // whatever comes later, and are no element a test draws.
  for (const element of unshadowed(document).querySelectorAll("body *")) older.add(element);

  const record = (event: TransitionEvent | AnimationEvent) => {
    const { target } = event;

    if (!(target instanceof Element)) return;
    const pseudo = event.pseudoElement;
    const name = event instanceof TransitionEvent ? event.propertyName : event.animationName;
    const path = event.composedPath();

    // Events arrive a frame after their animation starts. One no longer listed by then has
    // ended, or left the page with its element, unseen.
    const effect = target
      .getAnimations({ subtree: true })
      .find((animation) => isRunning(animation, target, pseudo, name))?.effect;

    if (!(effect instanceof KeyframeEffect)) return;
    const duration = Number(effect.getComputedTiming().duration);

    if (duration <= frame) return;

    const subject = subjectOf(target);
    log.push(
      ...changes(effect, event instanceof TransitionEvent).map((change) => ({
        subject,
        path,
        pseudo,
        duration,
        ...change,
      })),
    );
  };

  const answer = (event: Event) => {
    event.preventDefault();
  };

  const listen = () => {
    window.addEventListener("transitionrun", record, true);
    window.addEventListener("animationstart", record, true);
    window.addEventListener(channel, answer);
  };

  const unlisten = () => {
    window.removeEventListener("transitionrun", record, true);
    window.removeEventListener("animationstart", record, true);
    window.removeEventListener(channel, answer);
  };

  let root = document.documentElement;

  // Called at the microtask checkpoint after the task that replaced the document element, which
  // is before the rendering step that starts the new content's transitions.
  const observer = new MutationObserver(() => {
    if (document.documentElement === root) return;
    root = document.documentElement;
    // Adding a listener twice adds it once, where the old ones are still there.
    listen();
  });

  listen();
  observer.observe(document, { childList: true });

  const recorder: Recorder = {
    log,
    isOlder: (element) => older.has(element),
    // A listening recorder cancels the event.
    isListening: () => !window.dispatchEvent(new CustomEvent(channel, { cancelable: true })),
  };

  return {
    recorder,
    stop: () => {
      observer.disconnect();
      unlisten();
    },
  };
};

/** A recorder for the scope: it starts now, and stops when the scope closes. */
export const make: Effect.Effect<Recorder, never, Scope.Scope> = Effect.map(
  Effect.acquireRelease(Effect.sync(start), ({ stop }) => Effect.sync(stop)),
  ({ recorder }) => recorder,
);
