// Runs in Chromium: NumberField as a user drives it, with its buttons, the keyboard and a drag,
// and what only layout shows: the buttons fill the caps, their marks are where icons would be,
// and the field keeps its size as a button gives out at a bound.

import { it } from "@effect/vitest";
import { Effect } from "effect";
import { BrowserHost } from "effect/ui/html";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Seats } from "../app/seats.ts";
import {
  colorOf,
  container,
  eventually,
  focusByKeyboard,
  media,
  ringOf,
  heightOf,
} from "./page.ts";

type Props = typeof Seats.props.Type;

const seats = page.getByRole("textbox", { name: "Seats" });

// What a text field holds, as the page reads it.
const valueOf = (element: Element) => (element instanceof HTMLInputElement ? element.value : "");

const decrease = page.getByRole("button", { name: "Decrease" });

const increase = page.getByRole("button", { name: "Increase" });

const mounted = (props: Props) =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Seats, props, root);

    return root;
  });

const reported = (root: Element) => root.querySelector("output")?.textContent;

const box = (element: Element) => JSON.stringify(element.getBoundingClientRect());

it.live("steps with its buttons up to the bound, where the button gives out", () =>
  Effect.gen(function* () {
    const root = yield* mounted({ value: 3 });
    const field = box(seats.element());

    yield* Effect.promise(() => increase.click());
    yield* eventually(() => reported(root), "4 of 5 seats");
    yield* Effect.promise(() => increase.click());
    yield* eventually(() => valueOf(seats.element()), "5");
    // At the bound the button dims and takes no pointer. Nothing moves.
    yield* eventually(() => getComputedStyle(increase.element()).opacity, "0.5");
    expect(increase.element().getAttribute("aria-disabled")).toBe("true");
    expect(getComputedStyle(increase.element()).pointerEvents).toBe("none");
    expect(box(seats.element())).toBe(field);

    yield* Effect.promise(() => decrease.click());
    yield* eventually(() => reported(root), "4 of 5 seats");
    yield* eventually(() => getComputedStyle(increase.element()).opacity, "1");
    // The form's value follows, in the hidden input.
    expect(root.querySelector<HTMLInputElement>('input[name="seats"]')?.value).toBe("4");
  }),
);

it.live("steps with the arrow keys, and goes to the bounds with Home and End", () =>
  Effect.gen(function* () {
    const root = yield* mounted({ value: 3 });

    seats.element().focus();
    yield* Effect.promise(() => userEvent.keyboard("{ArrowDown}"));
    yield* eventually(() => valueOf(seats.element()), "2");
    yield* Effect.promise(() => userEvent.keyboard("{End}"));
    yield* eventually(() => valueOf(seats.element()), "5");
    yield* Effect.promise(() => userEvent.keyboard("{ArrowUp}{Home}"));
    yield* eventually(() => valueOf(seats.element()), "1");
    expect(reported(root)).toBe("1 of 5 seats");
  }),
);

it.live("keeps a typed number within the bounds, and empties with the text", () =>
  Effect.gen(function* () {
    const root = yield* mounted({ value: 3 });

    yield* Effect.promise(() => seats.fill("9"));
    seats.element().blur();
    yield* eventually(() => valueOf(seats.element()), "5");
    expect(reported(root)).toBe("5 of 5 seats");

    yield* Effect.promise(() => seats.fill(""));
    seats.element().blur();
    yield* eventually(() => reported(root), "No seats");
  }),
);

