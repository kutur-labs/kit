// Runs in Chromium: the Collapsible's trigger and panel, the chevron's turn, and a panel hidden
// until find-in-page reveals a match in it, whose look keys on the attribute the browser removes.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Faq, gifts } from "../app/faq.ts";
import {
  container,
  eventually,
  isClear,
  media,
  settle,
  transitions,
  htmlElement,
  heightOf,
  idle,
  sized,
  weightOf,
  colorOf,
} from "./page.ts";

const trigger = () => htmlElement(page.getByRole("button", { name: gifts.title }));

const answer = (root: Element) =>
  [...root.querySelectorAll("p")].find((paragraph) => paragraph.textContent === gifts.answer);

it.live("draws the trigger quiet, as wide as its root, the label at its start", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Faq, { open: [], gifts: false }, root);

    const button = trigger();
    const label = document.createRange();
    label.selectNodeContents(button.firstChild ?? button);

    // A ghost control: no fill at rest, and no edge.
    expect(isClear(getComputedStyle(button).backgroundColor)).toBe(true);
    expect(button.getBoundingClientRect().width).toBe(
      button.parentElement?.getBoundingClientRect().width,
    );
    // A cap and a gap in: half of what the control's height leaves around its line, and 6px.
    expect(label.getBoundingClientRect().left - button.getBoundingClientRect().left).toBe(
      (heightOf("md") - sized.md.line) / 2 + 6,
    );
  }),
);

it.live("opens and closes on a press, turning the chevron, which snaps under reduced motion", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const { drain } = yield* transitions;

    yield* BrowserHost.mountEffect(Faq, { open: [], gifts: false }, root);

    const chevron = trigger().querySelector("span");

    yield* Effect.promise(() => page.elementLocator(trigger()).click());
    yield* eventually(() => getComputedStyle(chevron ?? root).rotate, "180deg");
    yield* eventually(() => answer(root)?.checkVisibility(), true);
    expect(drain()(chevron)).toEqual(media.reducedMotion ? [] : ["rotate 0.15s"]);
    // The panel's text is secondary: quiet by its weight and its color, as a caption is.
    expect(getComputedStyle(answer(root) ?? root).fontWeight).toBe(weightOf("quiet"));
    expect(getComputedStyle(answer(root) ?? root).color).toBe(colorOf("fgMuted"));
    expect(getComputedStyle(trigger()).fontWeight).not.toBe(weightOf("quiet"));

    yield* Effect.promise(() => page.elementLocator(trigger()).click());
    yield* eventually(() => answer(root), undefined);
    expect(trigger().getAttribute("aria-expanded")).toBe("false");
  }),
);

it.live("opens a panel hidden until found when the browser finds a match in it", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Faq, { open: [], gifts: false, findable: true }, root);
    // A search comes after the page is up. Fired at once, the match can arrive before the panel's
    // mount listens for it, or before the mount reads its args, and its fallback hides the panel
    // again. That fallback can still beat the open on a machine too slow to render it within a
    // frame: an @effect/ui-kit race this wait does not cover.
    yield* idle;

    const panel = answer(root)?.parentElement;

    expect(panel?.getAttribute("hidden")).toBe("until-found");
    expect(trigger().getAttribute("aria-expanded")).toBe("false");

    // What find-in-page does: the browser removes `hidden` and fires `beforematch`, and
    // @effect/ui-kit removes the first frame's attribute before the view renders again.
    panel?.removeAttribute("hidden");
    panel?.dispatchEvent(new Event("beforematch"));
    yield* settle;

    // The match has its height from the first frame on, so the browser can scroll to it.
    expect(panel?.getBoundingClientRect().height).toBeGreaterThan(20);
    yield* eventually(() => trigger().getAttribute("aria-expanded"), "true");
    yield* eventually(() => getComputedStyle(panel ?? root).opacity, "1");
  }),
);

it.live("takes no press while disabled, and dims the trigger", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Faq, { open: [], gifts: false, disabled: true }, root);

    trigger().click();
    yield* settle;

    expect(getComputedStyle(trigger()).opacity).toBe("0.5");
    expect(trigger().getAttribute("aria-expanded")).toBe("false");
    expect(answer(root)).toBeUndefined();
  }),
);
