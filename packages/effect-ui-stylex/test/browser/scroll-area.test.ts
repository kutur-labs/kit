// What only a browser shows of a ScrollArea: the CSS ScrollAreaStyle adds for it, and what
// @effect/ui-kit's mount writes on the parts once it has measured them, which `Owns` and the
// parts' documentation promise and no Scene runs.
import { ScrollArea } from "@effect/ui-kit";
import { BrowserHost, Html } from "@effect/ui/html";
import { it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect, Schema } from "effect";
import { expect } from "vitest";

import { ScrollAreaStyle } from "../../src/index.ts";

const s = stylex.create({
  root: { width: 120, height: 100 },
  viewport: { width: "100%", height: "100%" },
  content: { width: 400, height: 500 },
  bar: { backgroundColor: "gainsboro" },
  tall: { width: 10 },
  wide: { height: 10 },
  thumb: { backgroundColor: "gray" },
  thin: { width: "100%" },
  flat: { height: "100%" },
});

const Scroller = ScrollAreaStyle.styled(ScrollArea, {
  root: s.root,
  viewport: s.viewport,
  content: s.content,
  scrollbar: (state) => [s.bar, state.orientation === "vertical" ? s.tall : s.wide],
  thumb: (state) => [s.thumb, state.orientation === "vertical" ? s.thin : s.flat],
});

// The same area twice: through ScrollAreaStyle, and as @effect/ui-kit draws it without.
const area = (name: string, Styled: typeof Scroller) =>
  Html.component({ name, model: Schema.Struct({}), message: Schema.Never }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) =>
      Styled(h, {
        view: (scrollArea) =>
          scrollArea.root(h.div.attr("data-testid", "root")).children(
            scrollArea
              .viewport(h.div.attr("data-testid", "viewport"))
              .children(scrollArea.content(h.div.attr("data-testid", "content")).children("Text")),
            scrollArea.scrollbar({
              element: h.div.attr("data-testid", "scrollbar-y"),
              thumb: h.div.attr("data-testid", "thumb-y"),
            }),
            scrollArea.scrollbar({
              element: h.div.attr("data-testid", "scrollbar-x"),
              thumb: h.div.attr("data-testid", "thumb-x"),
              orientation: "horizontal",
            }),
            scrollArea.corner(h.div.attr("data-testid", "corner")),
          ),
      }),
  });

const container = Effect.acquireRelease(
  Effect.sync(() => document.body.appendChild(document.createElement("div"))),
  (element) => Effect.sync(() => element.remove()),
);

const find = (root: Element, id: string) => {
  const element = root.querySelector<HTMLElement>(`[data-testid=${id}]`);

  if (element === null) throw new Error(`The scroll area drew no ${id} yet.`);

  return element;
};

const mounted = (name: string, Styled: typeof Scroller) =>
  Effect.gen(function* () {
    const root = yield* container;

    yield* BrowserHost.mountEffect(area(name, Styled), {}, root);

    return root;
  });

// The styled area once @effect/ui-kit has measured it and drawn both scrollbars.
const measured = (name: string) =>
  Effect.gen(function* () {
    const root = yield* mounted(name, Scroller);

    yield* Effect.promise(() =>
      expect.poll(() => root.querySelector("[data-testid=thumb-x]")).not.toBeNull(),
    );

    return root;
  });

it.live("the viewport hides the browser's scrollbars where scrollbar-width is unknown", () =>
  Effect.gen(function* () {
    const styled = yield* mounted("Styled", Scroller);
    const bare = yield* mounted("Bare", ScrollArea);

    const hides = (root: Element) =>
      getComputedStyle(find(root, "viewport"), "::-webkit-scrollbar").display;

    expect(hides(styled)).toBe("none");
    // @effect/ui-kit's own viewport has no such rule, so an older WebKit shows its scrollbars.
    expect(hides(bare)).not.toBe("none");
  }),
);

it.live(
  "@effect/ui-kit's mount moves each thumb with an inline transform as the viewport scrolls",
  () =>
    Effect.gen(function* () {
      const root = yield* measured("Scrolled");

      find(root, "viewport").scrollTo(140, 200);

      // The viewport is 100px tall with a 10px corner under the scrollbar: a 90px track for 500px
      // of content gives an 18px thumb, which 200 of 400px moves half of the 72px left.
      yield* Effect.promise(() =>
        expect
          .poll(() => find(root, "thumb-y").style.transform)
          .toBe("translate3d(0px, 36px, 0px)"),
      );

      expect(find(root, "thumb-x").style.transform).toMatch(
        /^translate3d\(\d+(\.\d+)?px, 0px, 0px\)$/,
      );
      expect(find(root, "thumb-x").style.transform).not.toBe("translate3d(0px, 0px, 0px)");
    }),
);

it.live("@effect/ui-kit's mount writes the custom properties the parts' styles read", () =>
  Effect.gen(function* () {
    const root = yield* measured("Sized");

    find(root, "viewport").scrollTo(0, 200);

    yield* Effect.promise(() =>
      expect
        .poll(() => find(root, "viewport").style.getPropertyValue("--scroll-area-overflow-y-start"))
        .toBe("200px"),
    );

    const custom = (id: string, name: string) => find(root, id).style.getPropertyValue(name);

    expect({
      root: [
        custom("root", "--scroll-area-corner-width"),
        custom("root", "--scroll-area-corner-height"),
      ],
      viewport: [
        custom("viewport", "--scroll-area-overflow-x-start"),
        custom("viewport", "--scroll-area-overflow-x-end"),
        custom("viewport", "--scroll-area-overflow-y-end"),
      ],
      scrollbars: [
        custom("scrollbar-y", "--scroll-area-thumb-height"),
        custom("scrollbar-x", "--scroll-area-thumb-width"),
      ],
    }).toEqual({
      root: ["10px", "10px"],
      viewport: ["0px", "280px", "200px"],
      scrollbars: ["18px", "33px"],
    });

    // The thumb's length is the scrollbar's custom property, and its thickness the app's.
    expect(find(root, "thumb-y").getBoundingClientRect().height).toBe(18);
    expect(find(root, "thumb-y").getBoundingClientRect().width).toBe(10);
  }),
);
