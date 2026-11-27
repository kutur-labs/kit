// Runs in Chromium: the themed ScrollArea's scrollbars, which key on `orientation`, and show on
// the `hovering` and `scrolling` states, and the viewport's focus ring.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { userEvent } from "vitest/browser";

import { Log } from "../app/log.ts";
import { colorOf, container, media } from "./page.ts";

// The area's parts, once @effect/ui-kit has measured the overflow and drawn both scrollbars.
const area = (root: Element) =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(Log, {}, root);

    const viewport = root.querySelector("[aria-label='Release notes']") ?? root;
    const frame = viewport.parentElement ?? root;

    yield* Effect.promise(() =>
      expect.poll(() => frame.querySelectorAll(":scope > [data-orientation]").length).toBe(2),
    );

    const [vertical = root, horizontal = root] = frame.querySelectorAll(
      ":scope > [data-orientation]",
    );

    return { viewport, frame, vertical, horizontal };
  });

const opacityOf = (element: Element) => getComputedStyle(element).opacity;

it.live("draws a thin bar along the area's end and one along its bottom, each with a thumb", () =>
  Effect.gen(function* () {
    const { frame, vertical, horizontal } = yield* area(yield* container());
    const box = frame.getBoundingClientRect();
    const tall = vertical.getBoundingClientRect();
    const wide = horizontal.getBoundingClientRect();
    const tallThumb = vertical.firstElementChild ?? vertical;
    const wideThumb = horizontal.firstElementChild ?? horizontal;

    // The page gives the area a 1px edge, which the bars lie inside.
    expect([tall.width, box.right - tall.right]).toEqual([10, 1]);
    expect([wide.height, box.bottom - wide.bottom]).toEqual([10, 1]);
    expect(tall.height).toBeGreaterThan(wide.height);
    expect(wide.width).toBeGreaterThan(tall.width);

    // Each thumb is as thick as its bar less the bar's padding, and @effect/ui-kit sets its length.
    yield* Effect.promise(() =>
      expect.poll(() => tallThumb.getBoundingClientRect().height).toBeGreaterThan(6),
    );
    yield* Effect.promise(() =>
      expect.poll(() => wideThumb.getBoundingClientRect().width).toBeGreaterThan(6),
    );
    expect(tallThumb.getBoundingClientRect().width).toBe(6);
    expect(wideThumb.getBoundingClientRect().height).toBe(6);
    expect(getComputedStyle(tallThumb).backgroundColor).toBe(colorOf("control"));
  }),
);

it.live("shows a scrollbar while the viewport scrolls along it, and hides it after", () =>
  Effect.gen(function* () {
    const { viewport, vertical, horizontal } = yield* area(yield* container());

    // The pointer may rest anywhere in the page from the test before; away from the area.
    yield* Effect.promise(() => userEvent.unhover(viewport));
    yield* Effect.promise(() => expect.poll(() => opacityOf(vertical)).toBe("0"));

    // @effect/ui-kit takes a scroll for the user's after a key, the wheel or the pointer on the
    // viewport, and one a script makes for none.
    viewport.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    viewport.scrollTo({ top: 40 });
    yield* Effect.promise(() => expect.poll(() => opacityOf(vertical)).toBe("1"));
    expect(opacityOf(horizontal)).toBe("0");

    // @effect/ui-kit takes the state back half a second after the last scroll.
    yield* Effect.promise(() =>
      expect.poll(() => opacityOf(vertical), { timeout: 3000 }).toBe("0"),
    );
  }),
);

// A finger has no hover.
it.live.runIf(media.hover)("shows both scrollbars while the pointer is over the area", () =>
  Effect.gen(function* () {
    const { viewport, vertical, horizontal } = yield* area(yield* container());

    yield* Effect.promise(() => userEvent.unhover(viewport));
    yield* Effect.promise(() => expect.poll(() => opacityOf(vertical)).toBe("0"));

    yield* Effect.promise(() => userEvent.hover(viewport));
    yield* Effect.promise(() => expect.poll(() => opacityOf(vertical)).toBe("1"));
    yield* Effect.promise(() => expect.poll(() => opacityOf(horizontal)).toBe("1"));
  }),
);

it.live("draws the keyboard's focus ring inside the viewport, where a root cannot clip it", () =>
  Effect.gen(function* () {
    const { viewport } = yield* area(yield* container());

    expect(getComputedStyle(viewport).outlineStyle).toBe("none");

    // @effect/ui-kit makes a viewport that scrolls a tab stop: the page's first.
    yield* Effect.promise(() => userEvent.tab());
    expect(document.activeElement).toBe(viewport);

    const { outlineColor, outlineOffset, outlineStyle, outlineWidth } = getComputedStyle(viewport);

    expect([outlineStyle, outlineWidth, outlineOffset]).toEqual(["solid", "2px", "-2px"]);
    expect(outlineColor).toBe(colorOf("accent"));
  }),
);

it.live("lets the area shrink below what it holds, and scrolls it there", () =>
  Effect.gen(function* () {
    const { viewport, frame } = yield* area(yield* container());
    const main = frame.parentElement ?? frame;

    // The page is a grid, whose items are otherwise as wide as their content: 30rem here.
    expect(frame.getBoundingClientRect().right).toBeLessThanOrEqual(
      main.getBoundingClientRect().right,
    );
    expect(viewport.scrollWidth).toBeGreaterThan(viewport.clientWidth);
    expect(viewport.getBoundingClientRect().height).toBe(frame.clientHeight);
  }),
);
