// Runs in Chromium: the themed FileDrop's zone, which keys on the `dragOver` and `disabled`
// states, and its trigger.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Account } from "../app/account.ts";
import { colorOf, container, media } from "./page.ts";

const rest = { locked: false, readOnly: false, validated: false };

const zone = page.getByTestId("zone");

const trigger = page.getByRole("button", { name: "Picture" });

// The zone's edge: its line, and the token that colors it. Forced colors draw every edge in the
// system's color, which color.control is there too.
const edgeOf = () => {
  const { borderTopStyle, borderTopColor } = getComputedStyle(zone.element());

  const token = (["accent", "control", "border"] as const).find(
    (name) => colorOf(name) === borderTopColor,
  );

  return `${borderTopStyle} ${token ?? borderTopColor}`;
};

// A drag of one picture, as the browser reports it to the zone: @effect/ui's host sends the zone
// a drag only when it carries what the drop target accepts, which is files.
const drag = (type: "dragenter" | "dragleave") => {
  const dataTransfer = new DataTransfer();

  dataTransfer.items.add(new File(["picture"], "ada.png", { type: "image/png" }));
  zone.element().dispatchEvent(new DragEvent(type, { bubbles: true, dataTransfer }));
};

it.live("centres its trigger and its text in a dashed zone", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(Account, rest, yield* container());

    const frame = zone.element().getBoundingClientRect();
    const button = trigger.element().getBoundingClientRect();

    expect(edgeOf()).toBe("dashed control");
    expect(Math.round(button.left - frame.left)).toBe(Math.round(frame.right - button.right));
    expect(button.top).toBeGreaterThan(frame.top);
    expect(getComputedStyle(zone.element()).color).toBe(colorOf("muted"));
    // The trigger is a button like any other, in the text's color and not the zone's.
    expect(getComputedStyle(trigger.element()).color).toBe(colorOf("text"));
    expect(getComputedStyle(trigger.element()).borderTopWidth).toBe("1px");
  }),
);

it.live("draws its edge solid in the accent while files are dragged over it", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(Account, rest, yield* container());

    drag("dragenter");
    yield* Effect.promise(() => expect.poll(edgeOf).toBe("solid accent"));

    drag("dragleave");
    yield* Effect.promise(() => expect.poll(edgeOf).toBe("dashed control"));
  }),
);

it.live(
  "fades a disabled zone's edge and dims its trigger, once, while the zone keeps the pointer",
  () =>
    Effect.gen(function* () {
      yield* BrowserHost.mountEffect(Account, { ...rest, locked: true }, yield* container());

      const { opacity, pointerEvents, cursor } = getComputedStyle(zone.element());
      const button = getComputedStyle(trigger.element());

      // A zone that let the pointer through would let a dropped file open in the browser.
      expect([opacity, pointerEvents, cursor]).toEqual(["1", "auto", "not-allowed"]);
      expect([button.opacity, button.pointerEvents]).toEqual(["0.5", "none"]);
      // Under forced colors the hairline and the 3:1 edge are one system color.
      expect(edgeOf()).toBe(media.forcedColors ? "dashed control" : "dashed border");
    }),
);
