// The CSS this package gives a part that @effect/ui-kit draws as a manual popover, measured in a
// browser on @effect/ui-kit's own Tooltip, whose positioner is one: the user agent's box for
// `[popover]` is what the rule resets, and only a browser has it.
import { Tooltip } from "@effect/ui-kit";
import { BrowserHost, Html } from "@effect/ui/html";
import { it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect, Schema } from "effect";
import { expect } from "vitest";

import { sx } from "../../src/index.ts";
import { popoverBox } from "../../src/internal/functional-styles.ts";

const s = stylex.create({ grid: { display: "grid" } });

const onEmit = { RequestedOpen: () => undefined, RequestedClose: () => undefined };

// Two tooltips with the same styles of the app's: the first with this package's rule before them.
const Hints = Html.component({
  name: "Hints",
  props: Schema.Struct({ open: Schema.Boolean }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div(
      ["reset", "bare"].map((id) =>
        Tooltip(h, {
          key: id,
          props: h.props,
          onEmit,
          view: (tooltip) =>
            h.span(
              tooltip.trigger(h.button).children(id),
              tooltip
                .positioner(
                  h.div
                    .attr("data-testid", id)
                    .class(sx(id === "reset" && popoverBox.reset, s.grid)),
                )
                .children(tooltip.popup(h.div).children("Hint")),
            ),
        }),
      ),
      h.div.attr("data-testid", "plain"),
    ),
});

const container = Effect.acquireRelease(
  Effect.sync(() => document.body.appendChild(document.createElement("div"))),
  (element) => Effect.sync(() => element.remove()),
);

const box = ["border-top-style", "padding-left", "overflow-x", "background-color", "color"];

const boxOf = (root: Element, id: string) => {
  const element = root.querySelector(`[data-testid=${id}]`);
  const style = element === null ? undefined : getComputedStyle(element);

  return Object.fromEntries(box.map((property) => [property, style?.getPropertyValue(property)]));
};

const displayOf = (root: Element, id: string) => {
  const element = root.querySelector(`[data-testid=${id}]`);

  return element === null ? "not drawn" : getComputedStyle(element).display;
};

it.live("a manual popover with the reset has the box of any other element", () =>
  Effect.gen(function* () {
    const root = yield* container;

    yield* BrowserHost.mountEffect(Hints, { open: true }, root);
    yield* Effect.promise(() => expect.poll(() => displayOf(root, "reset")).toBe("grid"));

    expect(boxOf(root, "reset")).toEqual(boxOf(root, "plain"));
    // The same popover without the rule has the user agent's box, so the rule is what removed it.
    expect(boxOf(root, "bare")).not.toEqual(boxOf(root, "plain"));
  }),
);

it.live("a closed manual popover with the reset stays hidden whatever display its styles set", () =>
  Effect.gen(function* () {
    const root = yield* container;

    yield* BrowserHost.mountEffect(Hints, { open: false }, root);

    expect(displayOf(root, "reset")).toBe("none");
    // The same styles show the closed popover without the rule.
    expect(displayOf(root, "bare")).toBe("grid");
  }),
);
