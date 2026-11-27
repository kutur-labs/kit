// Runs in Chromium: the themed Collapsible's panel, which opens from the starting style
// @effect/ui-kit marks and leaves on the `"ending"` transition status, and its chevron.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Faq } from "../app/faq.ts";
import { container, media, transitions } from "./page.ts";

const trigger = () => page.getByRole("button", { name: "Shipping details" });

const answer = "Standard shipping is free over fifty euros.";

// Under reduced motion the height snaps, which starts no transition, and the fade stays.
const moves = media.reducedMotion ? ["opacity 0s, 0.15s"] : ["height 0.15s", "opacity 0.15s"];

it.live("opens the panel over its height with a fade, and closes it the same way", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const { drain } = yield* transitions;

    yield* BrowserHost.mountEffect(Faq, { orientation: "vertical", hiddenUntilFound: false }, root);
    expect(root.textContent).not.toContain(answer);
    drain();

    yield* Effect.promise(() => trigger().click());

    const panel = page.getByText(answer).element();

    yield* Effect.promise(() => expect.poll(() => getComputedStyle(panel).opacity).toBe("1"));
    expect(drain()(panel)).toEqual(moves);
    // As tall as its text and the room the look keeps around it, and no taller.
    expect(panel.getBoundingClientRect().height).toBeGreaterThan(20);
    expect(panel.scrollHeight).toBe(panel.clientHeight);

    // @effect/ui-kit removes the panel once the transitions the closed look started have ended.
    // The panel fades as it leaves. Its height moves only when the browser has computed the size
    // @effect/ui-kit gives it before the closed look arrives, which the two do not always leave
    // a frame for.
    yield* Effect.promise(() => trigger().click());
    yield* Effect.promise(() => expect.poll(() => panel.isConnected).toBe(false));
    expect(drain()(panel)).toContain(moves.at(-1));
  }),
);

it.live("turns the trigger's chevron over while the panel is open", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(
      Faq,
      { orientation: "vertical", hiddenUntilFound: false },
      yield* container(),
    );

    const chevron = trigger().element().querySelector("svg") ?? document.body;
    const label = trigger().element().getBoundingClientRect();

    // At the trigger's end, past its label.
    expect(label.right - chevron.getBoundingClientRect().right).toBeLessThan(16);
    expect(getComputedStyle(chevron).rotate).toBe("none");

    yield* Effect.promise(() => trigger().click());
    yield* Effect.promise(() => expect.poll(() => getComputedStyle(chevron).rotate).toBe("180deg"));
  }),
);

it.live("gives a panel hidden until found its height as soon as find-in-page reveals it", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Faq, { orientation: "vertical", hiddenUntilFound: true }, root);

    const panel = page.getByText(answer).element();

    expect(panel.getAttribute("hidden")).toBe("until-found");
    expect(panel.getBoundingClientRect().height).toBe(0);

    // What the browser does for a match in the panel: the event, then it drops `hidden`.
    // @effect/ui-kit takes the starting style off in the event, before the view renders again,
    // and the browser scrolls to the match right after, which must have a box by then.
    // Sent until the collapsible answers: its listener is attached a while after it is mounted.
    yield* Effect.promise(() =>
      expect
        .poll(() => {
          panel.dispatchEvent(new Event("beforematch", { bubbles: true }));

          return panel.hasAttribute("data-starting-style");
        })
        .toBe(false),
    );
    panel.removeAttribute("hidden");

    expect(panel.getBoundingClientRect().height).toBeGreaterThan(20);
  }),
);
