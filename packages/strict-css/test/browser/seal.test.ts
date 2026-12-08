// Runs in Chromium, Firefox and WebKit: the seal where a page draws, with effect/ui's DOM
// renderer. test/style.test.ts holds the same refusals for a server render; these are the claims
// about a page: that a thumb lent to a scrollbar of effect/ui/kit is in the document with its
// recipe's rules and the kit's inline length, and that what `wrap` writes is left out of it.

import type * as View from "effect/ui/View";

import { it } from "@effect/vitest";
import { Effect, Schema } from "effect";
import { BrowserHost, Html } from "effect/ui/html";
import * as UiScrollArea from "effect/ui/kit/ScrollArea";
import { expect } from "vitest";

import * as Style from "../../src/effect-ui/Style.ts";
import * as Look from "../../src/Look.ts";
import * as Part from "../../src/Part.ts";
import * as Recipe from "../../src/Recipe.ts";
import * as StyleError from "../../src/StyleError.ts";
import { untyped } from "../untyped.ts";

const thumbFacts = Part.facts({
  states: { scrolling: true, orientation: ["vertical", "horizontal"] },
  sometimes: ["height", "width", "visibility"],
});

const thumb = Recipe.make(Part.make(thumbFacts, {}), {
  base: Look.make({ flexShrink: 0, backgroundColor: "#000011" }),
});

const trackFacts = Part.facts({
  writes: ["position", "touchAction", "userSelect"],
  sometimes: ["top", "bottom", "inset-inline-start", "inset-inline-end"],
});

const track = Recipe.make(Part.make(trackFacts, {}), { base: Look.make({ display: "flex" }) });

const loose = untyped(Style.on);

type H = Html.H<never>;

// The builder a chain of `h.div` returns.
type Bare = ReturnType<H["div"]["attr"]>;

// A thumb, lent by the element the scrollbar's part is given.
type Thumb = (h: H, lend: Style.Lending) => Bare;

const lent: Thumb = (h, lend) => loose(h, "div", thumb, { lend });

const container = Effect.acquireRelease(
  Effect.sync(() => document.body.appendChild(document.createElement("div"))),
  (element) => Effect.sync(() => element.remove()),
);

// Draws, and keeps what drawing threw: effect/ui leaves a view that threw out of the page.
type Keep = (draw: () => View.Content<never>, h: H) => View.Content<never>;

// A page of one view.
const page = (view: (h: H, keep: Keep) => View.Content<never>) =>
  Effect.gen(function* () {
    const root = yield* container;
    const thrown: Array<string> = [];

    const keep: Keep = (draw, h) => {
      try {
        return draw();
      } catch (cause) {
        // The reason and the element's tag: a `Resealed` also says what the element held.
        thrown.push(
          StyleError.isStyleError(cause)
            ? `${cause._tag} ${cause.reason._tag} ${"tag" in cause.reason ? cause.reason.tag : ""}`
            : String(cause),
        );

        return h.div;
      }
    };

    const Page = Html.component({
      name: "SealPage",
      model: Schema.Struct({}),
      message: Schema.Never,
    }).make({
      init: () => ({}),
      update: ($) => $.model,
      view: (h) => h.main.children(view(h, keep)),
    });

    yield* BrowserHost.mountEffect(Page, {}, root);

    return { root, thrown };
  });

// A scroll area whose scrollbar is given the thumb `drawThumb` makes.
const scrollArea = (drawThumb: Thumb) => (h: H, keep: Keep) =>
  UiScrollArea.ScrollArea(h, {
    view: (parts) =>
      keep(
        () =>
          parts.root(h.div).children(
            Style.on(h, "div", track, {
              part: (element) =>
                parts.scrollbar({ element, thumb: drawThumb(h, element), keepMounted: true }),
            }),
          ),
        h,
      ),
  });

