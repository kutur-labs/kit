// Runs in Chromium: the themed Select's look by state, as the browser computes it: the trigger's
// value and chevron, the popup's transitions, the highlighted and the selected item, and the
// scroll arrows.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Language } from "../app/language.ts";
import { colorOf, container, isClear, media, transitions } from "./page.ts";

const trigger = page.getByRole("combobox", { name: "Language" });

const option = (name: string) => page.getByRole("option", { name }).element();

const popupOf = (root: Element) => root.querySelector<HTMLElement>("[role=listbox]")?.parentElement;

// The popup at rest: the first frame's look is gone, and the fade and the scale have run.
const settled = (root: Element) =>
  Effect.promise(() =>
    expect
      .poll(() => {
        const { opacity, scale } = getComputedStyle(popupOf(root) ?? root);

        return `${opacity} ${scale}`;
      })
      .toBe("1 none"),
  );

const mounted = (props: Readonly<{ aligned: boolean; disabled: boolean }>) =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Language, { ...props, short: false, initialLanguage: "" }, root);

    return root;
  });

const opened = (props: Readonly<{ aligned: boolean; disabled: boolean }>) =>
  Effect.gen(function* () {
    const root = yield* mounted(props);

    yield* Effect.promise(() => trigger.click());
    yield* Effect.promise(() => expect.element(page.getByRole("listbox")).toBeVisible());
    yield* settled(root);

    return root;
  });

// The popup has left: its popover is no longer shown.
const closed = (root: Element) =>
  Effect.promise(() =>
    expect.poll(() => root.querySelector("[popover]")?.matches(":popover-open")).toBe(false),
  );

const fade = (duration: string) =>
  media.reducedMotion ? [`opacity ${duration}`] : [`opacity ${duration}`, `scale ${duration}`];

it.live("mutes the placeholder, and shows a picked label in the text color", () =>
  Effect.gen(function* () {
    const root = yield* opened({ aligned: false, disabled: false });
    const value = root.querySelector("[data-select-value]") ?? root;

    expect(value.textContent).toBe("Pick a language");

    // Forced colors draw both in one color.
    if (!media.forcedColors) expect(getComputedStyle(value).color).toBe(colorOf("muted"));

    yield* Effect.promise(() => page.getByRole("option", { name: "Dutch" }).click());
    yield* Effect.promise(() => expect.element(trigger).toHaveTextContent("Dutch"));
    expect(getComputedStyle(value).color).toBe(colorOf("text"));
  }),
);

it.live("turns the trigger's chevron over while the popup shows", () =>
  Effect.gen(function* () {
    const root = yield* mounted({ aligned: false, disabled: false });
    const icon = root.querySelector("[role=combobox] > span[aria-hidden]") ?? root;

    expect(icon.querySelector("svg")).not.toBeNull();
    expect(getComputedStyle(icon).rotate).toBe("none");

    yield* Effect.promise(() => trigger.click());
    yield* Effect.promise(() => expect.poll(() => getComputedStyle(icon).rotate).toBe("180deg"));
  }),
);

it.live("dims a disabled trigger, which takes no pointer", () =>
  Effect.gen(function* () {
    yield* mounted({ aligned: false, disabled: true });

    const computed = getComputedStyle(trigger.element());

    expect(computed.opacity).toBe("0.5");
    expect(computed.pointerEvents).toBe("none");
  }),
);

it.live("fades and scales the popup in under the trigger, as wide as it, and out faster", () =>
  Effect.gen(function* () {
    const { drain } = yield* transitions;
    const root = yield* opened({ aligned: false, disabled: false });
    const popup = popupOf(root);
    const box = popup?.getBoundingClientRect();
    const anchor = trigger.element().getBoundingClientRect();

    expect(drain()(popup)).toEqual(fade("0.15s"));
    expect(box?.width).toBe(anchor.width);
    expect(box?.left).toBe(anchor.left);
    // The `sideOffset` the page asks for.
    expect((box?.top ?? 0) - anchor.bottom).toBe(4);

    yield* Effect.promise(() => userEvent.keyboard("{Escape}"));
    yield* closed(root);
    expect(drain()(popup)).toEqual(fade("0.1s"));
  }),
);

it.live(
  "fills the highlighted item, rings it from the keyboard only, and dims a disabled one",
  () =>
    Effect.gen(function* () {
      yield* opened({ aligned: false, disabled: false });

      const fillOf = (name: string) => getComputedStyle(option(name)).backgroundColor;

      expect(isClear(fillOf("Czech"))).toBe(true);
      expect(getComputedStyle(option("Portuguese")).opacity).toBe("0.5");
      expect(getComputedStyle(option("Polish")).opacity).toBe("1");

      // The pointer highlights the item under it, which takes focus without a ring.
      yield* Effect.promise(() => page.getByRole("option", { name: "Czech" }).hover());
      yield* Effect.promise(() => expect.element(option("Czech")).toHaveFocus());
      expect(isClear(fillOf("Czech"))).toBe(false);
      expect(getComputedStyle(option("Czech")).outlineStyle).toBe("none");

      yield* Effect.promise(() => userEvent.keyboard("{ArrowDown}"));
      yield* Effect.promise(() => expect.element(option("Danish")).toHaveFocus());
      expect(isClear(fillOf("Danish"))).toBe(false);
      expect(getComputedStyle(option("Danish")).outlineStyle).toBe("solid");

      // Forced colors fill the item with the accent, so there the ring takes another color.
      // Chromium paints a backplate behind text there unless the part opts out of the
      // adjustment, which would hide the fill behind the label.
      if (media.forcedColors) {
        expect(getComputedStyle(option("Danish")).outlineColor).not.toBe(fillOf("Danish"));
        expect(getComputedStyle(option("Danish")).forcedColorAdjust).toBe("none");
      } else {
        expect(getComputedStyle(option("Danish")).outlineColor).toBe(colorOf("accent"));
      }

      // The fill fades out of the item the highlight left, so it is clear once that has run.
      yield* Effect.promise(() => expect.poll(() => isClear(fillOf("Czech"))).toBe(true));
    }),
);

