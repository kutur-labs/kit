// The page as one run sees it: what is in scope, how an element is named, colors read through a
// canvas, and the elements every rule checks. A rule reads it as the `Dom` service.

import type { Options } from "../options.ts";
import type { AuditedPage } from "../protocol.ts";

import * as Context from "effect/Context";
import * as Effect from "effect/Effect";

import { hex as hexOf, ratio as ratioOf } from "../../color.ts";
import { AuditError, AuditErrorReason } from "../error.ts";
import { complexSelectors, parses } from "./selector.ts";

/** A color as `[r, g, b, alpha]`, each from 0 to 1, as the canvas painted it. */
export type Rgba = readonly [number, number, number, number];

/** What a run checks, and the elements it starts from. */
export interface Scoped {
  readonly options: Options;
  /** The roots and the panels their controls name. */
  readonly regions: ReadonlyArray<Element>;
  readonly isExcluded: (element: Element) => boolean;
  readonly isInScope: (element: Element) => boolean;
  /** Whether an event's composed path lies in scope. */
  readonly isScoped: (path: ReadonlyArray<EventTarget>) => boolean;
}

export interface Page extends Scoped {
  readonly isStrict: boolean;
  readonly rgba: (color: string) => Rgba;
  /** The canvas color of the scheme in use, which shows where nothing sets a background. */
  readonly pageCanvas: Rgba;
  /** The visible, enabled elements in scope, less inputs that only hold a form's value. */
  readonly elements: ReadonlyArray<Element>;
  readonly isLive: (element: Element) => boolean;
}

export class Dom extends Context.Service<Dom, Page>()("@kutur-kit/strict-css/Audit/page/Dom") {}

export const style = (element: Element, pseudo?: string): CSSStyleDeclaration =>
  getComputedStyle(element, pseudo);

export const ancestry = (element: Element): ReadonlyArray<Element> =>
  element.parentElement === null ? [element] : [element, ...ancestry(element.parentElement)];

/** An element as `button#save "Save"`: its tag, its id or role, and its name. */
export const describe = (element: Element): string => {
  const role = element.getAttribute("role");
  const tag = element.tagName.toLowerCase();
  const id = element.id === "" ? "" : `#${element.id}`;
  const key = id === "" && role !== null ? `[role=${role}]` : id;
  const text = element instanceof HTMLElement ? element.innerText : element.textContent;

  const name = (element.getAttribute("aria-label") ?? text ?? "")
    .replaceAll(/\s+/g, " ")
    .trim()
    .slice(0, 40);

  return `${tag}${key}${name === "" ? "" : ` "${name}"`}`;
};

export const hex = (color: Rgba): string => hexOf(color);

/** WCAG 2.2's contrast ratio of two colors, each taken as opaque. */
export const ratio = (first: Rgba, second: Rgba): number => ratioOf(first, second);

/** Rounded down, so a ratio just under its bar never reads as the bar. */
export const shown = (value: number): string => `${Math.floor(value * 100) / 100}:1`;

export const over = (top: Rgba, bottom: Rgba): Rgba => {
  const alpha = top[3] + bottom[3] * (1 - top[3]);

  const channel = (index: 0 | 1 | 2) =>
    alpha === 0 ? 0 : (top[index] * top[3] + bottom[index] * bottom[3] * (1 - top[3])) / alpha;

  return [channel(0), channel(1), channel(2), alpha];
};

export const faded = ([r, g, b, a]: Rgba, alpha: number): Rgba => [r, g, b, a * alpha];

export const nextFrame: Effect.Effect<void> = Effect.callback<void>((resume) => {
  const id = requestAnimationFrame(() => {
    resume(Effect.void);
  });

  return Effect.sync(() => {
    cancelAnimationFrame(id);
  });
});

// The panels an element's controls name, which an app may draw elsewhere in the page, as a
// dialog opened by a detached trigger is.
const named = (element: Element): ReadonlyArray<Element> =>
  ["aria-controls", "aria-owns"]
    .flatMap((attribute) => (element.getAttribute(attribute) ?? "").split(/\s+/))
    .flatMap((id) => {
      const panel = id === "" ? null : document.getElementById(id);

      return panel === null ? [] : [panel];
    });

