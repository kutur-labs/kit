// What TooltipStyle's docs say about animating a tooltip, which only a browser shows: the popup
// has no transition status, and the positioner around it is the popover the browser hides.
import { UiSchema } from "@effect/ui";
import { Tooltip } from "@effect/ui-kit";
import { BrowserHost, Html } from "@effect/ui/html";
import { it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect, Schema } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { TooltipStyle } from "../../src/index.ts";

// Long enough that every read below falls inside the transition.
const s = stylex.create({
  popup: {
    opacity: 1,
    transitionProperty: "opacity",
    transitionDuration: "30s",
    "@starting-style": { opacity: 0 },
  },
  closed: { opacity: 0 },
  // What the docs say the exit needs, on the positioner.
  kept: {
    transitionProperty: "display, overlay",
    transitionDuration: "30s",
    transitionBehavior: "allow-discrete",
  },
});

const popup = (state: TooltipStyle.PopupState) => [s.popup, !state.open && s.closed];

// The same popup styles twice: with the positioner's transition, and with the popup's alone.
const hints = {
  kept: TooltipStyle.styled(Tooltip, { positioner: s.kept, popup }),
  bare: TooltipStyle.styled(Tooltip, { popup }),
};

const PageMessage = UiSchema.TaggedEnum({ RequestedClose: {} });

const Page = Html.component({
  name: "Page",
  model: Schema.Struct({ open: Schema.Boolean }),
  message: PageMessage,
}).make({
  init: () => ({ open: true }),
  update: { RequestedClose: ($) => $.evolve({ open: false }) },
  view: (h, model) =>
    h.main(
      h.button.on("click", PageMessage.RequestedClose()).children("Close the hints"),
      (["kept", "bare"] as const).map((id) =>
        hints[id](h, {
          key: id,
          props: { open: model.open },
          onEmit: { RequestedOpen: () => undefined, RequestedClose: () => undefined },
          view: (tooltip) =>
            h.span(
              tooltip.trigger(h.button).children(id),
              tooltip
                .positioner(h.div.attr("data-testid", id))
                .children(tooltip.popup(h.div).children("Hint")),
            ),
        }),
      ),
    ),
});

const container = Effect.acquireRelease(
  Effect.sync(() => document.body.appendChild(document.createElement("div"))),
  (element) => Effect.sync(() => element.remove()),
);

// The properties an element is in a CSS transition of, sorted.
const transitionsOf = (element: Element | null | undefined) =>
  (element?.getAnimations() ?? [])
    .flatMap((animation) =>
      animation instanceof CSSTransition ? [animation.transitionProperty] : [],
    )
    .sort();

const shows = (element: Element | null) => element?.matches(":popover-open");

it.live("a tooltip's exit plays only with display and overlay transitioned on the positioner", () =>
  Effect.gen(function* () {
    const root = yield* container;

    yield* BrowserHost.mountEffect(Page, {}, root);

    const kept = root.querySelector("[data-testid=kept]");
    const bare = root.querySelector("[data-testid=bare]");

    yield* Effect.promise(() =>
      expect.poll(() => [shows(kept), shows(bare)]).toEqual([true, true]),
    );

    // `@starting-style` on the popup is the entry, with or without the positioner's styles.
    expect(transitionsOf(kept?.firstElementChild)).toEqual(["opacity"]);
    expect(transitionsOf(bare?.firstElementChild)).toEqual(["opacity"]);

    yield* Effect.promise(() => page.getByRole("button", { name: "Close the hints" }).click());

    yield* Effect.promise(() =>
      expect.poll(() => [shows(kept), shows(bare)]).toEqual([false, false]),
    );

    // The browser hides a closed popover at once, and this package keeps it hidden under the
    // app's styles: neither stops a transition of `display` on the popover itself.
    expect(transitionsOf(kept)).toEqual(["display", "overlay"]);
    expect(kept === null ? "" : getComputedStyle(kept).display).toBe("block");
    // With the popup's transition alone, the positioner is gone before the popup can fade.
    expect(transitionsOf(bare)).toEqual([]);
    expect(bare === null ? "" : getComputedStyle(bare).display).toBe("none");
  }),
);
