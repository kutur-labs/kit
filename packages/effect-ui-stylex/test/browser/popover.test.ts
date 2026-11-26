// What PopoverStyle relies on that only a browser shows: the CSS it adds for a Popover to work,
// and what @effect/ui-kit's mounts write inline on the positioner and the arrow once they have
// measured the trigger, which `Owns` and `Leaves` in src/internal/owned.ts say for every anchored
// popup. A Scene runs no mount.
import { UiSchema } from "@effect/ui";
import { Popover } from "@effect/ui-kit";
import { BrowserHost, Html } from "@effect/ui/html";
import { it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect, Schema } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { PopoverStyle } from "../../src/index.ts";

const s = stylex.create({
  page: { padding: 16 },
  // The arrow's containing block, so its insets are against the popup's box.
  popup: { position: "relative", inlineSize: 120, padding: 8, backgroundColor: "Canvas" },
  arrow: { inlineSize: 10, blockSize: 5, backgroundColor: "CanvasText" },
  // The inset across the popup's edge, which @effect/ui-kit leaves to the app on this side.
  below: { bottom: "100%" },
});

const Inbox = PopoverStyle.styled(Popover, {
  popup: s.popup,
  arrow: (state) => [s.arrow, state.side === "bottom" && s.below],
});

const PageMessage = UiSchema.TaggedEnum({ RequestedOpen: {}, RequestedClose: {} });

const Page = Html.component({
  name: "Page",
  model: Schema.Struct({ open: Schema.Boolean }),
  message: PageMessage,
}).make({
  init: () => ({ open: false }),
  update: {
    RequestedOpen: ($) => $.evolve({ open: true }),
    RequestedClose: ($) => $.evolve({ open: false }),
  },
  view: (h, model) =>
    Inbox(h, {
      props: { open: model.open, sideOffset: 8 },
      onEmit: {
        RequestedOpen: () => PageMessage.RequestedOpen(),
        RequestedClose: () => PageMessage.RequestedClose(),
        Settled: () => undefined,
      },
      view: (popover) =>
        h.main
          .class(stylex.props(s.page).className)
          .children(
            popover.trigger({ element: h.button }).children("Notifications"),
            popover
              .portal(h.dialog)
              ?.children(
                popover.backdrop(h.div.attr("data-testid", "backdrop")),
                popover
                  .positioner(h.div.attr("data-testid", "positioner"))
                  .children(
                    popover
                      .popup(h.div.attr("data-testid", "popup"))
                      .children(
                        popover.arrow(h.div.attr("data-testid", "arrow")),
                        popover.title(h.h2).children("Inbox"),
                      ),
                  ),
              ),
          ),
    }),
});

const container = Effect.acquireRelease(
  Effect.sync(() => document.body.appendChild(document.createElement("div"))),
  (element) => Effect.sync(() => element.remove()),
);

const boxOf = (element: Element | null | undefined) => {
  const { x, y, width, height } = element?.getBoundingClientRect() ?? new DOMRect();

  return { x, y, width, height };
};

// The properties of an element's inline style, each longhand by its CSS name, sorted.
const inlineOf = (element: HTMLElement | null) => [...(element?.style ?? [])].sort();

// The popover, open below its trigger and placed: the mount has written the positioner's `left`.
const opened = Effect.gen(function* () {
  const root = yield* container;

  yield* BrowserHost.mountEffect(Page, {}, root);

  const trigger = page.getByRole("button", { name: "Notifications" });

  yield* Effect.promise(() => trigger.click());
  yield* Effect.promise(() => expect.element(page.getByRole("heading")).toBeVisible());

  const positioner = document.querySelector<HTMLElement>("[data-testid=positioner]");

  // The view's `inset: auto` already reads as `left: auto`, so wait for the mount's length.
  yield* Effect.promise(() => expect.poll(() => positioner?.style.left).toMatch(/px$/));

  return {
    trigger: trigger.element(),
    positioner,
    backdrop: document.querySelector("[data-testid=backdrop]"),
    popup: document.querySelector("[data-testid=popup]"),
    arrow: document.querySelector<HTMLElement>("[data-testid=arrow]"),
  };
});

it.live("a styled Popover's backdrop covers the page", () =>
  Effect.gen(function* () {
    const { backdrop } = yield* opened;

    expect(boxOf(backdrop)).toEqual({
      x: 0,
      y: 0,
      width: window.innerWidth,
      height: window.innerHeight,
    });
  }),
);

it.live("@effect/ui-kit writes inline on a positioner what the Positioner families own", () =>
  Effect.gen(function* () {
    const { positioner } = yield* opened;

    expect(
      inlineOf(positioner).filter((property) => !property.startsWith("--")),
      "What @effect/ui-kit writes inline on a placed positioner changed. Positioner and PositionerOffset in src/internal/owned.ts own position, the insets, the margins and the paddings: own what is new, and take out what is gone.",
    ).toEqual([
      "bottom",
      "left",
      "margin-bottom",
      "margin-left",
      "margin-right",
      "margin-top",
      // The gap `sideOffset` asks for, on the side of a popover below its trigger that faces it.
      "padding-top",
      "position",
      "right",
      "top",
    ]);

    expect(positioner?.style.paddingTop).toBe("8px");

    // The custom properties PopoverStyle's Styles documents on the positioner, and the arrow's.
    expect(inlineOf(positioner).filter((property) => property.startsWith("--"))).toEqual([
      "--anchor-height",
      "--anchor-width",
      "--available-height",
      "--available-width",
      "--transform-origin",
      "--ui-kit-arrow-x",
    ]);
  }),
);

it.live(
  "an arrow takes its inset along the edge from @effect/ui-kit and across it from its styles",
  () =>
    Effect.gen(function* () {
      const { trigger, popup, arrow } = yield* opened;

      expect(inlineOf(arrow)).toEqual(["left", "position"]);

      const pointed = boxOf(arrow);
      const anchor = boxOf(trigger);

      // Along the edge, at the trigger's centre: @effect/ui-kit's inline `left`.
      expect(pointed.x + pointed.width / 2).toBeCloseTo(anchor.x + anchor.width / 2, 0);
      // Across it, on the popup's edge that faces the trigger: the `bottom` of the arrow's styles.
      expect(pointed.y + pointed.height).toBeCloseTo(boxOf(popup).y, 0);
    }),
);
