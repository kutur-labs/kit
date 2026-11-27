// Runs in Chromium: the themed OTPField's row of slots, read-only and disabled.
import { BrowserHost, Html } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect, Redacted, Schema } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { OTPField } from "../../src/otp-field.ts";
import { container, edgeEases, hoverMoves, isClear, media } from "./page.ts";

const Code = Html.component({
  name: "Code",
  props: Schema.Struct({ disabled: Schema.Boolean, readOnly: Schema.Boolean }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    OTPField(h, {
      props: { ...h.props, value: Redacted.make("12"), length: 6 },
      onEmit: {
        Updated: () => undefined,
        Completed: () => undefined,
        Rejected: () => undefined,
      },
      view: (otpField) =>
        otpField
          .root(h.div.attr("aria-label", "Verification code"))
          .children(
            Array.from({ length: otpField.length }, (_, index) =>
              otpField.input({ element: h.input.attr("data-testid", "slot"), index }),
            ),
          ),
    }),
});

// The slots alone: @effect/ui-kit adds a hidden input of its own to the root, for the form.
const slots = () => page.getByTestId("slot").elements();

it.live("draws six slots in one row of a 320px page, each character in its middle", () =>
  Effect.gen(function* () {
    const root = yield* container();

    // A 320px page less 1rem of padding on each side.
    root.style.inlineSize = "288px";
    yield* BrowserHost.mountEffect(Code, { disabled: false, readOnly: false }, root);

    const boxes = slots().map((slot) => slot.getBoundingClientRect());
    const [first] = slots();
    const gap = (boxes[1]?.left ?? 0) - (boxes[0]?.right ?? 0);

    expect(boxes).toHaveLength(6);
    expect(boxes.map((box) => [box.top, box.width, box.height])).toEqual(
      boxes.map(() => [boxes[0]?.top, boxes[0]?.width, boxes[0]?.height]),
    );
    // A little taller than wide, so the rounded corners leave the whole target to the pointer.
    expect(boxes[0]?.height).toBeGreaterThan(boxes[0]?.width ?? Infinity);
    expect(gap).toBeGreaterThan(0);
    expect(boxes.slice(1).map((box, index) => box.left - (boxes[index]?.right ?? 0))).toEqual([
      gap,
      gap,
      gap,
      gap,
      gap,
    ]);
    expect(boxes[5]?.right).toBeLessThanOrEqual(root.getBoundingClientRect().right);
    expect(getComputedStyle(first ?? root).textAlign).toBe("center");
    expect(slots().map((slot) => (slot instanceof HTMLInputElement ? slot.value : null))).toEqual([
      "1",
      "2",
      "",
      "",
      "",
      "",
    ]);
  }),
);

it.live.runIf(media.hover && !media.forcedColors)(
  "eases a slot's edge in under the pointer, and snaps it back as the pointer leaves",
  () =>
    Effect.gen(function* () {
      yield* BrowserHost.mountEffect(
        Code,
        { disabled: false, readOnly: false },
        yield* container(),
      );

      const [first = document.body] = slots();

      expect(yield* hoverMoves(first)).toEqual(edgeEases);
    }),
);

it.live("dims a disabled code's slots", () =>
  Effect.gen(function* () {
    const opacities = () => slots().map((slot) => getComputedStyle(slot).opacity);

    const enabled = yield* container();

    yield* BrowserHost.mountEffect(Code, { disabled: false, readOnly: false }, enabled);
    expect(opacities()).toEqual(["1", "1", "1", "1", "1", "1"]);
    enabled.remove();

    yield* BrowserHost.mountEffect(Code, { disabled: true, readOnly: false }, yield* container());
    expect(opacities()).toEqual(["0.5", "0.5", "0.5", "0.5", "0.5", "0.5"]);
  }),
);

it.live("draws a read-only code's slots as wells", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(Code, { disabled: false, readOnly: true }, yield* container());

    const [first] = slots();
    const { cursor, borderTopColor } = getComputedStyle(first ?? document.body);

    expect(cursor).toBe("default");

    // Forced colors draw the well's transparent edge in the system's color.
    if (!media.forcedColors) expect(isClear(borderTopColor)).toBe(true);
  }),
);
