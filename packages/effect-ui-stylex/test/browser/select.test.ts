// What SelectStyle relies on that only a browser shows: what @effect/ui-kit's mount writes inline
// on the positioner and the popup while the popup is laid over the trigger, which `Owns` and
// SelectStyle's Styles say, and that the positioner's block margins stay the app's there. A Scene
// runs no mount. test/browser/popover-box.test.ts measures the reset both popovers get.
import { Select } from "@effect/ui-kit";
import { BrowserHost, Html } from "@effect/ui/html";
import { it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect, Schema } from "effect";
import { expect } from "vitest";

import { SelectStyle } from "../../src/index.ts";

const s = stylex.create({
  // The trigger sits mid-page: within 20px of an edge of the viewport, the popup is placed next
  // to it instead.
  page: { paddingBlock: 240, paddingInline: 16 },
  // The gaps the popup keeps to the top and bottom of the viewport.
  positioner: { marginBlock: 24 },
  popup: { inlineSize: 160, backgroundColor: "Canvas" },
  item: { blockSize: 32 },
});

const Theme = SelectStyle.styled(Select, {
  positioner: s.positioner,
  popup: s.popup,
  item: s.item,
});

const items = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
];

const onEmit = {
  RequestedOpen: () => undefined,
  RequestedClose: () => undefined,
  Picked: () => undefined,
  Settled: () => undefined,
};

const Settings = Html.component({
  name: "Settings",
  props: Schema.Struct({ alignItemWithTrigger: Schema.Boolean }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Theme(h, {
      props: { ...h.props, open: true, value: "dark", items },
      onEmit,
      view: (select) =>
        h.main
          .class(stylex.props(s.page).className)
          .children(
            select.trigger(h.button).children(select.value(h.span)),
            select
              .positioner(h.div.attr("data-testid", "positioner"))
              .children(
                select
                  .popup(h.div.attr("data-testid", "popup"))
                  .children(
                    items.map(({ label, value }) =>
                      select
                        .item({ element: h.div, value })
                        .children(select.itemText(h.div).children(label)),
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

// The properties of an element's inline style but the custom ones, each longhand by its CSS name,
// sorted.
const inlineOf = (element: HTMLElement | null) =>
  [...(element?.style ?? [])].filter((property) => !property.startsWith("--")).sort();

const opened = (props: Readonly<{ alignItemWithTrigger: boolean }>) =>
  Effect.gen(function* () {
    const root = yield* container;

    yield* BrowserHost.mountEffect(Settings, props, root);

    const positioner = root.querySelector<HTMLElement>("[data-testid=positioner]");

    // The mount has placed the positioner once its `left`, `auto` in the view's own inline style,
    // is a length.
    yield* Effect.promise(() => expect.poll(() => positioner?.style.left).toMatch(/px$/));

    return { positioner, popup: root.querySelector<HTMLElement>("[data-testid=popup]") };
  });

it.live(
  "@effect/ui-kit's mount sizes a positioner laid over the trigger, and keeps its block margins",
  () =>
    Effect.gen(function* () {
      const { positioner, popup } = yield* opened({ alignItemWithTrigger: true });

      expect(positioner?.dataset["side"]).toBe("none");

      expect(
        inlineOf(positioner),
        "What @effect/ui-kit writes inline on a positioner laid over its trigger changed. SelectPositioner and SelectPositionerSize in src/internal/owned.ts own position, the insets, height and max-height, and Leaves holds the margins: own what is new, and take out what is gone.",
      ).toEqual([
        "bottom",
        "height",
        "left",
        "margin-bottom",
        "margin-left",
        "margin-right",
        "margin-top",
        "max-height",
        "position",
        "right",
        "top",
      ]);

      // The block margins are the part's styles', which @effect/ui-kit reads and writes back.
      expect(positioner?.style.marginTop).toBe("24px");
      expect(positioner?.style.marginBottom).toBe("24px");
      // What SelectStyle's Styles says of the popup there.
      expect(inlineOf(popup)).toContain("height");
      expect(popup?.style.height).toBe("100%");
    }),
);

it.live("@effect/ui-kit's mount leaves the size of a positioner next to the trigger alone", () =>
  Effect.gen(function* () {
    const { positioner, popup } = yield* opened({ alignItemWithTrigger: false });

    expect(positioner?.dataset["side"]).toBe("bottom");

    expect(inlineOf(positioner)).toEqual([
      "bottom",
      "left",
      "margin-bottom",
      "margin-left",
      "margin-right",
      "margin-top",
      "position",
      "right",
      "top",
    ]);

    expect(inlineOf(popup)).toEqual([]);
  }),
);
