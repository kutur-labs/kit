// What the browser tests share: a container for a mounted component, and reads of what the
// browser computed. Each test file runs once per variation of vitest.browser.config.ts.
import * as stylex from "@stylexjs/stylex";
import { Effect } from "effect";

import { color } from "../../src/tokens.stylex.ts";

/** The variation's media, for the cases that hold in some variations only. */
export const media = {
  reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
  forcedColors: matchMedia("(forced-colors: active)").matches,
  hover: matchMedia("(hover: hover)").matches,
};

/** An element in the page for one test, removed when the test ends. `dir` sets its direction. */
export const container = (dir: "ltr" | "rtl" = "ltr") =>
  Effect.acquireRelease(
    Effect.sync(() => {
      const element = document.body.appendChild(document.createElement("div"));
      element.dir = dir;

      return element;
    }),
    (element) => Effect.sync(() => element.remove()),
  );

const swatches = stylex.create({
  accent: { color: color.accent },
  control: { color: color.control },
  surface: { color: color.surface },
  muted: { color: color.muted },
  subtle: { color: color.subtle },
  text: { color: color.text },
  danger: { color: color.danger },
  border: { color: color.border },
});

/** A color token as the browser computes it here, to compare with a part's computed color. */
export const colorOf = (token: keyof typeof swatches): string => {
  const swatch = document.body.appendChild(document.createElement("span"));
  swatch.className = stylex.props(swatches[token]).className ?? "";
  const computed = getComputedStyle(swatch).color;
  swatch.remove();

  return computed;
};

/** Whether a computed color has no alpha, as `transparent` computes, under forced colors too. */
export const isClear = (computed: string): boolean => /^rgba\(.+, 0\)$/.test(computed);

type Started = Readonly<{ target: EventTarget | null; property: string; duration: string }>;

/**
 * Every CSS transition that starts in the page while a test runs. `drain` takes the ones since
 * the last call and returns a function that gives those of one element, each as
 * `property duration`.
 */
export const transitions = Effect.acquireRelease(
  Effect.sync(() => {
    const started: Array<Started> = [];

    const record = (event: TransitionEvent) => {
      started.push({
        target: event.target,
        property: event.propertyName,
        duration:
          event.target instanceof Element ? getComputedStyle(event.target).transitionDuration : "",
      });
    };

    document.addEventListener("transitionrun", record);

    return {
      drain: () => {
        const taken = started.splice(0);

        return (element: Element | null | undefined) =>
          taken
            .filter(({ target }) => target === element)
            .map(({ property, duration }) => `${property} ${duration}`)
            .sort();
      },
      stop: () => {
        document.removeEventListener("transitionrun", record);
      },
    };
  }),
  ({ stop }) => Effect.sync(stop),
);