it.live("changes the number with a drag across the label", () =>
  Effect.gen(function* () {
    yield* mounted({ value: 3 });

    const label = page.getByText("Seats", { exact: true }).element();
    const area = label.parentElement ?? label;

    expect(getComputedStyle(area).cursor).toBe("ew-resize");

    // The drag as the browser reports it to the area: a press, moves while it is held, and the
    // release. The pointer lock it asks for is the browser's to grant.
    const { left, top, height } = label.getBoundingClientRect();
    const at = { clientX: left + 4, clientY: top + height / 2, pointerId: 1, bubbles: true };

    area.dispatchEvent(new PointerEvent("pointerdown", { ...at, button: 0, buttons: 1 }));

    for (const step of [1, 2, 3, 4, 5, 6, 7, 8]) {
      document.dispatchEvent(
        new PointerEvent("pointermove", {
          ...at,
          clientX: at.clientX - step * 5,
          movementX: -5,
          buttons: 1,
        }),
      );
    }

    document.dispatchEvent(new PointerEvent("pointerup", { ...at, clientX: at.clientX - 40 }));

    yield* eventually(() => valueOf(seats.element()), "1");
  }),
);

it.live(
  "fills each cap with a button, its mark where an icon would be, and centres the number",
  () =>
    Effect.gen(function* () {
      yield* mounted({ value: 3 });

      const field = seats.element().getBoundingClientRect();
      const minus = decrease.element().getBoundingClientRect();
      const plus = increase.element().getBoundingClientRect();
      const minusMark = decrease.element().querySelector("svg")?.getBoundingClientRect();
      const plusMark = increase.element().querySelector("svg")?.getBoundingClientRect();
      const height = heightOf("md");
      const cap = (height - 18) / 2;

      expect(field.height).toBe(height);
      expect([minus.left, minus.width, minus.height]).toEqual([field.left, height, height]);
      expect([plus.right, plus.width, plus.height]).toEqual([field.right, height, height]);
      expect([(minusMark?.left ?? 0) - field.left, field.right - (plusMark?.right ?? 0)]).toEqual([
        cap,
        cap,
      ]);
      expect(minusMark?.width).toBe(18);
      expect(getComputedStyle(seats.element()).textAlign).toBe("center");
      // The text keeps a gap from each mark.
      expect(getComputedStyle(seats.element()).paddingLeft).toBe(`${cap + 18 + 6}px`);
    }),
);

it.live("draws a field: its fill, the number in the text color and no border", () =>
  Effect.gen(function* () {
    yield* mounted({ value: 3 });

    const computed = getComputedStyle(seats.element());

    if (!media.forcedColors) expect(computed.backgroundColor).toBe(colorOf("field"));
    expect(computed.color).toBe(colorOf("fg"));
    expect(computed.borderTopWidth).toBe("0px");
    expect(computed.fontVariantNumeric).toBe("tabular-nums");
  }),
);

it.live("shows the ring on the focused input, in the danger color while it is invalid", () =>
  Effect.gen(function* () {
    yield* mounted({ value: null, invalid: true });

    expect(seats.element().getAttribute("aria-invalid")).toBe("true");
    expect(ringOf(seats.element(), "danger")).toBeUndefined();
    yield* focusByKeyboard(seats.element());
    expect(ringOf(seats.element(), media.forcedColors ? "ring" : "danger")).toBe("outside");
  }),
);

it.live("steps nothing in a read-only field, which takes focus, and dims its buttons", () =>
  Effect.gen(function* () {
    yield* mounted({ value: 5, readOnly: true });

    seats.element().focus();
    expect(document.activeElement).toBe(seats.element());
    yield* Effect.promise(() => userEvent.keyboard("{ArrowDown}"));
    decrease.element().dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(seats.element()).toHaveValue("5");
    expect(getComputedStyle(decrease.element()).opacity).toBe("0.5");
    expect(getComputedStyle(seats.element()).opacity).toBe("1");
    // The area no longer offers a drag.
    expect(
      getComputedStyle(
        page.getByText("Seats", { exact: true }).element().parentElement ?? document.body,
      ).cursor,
    ).toBe("auto");
  }),
);

it.live("dims a disabled field and takes it out of the tab order", () =>
  Effect.gen(function* () {
    yield* mounted({ value: 2, disabled: true });

    expect(seats.element()).toBeDisabled();
    expect(getComputedStyle(seats.element()).opacity).toBe("0.5");
    expect(getComputedStyle(decrease.element()).opacity).toBe("0.5");
  }),
);
