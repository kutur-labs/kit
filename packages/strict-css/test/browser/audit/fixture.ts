// The audit's seeded pages: a page that passes every rule, which each case breaks in one place.
// Cases that measure colors set forced-color-adjust: none, so they read the same under forced
// colors; the Motion and State rules apply under reduced motion and forced colors alone.
import { Effect, Layer } from "effect";
import { onTestFinished } from "vitest";
import { page } from "vitest/browser";

import * as Audit from "../../../src/Audit.ts";

/** The seeded pages are drawn by hand, with no style module of a build: no statements to read. */
export const unread = Audit.layerStatementsNone({
  because: "the seeded pages draw with no style module of a build",
});

/** The Vitest host, with no statements. */
export const audited = Layer.mergeAll(Audit.layerVitest(page), unread);

export const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

export const forcedColors = matchMedia("(forced-colors: active)").matches;

export const isCoarse = matchMedia("(pointer: coarse)").matches;

export const passing = `<style>
  body { margin: 0; background: #fff; color: #000; font: 16px/1.5 sans-serif; }
  button { min-width: 44px; min-height: 44px; }
  :focus-visible { outline: 2px solid #000; outline-offset: 2px; }
  .own-colors { background: #fff; forced-color-adjust: none; }
  .visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
</style>`;

/** Draws the passing page with `html` in it, removed when the test finishes. */
export const render = (html: string): HTMLElement => {
  const fixture = document.body.appendChild(document.createElement("div"));
  // oxlint-disable-next-line kit/no-unsafe-html -- mounts the static HTML test fixture
  fixture.innerHTML = passing + html;
  onTestFinished(() => {
    fixture.remove();
  });

  return fixture;
};

export const element = (selector: string): HTMLElement => {
  const found = document.querySelector<HTMLElement>(selector);

  if (found === null) throw new Error(`The fixture has no ${selector}.`);

  return found;
};

export const afterFrames = async (count: number): Promise<void> => {
  for (let frame = 0; frame < count; frame += 1) {
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }
};

/** A run's findings as rule (the finding's tag), element and message, which a case compares whole. */
export const audit = (options?: Audit.Options) =>
  Audit.run(options).pipe(
    Effect.map((findings) =>
      findings.map(({ _tag: rule, at, message }) => ({ rule, at, message })),
    ),
  );

/** A run's findings as rule and reason, with what each measured. */
export const reasons = (options?: Audit.Options) =>
  Audit.run(options).pipe(
    Effect.map((findings) => findings.map(({ _tag: rule, reason }) => ({ rule, reason }))),
  );
