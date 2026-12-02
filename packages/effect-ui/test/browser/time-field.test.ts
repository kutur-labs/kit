// Runs in Chromium: the TimeField as the browser computes it: a time typed and committed in a
// Field, in a box as tall as every other field, with or without the clock in its start cap.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Meeting } from "../app/meeting.ts";
import {
  colorOf,
  container,
  eventually,
  focusByKeyboard,
  heightOf,
  media,
  ringOf,
} from "./page.ts";

type Props = typeof Meeting.props.Type;

const start = page.getByRole("textbox", { name: "Starts at" });

const mounted = (props: Partial<Props> = {}) =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Meeting, { start: null, ...props }, root);

    return root;
  });

// The text the input shows: a locale that counts twelve hours puts a narrow space before the half
// of the day.
const shown = () => {
  const element = start.element();

  return element instanceof HTMLInputElement ? element.value.replaceAll("\u202F", " ") : "";
};

it.live(
  "commits a typed time with Enter, writes it as the locale does, drops one that is not",
  () =>
    Effect.gen(function* () {
      const root = yield* mounted({ start: "14:30", locale: "en-US" });

      expect(shown()).toBe("2:30 PM");
      expect(start.element().getAttribute("placeholder")).toBe("hh:mm am");
      // The form's value is the time as `<input type="time">` submits it.
      expect(root.querySelector<HTMLInputElement>('input[name="start"]')?.value).toBe("14:30");

      // A 24-hour time is read in every locale, and written in the locale's.
      yield* Effect.promise(() => start.fill("16:45"));
      yield* Effect.promise(() => userEvent.keyboard("{Enter}"));
      yield* eventually(shown, "4:45 PM");
      expect(root.querySelector("output")?.textContent).toBe("16:45");

      yield* Effect.promise(() => start.fill("25:00"));
      // Focus leaves for the next field.
      yield* Effect.promise(() => userEvent.keyboard("{Tab}"));
      yield* eventually(shown, "4:45 PM");
      expect(root.querySelector("output")?.textContent).toBe("16:45");
    }),
);

it.live("takes the Field's verdict: a danger edge and ring, and the error under it", () =>
  Effect.gen(function* () {
    const root = yield* mounted({ start: "14:30", invalid: true });

    expect(start.element().getAttribute("aria-invalid")).toBe("true");
    expect(root.querySelector("[role=alert]")?.textContent).toBe(
      "Pick a time within opening hours.",
    );
    yield* focusByKeyboard(start.element());
    expect(ringOf(start.element(), media.forcedColors ? "ring" : "danger")).toBe("outside");
  }),
);

it.live("draws the time in the text color, a muted placeholder, as tall as an input", () =>
  Effect.gen(function* () {
    yield* mounted();

    expect(getComputedStyle(start.element()).color).toBe(colorOf("fg"));

    if (!media.forcedColors) {
      expect(getComputedStyle(start.element(), "::placeholder").color).toBe(colorOf("fgMuted"));
    }

    expect(start.element().getBoundingClientRect().height).toBe(heightOf("md"));
  }),
);

it.live("puts the clock in the start cap, a line square, and keeps the field's size", () =>
  Effect.gen(function* () {
    const plain = yield* mounted({ start: "14:30" });
    const root = yield* mounted({ start: "14:30", clock: true });

    const inputOf = (within: Element) => {
      const element = within.querySelector<HTMLInputElement>('input:not([type="hidden"])');

      if (element === null) throw new Error("The page draws no input.");

      return element;
    };

    const input = inputOf(root);
    const field = input.getBoundingClientRect();
    const bare = inputOf(plain).getBoundingClientRect();
    const clock = root.querySelector("svg")?.getBoundingClientRect();
    const line = Number.parseFloat(getComputedStyle(input).lineHeight);
    const cap = (field.height - line) / 2;

    expect({ width: field.width, height: field.height }).toEqual({
      width: bare.width,
      height: bare.height,
    });
    expect({ width: clock?.width, height: clock?.height }).toEqual({ width: line, height: line });
    expect(clock?.left).toBeCloseTo(field.left + cap, 1);
    expect(clock?.top).toBeCloseTo(field.top + cap, 1);
    // The text starts a gap after the clock.
    expect(Number.parseFloat(getComputedStyle(input).paddingLeft)).toBeGreaterThan(cap + line);
  }),
);
