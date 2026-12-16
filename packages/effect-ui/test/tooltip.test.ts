// Tooltip on the server, with no browser: the label in its positioner, and its arrow.
import type { Html } from "effect/ui/html";

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import { Button } from "../src/components/button.ts";
import { Tooltip, TooltipArrow, TooltipContent } from "../src/components/tooltip.ts";
import { did, done, drawn, type Message } from "./draw.ts";
import { properties, valueOf, withAttribute, withText } from "./html.ts";
import { Add } from "./usage/tooltip.ts";

const add = (open: boolean) => drawn((h) => Add(h, open, { opened: did, closed: did, added: did }));

const sided = (side: "top" | "bottom" | "left" | "right") =>
  Effect.map(
    drawn((h: Html.H<Message>) =>
      Tooltip(h, {
        props: { open: true, side, sideOffset: 6 },
        onEmit: { RequestedOpen: done, RequestedClose: done },
        view: (tooltip) =>
          h.span.children(
            tooltip.trigger(Button(h)).children("Save"),
            TooltipContent(h, tooltip).children(TooltipArrow(h, tooltip), "Save the draft"),
          ),
      }),
    ),
    (all) => {
      const arrow = all.find((element) => element.attributes.get("id")?.endsWith("-arrow"));

      if (arrow === undefined) throw new Error("The tooltip draws no arrow.");

      return arrow;
    },
  );

describe("Tooltip", () => {
  it.effect("draws the label in its positioner, a manual popover, beside the trigger", () =>
    Effect.gen(function* () {
      const all = yield* add(true);
      const label = withText(all, "Add a page");
      const positioner = label.ancestors[0];

      expect(positioner?.attributes.get("popover")).toBe("manual");
      expect(positioner?.attributes.get("data-side")).toBe("top");
      expect(withAttribute(all, "aria-label", "Add a page").tag).toBe("button");
      // The browser's box of a popover is taken off the positioner, and the label is inverted:
      // the text's color is its fill.
      expect(positioner === undefined ? undefined : valueOf(positioner, "border-style")).toBe(
        "none",
      );
      expect(properties(label)).toEqual(
        expect.arrayContaining(["background-color", "box-shadow", "color", "max-inline-size"]),
      );
    }),
  );

  it.effect("plays its entry as it shows, and is drawn at the look it leaves to once closed", () =>
    Effect.gen(function* () {
      const open = withText(yield* add(true), "Add a page");
      const closed = withText(yield* add(false), "Add a page");

      expect(properties(open)).toContain("animation-name");
      expect(valueOf(open, "opacity")).toBeUndefined();
      expect(valueOf(closed, "opacity")).toBe("0");
      expect(valueOf(closed, "scale")).toBe(".96");
    }),
  );

  it.effect("keeps the positioner shown for the label's exit", () =>
    Effect.gen(function* () {
      const positioner = withText(yield* add(false), "Add a page").ancestors[0];

      if (positioner === undefined) throw new Error("The label has no positioner.");

      // One behavior a property: display's and overlay's.
      expect(valueOf(positioner, "transition-behavior")).toBe("allow-discrete,allow-discrete");
      // With `overlay`, it stays in the top layer for that time too.
      expect(valueOf(positioner, "transition-property")).toBe("display,overlay");
    }),
  );

  it.effect("turns the arrow with the side the label is on", () =>
    Effect.gen(function* () {
      const [top, bottom, left, right] = yield* Effect.all([
        sided("top"),
        sided("bottom"),
        sided("left"),
        sided("right"),
      ]);

      const turns = [top, bottom, left, right].map((arrow) => valueOf(arrow, "rotate"));

      expect(new Set(turns).size).toBe(4);
      expect(turns.every((turn) => turn !== undefined)).toBe(true);
      // Above and below, effect/ui/kit slides the arrow along the label's edge by its `left`.
      expect(properties(top)).toContain("inset-block-start");
      expect(properties(left)).not.toContain("inset-block-start");
    }),
  );
});
