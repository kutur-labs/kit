// Runs in Chromium: OTPField as a user types a code into it, and its slots as the browser lays
// them out: squares of the field's height a gap apart, each a field with the library's ring.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Code } from "../app/code.ts";
import {
  colorOf,
  container,
  eventually,
  focusByKeyboard,
  heightOf,
  media,
  ringOf,
} from "./page.ts";

type Props = typeof Code.props.Type;

const mounted = (props: Props) =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Code, props, root);

    return root;
  });

// The slots a user sees, in order: @effect/ui-kit adds a hidden input of its own for the form.
const slots = (root: Element) =>
  Array.from(root.querySelectorAll<HTMLInputElement>("[role=group] > input:not([aria-hidden])"));

const code = (root: Element) =>
  slots(root)
    .map((slot) => slot.value)
    .join("");

const reported = (root: Element) => root.querySelector("output")?.textContent;

it.live("takes a digit to a slot, moves on, and says when the code is whole", () =>
  Effect.gen(function* () {
    const root = yield* mounted({ value: "" });

    expect(reported(root)).toBe("0 of 6 digits.");
    // The label focuses the first slot.
    yield* Effect.promise(() => page.getByText("Verification code", { exact: true }).click());
    expect(document.activeElement).toBe(slots(root)[0]);

    yield* Effect.promise(() => userEvent.keyboard("123"));
    yield* eventually(() => reported(root), "3 of 6 digits.");
    yield* eventually(() => document.activeElement === slots(root)[3], true);
    yield* Effect.promise(() => userEvent.keyboard("456"));
    yield* eventually(() => reported(root), "Code entered.");
    expect(code(root)).toBe("123456");

    yield* Effect.promise(() => userEvent.keyboard("{Backspace}"));
    yield* eventually(() => reported(root), "5 of 6 digits.");
    expect(code(root)).toBe("12345");
  }),
);

it.live("drops a letter and says why", () =>
  Effect.gen(function* () {
    const root = yield* mounted({ value: "" });

    slots(root)[0]?.focus();
    yield* Effect.promise(() => userEvent.keyboard("7a"));
    yield* eventually(() => reported(root), "Digits only.");
    expect(code(root)).toBe("7");
  }),
);

it.live("names each slot by the field's label and its place", () =>
  Effect.gen(function* () {
    yield* mounted({ value: "" });

    yield* Effect.promise(() =>
      expect.element(page.getByRole("textbox", { name: "Verification code 2 of 6" })).toBeVisible(),
    );
  }),
);

it.live("lays the slots out as squares of the field's height, a gap apart, the digit centred", () =>
  Effect.gen(function* () {
    const root = yield* mounted({ value: "4821" });
    const boxes = slots(root).map((slot) => slot.getBoundingClientRect());
    // A control's height, and 8px more than a pointer's target at least: 24px under a mouse and
    // 44px under a finger, which its round corners would otherwise take from it.
    const height = Math.max(heightOf("md"), (media.coarse ? 44 : 24) + 8);

    expect(boxes.map(({ height }) => height)).toEqual(Array(6).fill(height));
    // A narrow page shrinks a slot to its target before the row wraps; a finger's never shrinks.
    expect(boxes.every(({ width }) => width <= height && width >= (media.coarse ? 52 : 24))).toBe(
      true,
    );
    expect(Math.round((boxes[1]?.left ?? 0) - (boxes[0]?.right ?? 0))).toBe(6);

    const computed = getComputedStyle(slots(root)[0] ?? root);

    expect(computed.textAlign).toBe("center");
    expect(computed.borderTopWidth).toBe("0px");

    if (!media.forcedColors) expect(computed.backgroundColor).toBe(colorOf("field"));
  }),
);

it.live("shows the ring on the focused slot, in the danger color while the code is invalid", () =>
  Effect.gen(function* () {
    const root = yield* mounted({ value: "12", invalid: true });
    const slot = slots(root)[2];

    if (slot === undefined) throw new Error("The field draws no third slot.");

    yield* focusByKeyboard(slot);
    expect(ringOf(slot, media.forcedColors ? "ring" : "danger")).toBe("outside");
  }),
);

it.live("keeps a read-only code in the tab order and out of editing, and disables the other", () =>
  Effect.gen(function* () {
    const readOnly = yield* mounted({ value: "4821", readOnly: true });
    const first = slots(readOnly)[0];

    expect(first?.readOnly).toBe(true);
    first?.focus();
    yield* Effect.promise(() => userEvent.keyboard("{ArrowRight}"));
    yield* eventually(() => document.activeElement === slots(readOnly)[1], true);
    yield* Effect.promise(() => userEvent.keyboard("9"));
    expect(code(readOnly)).toBe("4821");

    const disabled = yield* mounted({ value: "4821", disabled: true });

    expect(slots(disabled).every((slot) => slot.disabled)).toBe(true);
    expect(getComputedStyle(slots(disabled)[0] ?? disabled).opacity).toBe("0.5");
  }),
);
