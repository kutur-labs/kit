// Runs in Chromium: Toast's stack in the corner: where each toast lies, stacked at rest and
// spread under the pointer, how one leaves, and an error that stays with its action.

import { it } from "@effect/vitest";
import { Effect } from "effect";
import { BrowserHost } from "effect/ui/html";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Notices } from "../app/notices.ts";
import { colorOf, container, eventually, fillOf, media } from "./page.ts";

const save = page.getByRole("button", { name: "Save", exact: true });

const toasts = () =>
  [
    ...document.querySelectorAll<HTMLElement>(
      "[role=region] [role=dialog], [role=region] [role=alertdialog]",
    ),
  ].filter((toast) => !toast.hasAttribute("data-ending-style"));

// Every toast at rest: past its entry and done moving.
const settled = (count: number) =>
  eventually(
    () =>
      toasts().filter(
        (toast) =>
          !toast.hasAttribute("data-starting-style") && getComputedStyle(toast).opacity === "1",
      ).length,
    count,
  );

const mounted = Effect.gen(function* () {
  const root = yield* container();

  // No timeout: the toasts stay while the test looks at them.
  yield* BrowserHost.mountEffect(Notices, { timeout: 0 }, root);

  return root;
});

const sent = (count: number) =>
  Effect.gen(function* () {
    for (let index = 0; index < count; index++) yield* Effect.promise(() => save.click());
    yield* settled(count);
    yield* Effect.sleep("400 millis");
  });

it.live("shows a toast in the corner at the page's end, on the raised surface", () =>
  Effect.gen(function* () {
    yield* mounted;
    yield* sent(1);

    const [toast] = toasts();
    const box = toast?.getBoundingClientRect();
    const style = getComputedStyle(toast ?? document.body);

    expect(Math.round(innerWidth - (box?.right ?? 0))).toBe(16);
    expect(Math.round(innerHeight - (box?.bottom ?? 0))).toBe(16);
    expect(style.backgroundColor).toBe(fillOf("raised"));
    expect(style.borderTopWidth).toBe("0px");
    expect(style.boxShadow === "none").toBe(media.forcedColors);
    expect(toast?.textContent).toContain("Draft saved");
  }),
);

it.live("stacks the toasts behind the newest at rest, and spreads them under the pointer", () =>
  Effect.gen(function* () {
    yield* mounted;
    yield* sent(3);

    const [front, second, third] = toasts();
    const bottom = (toast: HTMLElement | undefined) => toast?.getBoundingClientRect().bottom ?? 0;

    // Stacked: each behind peeks out a step over the one in front, smaller, its text hidden.
    expect(bottom(front)).toBeGreaterThan(bottom(second));
    expect(bottom(second)).toBeGreaterThan(bottom(third));
    expect(bottom(front) - bottom(second)).toBeLessThan(20);
    expect(getComputedStyle(second ?? document.body).scale).not.toBe("none");
    expect(getComputedStyle(second?.firstElementChild ?? document.body).opacity).toBe("0");

    yield* Effect.promise(() => userEvent.hover(front ?? document.body));
    yield* Effect.sleep("600 millis");

    // Spread: a column, a gap apart, every toast's text shown.
    const spread = [front, second, third].map((toast) => toast?.getBoundingClientRect());

    expect(spread[0]?.top ?? 0).toBeGreaterThanOrEqual((spread[1]?.bottom ?? 0) + 7);
    expect(spread[1]?.top ?? 0).toBeGreaterThanOrEqual((spread[2]?.bottom ?? 0) + 7);
    expect(getComputedStyle(second?.firstElementChild ?? document.body).opacity).toBe("1");
  }),
);

it.live("closes a toast with its button and leaves the others, which close up", () =>
  Effect.gen(function* () {
    yield* mounted;
    yield* sent(2);

    const [front] = toasts();

    yield* Effect.promise(() =>
      userEvent.click(front?.querySelector("[aria-label=Dismiss]") ?? document.body),
    );
    yield* eventually(() => toasts().length, 1);
    expect(toasts()[0]?.textContent).toContain("Version 1");
  }),
);

it.live("keeps one toast for a save that fails again, in the danger color, with its action", () =>
  Effect.gen(function* () {
    const root = yield* mounted;
    const fail = page.getByRole("button", { name: "Fail to save" });

    yield* Effect.promise(() => fail.click());
    yield* Effect.promise(() => fail.click());
    yield* settled(1);

    const [toast] = toasts();
    const title = toast?.querySelector("[id$=title], [id*=title]") ?? document.body;
    const retry = page.getByRole("button", { name: "Retry" });

    // The second failure updates the toast in place, and its size moves to the new content. Under
    // load WebKit is still running those transitions when the toast first counts as settled, and
    // the title and the button are read mid-way: they are read once nothing in the toast moves.
    yield* eventually(() => toast?.getAnimations({ subtree: true }).length, 0);

    if (!media.forcedColors) expect(getComputedStyle(title).color).toBe(colorOf("danger"));

    // The buttons centre on the one line of text: no description, so no second row.
    const line = title.getBoundingClientRect();
    const button = retry.element().getBoundingClientRect();

    expect(toast?.contains(retry.element())).toBe(true);

    expect(
      Math.abs(line.top + line.height / 2 - (button.top + button.height / 2)),
    ).toBeLessThanOrEqual(1);

    yield* Effect.promise(() => retry.click());
    yield* eventually(() => root.querySelector("output")?.textContent, "Retried 1");
  }),
);

it.live("closes the focused toast with Escape", () =>
  Effect.gen(function* () {
    yield* mounted;
    yield* sent(1);

    toasts()[0]?.focus();
    yield* Effect.promise(() => userEvent.keyboard("{Escape}"));
    yield* eventually(() => toasts().length, 0);
  }),
);
