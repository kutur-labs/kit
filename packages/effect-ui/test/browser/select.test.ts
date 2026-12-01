// Runs in Chromium: the Select's look by state, as the browser computes it: the trigger's value
// and chevron, the list's transitions and the highlighted item.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Region } from "../app/region.ts";
import { colorOf, container, eventually, isClear, media, transitions } from "./page.ts";

const trigger = page.getByRole("combobox", { name: "Region" });

const option = (name: string) => page.getByRole("option", { name }).element();

const listOf = (root: Element) => root.querySelector<HTMLElement>("[role=listbox]");

const leftOf = (element: Element | null | undefined) => element?.getBoundingClientRect().left;

type Props = Readonly<{ aligned: boolean; value: string | null; disabled?: boolean }>;

const mounted = (props: Props) =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Region, { open: false, ...props }, root);

    return root;
  });

const opened = (props: Props) =>
  Effect.gen(function* () {
    const root = yield* mounted(props);

    yield* Effect.promise(() => trigger.click());
    yield* Effect.promise(() => expect.element(page.getByRole("listbox")).toBeVisible());
    // At rest: the first frame's look is gone, and the fade and the scale have run.
    yield* eventually(() => {
      const { opacity, scale } = getComputedStyle(listOf(root) ?? root);

      return `${opacity} ${scale}`;
    }, "1 none");

    return root;
  });

// The list has left: its popover is no longer shown.
const closed = (root: Element) =>
  eventually(() => root.querySelector("[popover]")?.matches(":popover-open"), false);

const fade = (duration: string) => [`opacity ${duration}`];

const fadeAndScale = (duration: string) =>
  media.reducedMotion ? fade(duration) : [`opacity ${duration}`, `scale ${duration}`];

it.live("mutes the placeholder, and shows a picked label in the text color", () =>
  Effect.gen(function* () {
    const root = yield* opened({ aligned: false, value: null });
    const value = root.querySelector("[data-select-value]") ?? root;

    expect(value.textContent).toBe("Pick a region");

    // Forced colors draw both in one color.
    if (!media.forcedColors) expect(getComputedStyle(value).color).toBe(colorOf("fgMuted"));

    yield* Effect.promise(() => page.getByRole("option", { name: "Paris" }).click());
    yield* Effect.promise(() => expect.element(trigger).toHaveTextContent("Paris"));
    yield* closed(root);
    expect(getComputedStyle(value).color).toBe(colorOf("fg"));
  }),
);

it.live("keeps the trigger's fill, and turns its chevron over while the list shows", () =>
  Effect.gen(function* () {
    const root = yield* mounted({ aligned: false, value: "fra1" });
    const icon = root.querySelector("[role=combobox] > span[aria-hidden]") ?? root;
    const resting = getComputedStyle(trigger.element()).backgroundColor;

    expect(icon.querySelector("svg")).not.toBeNull();
    expect(getComputedStyle(icon).rotate).toBe("none");

    // Forced colors keep a translucent fill's alpha over the page's color.
    if (!media.forcedColors) expect(resting).toBe(colorOf("field"));

    yield* Effect.promise(() => trigger.click());
    yield* eventually(() => getComputedStyle(icon).rotate, "180deg");
    expect(getComputedStyle(trigger.element()).backgroundColor).toBe(resting);
  }),
);

it.live("dims a disabled trigger, which takes no pointer, and shows no list", () =>
  Effect.gen(function* () {
    const root = yield* mounted({ aligned: false, value: "fra1", disabled: true });
    const computed = getComputedStyle(trigger.element());

    expect(computed.opacity).toBe("0.5");
    expect(computed.pointerEvents).toBe("none");
    // The list's elements are in the page, in a popover that is not shown.
    expect(listOf(root)?.checkVisibility()).toBe(false);
  }),
);

it.live("fades and scales the list in beside the trigger, as wide as it, and out faster", () =>
  Effect.gen(function* () {
    const { drain } = yield* transitions;
    const root = yield* opened({ aligned: false, value: "fra1" });
    const list = listOf(root);
    const box = list?.getBoundingClientRect();
    const anchor = trigger.element().getBoundingClientRect();

    const item = option("Frankfurt").getBoundingClientRect();

    expect(drain()(list)).toEqual(fadeAndScale("0.15s"));
    // The list hangs its 4px padding out of both sides of the trigger, so an item is the
    // trigger's width, its label lies under the trigger's value and its tick under the chevron.
    expect([item.left, item.width]).toEqual([anchor.left, anchor.width]);
    expect([box?.left, box?.width]).toEqual([anchor.left - 4, anchor.width + 8]);
    expect(leftOf(option("Frankfurt").firstElementChild)).toBe(
      leftOf(root.querySelector("[data-select-value]")),
    );
    expect(leftOf(option("Frankfurt").querySelector("svg"))).toBe(
      leftOf(trigger.element().querySelector("svg")),
    );
    // The `sideOffset` the page asks for.
    expect((box?.top ?? 0) - anchor.bottom).toBe(4);

    yield* Effect.promise(() => userEvent.keyboard("{Escape}"));
    yield* closed(root);
    expect(drain()(list)).toEqual(fadeAndScale("0.1s"));
  }),
);

it.live("only fades a list laid over its trigger, which @effect/ui-kit measures", () =>
  Effect.gen(function* () {
    const { drain } = yield* transitions;
    const root = yield* opened({ aligned: true, value: "cdg1" });
    const list = listOf(root);

    // Over the trigger, @effect/ui-kit sets the scale aside inline while it measures, which
    // would start a transition of its own if the list still named the property.
    expect(list?.getAttribute("data-side")).toBe("none");
    expect(drain()(list)).toEqual(fade("0.15s"));
    // The selected item lies on the trigger's value, to the pixel.
    expect(leftOf(option("Paris").firstElementChild)).toBe(
      leftOf(root.querySelector("[data-select-value]")),
    );

    yield* Effect.promise(() => userEvent.keyboard("{Escape}"));
    yield* closed(root);
    expect(drain()(list)).toEqual(fade("0.1s"));
  }),
);

it.live("fills the highlighted item, and dims a disabled one", () =>
  Effect.gen(function* () {
    yield* mounted({ aligned: false, value: "fra1" });

    const fillOf = (name: string) => getComputedStyle(option(name)).backgroundColor;

    // Opened from the keyboard, the selected item has focus and the highlight.
    trigger.element().focus();
    yield* Effect.promise(() => userEvent.keyboard("{Enter}"));
    yield* Effect.promise(() =>
      expect.element(page.getByRole("option", { name: "Frankfurt" })).toHaveFocus(),
    );
    expect(isClear(fillOf("Frankfurt"))).toBe(false);
    expect(isClear(fillOf("Paris"))).toBe(true);
    expect(getComputedStyle(option("Tokyo")).opacity).toBe("0.5");
    expect(getComputedStyle(option("Paris")).opacity).toBe("1");

    // The arrow keys move the highlight, as the pointer does.
    yield* Effect.promise(() => userEvent.keyboard("{ArrowDown}"));
    yield* Effect.promise(() =>
      expect.element(page.getByRole("option", { name: "Paris" })).toHaveFocus(),
    );

    // Forced colors drop fills, so there the item takes the system's selection colors.
    if (!media.forcedColors) expect(fillOf("Paris")).toBe(colorOf("bgHover"));
    expect(isClear(fillOf("Paris"))).toBe(false);
    expect(isClear(fillOf("Frankfurt"))).toBe(true);
  }),
);
