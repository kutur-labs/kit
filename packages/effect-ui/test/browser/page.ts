// What the browser tests share: a container for a mounted page, the tokens as the browser
// computes them, and the transitions that start. Each test file runs once per variation of
// vitest.browser.config.ts.
import type * as Look from "@kutur-kit/strict-css/Look";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import { Effect } from "effect";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { page as pageLook } from "../../src/design/looks.css.ts";
import { knobs, swatches, weights } from "./page.css.ts";

// As the README's Usage has it: the two rules a look cannot express.
import "@kutur-kit/ui/reset.css";

// The classes of a look, as an app's head takes them for `<body>`.
const classOf = (look: Look.Free) => Style.bodyClass(look).tokens.join(" ");

// As an app sets them through `Style.htmlClass` and `Style.bodyClass`: the page's colors and
// type, and the scheme each variation asks for.
document.documentElement.className = classOf(pageLook.root);

document.body.className = classOf(pageLook.body);

/** The variation's media, for the cases that hold in some variations only. */
export const media = {
  reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
  forcedColors: matchMedia("(forced-colors: active)").matches,
  hover: matchMedia("(hover: hover)").matches,
  coarse: matchMedia("(pointer: coarse)").matches,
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

/**
 * The button of a day in a calendar, by its name as Chromium formats it in `en-GB`, such as
 * `Tuesday, 10 November 2026`. WebKit formats dates with the ICU of the system it runs on, and
 * the one in Ubuntu 24.04 leaves out the comma, so a name matches without it too.
 */
export const dayButton = (name: string) =>
  page.getByRole("button", { name: new RegExp(`^${name.replace(",", ",?")}$`) });

export type Token = keyof typeof swatches;

/**
 * A color token as the browser computes it under `within`, the page unless given, to compare
 * with an element's computed color.
 */
export const colorOf = (token: Token, within: Element = document.body): string => {
  const swatch = within.appendChild(document.createElement("span"));
  swatch.className = classOf(swatches[token]);
  const computed = getComputedStyle(swatch).color;
  swatch.remove();

  return computed;
};

/**
 * A color as 8-bit channels and alpha, as Chromium paints it: a canvas parses every color syntax
 * a computed style may hold, such as oklab().
 */
export const rgba = (computed: string) => {
  const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true });

  if (context === null) throw new Error("No 2D canvas to read colors with.");

  context.fillStyle = computed;
  context.fillRect(0, 0, 1, 1);
  const [r = 0, g = 0, b = 0, a = 0] = context.getImageData(0, 0, 1, 1).data;

  return [r, g, b, a / 255] as const;
};

/**
 * A weight of the type scale as the browser computes it: `quiet` is a caption's and `text` a
 * label's, both knobs of the theme.
 */
export const weightOf = (token: keyof typeof weights, within: Element = document.body): string => {
  const swatch = within.appendChild(document.createElement("span"));
  swatch.className = classOf(weights[token]);
  const computed = getComputedStyle(swatch).fontWeight;
  swatch.remove();

  return computed;
};

/** Whether a computed color has no alpha, as `transparent` computes, under forced colors too. */
export const isClear = (computed: string): boolean => rgba(computed)[3] === 0;

type Started = Readonly<{ target: EventTarget | null; property: string; duration: string }>;

// The duration of one property's transition: the item of `transition-duration` at the place
// `transition-property` names it, the lists read side by side, a short one repeated.
const durationOf = (style: CSSStyleDeclaration, property: string): string => {
  const names = style.transitionProperty.split(",").map((name) => name.trim());
  const times = style.transitionDuration.split(",").map((time) => time.trim());
  const named = names.indexOf(property);
  const at = named === -1 ? Math.max(names.indexOf("all"), 0) : named;

  return times[at % times.length] ?? "";
};

/**
 * Every CSS transition that starts in the page while a test runs. `drain` takes the ones since
 * the last call and returns a function that gives those of one element, each as
 * `property duration`, the duration of that property's transition.
 */
