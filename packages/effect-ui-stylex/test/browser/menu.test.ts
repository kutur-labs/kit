// What MenuStyle says of a menu's layers and items that only a browser shows: the backdrop is a
// popover that @effect/ui-kit sizes inline and this package resets, so it covers the page with no
// box of its own; a closed layer stays hidden under a `display` of the app's; and an item's
// `display` applies only while a filter keeps the item. test/browser/popover-box.test.ts measures
// the reset itself, and test/browser/popover.test.ts what `Positioning` writes.
import { Menu } from "@effect/ui-kit";
import { BrowserHost, Html } from "@effect/ui/html";
import { it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect, Schema } from "effect";
import { expect } from "vitest";

import { MenuStyle } from "../../src/index.ts";

const s = stylex.create({ grid: { display: "grid" }, flex: { display: "flex" } });

const Edit = MenuStyle.styled(Menu, { backdrop: s.grid, positioner: s.grid, item: s.flex });

const items = [
  { value: "copy", label: "Copy" },
  { value: "paste", label: "Paste" },
];

const Page = Html.component({
  name: "Page",
  props: Schema.Struct({ open: Schema.Boolean, query: Schema.optional(Schema.String) }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Edit(h, {
      props: { ...h.props, items },
      view: (menu) =>
        h.div(
          menu.trigger({ element: h.button }).children("Edit"),
          menu.backdrop(h.div.attr("data-testid", "backdrop")),
          menu
            .positioner(h.div.attr("data-testid", "positioner"))
            .children(
              menu
                .popup(h.div)
                .children(
                  menu
                    .item({ element: h.div.attr("data-testid", "copy"), value: "copy" })
                    .children("Copy"),
                  menu
                    .item({ element: h.div.attr("data-testid", "paste"), value: "paste" })
                    .children("Paste"),
                ),
            ),
        ),
    }),
});

const container = Effect.acquireRelease(
  Effect.sync(() => document.body.appendChild(document.createElement("div"))),
  (element) => Effect.sync(() => element.remove()),
);

const displayOf = (root: Element, id: string) => {
  const element = root.querySelector(`[data-testid=${id}]`);

  return element === null ? "not drawn" : getComputedStyle(element).display;
};

it.live("an open menu's backdrop covers the page, with no box of its own", () =>
  Effect.gen(function* () {
    const root = yield* container;

    yield* BrowserHost.mountEffect(Page, { open: true }, root);
    yield* Effect.promise(() => expect.poll(() => displayOf(root, "backdrop")).toBe("grid"));

    const backdrop = root.querySelector("[data-testid=backdrop]");
    const box = backdrop?.getBoundingClientRect();
    const page = document.documentElement;

    expect({ x: box?.x, y: box?.y, width: box?.width, height: box?.height }).toEqual({
      x: 0,
      y: 0,
      width: page.clientWidth,
      height: page.clientHeight,
    });

    // The box is all content: the user agent's border and padding for a popover are gone.
    expect({ width: backdrop?.clientWidth, height: backdrop?.clientHeight }).toEqual({
      width: page.clientWidth,
      height: page.clientHeight,
    });

    expect(displayOf(root, "positioner")).toBe("grid");
  }),
);

it.live("a closed menu's layers stay hidden whatever display their styles set", () =>
  Effect.gen(function* () {
    const root = yield* container;

    yield* BrowserHost.mountEffect(Page, { open: false }, root);

    expect(displayOf(root, "backdrop")).toBe("none");
    expect(displayOf(root, "positioner")).toBe("none");
  }),
);

it.live(
  "an item's display applies while the filter keeps the item, and not once it leaves it out",
  () =>
    Effect.gen(function* () {
      const root = yield* container;

      yield* BrowserHost.mountEffect(Page, { open: true, query: "co" }, root);
      yield* Effect.promise(() => expect.poll(() => displayOf(root, "copy")).toBe("flex"));

      expect(displayOf(root, "paste")).toBe("none");
    }),
);