const withPanels = (
  found: ReadonlySet<Element>,
  added: ReadonlyArray<Element>,
): ReadonlySet<Element> => {
  const panels = added
    .flatMap((element) => [element, ...element.querySelectorAll("[aria-controls], [aria-owns]")])
    .flatMap(named)
    .filter((panel) => !found.has(panel));

  return panels.length === 0 ? found : withPanels(new Set([...found, ...panels]), panels);
};

/** Where the page is, and what the browser emulates, for a failure a reader reproduces. */
export const audited = (): AuditedPage => ({
  url: location.href,
  scheme: matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light",
  reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
  forcedColors: matchMedia("(forced-colors: active)").matches,
  pointer: matchMedia("(pointer: coarse)").matches
    ? "coarse"
    : matchMedia("(pointer: fine)").matches
      ? "fine"
      : "none",
  width: document.documentElement.clientWidth,
});

const invalid = (option: string, value: string, expected: string) =>
  new AuditError({
    reason: AuditErrorReason.cases.InvalidOption.make({ option, value, expected }),
  });

// The options this engine cannot parse as selectors, the first one.
const unparsed = (options: Options): AuditError | undefined => {
  const selectors: ReadonlyArray<readonly [string, string | undefined]> = [
    ["root", options.root],
    ["exclude", options.exclude],
    ["hairline", options.hairline],
    ["disabled", options.disabled],
    ...Object.keys(options.inline?.sometimes ?? {}).map(
      (selector) => ["inline.sometimes", selector] as const,
    ),
    ...Object.keys(options.checkedByEye ?? {}).map(
      (selector) => ["checkedByEye", selector] as const,
    ),
  ];

  const [option, value] = selectors.find(
    ([, selector]) => selector !== undefined && !parses(selector),
  ) ?? ["", undefined];

  return value === undefined
    ? undefined
    : invalid(option, JSON.stringify(value), "a selector this browser parses");
};

// Whether anything in the regions has a box with an area, or shows text. A region's own box
// counts where it holds no element, as a field or an icon does: a container's box with nothing
// in it is no page.
const isRendered = (regions: ReadonlyArray<Element>) =>
  regions.some(
    (region) =>
      (region instanceof HTMLElement && region.innerText.trim() !== "") ||
      [region, ...region.querySelectorAll("*")].some((element) => {
        const { width, height } = element.getBoundingClientRect();

        return (
          (element !== region || region.childElementCount === 0) &&
          width > 0 &&
          height > 0 &&
          element.checkVisibility({ visibilityProperty: true })
        );
      }),
  );

/** Fails with `NothingRendered` where nothing in scope has a box, once the page settled. */
export const rendered = (scoped: Scoped): Effect.Effect<void, AuditError> =>
  Effect.suspend(() =>
    isRendered(scoped.regions)
      ? Effect.void
      : Effect.fail(
          new AuditError({
            reason: AuditErrorReason.cases.NothingRendered.make({
              root: scoped.options.root ?? "body",
            }),
          }),
        ),
  );

/**
 * The scope of a run. Fails with `InvalidOption` where a selector does not parse, `RootNotFound`
 * where `root` matches nothing, and `ExcludeMatchesNothing` where a selector of `ownExclude`, the call's own, matches nothing in
 * scope or around it.
 */
