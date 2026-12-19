// The browser contexts every audit runs in: one value per axis, as data a Vitest browser
// instance and a Playwright project both take.

import type { AuditedPage } from "./protocol.ts";

/** What a browser context is made with, as Playwright's `newContext` and `use` take it. */
export interface Context {
  readonly colorScheme: "light" | "dark";
  readonly reducedMotion: "no-preference" | "reduce";
  readonly forcedColors: "none" | "active";
  /** A touch screen, which also makes the pointer coarse and drops hover. */
  readonly hasTouch: boolean;
  readonly viewport: { readonly width: number; readonly height: number };
}

/** A browser context to run the audit in, by name. */
export interface Variation<Name extends string = string> {
  readonly name: Name;
  readonly context: Context;
}

const wide = { width: 1280, height: 720 } as const;

// 320px is 400% zoom of 1280px (WCAG 1.4.10).
const narrow = { width: 320, height: 640 } as const;

const rest = {
  colorScheme: "light",
  reducedMotion: "no-preference",
  forcedColors: "none",
  hasTouch: false,
  viewport: wide,
} as const satisfies Context;

const contexts = {
  light: rest,
  dark: { ...rest, colorScheme: "dark" },
  "reduced-motion": { ...rest, reducedMotion: "reduce" },
  "forced-colors-light": { ...rest, forcedColors: "active" },
  "forced-colors-dark": { ...rest, colorScheme: "dark", forcedColors: "active" },
  narrow: { ...rest, viewport: narrow },
  touch: { ...rest, hasTouch: true, viewport: narrow },
} as const satisfies Readonly<Record<string, Context>>;

/** The name of a variation of `variations`. */
export type Name = keyof typeof contexts;

/** The variation with this name. */
export const variation = <const N extends Name>(name: N): Variation<N> => ({
  name,
  context: contexts[name],
});

/**
 * light, dark, reduced-motion, forced-colors-light and forced-colors-dark, at 1280×720: the last
 * two cross forced colors with the scheme that picks Chromium's forced palette. narrow, at
 * 320×640, and touch, a 320×640 phone whose coarse pointer raises the strict level's targets to
 * 44px where the room for them is least.
 */
export const variations = [
  variation("light"),
  variation("dark"),
  variation("reduced-motion"),
  variation("forced-colors-light"),
  variation("forced-colors-dark"),
  variation("narrow"),
  variation("touch"),
] as const;

export const variationOf = (page: AuditedPage): Name | undefined =>
  variations.find(
    ({ context }) =>
      context.colorScheme === page.scheme &&
      (context.reducedMotion === "reduce") === page.reducedMotion &&
      (context.forcedColors === "active") === page.forcedColors &&
      (context.hasTouch ? "coarse" : "fine") === page.pointer &&
      context.viewport.width === page.width &&
      context.viewport.height === page.height,
  )?.name;
