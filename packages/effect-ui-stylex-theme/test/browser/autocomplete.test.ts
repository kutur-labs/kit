// Runs in Chromium: the themed Autocomplete's look by state, as the browser computes it. It
// shares the Combobox's look, which test/browser/combobox.test.ts measures part by part, so this
// file holds what an autocomplete draws with it: a clear button alone or before a trigger, the
// popup, the highlighted item and the status line.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Tags } from "../app/tags.ts";
import { colorOf, container, isClear, media, transitions } from "./page.ts";

const input = page.getByRole("combobox", { name: "Tag" });

const option = (name: string) => page.getByRole("option", { name }).element();

const popupOf = (root: Element) => root.querySelector<HTMLElement>("[role=listbox]")?.parentElement;

const mounted = (props: Readonly<{ trigger: boolean }>) =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Tags, props, root);

    return root;
  });

// Typed, which opens the popup on the tags that match, at rest.
const typed = (root: Element, text: string) =>
  Effect.gen(function* () {
    // The pointer rests where the test before left it, which may be where the list opens: an item
    // that shows under it would be highlighted.
    yield* Effect.promise(() => input.hover());
    yield* Effect.promise(() => input.fill(text));
    yield* Effect.promise(() => expect.element(page.getByRole("listbox")).toBeVisible());
    yield* Effect.promise(() =>
      expect
        .poll(() => {
          const { opacity, scale } = getComputedStyle(popupOf(root) ?? root);

          return `${opacity} ${scale}`;
        })
        .toBe("1 none"),
    );
  });

const fade = (duration: string) =>
  media.reducedMotion ? [`opacity ${duration}`] : [`opacity ${duration}`, `scale ${duration}`];

it.live("leaves the input's end to the clear button alone, once there is text to clear", () =>
  Effect.gen(function* () {
    const root = yield* mounted({ trigger: false });
    const field = input.element();
    const start = Number.parseFloat(getComputedStyle(field).paddingInlineStart);

    // No button yet: the text may run to the field's end.
    expect(Number.parseFloat(getComputedStyle(field).paddingInlineEnd)).toBe(start);

    yield* typed(root, "s");

    const clear = page.getByRole("button", { name: "Clear" }).element().getBoundingClientRect();

    expect(field.getBoundingClientRect().right - clear.right).toBe(0);
    expect(Number.parseFloat(getComputedStyle(field).paddingInlineEnd)).toBe(clear.width);
  }),
);

it.live("stands the clear button before a trigger, whose chevron turns while the popup shows", () =>
  Effect.gen(function* () {
    const root = yield* mounted({ trigger: true });
    const field = input.element();
    // Read anew each time: the page draws the trigger again once the clear button stands before it.
    const iconOf = () => root.querySelector("button[aria-label='Show tags'] > span") ?? root;

    expect(getComputedStyle(iconOf()).rotate).toBe("none");

    yield* typed(root, "s");

    const clear = page.getByRole("button", { name: "Clear" }).element().getBoundingClientRect();
    const button = (iconOf().parentElement ?? root).getBoundingClientRect();

    yield* Effect.promise(() =>
      expect.poll(() => getComputedStyle(iconOf()).rotate).toBe("180deg"),
    );
    expect(field.getBoundingClientRect().right - button.right).toBe(0);
    expect(button.left - clear.right).toBe(0);
    expect(Number.parseFloat(getComputedStyle(field).paddingInlineEnd)).toBe(2 * button.width);
  }),
);

it.live("fades and scales the popup in under the input, as wide as it, and out faster", () =>
  Effect.gen(function* () {
    const { drain } = yield* transitions;
    const root = yield* mounted({ trigger: false });

    yield* typed(root, "s");

    const popup = popupOf(root);
    const box = popup?.getBoundingClientRect();
    const anchor = input.element().getBoundingClientRect();

    expect(drain()(popup)).toEqual(fade("0.15s"));
    expect(box?.width).toBe(anchor.width);
    expect((box?.top ?? 0) - anchor.bottom).toBe(4);

    yield* Effect.promise(() => userEvent.keyboard("{Escape}"));
    yield* Effect.promise(() =>
      expect.poll(() => root.querySelector("[popover]")?.matches(":popover-open")).toBe(false),
    );
    expect(drain()(popup)).toEqual(fade("0.1s"));
  }),
);

it.live(
  "fills the highlighted suggestion, dims a disabled one, and counts them in a muted line",
  () =>
    Effect.gen(function* () {
      const root = yield* mounted({ trigger: false });

      yield* typed(root, "s");

      const fillOf = (name: string) => getComputedStyle(option(name)).backgroundColor;
      const status = page.getByText("3 of 4 tags").element();

      expect(isClear(fillOf("schema"))).toBe(true);
      expect(getComputedStyle(option("scope")).opacity).toBe("0.5");
      expect(getComputedStyle(option("stream")).opacity).toBe("1");
      expect(status.getBoundingClientRect().top).toBeGreaterThanOrEqual(
        option("stream").getBoundingClientRect().bottom,
      );

      // Forced colors draw every text in one color.
      if (!media.forcedColors) expect(getComputedStyle(status).color).toBe(colorOf("muted"));

      yield* Effect.promise(() => userEvent.keyboard("{ArrowDown}"));
      yield* Effect.promise(() => expect.poll(() => isClear(fillOf("schema"))).toBe(false));
      yield* Effect.promise(() => expect.element(input).toHaveFocus());
      expect(getComputedStyle(option("schema")).outlineStyle).toBe("none");
    }),
);

it.live("shows the message for a text that matches no tag, and no status line then", () =>
  Effect.gen(function* () {
    const root = yield* mounted({ trigger: false });

    yield* Effect.promise(() => input.fill("zzz"));
    yield* Effect.promise(() => expect.element(page.getByText("No tag matches.")).toBeVisible());

    const status = popupOf(root)?.lastElementChild ?? root;

    // The status line stays in the page as a live region and takes no room while it is empty.
    expect(status.textContent).toBe("");
    expect(status.getBoundingClientRect().height).toBe(0);
  }),
);
