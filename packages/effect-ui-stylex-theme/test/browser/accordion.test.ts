// Runs in Chromium: the themed Accordion's items, whose panels open and leave as a
// Collapsible's, and its `orientation` and `disabled` states.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Faq } from "../app/faq.ts";
import { container, media, transitions } from "./page.ts";

const question = (name: string) => page.getByRole("button", { name });

// Under reduced motion the height snaps, which starts no transition, and the fade stays.
const moves = media.reducedMotion ? ["opacity 0s, 0.15s"] : ["height 0.15s", "opacity 0.15s"];

it.live("opens an item's panel over its height while the open one leaves", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const { drain } = yield* transitions;

    yield* BrowserHost.mountEffect(Faq, { orientation: "vertical", hiddenUntilFound: false }, root);

    const first = page.getByText("Three to five days.").element();

    // Open on the first render, which runs no transition.
    expect(first.getBoundingClientRect().height).toBeGreaterThan(20);
    drain();

    yield* Effect.promise(() => question("Can I return an item?").click());

    const second = page.getByText("Within thirty days.").element();

    yield* Effect.promise(() => expect.poll(() => first.isConnected).toBe(false));
    yield* Effect.promise(() => expect.poll(() => getComputedStyle(second).opacity).toBe("1"));

    const started = drain();

    expect(started(second)).toEqual(moves);
    // The item that leaves fades. Its height moves only when the browser has computed the size
    // @effect/ui-kit gives it before the closed look arrives, which the two do not always leave
    // a frame for.
    expect(started(first)).toContain(moves.at(-1));
    expect(second.getBoundingClientRect().height).toBeGreaterThan(20);
    expect(second.scrollHeight).toBe(second.clientHeight);
  }),
);

for (const orientation of ["vertical", "horizontal"] as const) {
  it.live(`lays a ${orientation} accordion's items out along its orientation`, () =>
    Effect.gen(function* () {
      yield* BrowserHost.mountEffect(
        Faq,
        { orientation, hiddenUntilFound: false },
        yield* container(),
      );

      const first = question("How long does shipping take?").element().getBoundingClientRect();
      const closed = question("Can I return an item?").element();
      const second = closed.getBoundingClientRect();
      const item = closed.closest("h3")?.parentElement?.getBoundingClientRect();

      // A closed item is its trigger over a hairline: the heading around the trigger adds no
      // margin and no line of its own.
      expect([item?.top, item?.height]).toEqual([second.top, second.height + 1]);

      if (orientation === "vertical") {
        expect(second.left).toBe(first.left);
        expect(second.width).toBe(first.width);
        expect(second.top).toBeGreaterThan(first.bottom);
      } else {
        // Side by side, each with an equal share of the width.
        expect(second.top).toBe(first.top);
        expect(second.left).toBeGreaterThan(first.right);
        expect(Math.abs(second.width - first.width)).toBeLessThanOrEqual(1);
      }
    }),
  );
}

it.live("dims a disabled item's trigger", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Faq, { orientation: "vertical", hiddenUntilFound: false }, root);

    const [enabled, , disabled] = [...root.querySelectorAll("h3 > button")];

    expect(disabled?.textContent).toBe("Which sizes are there?");
    expect(getComputedStyle(enabled ?? root).opacity).toBe("1");
    expect(getComputedStyle(disabled ?? root).opacity).toBe("0.5");
  }),
);
