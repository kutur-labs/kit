// Runs in Chromium: the themed PreviewCard's link, which follows whether its card shows, the
// card's fade, which keys on the transition status and the `instant` @effect/ui-kit gives it, and
// its arrow.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Article } from "../app/article.ts";
import { colorOf, container, media, raised, surfaceOf, transitions } from "./page.ts";
import { arrowAt, facing } from "./popup.ts";

const link = page.getByRole("link", { name: "typography" });

const card = page.getByText("The art of arranging type.");

const popupOf = (root: Element) => root.querySelector('[id$="-popup"]');

// At rest: the first frame's look is gone, and the fade and the scale have run.
const settled = (root: Element) =>
  Effect.promise(() =>
    expect
      .poll(() => {
        const { opacity, scale } = getComputedStyle(popupOf(root) ?? root);

        return `${opacity} ${scale}`;
      })
      .toBe("1 none"),
  );

// motion.fast on the way in and motion.instant on the way out. Under reduced motion the card
// still fades and no longer scales.
const fadeAndScale = (duration: string) =>
  media.reducedMotion ? [`opacity ${duration}`] : [`opacity ${duration}`, `scale ${duration}`];

it.live("fades and scales the card in, and out faster", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const { drain } = yield* transitions;

    yield* BrowserHost.mountEffect(Article, {}, root);
    yield* Effect.promise(() => link.hover());
    yield* Effect.promise(() => expect.element(card).toBeVisible());
    yield* settled(root);

    const popup = popupOf(root);

    expect(drain()(popup)).toEqual(fadeAndScale("0.15s"));
    expect(surfaceOf(popup ?? root)).toEqual(raised());

    yield* Effect.promise(() => userEvent.unhover(link));
    yield* Effect.promise(() => expect.element(card).not.toBeInTheDocument());

    expect(drain()(popup)).toEqual(fadeAndScale("0.1s"));
  }),
);

it.live("underlines the link in the control color, and in the text's while its card shows", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Article, {}, root);

    const style = getComputedStyle(link.element());

    expect(style.textDecorationLine).toBe("underline");
    expect(style.textDecorationColor).toBe(colorOf("control"));

    yield* Effect.promise(() => link.hover());
    yield* Effect.promise(() => expect.element(card).toBeVisible());
    yield* settled(root);
    // The pointer is on the card, so the link shows no hover style of its own.
    yield* Effect.promise(() => userEvent.hover(card));

    // The underline leaves the control color for the link's own, which is the color of the text
    // around it. Forced colors paint a link and its underline in the system's link color, and the
    // computed underline is neither that nor the text's, so there only the change is measured.
    const around = getComputedStyle(link.element().parentElement ?? root).color;

    yield* Effect.promise(() =>
      expect.poll(() => style.textDecorationColor).not.toBe(colorOf("control")),
    );

    if (!media.forcedColors) {
      expect(style.textDecorationColor).toBe(around);
    }

    yield* Effect.promise(() => expect.element(card).toBeVisible());
  }),
);

it.live("shows the card at once when keyboard focus opens it, with its arrow at the link", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const { drain } = yield* transitions;

    yield* BrowserHost.mountEffect(Article, {}, root);
    drain();
    yield* Effect.promise(() => userEvent.tab());
    yield* Effect.promise(() => expect.element(card).toBeVisible());
    yield* settled(root);

    const popup = popupOf(root) ?? root;

    // @effect/ui-kit marks the change as instant, and the card takes no time for it.
    expect(drain()(popup)).toEqual([]);

    // @effect/ui-kit places the arrow along the edge in the browser, a frame after it shows.
    yield* Effect.promise(() =>
      expect
        .poll(() => arrowAt(root.querySelector('[id$="-arrow"]') ?? root, popup))
        .toEqual({ edges: [facing(popup)], tip: facing(popup) }),
    );
  }),
);

it.live("hides the card while its link is scrolled out of view", () =>
  Effect.gen(function* () {
    const root = yield* container();

    // Room to scroll the link out of the window.
    root.style.paddingBlockEnd = "300vh";
    yield* BrowserHost.mountEffect(Article, {}, root);
    yield* Effect.promise(() => userEvent.tab());
    yield* Effect.promise(() => expect.element(card).toBeVisible());

    const positioner = root.querySelector('[id$="-positioner"]') ?? root;

    expect(getComputedStyle(positioner).visibility).toBe("visible");

    scrollTo(0, innerHeight * 2);
    yield* Effect.promise(() =>
      expect.poll(() => getComputedStyle(positioner).visibility).toBe("hidden"),
    );
    scrollTo(0, 0);
  }),
);
