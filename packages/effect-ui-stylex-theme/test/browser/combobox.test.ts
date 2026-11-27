// Runs in Chromium: the themed Combobox's look by state, as the browser computes it: the buttons
// over the input's end and the room it leaves them, the popup's transitions, the highlighted and
// the selected item, and the chips.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Pantry } from "../app/pantry.ts";
import { colorOf, container, isClear, media, transitions } from "./page.ts";

const input = page.getByRole("combobox", { name: "Food" });

const option = (name: string) => page.getByRole("option", { name }).element();

const popupOf = (root: Element) => root.querySelector<HTMLElement>("[role=listbox]")?.parentElement;

type Props = Readonly<{
  multiple: boolean;
  disabled: boolean;
  readOnly: boolean;
  initialFood: ReadonlyArray<string>;
}>;

const plain: Props = { multiple: false, disabled: false, readOnly: false, initialFood: [] };

const mounted = (props: Props, dir: "ltr" | "rtl" = "ltr") =>
  Effect.gen(function* () {
    const root = yield* container(dir);

    yield* BrowserHost.mountEffect(Pantry, props, root);

    return root;
  });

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

const opened = (props: Props, dir: "ltr" | "rtl" = "ltr") =>
  Effect.gen(function* () {
    const root = yield* mounted(props, dir);

    yield* Effect.promise(() => input.click());
    yield* Effect.promise(() => expect.element(page.getByRole("listbox")).toBeVisible());
    yield* settled(root);

    return root;
  });

// Highlights and picks the second item, Banana, from the keyboard.
const pickBanana = Effect.promise(() => userEvent.keyboard("{ArrowDown}{ArrowDown}{Enter}"));

const fade = (duration: string) =>
  media.reducedMotion ? [`opacity ${duration}`] : [`opacity ${duration}`, `scale ${duration}`];

// One host a test: two of one component would share the ids @effect/ui-kit finds its elements by.
for (const dir of ["ltr", "rtl"] as const) {
  it.live(
    `lays the buttons over the input's end, which leaves room for as many as there are, in ${dir}`,
    () =>
      Effect.gen(function* () {
        const root = yield* opened(plain, dir);
        const field = input.element();
        const trigger = page.getByRole("button", { name: "Show food" }).element();
        const button = trigger.getBoundingClientRect().width;

        // From the input's end edge to an element's, on the side the direction puts the end.
        const fromEnd = (element: Element) => {
          const box = element.getBoundingClientRect();
          const around = field.getBoundingClientRect();

          return dir === "ltr" ? around.right - box.right : box.left - around.left;
        };

        // Nothing is selected, so the group holds the trigger alone.
        expect(root.querySelector("button[aria-label=Clear]")).toBeNull();
        expect(fromEnd(trigger)).toBe(0);
        expect(Number.parseFloat(getComputedStyle(field).paddingInlineEnd)).toBe(button);

        yield* pickBanana;
        yield* Effect.promise(() =>
          expect.element(page.getByRole("button", { name: "Clear" })).toBeVisible(),
        );

        const clear = page.getByRole("button", { name: "Clear" }).element();

        expect(fromEnd(clear)).toBe(button);
        expect(clear.getBoundingClientRect().width).toBe(button);
        expect(Number.parseFloat(getComputedStyle(field).paddingInlineEnd)).toBe(2 * button);
        // The buttons draw their marks alone, over the input's own fill and edge.
        expect(isClear(getComputedStyle(trigger).backgroundColor)).toBe(true);
        expect(getComputedStyle(trigger).borderTopStyle).toBe("none");
      }),
  );
}

it.live("turns the trigger's chevron over while the popup shows", () =>
  Effect.gen(function* () {
    const root = yield* mounted(plain);
    const icon = root.querySelector("button[aria-label='Show food'] > span") ?? root;

    expect(icon.querySelector("svg")).not.toBeNull();
    expect(getComputedStyle(icon).rotate).toBe("none");

    yield* Effect.promise(() => input.click());
    yield* Effect.promise(() => expect.poll(() => getComputedStyle(icon).rotate).toBe("180deg"));
  }),
);

it.live("dims a disabled input and its trigger, which takes no pointer", () =>
  Effect.gen(function* () {
    yield* mounted({ ...plain, disabled: true });

    const trigger = page.getByRole("button", { name: "Show food" }).element();

    expect(getComputedStyle(input.element()).opacity).toBe("0.5");
    expect(getComputedStyle(input.element()).cursor).toBe("not-allowed");
    expect(getComputedStyle(trigger).opacity).toBe("0.5");
    expect(getComputedStyle(trigger).pointerEvents).toBe("none");
  }),
);