it.live("draws a thumb lent to a scrollbar, with its recipe's rules and the kit's length", () =>
  Effect.gen(function* () {
    const { root, thrown } = yield* page(
      scrollArea((h, lend) => Style.on(h, "div", thumb, { lend })),
    );

    const drawn = root.querySelector<HTMLElement>("[data-scroll-area-thumb-y]");

    expect(thrown).toEqual([]);
    expect(drawn?.getAttribute("data-orientation")).toBe("vertical");
    expect(drawn?.style.height).toBe("var(--scroll-area-thumb-height)");
    expect(drawn === null || drawn === undefined ? "" : getComputedStyle(drawn).flexShrink).toBe(
      "0",
    );
    expect(
      drawn === null || drawn === undefined ? "" : getComputedStyle(drawn).backgroundColor,
    ).toBe("rgb(0, 0, 17)");
    expect(drawn?.parentElement?.hasAttribute("data-scroll-area-scrollbar-y")).toBe(true);
    expect(
      drawn?.parentElement === null || drawn?.parentElement === undefined
        ? ""
        : getComputedStyle(drawn.parentElement).display,
    ).toBe("flex");
  }).pipe(Effect.scoped),
);

it.live.each([
  ["drawn without lend", (h: H): Bare => loose(h, "div", thumb, {})],
  [
    "lent, with a class written before the scrollbar takes it",
    (h: H, lend: Style.Lending): Bare => lent(h, lend).attr("class", "mine"),
  ],
  [
    "lent, with a style its contract does not list written before the scrollbar takes it",
    (h: H, lend: Style.Lending): Bare => lent(h, lend).attr("style", "box-shadow:none"),
  ],
  [
    "lent, with a style written to its record",
    (h: H, lend: Style.Lending): Bare => {
      // An element with no attribute holds effect/ui's own empty record, which is frozen: this
      // one is given a record of its own first.
      const drawn = lent(h, lend).attr("lang", "en");

      Object.assign(drawn.elementAttrs, { style: "box-shadow:none" });

      return drawn;
    },
  ],
] as const)("leaves a scroll area out of the page whose thumb is %s", ([, drawThumb]) =>
  Effect.gen(function* () {
    const { root, thrown } = yield* page(scrollArea(drawThumb));

    expect(thrown).toEqual(["StyleError Resealed div"]);
    expect(root.querySelector("[data-scroll-area-thumb-y]")).toBeNull();
  }).pipe(Effect.scoped),
);

it.live.each([
  ["a style", (drawn: Bare) => drawn.attr("style", "box-shadow:none")],
  ["a state of the part", (drawn: Bare) => drawn.attr("data-scrolling", "")],
  ["a class", (drawn: Bare) => drawn.attr("class", "mine")],
  [
    "a class, to its record",
    (drawn: Bare) => {
      const own = drawn.attr("lang", "en");

      Object.assign(own.elementAttrs, { class: "mine" });

      return own;
    },
  ],
] as const)(
  "leaves a view out of the page whose wrap writes %s to the element it places",
  ([, write]) =>
    Effect.gen(function* () {
      const { root, thrown } = yield* page((h, keep) =>
        // `wrap` runs where the element is built, which a parent does to its children.
        keep(
          () =>
            h.div.children(
              loose(h, "article", thumb, {
                wrap: (drawn: Bare) => h.section.children(write(drawn)),
              }),
            ),
          h,
        ),
      );

      expect(thrown).toEqual(["StyleError Resealed article"]);
      expect(root.querySelector("article")).toBeNull();
    }).pipe(Effect.scoped),
);

it.live("places with wrap an element that nothing wrote to", () =>
  Effect.gen(function* () {
    const { root, thrown } = yield* page((h) =>
      Style.on(h, "article", thumb, { wrap: (drawn) => h.section.children(drawn) }),
    );

    const placed = root.querySelector<HTMLElement>("section > article");

    expect(thrown).toEqual([]);
    expect(placed === null ? "" : getComputedStyle(placed).backgroundColor).toBe("rgb(0, 0, 17)");
  }).pipe(Effect.scoped),
);
