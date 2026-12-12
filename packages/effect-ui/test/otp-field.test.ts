// OTPField on the server, with no browser: a row of slots, each a field's box.
import type { Html } from "effect/ui/html";

import { describe, expect, it } from "@effect/vitest";
import { Effect, Redacted } from "effect";

import { OTPField, OTPFieldInput, OTPFieldRoot } from "../src/components/otp-field.ts";
import { did, done, drawn, type Message } from "./draw.ts";
import { added, properties, rules, valueOf, withAttribute } from "./html.ts";
import { Code } from "./usage/otp-field.ts";

const field = (
  props: { readonly disabled?: boolean },
  options: { readonly invalid?: boolean; readonly size?: "sm" | "lg" } = {},
) =>
  Effect.map(
    drawn((h: Html.H<Message>) =>
      OTPField(h, {
        props: { value: Redacted.make("12"), length: 4, id: "code", ...props },
        onEmit: { Updated: done, Completed: () => did, Rejected: () => undefined },
        view: (otpField) =>
          OTPFieldRoot(h, otpField, { size: options.size })
            .attr("aria-label", "Code")
            .children(
              Array.from({ length: otpField.length }, (_, index) =>
                OTPFieldInput(h, otpField, index, { invalid: options.invalid }),
              ),
            ),
      }),
    ),
    (all) => {
      const root = withAttribute(all, "role", "group");

      return {
        root,
        slots: all.filter(
          (element) =>
            element.tag === "input" &&
            element.ancestors[0] === root &&
            !element.attributes.has("aria-hidden"),
        ),
      };
    },
  );

describe("OTPField", () => {
  it.effect("draws a slot for each character in a row, the first with the field's id", () =>
    Effect.gen(function* () {
      const all = yield* drawn((h) =>
        Code(h, Redacted.make("12"), { updated: done, completed: did }),
      );

      const root = withAttribute(all, "role", "group");

      const slots = all.filter(
        (element) => element.tag === "input" && !element.attributes.has("aria-hidden"),
      );

      expect(root.attributes.get("aria-label")).toBe("Verification code");
      expect(valueOf(root, "display")).toBe("flex");
      expect(slots.map((slot) => slot.attributes.get("value"))).toEqual(["1", "2", "", "", "", ""]);
      expect((yield* field({})).slots[0]?.attributes.get("id")).toBe("code");
    }),
  );

  it.effect("draws each slot a square field's box, its character in the middle", () =>
    Effect.gen(function* () {
      const { slots } = yield* field({});
      const [slot] = slots;

      if (slot === undefined) throw new Error("The field drew no slot.");

      expect(valueOf(slot, "block-size")).toBe(valueOf(slot, "flex-basis"));
      expect(valueOf(slot, "padding-inline")).toBe("0");
      expect(valueOf(slot, "text-align")).toBe("center");
      expect(valueOf(slot, "font-variant-numeric")).toBe("tabular-nums");
      expect(properties(slot)).toEqual(expect.arrayContaining(["background-color", "box-shadow"]));
      // Under a finger a slot does not shrink below its side.
      expect(
        rules(slot)
          .filter(({ when }) => when === "@media (pointer:coarse)")
          .flatMap(({ declares }) => declares),
      ).toContain(`min-inline-size:${valueOf(slot, "block-size")}`);
    }),
  );

  it.effect("edges every slot of an invalid code and says so, and dims a disabled field's", () =>
    Effect.gen(function* () {
      const valid = yield* field({});
      const invalid = yield* field({}, { invalid: true });
      const disabled = yield* field({ disabled: true });

      expect(valid.slots.map((slot) => slot.attributes.has("aria-invalid"))).toEqual(
        valid.slots.map(() => false),
      );
      expect(invalid.slots.map((slot) => slot.attributes.get("aria-invalid"))).toEqual(
        invalid.slots.map(() => "true"),
      );
      expect(invalid.slots.map(({ classes }) => classes)).not.toEqual(
        valid.slots.map(({ classes }) => classes),
      );
      // Besides, each themes the ring's color token with the danger color: one custom property more.
      const pairs = invalid.slots.map((slot, index) => [slot, valid.slots[index] ?? slot] as const);

      expect(
        pairs.map(([bad, good]) => added(bad, good).map((property) => property.startsWith("--"))),
      ).toEqual(pairs.map(() => [true]));
      expect(pairs.flatMap(([bad, good]) => added(good, bad))).toEqual([]);
      expect(valid.slots.flatMap(properties)).not.toContain("opacity");
      expect(disabled.slots.map((slot) => valueOf(slot, "opacity"))).toEqual([
        ".5",
        ".5",
        ".5",
        ".5",
      ]);
    }),
  );

  it.effect("sets the size of its slots, where it is given one", () =>
    Effect.gen(function* () {
      const plain = properties((yield* field({})).root);
      const small = properties((yield* field({}, { size: "sm" })).root);
      const themed = small.filter((property) => !plain.includes(property));

      expect(themed).not.toEqual([]);
      expect(themed.every((property) => property.startsWith("--"))).toBe(true);
    }),
  );
});
