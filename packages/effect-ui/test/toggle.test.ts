// Toggle on the server, with no browser: a button that keeps a pressed look.
import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import { Toggle, type ToggleOptions } from "../src/components/toggle.ts";
import { drawn } from "./draw.ts";
import { properties, rules, valueOf, valuesWhen, withText } from "./html.ts";

const bold = (options: ToggleOptions<never>) =>
  Effect.map(
    drawn((h) => Toggle(h, options).children("Bold")),
    (all) => withText(all, "Bold"),
  );

describe("Toggle", () => {
  it.effect("draws a button that says whether it is pressed", () =>
    Effect.gen(function* () {
      const on = yield* bold({ props: { pressed: true } });
      const off = yield* bold({ props: { pressed: false } });

      expect(on.tag).toBe("button");
      expect(on.attributes.get("aria-pressed")).toBe("true");
      expect(off.attributes.get("aria-pressed")).toBe("false");
    }),
  );

  it.effect("keeps a deeper tint while pressed, which the pointer does not change", () =>
    Effect.forEach(["outline", "ghost"] as const, (variant) =>
      Effect.gen(function* () {
        const on = yield* bold({ variant, props: { pressed: true } });
        const off = yield* bold({ variant, props: { pressed: false } });

        const underPointer = (element: typeof on) =>
          rules(element)
            .filter(({ when }) => when.includes(":hover"))
            .flatMap(({ declares }) => declares)
            .filter((declaration) => declaration.startsWith("background-color:"));

        expect(valueOf(on, "background-color")).not.toBe(valueOf(off, "background-color"));
        expect(underPointer(off)).toHaveLength(1);
        expect(underPointer(on)).toEqual([]);
        // Forced colors drop tints: a pressed toggle is drawn in the system's selection colors,
        // and keeps no colors of its own.
        expect(valuesWhen(on, "background-color", "(forced-colors:active)")).toEqual(["Highlight"]);
        expect(valuesWhen(on, "color", "(forced-colors:active)")).toEqual(["HighlightText"]);
        expect(valuesWhen(off, "background-color", "(forced-colors:active)")).toEqual([]);
        expect(properties(on)).not.toContain("forced-color-adjust");
      }),
    ),
  );

  it.effect("is outlined unless it is given another variant", () =>
    Effect.gen(function* () {
      const byDefault = yield* bold({ props: { pressed: false } });
      const outline = yield* bold({ variant: "outline", props: { pressed: false } });
      const ghost = yield* bold({ variant: "ghost", props: { pressed: false } });

      expect(byDefault.classes).toEqual(outline.classes);
      expect(ghost.classes).not.toEqual(outline.classes);
      expect(valueOf(ghost, "background-color")).toBe("transparent");
    }),
  );

  it.effect("dims a disabled toggle", () =>
    Effect.gen(function* () {
      const disabled = yield* bold({ props: { pressed: true, disabled: true } });
      const enabled = yield* bold({ props: { pressed: true } });

      expect(disabled.attributes.has("disabled")).toBe(true);
      expect(valueOf(disabled, "opacity")).toBe(".5");
      expect(properties(enabled)).not.toContain("opacity");
    }),
  );
});
