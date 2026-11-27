// Runs in Chromium: the themed VirtualList's viewport, a bounded panel that scrolls, and the
// `rows` layer's look for its items.
import { BrowserHost, Html } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect, Schema } from "effect";
import { expect } from "vitest";

import { VirtualList } from "../../src/virtual-list.ts";
import { Log } from "../app/log.ts";
import { container } from "./page.ts";

// The theme's list without a layer, whose items take no look.
const Plain = Html.component({
  name: "Plain",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    VirtualList(h, {
      props: { count: 100, itemSize: 32, measure: false },
      view: (virtualList) =>
        virtualList
          .viewport(h.div.attr("aria-label", "Plain"))
          .children(
            virtualList
              .list(h.div)
              .children(
                virtualList.items.map((index) =>
                  virtualList
                    .item({ element: h.div.key(String(index)), index })
                    .children(`Row ${index}`),
                ),
              ),
          ),
    }),
});

it.live("bounds the viewport at 20rem and scrolls the list inside it", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Log, {}, root);

    const viewport = root.querySelector("[aria-label=Requests]") ?? root;

    yield* Effect.promise(() =>
      expect.poll(() => viewport.querySelectorAll("li").length).toBeGreaterThan(0),
    );

    const first = viewport.querySelector("li")?.getBoundingClientRect();
    const box = viewport.getBoundingClientRect();

    // 20rem inside its hairline.
    expect(viewport.clientHeight).toBe(320);
    expect(getComputedStyle(viewport).borderTopWidth).toBe("1px");
    // 500 rows of 32px, of which @effect/ui-kit draws the ones in view.
    expect(viewport.scrollHeight).toBe(500 * 32);
    expect(viewport.querySelectorAll("li").length).toBeLessThan(100);
    // The list starts at the viewport's edge: a <ul>'s own margin is gone.
    expect(first?.top).toBe(box.top + 1);
  }),
);

it.live("draws a row as one centred line over a hairline with the rows layer alone", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const plain = yield* container();

    yield* BrowserHost.mountEffect(Log, {}, root);
    yield* BrowserHost.mountEffect(Plain, {}, plain);

    yield* Effect.promise(() =>
      expect.poll(() => root.querySelectorAll("li").length).toBeGreaterThan(0),
    );
    yield* Effect.promise(() =>
      expect.poll(() => plain.querySelectorAll("[data-index]").length).toBeGreaterThan(0),
    );

    const row = root.querySelector("li") ?? root;
    const bare = plain.querySelector("[data-index]") ?? plain;
    const text = document.createRange();

    text.selectNodeContents(row);

    const line = text.getBoundingClientRect();
    const box = row.getBoundingClientRect();

    // The hairline counts in the row's 32px, and the text is centred in the room over it.
    expect(box.height).toBe(32);
    expect(getComputedStyle(row).borderBottomWidth).toBe("1px");
    // Within a pixel and a half: the font's own box is not centred on its line.
    expect(Math.abs(line.top - box.top - (box.bottom - 1 - line.bottom))).toBeLessThanOrEqual(1.5);
    expect(line.top - box.top).toBeGreaterThan(3);
    expect(getComputedStyle(row).whiteSpace).toBe("nowrap");

    expect(getComputedStyle(bare).borderBottomWidth).toBe("0px");
    expect(getComputedStyle(bare).whiteSpace).toBe("normal");
  }),
);
