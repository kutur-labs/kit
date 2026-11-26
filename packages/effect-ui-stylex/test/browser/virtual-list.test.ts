// The CSS VirtualListStyle adds for a VirtualList to work, measured in a browser, where the list
// follows a real scroll: a Scene shows the classes and not what they do.
import { VirtualList } from "@effect/ui-kit";
import { BrowserHost, Html } from "@effect/ui/html";
import { it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect, Schema } from "effect";
import { expect } from "vitest";

import { VirtualListStyle, sx } from "../../src/index.ts";

// All the app gives the viewport is a height.
const s = stylex.create({ viewport: { height: 160 }, row: { height: 32 } });

const Rows = VirtualListStyle.styled(VirtualList, { viewport: s.viewport, item: s.row });

// The same list twice: through VirtualListStyle, and @effect/ui-kit's own with the same classes.
const log = (name: string, styled: boolean) =>
  Html.component({ name, model: Schema.Struct({}), message: Schema.Never }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) =>
      (styled ? Rows : VirtualList)(h, {
        props: { count: 1000, itemSize: 32 },
        view: (virtualList) =>
          virtualList
            .viewport(h.div.attr("data-testid", "viewport").class(sx(!styled && s.viewport)))
            .children(
              virtualList.list(h.ul).children(
                virtualList.items.map((index) =>
                  virtualList
                    .item({
                      element: h.li.key(`row-${index}`).class(sx(!styled && s.row)),
                      index,
                    })
                    .children(`Row ${index}`),
                ),
              ),
            ),
      }),
  });

const container = Effect.acquireRelease(
  Effect.sync(() => document.body.appendChild(document.createElement("div"))),
  (element) => Effect.sync(() => element.remove()),
);

const mounted = (name: string, styled: boolean) =>
  Effect.gen(function* () {
    const root = yield* container;

    yield* BrowserHost.mountEffect(log(name, styled), {}, root);

    const viewport = root.querySelector<HTMLElement>("[data-testid=viewport]");

    if (viewport === null) throw new Error("The list drew no viewport.");

    // @effect/ui-kit has measured the rows once the list is as tall as all of them.
    yield* Effect.promise(() =>
      expect.poll(() => viewport.querySelector("ul")?.getBoundingClientRect().height).toBe(32000),
    );

    return viewport;
  });

const rendered = (viewport: Element, index: number) =>
  viewport.querySelector(`[data-index="${index}"]`) !== null;

it.live("a viewport with only a height scrolls, and the list renders the rows it shows", () =>
  Effect.gen(function* () {
    const viewport = yield* mounted("Styled", true);

    expect(getComputedStyle(viewport).overflowY).toBe("auto");
    expect(viewport.clientHeight).toBe(160);
    expect(rendered(viewport, 500)).toBe(false);

    viewport.scrollTop = 16_000;

    yield* Effect.promise(() => expect.poll(() => rendered(viewport, 500)).toBe(true));

    expect(rendered(viewport, 0)).toBe(false);
  }),
);

it.live("@effect/ui-kit's own viewport with the same height does not scroll", () =>
  Effect.gen(function* () {
    const viewport = yield* mounted("Bare", false);

    viewport.scrollTop = 16_000;

    expect(viewport.scrollTop).toBe(0);
    expect(getComputedStyle(viewport).overflowY).toBe("visible");
  }),
);
