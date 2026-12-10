// ToggleGroup on the server, with no browser: segments in a well.
import type { Html } from "effect/ui/html";

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import { ToggleGroup, ToggleGroupItem, ToggleGroupRoot } from "../src/components/toggle-group.ts";
import { done, drawn, type Message } from "./draw.ts";
import { properties, valueOf, valuesWhen, withAttribute, withText } from "./html.ts";

const alignments = [
  { value: "left", label: "Left" },
  { value: "centre", label: "Centre" },
  { value: "right", label: "Right", disabled: true },
] as const;

const alignment = (
  options: {
    readonly size?: "sm" | "lg";
    readonly orientation?: "horizontal" | "vertical";
    readonly disabled?: boolean;
  } = {},
) =>
  drawn((h: Html.H<Message>) =>
    ToggleGroup(h, {
      props: {
        value: ["left"],
        items: alignments,
        orientation: options.orientation,
        disabled: options.disabled,
      },
      onEmit: { Toggled: done },
      view: (toggleGroup) =>
        ToggleGroupRoot(h, toggleGroup, { size: options.size })
          .attr("aria-label", "Alignment")
          .children(
            alignments.map((item) => ToggleGroupItem(h, toggleGroup, item).children(item.label)),
          ),
    }),
  );

describe("ToggleGroup", () => {
  it.effect("draws a well around its segments, the pressed one raised and the others quiet", () =>
    Effect.gen(function* () {
      const all = yield* alignment();
      const well = withAttribute(all, "aria-label", "Alignment");
      const pressed = withText(all, "Left");
      const idle = withText(all, "Centre");

      expect(well.attributes.get("role")).toBe("group");
      expect(properties(well)).toContain("box-shadow");
      expect([pressed, idle].every((segment) => segment.ancestors[0] === well)).toBe(true);
      expect(pressed.attributes.get("aria-pressed")).toBe("true");
      expect(idle.attributes.get("aria-pressed")).toBe("false");
      expect(valueOf(idle, "background-color")).toBe("transparent");
      expect(valueOf(pressed, "background-color")).not.toBe("transparent");
      expect(valueOf(pressed, "color")).not.toBe(valueOf(idle, "color"));
    }),
  );

  it.effect("draws each segment's focus ring inside it", () =>
    Effect.gen(function* () {
      const all = yield* alignment();

      expect(valuesWhen(withText(all, "Left"), "outline-offset", ":focus-visible")).toEqual([
        "-2px",
      ]);
      expect(valuesWhen(withText(all, "Centre"), "outline-offset", ":focus-visible")).toEqual([
        "-2px",
      ]);
    }),
  );

  it.effect("stands the segments of a vertical group in a column", () =>
    Effect.gen(function* () {
      const column = withAttribute(
        yield* alignment({ orientation: "vertical" }),
        "aria-label",
        "Alignment",
      );

      const row = withAttribute(yield* alignment(), "aria-label", "Alignment");

      expect(valueOf(column, "flex-direction")).toBe("column");
      expect(properties(row)).not.toContain("flex-direction");
    }),
  );

  it.effect("takes a size on the well", () =>
    Effect.gen(function* () {
      const plain = withAttribute(yield* alignment(), "aria-label", "Alignment");
      const small = withAttribute(yield* alignment({ size: "sm" }), "aria-label", "Alignment");

      expect(small.classes).not.toEqual(plain.classes);
      expect(small.classes).toEqual(expect.arrayContaining([...plain.classes]));
    }),
  );

  it.effect("dims a disabled item, and every segment of a disabled group", () =>
    Effect.gen(function* () {
      const all = yield* alignment();
      const disabled = yield* alignment({ disabled: true });

      expect(valueOf(withText(all, "Right"), "opacity")).toBe(".5");
      expect(properties(withText(all, "Left"))).not.toContain("opacity");

      for (const { label } of alignments) {
        expect(valueOf(withText(disabled, label), "opacity"), label).toBe(".5");
      }
    }),
  );
});