export const transitions = Effect.acquireRelease(
  Effect.sync(() => {
    const started: Array<Started> = [];

    const record = (event: TransitionEvent) => {
      started.push({
        target: event.target,
        property: event.propertyName,
        duration:
          event.target instanceof Element
            ? durationOf(getComputedStyle(event.target), event.propertyName)
            : "",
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

/** Two frames: the browser has computed the styles a change left and started their transitions. */
export const settle = Effect.promise(
  () =>
    new Promise((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(resolve));
    }),
);

/**
 * Resolves once the work the page queued has run, as it has by the time a person acts on it:
 * effect/ui/kit's mounts start on `HtmlScheduler` tasks after the render, and listen only from
 * then on. `HtmlScheduler` posts at user-visible priority or above, ahead of a background task.
 */
export const idle = Effect.promise(() =>
  scheduler.postTask(() => undefined, { priority: "background" }),
);

/** Resolves once `read` gives `expected`, as a value a transition or a command leads to. */
export const eventually = <Value>(read: () => Value, expected: Value) =>
  Effect.promise(() => expect.poll(read).toEqual(expected));

/**
 * The theme's radius, in pixels, and its density, as the browser computes them under `within`,
 * the page unless given. The tests derive every expected height and corner from these, so none
 * states the package's defaults.
 */
export const knobsOf = (within: Element = document.body) => {
  const probed = within.appendChild(document.createElement("span"));
  probed.className = classOf(knobs);
  const { borderTopLeftRadius, flexGrow } = getComputedStyle(probed);
  probed.remove();

  return { radius: Number.parseFloat(borderTopLeftRadius), density: Number(flexGrow) };
};

/**
 * The three sizes as `sizes` in looks.css.ts writes them: a control's height before the density, the
 * line of its text, which is its icon's box, and its share of the theme's radius.
 */
export const sized = {
  sm: { height: 28, line: 16, share: 0.75 },
  md: { height: 36, line: 18, share: 1 },
  lg: { height: 44, line: 20, share: 1.25 },
} as const;

/**
 * A control's height under `within`: its size's times the density, on a whole pair of pixels, and
 * 44px at least under a finger.
 */
export const heightOf = (size: keyof typeof sized, within?: Element) =>
  Math.max(
    Math.round((sized[size].height * knobsOf(within).density) / 2) * 2,
    media.coarse ? 44 : 0,
  );

/**
 * The height of what is drawn at a control's size and takes no press, such as an avatar or a
 * tooltip's label, under `within`: a control's, without the finger's target.
 */
export const drawnOf = (size: keyof typeof sized, within?: Element) =>
  Math.round((sized[size].height * knobsOf(within).density) / 2) * 2;

/**
 * A control's corner under `within`, as a circle's radius: its size's share of the theme's. A
 * finger's target makes every size one height, so there each takes the largest size's share.
 */
export const radiusOf = (size: keyof typeof sized, within?: Element) =>
  knobsOf(within).radius * Math.max(sized[size].share, media.coarse ? sized.lg.share : 0);

/** Whether the browser draws `corner-shape`, so a corner is a superellipse at 3/2 of its radius. */
export const smooth = CSS.supports("corner-shape: squircle");

/** A corner of the radius scale as the browser computes it, from its radius as a circle's. */
export const cornerOf = (radius: number) => `${smooth ? radius * 1.5 : radius}px`;

/**
 * The focus ring an element shows, or `undefined`: a solid outline 2px wide in the ring's color,
 * `outside` the box 2px away (`Focus.ring`, `Focus.within`) or `inside` it (`Focus.inside`). `ink`
 * is the ring's color: the accent, or the danger color of an invalid field. Under forced colors
 * the constructors draw it in a system color of the user's palette, CanvasText or the text of the
 * element's pair, so there its color is not compared.
 */
export const ringOf = (element: Element, ink: Token | "thumb" = "ring") => {
  const { outlineColor, outlineOffset, outlineStyle, outlineWidth } = getComputedStyle(element);

  if (outlineStyle !== "solid" || outlineWidth !== "2px") return undefined;

  if (
    !media.forcedColors &&
    outlineColor !==
      (ink === "thumb" ? "rgb(0, 0, 0)" : colorOf(ink, element.parentElement ?? document.body))
  ) {
    return undefined;
  }

  return outlineOffset.startsWith("-") ? "inside" : "outside";
};

/** Gives an element the keyboard's focus, which matches :focus-visible, where it lies. */
export const focusByKeyboard = (element: HTMLElement | SVGElement) =>
  Effect.gen(function* () {
    // A script's focus() is the keyboard's after a key was pressed.
    yield* Effect.promise(() => userEvent.keyboard("{Shift}"));

    // focus() on the focused element is a no-op, so one focused without a ring keeps none: a
    // dialog opened by a press focuses its first button so. Only leaving it lets it take a ring.
    if (element.matches(":focus:not(:focus-visible)")) element.blur();

    element.focus({ preventScroll: true });
  });

/**
 * A fill of the looks as the browser computes it, to compare with an element's background.
 * Forced colors replace every author fill with Canvas, so there it is that; a surface drawn in a
 * `Forced.pair` is its own system color, `systemColor("Highlight")`.
 */
export const fillOf = (token: Token, within?: Element): string =>
  media.forcedColors ? systemColor("Canvas") : colorOf(token, within);

const focusable = "a[href], button, input, select, textarea, [tabindex]";

/**
 * The tab stops in the page that do not show the library's ring under the keyboard's focus. The
 * browser draws a ring of its own on an element without one, which satisfies the audit, so only
 * this tells the two apart. Focus returns to where it was. Run it last in a test: a component
 * may answer the focus it gets.
 */
export const unringed = Effect.gen(function* () {
  // A script's focus() is the keyboard's, and matches :focus-visible, after a key was pressed.
  yield* Effect.promise(() => userEvent.keyboard("{Shift}"));

  return yield* Effect.sync(() => {
    const before = document.activeElement;

    const found = [...document.querySelectorAll<HTMLElement>(focusable)].flatMap((element) => {
      if (element.tabIndex < 0 || !element.checkVisibility({ visibilityProperty: true })) {
        return [];
      }

      // An element a press focused, as a dialog's first button when a click opened it, shows no
      // ring, and focus() on it changes nothing: blur it, so that it takes focus from a script.
      if (document.activeElement === element) element.blur();

      element.focus();

      // A disabled control and one behind a modal dialog take no focus.
      if (document.activeElement !== element) return [];

      // An invalid field's ring is the danger color, which forced colors have none of, and so is
      // that of each radio of an invalid group.
      // A toast lies over whatever the page shows, so its ring is the text color, with a halo.
      const ink =
        element.closest('[aria-invalid="true"]') !== null && !media.forcedColors
          ? "danger"
          : element.matches('[aria-live] > [role="dialog"]')
            ? "fg"
            : "ring";

      // A visually hidden input, as a slider's, shows its focus on the box it is clipped over.
      const shown =
        element instanceof HTMLInputElement &&
        getComputedStyle(element).getPropertyValue("clip") === "rect(0px, 0px, 0px, 0px)" &&
        element.offsetParent !== null
          ? element.offsetParent
          : // An input a field frames draws no box of its own: the frame shows its focus.
            (element.closest("[data-combobox-group]") ?? element);

      if (ringOf(shown, element.matches('input[type="range"]') ? "thumb" : ink) !== undefined)
        return [];

      // Under forced colors a ring that lies on Highlight, as a pressed segment's does, is the
      // selection's text color.
      const onHighlight = getComputedStyle(shown);

      if (
        media.forcedColors &&
        `${onHighlight.outlineStyle} ${onHighlight.outlineWidth} ${onHighlight.outlineColor}` ===
          `solid 2px ${systemColor("HighlightText")}`
      ) {
        return [];
      }

      const { boxShadow, outlineColor, outlineStyle, outlineWidth } = getComputedStyle(element);

      return [
        `${element.tagName.toLowerCase()} "${(element.getAttribute("aria-label") ?? element.textContent).trim().slice(0, 40)}": ${outlineStyle} ${outlineWidth} ${outlineColor}, ${boxShadow}`,
      ];
    });

    if (before instanceof HTMLElement) before.focus();
    else if (document.activeElement instanceof HTMLElement) document.activeElement.blur();

    return found;
  });
});

/** A system color, such as `GrayText`, as the browser computes it, to compare under forced colors. */
export const systemColor = (name: string): string => {
  const swatch = document.body.appendChild(document.createElement("span"));
  swatch.style.color = name;
  const computed = getComputedStyle(swatch).color;
  swatch.remove();

  return computed;
};

/**
 * The fill of a surface drawn in `Forced.pair("highlight")`, as the browser computes it: the
 * token's, and the system's Highlight under forced colors.
 */
export const pairFillOf = (token: Token, within?: Element): string =>
  media.forcedColors ? systemColor("Highlight") : colorOf(token, within);

/** The text of such a surface: the token's, and HighlightText under forced colors. */
export const pairTextOf = (token: Token, within?: Element): string =>
  media.forcedColors ? systemColor("HighlightText") : colorOf(token, within);

/** The HTML element a locator finds, for the reads an SVG element has none of. */
export const htmlElement = (locator: Readonly<{ element: () => Element }>): HTMLElement => {
  const element = locator.element();

  if (!(element instanceof HTMLElement)) throw new Error(`${element.tagName} is no HTML element.`);

  return element;
};
