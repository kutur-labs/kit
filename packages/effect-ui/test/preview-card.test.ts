// PreviewCard on the server, with no browser: the link, and the card in its positioner.
import type { Html } from "effect/ui/html";

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import {
  PreviewCard,
  PreviewCardArrow,
  PreviewCardContent,
  PreviewCardLink,
} from "../src/components/preview-card.ts";
import { did, done, drawn, type Message } from "./draw.ts";
import { properties, valueOf, withText } from "./html.ts";
import { Author } from "./usage/preview-card.ts";

const author = (open: boolean) => drawn((h) => Author(h, open, { opened: did, closed: did }));

const sided = (side: "top" | "bottom" | "left" | "right") =>
  Effect.map(
    drawn((h: Html.H<Message>) =>
      PreviewCard(h, {
        props: { open: true, side, sideOffset: 6 },
        onEmit: { RequestedOpen: done, RequestedClose: done, Settled: () => undefined },
        view: (previewCard) =>
          h.p.children(
            PreviewCardLink(h, previewCard, { href: "/docs" }).children("the docs"),
            PreviewCardContent(h, previewCard)?.children(
              PreviewCardArrow(h, previewCard),
              "What the docs hold.",
            ),
          ),
      }),
    ),
    (all) => {
      const arrow = all.find((element) => element.attributes.get("id")?.endsWith("-arrow"));

      if (arrow === undefined) throw new Error("The card draws no arrow.");

      return arrow;
    },
  );

describe("PreviewCard", () => {
  it.effect("draws the link underlined on one line, and no card while it is closed", () =>
    Effect.gen(function* () {
      const all = yield* author(false);
      const link = withText(all, "Ada Lovelace");

      expect(link.tag).toBe("a");
      expect(link.attributes.get("href")).toBe("/people/ada");
      expect(valueOf(link, "text-decoration-line")).toBe("underline");
      expect(valueOf(link, "text-wrap-mode")).toBe("nowrap");
      // The underline is quieter than the text until the pointer is on it or the card shows.
      expect(valueOf(link, "text-decoration-color")).not.toBe("currentColor");
      expect(valueOf(link, "transition-property")).toBe("text-decoration-color");
      expect(valueOf(withText(yield* author(true), "Ada Lovelace"), "text-decoration-color")).toBe(
        "currentColor",
      );
      // It is drawn in the text's color, which the build reads where the engine's LinkText would
      // be drawn (S2), and its shadow holds its focus ring.
      expect(valueOf(link, "color")).toMatch(/^var\(--\w+\)$/);
      expect(properties(link)).toContain("box-shadow");
      expect(all.some(({ text }) => text.includes("Wrote the first program"))).toBe(false);
    }),
  );

  it.effect("draws the card on the raised surface in its positioner, in the portal", () =>
    Effect.gen(function* () {
      const all = yield* author(true);
      const card = all.find(({ tag }) => tag === "strong")?.ancestors[0];
      const [positioner, portal] = card?.ancestors ?? [];

      if (card === undefined) throw new Error("The card's title has no card around it.");

      expect(positioner?.attributes.get("id")?.endsWith("-positioner")).toBe(true);
      expect(portal?.attributes.get("popover")).toBe("manual");
      expect(properties(card)).toEqual(
        expect.arrayContaining(["background-color", "box-shadow", "color", "max-inline-size"]),
      );
      // The server draws the first frame: the card is not yet in.
      expect(card.attributes.has("data-starting-style")).toBe(true);
      expect(valueOf(card, "opacity")).toBe("0");
    }),
  );

  it.effect("turns the arrow with the side the card is on", () =>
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
      expect(properties(bottom)).toContain("inset-block-end");
      expect(properties(left)).not.toContain("inset-block-end");
    }),
  );
});