// One host a test: two of one component would share the ids @effect/ui-kit finds its elements by.
for (const dir of ["ltr", "rtl"] as const) {
  it.live(`ends a selected item in a drawn tick, after its label, in ${dir}`, () =>
    Effect.gen(function* () {
      const root = yield* container(dir);

      yield* BrowserHost.mountEffect(
        Language,
        { aligned: false, disabled: false, short: false, initialLanguage: "" },
        root,
      );
      yield* Effect.promise(() => trigger.click());
      yield* Effect.promise(() => page.getByRole("option", { name: "Dutch" }).click());
      yield* closed(root);
      yield* Effect.promise(() => trigger.click());
      yield* Effect.promise(() => expect.element(option("Dutch")).toHaveFocus());
      yield* settled(root);

      const item = option("Dutch");
      const tick = item.querySelector("svg");
      const label = item.querySelector("[data-select-item-text]")?.getBoundingClientRect();
      const mark = tick?.getBoundingClientRect();
      const around = item.getBoundingClientRect();

      // From the item's end edge to the tick's, and from the label's end to the tick's start.
      const fromEnd =
        dir === "ltr" ? around.right - (mark?.right ?? 0) : (mark?.left ?? 0) - around.left;

      const afterLabel =
        dir === "ltr"
          ? (mark?.left ?? 0) - (label?.right ?? 0)
          : (label?.left ?? 0) - (mark?.right ?? 0);

      expect(option("Danish").querySelector("svg")).toBeNull();
      expect(getComputedStyle(tick?.querySelector("path") ?? item).strokeDashoffset).toBe("0px");
      expect(fromEnd).toBeGreaterThan(0);
      expect(fromEnd).toBeLessThan(16);
      expect(afterLabel).toBeGreaterThanOrEqual(8);
    }),
  );
}

it.live("lays a scroll arrow over each edge the list can scroll past, the upper one turned", () =>
  Effect.gen(function* () {
    const root = yield* opened({ aligned: false, disabled: false });
    const popup = popupOf(root)?.getBoundingClientRect();
    // The panel's edge, which it draws under forced colors only.
    const edge = popupOf(root)?.clientTop ?? 0;
    const [up, down] = [...root.querySelectorAll<HTMLElement>("[data-direction]")];
    const list = page.getByRole("listbox").element();

    expect(up?.dataset["direction"]).toBe("up");
    // Each spans the popup inside its edge, at its own end.
    expect(up?.getBoundingClientRect().top).toBe((popup?.top ?? 0) + edge);
    expect(down?.getBoundingClientRect().bottom).toBe((popup?.bottom ?? 0) - edge);
    expect(up?.getBoundingClientRect().width).toBe((popup?.width ?? 0) - 2 * edge);
    expect(getComputedStyle(up ?? root).rotate).toBe("180deg");
    expect(getComputedStyle(down ?? root).rotate).toBe("none");

    // At its start the list scrolls down only, so the upper arrow, kept in the page, is hidden.
    expect(list.scrollHeight).toBeGreaterThan(list.clientHeight);
    yield* Effect.promise(() =>
      expect.poll(() => getComputedStyle(down ?? root).visibility).toBe("visible"),
    );
    expect(getComputedStyle(up ?? root).visibility).toBe("hidden");

    yield* Effect.promise(() => userEvent.keyboard("{End}"));
    yield* Effect.promise(() =>
      expect.poll(() => getComputedStyle(up ?? root).visibility).toBe("visible"),
    );
    yield* Effect.promise(() =>
      expect.poll(() => getComputedStyle(down ?? root).visibility).toBe("hidden"),
    );
  }),
);

it.live("lays the popup over the trigger without moving it sideways", () =>
  Effect.gen(function* () {
    const root = yield* opened({ aligned: true, disabled: false });

    yield* Effect.promise(() => page.getByRole("option", { name: "Dutch" }).click());
    yield* closed(root);
    yield* Effect.promise(() => trigger.click());
    yield* Effect.promise(() => expect.element(option("Dutch")).toHaveFocus());
    yield* settled(root);

    const popup = popupOf(root);
    const box = popup?.getBoundingClientRect();
    const anchor = trigger.element().getBoundingClientRect();

    expect(popup?.dataset["side"]).toBe("none");
    // @effect/ui-kit puts the selected item's label on the trigger's value, measuring the popup
    // on its first frame. The label is as far from the popup's edge as the value from the
    // trigger's, but for the trigger's 1px edge, which the panel has under forced colors only.
    expect((box?.left ?? 0) - anchor.left).toBe(media.forcedColors ? 0 : 1);
    expect(box?.width).toBe(anchor.width);
  }),
);