export const scope = (
  options: Options,
  ownExclude: string | null = null,
): Effect.Effect<Scoped, AuditError> =>
  Effect.suspend(() => {
    const refused = unparsed(options);

    if (refused !== undefined) return Effect.fail(refused);
    const root = options.root ?? "body";
    const roots = [...document.querySelectorAll(root)];

    if (roots.length === 0) {
      return Effect.fail(
        new AuditError({ reason: AuditErrorReason.cases.RootNotFound.make({ root }) }),
      );
    }

    const { exclude } = options;
    const regions = [...withPanels(new Set(roots), roots)];

    const unmatched = complexSelectors(ownExclude ?? "").find(
      (selector) =>
        !regions.some(
          (region) => region.closest(selector) !== null || region.querySelector(selector) !== null,
        ),
    );

    if (unmatched !== undefined) {
      return Effect.fail(
        new AuditError({
          reason: AuditErrorReason.cases.ExcludeMatchesNothing.make({ exclude: unmatched }),
        }),
      );
    }

    const isExcluded = (element: Element) =>
      exclude !== undefined && element.closest(exclude) !== null;

    return Effect.succeed({
      options,
      regions,
      isExcluded,
      isInScope: (element) =>
        regions.some((region) => region.contains(element)) && !isExcluded(element),
      isScoped: (path) =>
        path.some((target) => target instanceof Element && regions.includes(target)) &&
        !path.some(
          (target) => target instanceof Element && exclude !== undefined && target.matches(exclude),
        ),
    });
  });

// The engine, as the user agent names it.
const engineOf = () => {
  const agent = navigator.userAgent;

  return agent.includes("Firefox/")
    ? "Firefox"
    : agent.includes("Chrome/")
      ? "Chromium"
      : agent.includes("AppleWebKit/")
        ? "WebKit"
        : agent;
};

// An input clipped to a pixel that is out of the tab order and hidden from screen readers holds
// a form's value and nothing else: nobody sees it, tabs to it or hears of it.
const isFormValue = (element: Element) => {
  const { width, height } = element.getBoundingClientRect();

  return (
    element instanceof HTMLInputElement &&
    width <= 1 &&
    height <= 1 &&
    element.tabIndex < 0 &&
    element.closest('[aria-hidden="true"]') !== null
  );
};

/** The page a run measures: fails with `NoCanvas` where colors cannot be read. */
export const measure = (scoped: Scoped): Effect.Effect<Page, AuditError> =>
  Effect.suspend(() => {
    // Colors, read through a canvas, which parses every syntax a computed style may hold.
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const context = canvas.getContext("2d", { willReadFrequently: true });

    if (context === null)
      return Effect.fail(new AuditError({ reason: AuditErrorReason.cases.NoCanvas.make({}) }));

    const rgba = (color: string): Rgba => {
      context.clearRect(0, 0, 1, 1);
      // A color the canvas cannot parse leaves the previous fill in place.
      context.fillStyle = "transparent";
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      const [r = 0, g = 0, b = 0, a = 0] = context.getImageData(0, 0, 1, 1).data;

      return [r / 255, g / 255, b / 255, a / 255];
    };

    const probe = document.body.appendChild(document.createElement("div"));
    probe.style.backgroundColor = "Canvas";
    const pageCanvas = rgba(style(probe).backgroundColor);

    // Under forced colors an author's background is replaced. WebKit matches the media query
    // when it is emulated, and paints and computes the author's colors still.
    probe.style.cssText = "background-color: rgb(1, 2, 3); forced-color-adjust: auto";

    const isUnforced =
      matchMedia("(forced-colors: active)").matches &&
      style(probe).backgroundColor === "rgb(1, 2, 3)";

    probe.remove();

    if (isUnforced) {
      return Effect.fail(
        new AuditError({
          reason: AuditErrorReason.cases.ForcedColorsUnemulated.make({ engine: engineOf() }),
        }),
      );
    }

    // What WCAG's exception for inactive components covers: disabled, and inert, which takes no
    // input.
    const disabled = ["[disabled]", '[aria-disabled="true"]', "[inert]", scoped.options.disabled]
      .filter((selector) => selector !== undefined)
      .join(", ");

    const isLive = (element: Element) =>
      element.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
      element.closest(disabled) === null;

    const elements = [
      ...new Set(scoped.regions.flatMap((region) => [region, ...region.querySelectorAll("*")])),
    ].filter((element) => !scoped.isExcluded(element) && isLive(element) && !isFormValue(element));

    return Effect.succeed({
      ...scoped,
      isStrict: (scoped.options.level ?? "strict") === "strict",
      rgba,
      pageCanvas,
      elements,
      isLive,
    });
  });
