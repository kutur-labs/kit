// Runs in Chromium: the Collapsible's trigger and panel, the chevron's turn, and a panel hidden
// until find-in-page reveals a match in it, whose look keys on the attribute the browser removes.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Faq, gifts } from "../app/faq.ts";
import { container, eventually, isClear, media, settle, transitions, htmlElement } from "./page.ts";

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
    // A cap and a gap in: `(36 - 18) / 2 + 6`, or `(44 - 18) / 2 + 6` under a finger.
    expect(label.getBoundingClientRect().left - button.getBoundingClientRect().left).toBe(
      media.coarse ? 19 : 15,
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

    yield* Effect.promise(() => page.elementLocator(trigger()).click());
    yield* eventually(() => answer(root), undefined);
    expect(trigger().getAttribute("aria-expanded")).toBe("false");
  }),
);

it.live("opens a panel hidden until found when the browser finds a match in it", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Faq, { open: [], gifts: false, findable: true }, root);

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