it.live("draws a read-only input as a well, without the field's edge", () =>
  Effect.gen(function* () {
    yield* mounted({ ...plain, readOnly: true });

    const computed = getComputedStyle(input.element());

    expect(computed.cursor).toBe("default");
    // Forced colors draw a transparent edge in the system's color.
    expect(media.forcedColors || isClear(computed.borderTopColor)).toBe(true);
  }),
);

it.live("fades and scales the popup in under the input, as wide as its group, and out faster", () =>
  Effect.gen(function* () {
    const { drain } = yield* transitions;
    const root = yield* opened(plain);
    const popup = popupOf(root);
    const box = popup?.getBoundingClientRect();
    const anchor = input.element().getBoundingClientRect();

    expect(drain()(popup)).toEqual(fade("0.15s"));
    expect(box?.width).toBe(anchor.width);
    expect(box?.left).toBe(anchor.left);
    // The `sideOffset` the page asks for.
    expect((box?.top ?? 0) - anchor.bottom).toBe(4);

    yield* Effect.promise(() => userEvent.keyboard("{Escape}"));
    yield* Effect.promise(() =>
      expect.poll(() => root.querySelector("[popover]")?.matches(":popover-open")).toBe(false),
    );
    expect(drain()(popup)).toEqual(fade("0.1s"));
  }),
);

it.live(
  "fills the highlighted item while the ring stays on the input, and dims a disabled one",
  () =>
    Effect.gen(function* () {
      yield* opened(plain);

      const fillOf = (name: string) => getComputedStyle(option(name)).backgroundColor;

      expect(isClear(fillOf("Apple"))).toBe(true);
      expect(getComputedStyle(option("Cherry")).opacity).toBe("0.5");
      expect(getComputedStyle(option("Grape")).opacity).toBe("1");

      yield* Effect.promise(() => userEvent.keyboard("{ArrowDown}"));
      yield* Effect.promise(() => expect.poll(() => isClear(fillOf("Apple"))).toBe(false));
      // Focus stays in the input, which shows the ring; the item shows its fill alone.
      yield* Effect.promise(() => expect.element(input).toHaveFocus());
      expect(getComputedStyle(input.element()).outlineStyle).toBe("solid");
      expect(getComputedStyle(input.element()).outlineColor).toBe(colorOf("accent"));
      expect(getComputedStyle(option("Apple")).outlineStyle).toBe("none");
    }),
);

for (const dir of ["ltr", "rtl"] as const) {
  it.live(`ends a selected item in a drawn tick, at the item's end, in ${dir}`, () =>
    Effect.gen(function* () {
      yield* opened({ ...plain, initialFood: ["banana"] }, dir);
      const item = option("Banana");
      const mark = item.querySelector("svg")?.getBoundingClientRect();
      const around = item.getBoundingClientRect();

      const fromEnd =
        dir === "ltr" ? around.right - (mark?.right ?? 0) : (mark?.left ?? 0) - around.left;

      expect(option("Apple").querySelector("svg")).toBeNull();
      expect(getComputedStyle(item.querySelector("path") ?? item).strokeDashoffset).toBe("0px");
      expect(fromEnd).toBeGreaterThan(0);
      expect(fromEnd).toBeLessThan(16);
      // The tick is a box of its own, in the middle of the item's line.
      expect((mark?.top ?? 0) + (mark?.height ?? 0) / 2).toBeCloseTo(
        around.top + around.height / 2,
        0,
      );
    }),
  );
}

it.live("shows what is selected on one line that ends in an ellipsis, muted while nothing is", () =>
  Effect.gen(function* () {
    const empty = yield* mounted(plain);
    const chosen = () => page.getByTestId("chosen").element();

    expect(chosen().textContent).toBe("Nothing chosen");
    // Longer than its cell: one line of the page's font, cut short.
    expect(chosen().getBoundingClientRect().height).toBe(20);
    expect(chosen().scrollWidth).toBeGreaterThan(chosen().clientWidth);
    expect(getComputedStyle(chosen()).textOverflow).toBe("ellipsis");

    // Forced colors draw every text in one color.
    if (!media.forcedColors) expect(getComputedStyle(chosen()).color).toBe(colorOf("muted"));

    empty.remove();
    yield* mounted({ ...plain, initialFood: ["banana"] });

    expect(chosen().textContent).toBe("Banana");
    expect(getComputedStyle(chosen()).color).toBe(colorOf("text"));
  }),
);

