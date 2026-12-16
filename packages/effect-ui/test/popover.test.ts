// Popover on the server, with no browser: the portal, the positioner and the popup.
import type { Html } from "effect/ui/html";

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import { Button } from "../src/components/button.ts";
import { Popover, PopoverArrow, PopoverContent, PopoverTitle } from "../src/components/popover.ts";
import { did, done, drawn, type Message } from "./draw.ts";
import { properties, valueOf, withAttribute, withText } from "./html.ts";
import { Share } from "./usage/popover.ts";

const share = (open: boolean) => drawn((h) => Share(h, open, { opened: did, closed: did }));

const sided = (side: "top" | "bottom" | "left" | "right") =>
  Effect.map(
    drawn((h: Html.H<Message>) =>
      Popover(h, {
        props: { open: true, side },
        onEmit: { RequestedOpen: done, RequestedClose: done, Settled: () => undefined },
        view: (popover) =>
          h.div.children(
            popover.trigger({ element: Button(h).id("anchor") }).children("Open"),
            PopoverContent(h, popover)?.children(
              PopoverArrow(h, popover),
              PopoverTitle(h, popover).children("Title"),
            ),
          ),
      }),
    ),
    (all) => {
      const arrow = all.find((element) => element.attributes.get("id")?.endsWith("-arrow"));

      if (arrow === undefined) throw new Error("The popover draws no arrow.");

      return arrow;
    },
  );

describe("Popover", () => {
  it.effect("draws no portal while it is closed", () =>
    Effect.gen(function* () {
      const all = yield* share(false);

      expect(all.some((element) => element.attributes.has("data-dialog-portal"))).toBe(false);
      expect(withText(all, "Share…").attributes.get("aria-expanded")).toBe("false");
    }),
  );

  it.effect("draws the popup on the raised surface in its positioner, in the portal", () =>
    Effect.gen(function* () {
      const all = yield* share(true);
      const popup = withAttribute(all, "role", "dialog");
      const [positioner, portal] = popup.ancestors;

      expect(positioner?.attributes.get("id")?.endsWith("-positioner")).toBe(true);
      expect(portal?.attributes.has("data-dialog-portal")).toBe(true);
      // A raised surface: its own fill, its shadow, and the page's text color.
      expect(properties(popup)).toEqual(
        expect.arrayContaining(["background-color", "box-shadow", "color"]),
      );
      // The popup's children are the caller's.
      expect(withText(all, "Share the draft").ancestors[0]).toBe(popup);
      expect(withText(all, "Done").ancestors[0]).toBe(popup);
    }),
  );

  it.effect("starts the popup at the look it enters from", () =>
    Effect.gen(function* () {
      const popup = withAttribute(yield* share(true), "role", "dialog");

      // The server draws the first frame: effect/ui/kit marks it, and the popup is not yet in.
      expect(popup.attributes.has("data-starting-style")).toBe(true);
      expect(valueOf(popup, "opacity")).toBe("0");
    }),
  );

  it.effect("holds the trigger in the look it has under the pointer while the popover shows", () =>
    Effect.gen(function* () {
      const closed = withText(yield* share(false), "Share…");
      const open = withText(yield* share(true), "Share…");

      expect(open.classes).not.toEqual(closed.classes);
      expect(valueOf(open, "background-color")).not.toBe(valueOf(closed, "background-color"));
    }),
  );

  it.effect("turns the arrow with the side the popup is on", () =>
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
      // Above and below, effect/ui/kit slides the arrow along the popup's edge by its `left`.
      expect(properties(bottom)).toContain("inset-block-end");
      expect(properties(left)).not.toContain("inset-block-end");
    }),
  );
});
