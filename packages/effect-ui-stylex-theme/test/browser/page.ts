// What the browser tests share: a container for a mounted component, and reads of what the
// browser computed. Each test file runs once per variation of vitest.browser.config.ts.
import * as stylex from "@stylexjs/stylex";
import { Effect } from "effect";
import { expect } from "vitest";
import { userEvent } from "vitest/browser";

import { color } from "../../src/tokens.stylex.ts";

// By default color.accent is the text's color and color.onAccent the surface's, so a part drawn
// in one would pass for a part drawn in the other. Every browser test runs with a color of its
// own for each, as an app with a brand sets them: a rule at :root, which a preset a test sets on
// <html> still overrides, and which stays when a test clears that element's style.
const brand = document.head.appendChild(document.createElement("style"));

brand.textContent =
  ":root { --eus-color-accent: light-dark(#b45600, #fb923c); --eus-color-on-accent: light-dark(#fffdf7, #1c1108); }";

/** Takes the tests' own accent away, for a test that measures the theme's defaults. */
export const useDefaultColors = (): void => {
  brand.remove();
};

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
  onAccent: { color: color.onAccent },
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

/**
 * The fill of a separator or of the empty part of a track, as the browser computes it here:
 * color.border, or GrayText under forced colors, which would otherwise turn it into the
 * background.
 */
export const borderFill = (): string => {
  if (!media.forcedColors) return colorOf("border");

  const probe = document.body.appendChild(document.createElement("span"));
  probe.style.color = "GrayText";
  const computed = getComputedStyle(probe).color;
  probe.remove();

  return computed;
};

/** Whether a computed color has no alpha, as `transparent` computes, under forced colors too. */
export const isClear = (computed: string): boolean => /^rgba\(.+, 0\)$/.test(computed);

/** The font an element's text is set in, as `size/line weight`, such as `13px/18px 500`. */
export const fontOf = (element: Element): string => {
  const { fontSize, fontWeight, lineHeight } = getComputedStyle(element);

  return `${fontSize}/${lineHeight} ${fontWeight}`;
};

/**
 * How a floating surface is drawn, to compare with `raised`: its fill, its text and what marks
 * its edge.
 */
export const surfaceOf = (element: Element) => {
  const { backgroundColor, borderTopStyle, borderTopWidth, boxShadow, color } =
    getComputedStyle(element);

  return media.forcedColors
    ? {
        fill: isClear(backgroundColor) ? "none" : "the system's",
        edge: `a ${borderTopWidth} ${borderTopStyle} border`,
      }
    : { fill: backgroundColor, text: color, edge: boxShadow === "none" ? "none" : "a shadow" };
};

/**
 * A panel as the theme raises it over the page: color.surface under color.text, with a shadow
 * around it. Forced colors drop shadows and fill with a color of the system's, so there a border
 * edges it.
 */
export const raised = () =>
  media.forcedColors
    ? { fill: "the system's", edge: "a 1px solid border" }
    : { fill: colorOf("surface"), text: colorOf("text"), edge: "a shadow" };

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

// Two frames: the browser has computed the styles a change left and started their transitions.
const settle = Effect.promise(
  () =>
    new Promise((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(resolve));
    }),
);

/**
 * The transitions that start on `element` as the pointer comes over it, and those that start as
 * it leaves, each as `property duration`. A part's hover colors ease in over motion.instant and
 * snap back: a part that eased them out as well would fade on every scheme or preset switch too.
 */
export const hoverMoves = (element: Element) =>
  Effect.gen(function* () {
    const { drain } = yield* transitions;

    yield* Effect.promise(() => userEvent.hover(element));
    yield* Effect.promise(() => expect.poll(() => element.matches(":hover")).toBe(true));
    yield* settle;

    const over = drain()(element);

    yield* Effect.promise(() => userEvent.unhover(element));
    yield* Effect.promise(() => expect.poll(() => element.matches(":hover")).toBe(false));
    yield* settle;

    return { over, away: drain()(element) };
  });

/** What `hoverMoves` gives a part whose edge eases to its hover color and snaps back. */
export const edgeEases = {
  over: ["bottom", "left", "right", "top"].map((side) => `border-${side}-color 0.1s`),
  away: [],
};

const focusable = "a[href], button, input, select, textarea, [tabindex]";

/**
 * The tab stops in the page that do not show the theme's ring under the keyboard's focus: a solid
 * 2px outline in `color.accent`, or in `color.danger` on a control marked invalid. The browser
 * draws a ring of its own on a part without one, which satisfies the core's audit, so only this
 * tells the two apart. A control whose focus is on a hidden `<input>` inside it, such as a
 * slider's thumb, draws the ring itself. Focus returns to where it was. Run it last in a test: a
 * component may answer the focus it gets, as a popup that closes when focus leaves it.
 */
export const unringed = Effect.gen(function* () {
  // A script's focus() is the keyboard's, and matches :focus-visible, after a key was pressed.
  yield* Effect.promise(() => userEvent.keyboard("{Shift}"));

  return yield* Effect.sync(() => {
    const before = document.activeElement;
    const accent = colorOf("accent");
    const danger = colorOf("danger");

    const found = [...document.querySelectorAll<HTMLElement>(focusable)].flatMap((element) => {
      if (element.tabIndex < 0 || !element.checkVisibility()) return [];

      element.focus();

      // A disabled control and one behind a modal dialog take no focus.
      if (document.activeElement !== element) return [];

      const bearer =
        [element, element.parentElement].find(
          (candidate) => candidate !== null && getComputedStyle(candidate).outlineStyle === "solid",
        ) ?? element;

      const { backgroundColor, color, outlineColor, outlineOffset, outlineStyle, outlineWidth } =
        getComputedStyle(bearer);

      const shown = `${outlineStyle} ${outlineWidth} ${outlineColor}`;
      const isInvalid = element.closest("[aria-invalid=true], [data-invalid]") !== null;

      // Forced colors fill a list's highlighted item with the accent, the system's Highlight
      // there. Its ring is drawn inside it, where one of that color would vanish, so it takes the
      // item's text color.
      const isInsideFill =
        media.forcedColors && backgroundColor === accent && outlineOffset.startsWith("-");

      const expected = isInvalid ? danger : isInsideFill ? color : accent;

      return shown === `solid 2px ${expected}`
        ? []
        : [
            `${element.tagName.toLowerCase()} "${(element.getAttribute("aria-label") ?? element.textContent).trim().slice(0, 40)}": ${shown}`,
          ];
    });

    if (before instanceof HTMLElement) before.focus();
    else if (document.activeElement instanceof HTMLElement) document.activeElement.blur();

    return found;
  });
});
