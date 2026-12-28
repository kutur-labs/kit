// The phase in which the page is measured at rest, in one task: the app sees no focus event, no
// frame runs between focusing an element and measuring it, and transitions are off, so a focus
// ring is read as it ends and not at its first frame. Its finalizer restores scroll, focus with
// its :focus-visible state, and the adopted stylesheets.
//
// The phase runs on a synchronous runtime of its own, which flushes in the task it was called
// in: a rule of the phase that suspends, on a promise or a callback, dies there with
// `AsyncFiberError` at its first run in any test, instead of letting a frame in.

import type { AuditError } from "../error.ts";
import type { Dom } from "./dom.ts";
import type * as Scope from "effect/Scope";

import * as Context from "effect/Context";
import * as Effect from "effect/Effect";

import { doc, matches, rectOf, unshadowed } from "./dom.ts";

export interface Sheets {
  /** The page's adopted stylesheets before the phase. */
  readonly adopted: ReadonlyArray<CSSStyleSheet>;
  /** Transitions off. */
  readonly still: CSSStyleSheet;
}

export class Still extends Context.Service<Still, Sheets>()(
  "@kutur-kit/strict-css/Audit/page/Still",
) {}

const focusEvents = ["focus", "blur", "focusin", "focusout"];

// Capture listeners on window run first, so stopping focus events there keeps them from the app.
const hideFocusEvent = (event: Event) => {
  event.stopImmediatePropagation();
};

export const blur = (): void => {
  const { activeElement } = doc();

  if (activeElement instanceof HTMLElement || activeElement instanceof SVGElement) {
    unshadowed(activeElement).blur();
  }
};

/** Focus as it was, with its :focus-visible state. */
export const focusRestorer = (): (() => void) => {
  const active = doc().activeElement;
  const wasFocusVisible = active !== null && matches(active, ":focus-visible");

  return () => {
    if ((active instanceof HTMLElement || active instanceof SVGElement) && active !== doc().body) {
      unshadowed(active).focus({ preventScroll: true, focusVisible: wasFocusVisible });
    } else {
      blur();
    }
  };
};

interface Held extends Sheets {
  readonly scrolled: ReadonlyArray<{
    readonly element: Element;
    readonly left: number;
    readonly top: number;
  }>;
  readonly restoreFocus: () => void;
}

const enter: Effect.Effect<Held, never, Scope.Scope> = Effect.acquireRelease(
  Effect.sync(() => {
    const still = new CSSStyleSheet();
    still.replaceSync("*, ::before, ::after { transition: none !important; }");
    // A copy: the property returns a live array, which assigning to it would change.
    const adopted = [...document.adoptedStyleSheets];
    const restoreFocus = focusRestorer();

    const scrolled = [...doc().querySelectorAll("*")]
      .map(unshadowed)
      .flatMap((element) =>
        element.scrollHeight > element.clientHeight || element.scrollWidth > element.clientWidth
          ? [{ element, left: element.scrollLeft, top: element.scrollTop }]
          : [],
      );

    for (const type of focusEvents) window.addEventListener(type, hideFocusEvent, true);
    document.adoptedStyleSheets = [...adopted, still];

    return { adopted, still, scrolled, restoreFocus };
  }),
  ({ adopted, scrolled, restoreFocus }) =>
    Effect.sync(() => {
      for (const { element, left, top } of scrolled) {
        element.scrollTo({ left, top, behavior: "instant" });
      }

      restoreFocus();
      // Restyle with transitions off, so restoring the page starts none.
      rectOf(doc().documentElement);
      document.adoptedStyleSheets = adopted;

      for (const type of focusEvents) window.removeEventListener(type, hideFocusEvent, true);
    }),
);

/**
 * The page held as the still phase holds it, for a phase that waits, as one that reads pixels
 * does: transitions off, focus events kept from the app, and scroll, focus and the adopted
 * sheets restored when the scope closes. `hear` lets focus events reach the app while it is on,
 * for a widget that marks its active descendant once it hears focus.
 */
export const hold: Effect.Effect<{ readonly hear: (on: boolean) => void }, never, Scope.Scope> =
  Effect.map(enter, () => ({
    hear: (on: boolean) => {
      for (const type of focusEvents) {
        if (on) window.removeEventListener(type, hideFocusEvent, true);
        else window.addEventListener(type, hideFocusEvent, true);
      }
    },
  }));

/** Runs a phase of rules in one task, with the page held still. */
export const measure = <A>(
  phase: Effect.Effect<A, AuditError, Dom | Still>,
): Effect.Effect<A, AuditError, Dom> =>
  Effect.flatMap(Effect.context<Dom>(), (context) =>
    Effect.suspend(() =>
      Effect.runSyncExitWith(context)(
        Effect.scoped(
          Effect.flatMap(enter, ({ adopted, still }) =>
            Effect.provideService(phase, Still, { adopted, still }),
          ),
        ),
      ),
    ),
  );