it.live("shows the message for a text that matches nothing, in the popup", () =>
  Effect.gen(function* () {
    const root = yield* mounted(plain);
    const empty = root.querySelector("[role=listbox]")?.previousElementSibling ?? root;

    // Without its message the element takes no room.
    expect(empty.getBoundingClientRect().height).toBe(0);

    yield* Effect.promise(() => input.fill("zzz"));
    yield* Effect.promise(() => expect.element(page.getByText("Nothing matches.")).toBeVisible());
    expect(empty.getBoundingClientRect().height).toBeGreaterThan(0);

    // Forced colors draw every text in one color.
    if (!media.forcedColors) expect(getComputedStyle(empty).color).toBe(colorOf("muted"));
  }),
);

for (const dir of ["ltr", "rtl"] as const) {
  it.live(`draws each value of a combobox with several as a chip before the input, in ${dir}`, () =>
    Effect.gen(function* () {
      const root = yield* mounted({ ...plain, multiple: true, initialFood: ["banana"] }, dir);
      const remove = page.getByRole("button", { name: "Remove Banana" }).element();
      const chip = remove.parentElement ?? root;
      const box = chip.getBoundingClientRect();
      const field = input.element().getBoundingClientRect();
      const target = remove.getBoundingClientRect();
      const trigger = page.getByRole("button", { name: "Show food" }).element();

      // The chip stands before the input and is as tall as it: on its line, or on the line above
      // where the group has less room than the input asks for, as under a finger at 320px.
      if (matchMedia("(pointer: coarse)").matches) {
        expect(field.top).toBeGreaterThan(box.bottom);
      } else {
        expect(dir === "ltr" ? field.left - box.right : box.left - field.right).toBeGreaterThan(0);
        expect(box.top).toBe(field.top);
      }

      expect(box.height).toBe(field.height);
      expect(isClear(getComputedStyle(chip).backgroundColor)).toBe(false);
      expect(getComputedStyle(chip).borderTopWidth).toBe("1px");
      expect(getComputedStyle(chip).opacity).toBe("1");
      // Its remove button is a pointer target of its own: 24px, and 44px under a finger.
      expect(target.width).toBe(target.height);
      expect(target.width).toBeGreaterThanOrEqual(24);
      expect(getComputedStyle(remove).pointerEvents).toBe("auto");
      // The buttons stand on the input's line, at the group's end.
      expect(trigger.getBoundingClientRect().top).toBe(field.top);
    }),
  );
}

it.live("rings the chip the arrow keys move focus to", () =>
  Effect.gen(function* () {
    yield* mounted({ ...plain, multiple: true, initialFood: ["banana"] });

    const chip = page.getByRole("button", { name: "Remove Banana" }).element().parentElement;

    yield* Effect.promise(() => input.click());
    yield* Effect.promise(() => userEvent.keyboard("{ArrowLeft}"));
    expect(document.activeElement).toBe(chip);

    const { outlineColor, outlineStyle, outlineWidth } = getComputedStyle(chip ?? document.body);

    expect([outlineStyle, outlineWidth, outlineColor]).toEqual(["solid", "2px", colorOf("accent")]);
  }),
);

it.live("dims the chips of a disabled combobox, whose remove buttons take no pointer", () =>
  Effect.gen(function* () {
    yield* mounted({ ...plain, multiple: true, disabled: true, initialFood: ["banana"] });

    const remove = page.getByRole("button", { name: "Remove Banana", disabled: true }).element();

    expect(getComputedStyle(remove.parentElement ?? remove).opacity).toBe("0.5");
    expect(getComputedStyle(remove).pointerEvents).toBe("none");
  }),
);

// The page keys the chips and the input. Without keys, a chip drawn before the input takes the
// input's place among its siblings, and Effect UI builds another input, which has no focus.
it.live("keeps the input, and focus in it, as chips come and go", () =>
  Effect.gen(function* () {
    yield* opened({ ...plain, multiple: true, initialFood: ["banana"] });

    const field = input.element();

    yield* Effect.promise(() => page.getByRole("option", { name: "Apple" }).click());
    yield* Effect.promise(() =>
      expect.element(page.getByRole("button", { name: "Remove Apple" })).toBeInTheDocument(),
    );

    expect(input.element()).toBe(field);
    expect(document.activeElement).toBe(field);

    yield* Effect.promise(() => userEvent.keyboard("{Backspace}"));
    yield* Effect.promise(() =>
      expect.element(page.getByRole("button", { name: "Remove Apple" })).not.toBeInTheDocument(),
    );

    expect(input.element()).toBe(field);
    expect(document.activeElement).toBe(field);
  }),
);
