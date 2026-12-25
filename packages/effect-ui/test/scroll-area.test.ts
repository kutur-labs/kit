// ScrollArea on the server, with no browser: the root, the viewport and the content. A scrollbar
// needs the browser to measure the overflow, so it is drawn here kept in the page.
import type { Html } from "effect/ui/html";

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import {
  ScrollArea,
  ScrollAreaContent,
  ScrollAreaCorner,
  ScrollAreaRoot,
  ScrollAreaScrollbar,
  ScrollAreaViewport,
} from "../src/components/scroll-area.ts";
import { drawn, type Message } from "./draw.ts";
import { properties, type Rendered, valueOf, valuesWhen, withAttribute, withText } from "./html.ts";
import { panel } from "./scroll-area.css.ts";

const note = "Tabs scroll where they do not fit.";

const notes = (keepMounted: boolean) =>
  drawn((h: Html.H<Message>) =>
    ScrollArea(h, {
      view: (scrollArea) =>
        ScrollAreaRoot(h, scrollArea, { style: panel }).children(
          ScrollAreaViewport(h, scrollArea)
            .attrs({ role: "region", "aria-label": "Release notes" })
            .children(ScrollAreaContent(h, scrollArea).children(h.p.children(note))),
          ScrollAreaScrollbar(h, scrollArea, { keepMounted }),
          ScrollAreaScrollbar(h, scrollArea, { orientation: "horizontal", keepMounted }),
          ScrollAreaCorner(h, scrollArea),
        ),
    }),
  );

const scrollbarsOf = (all: ReadonlyArray<Rendered>) =>
  all.filter(
    (element) =>
      element.attributes.has("data-scroll-area-scrollbar-y") ||
      element.attributes.has("data-scroll-area-scrollbar-x"),
  );

describe("ScrollArea", () => {
  it.effect("draws the content in the named viewport in the root", () =>
    Effect.gen(function* () {
      const all = yield* notes(false);
      const [content, viewport, root] = withText(all, note).ancestors;

      expect(viewport).toBe(withAttribute(all, "aria-label", "Release notes"));
      expect(viewport?.attributes.get("role")).toBe("region");
      expect(content?.ancestors[0]).toBe(viewport);
      expect(root?.attributes.get("role")).toBe("presentation");
    }),
  );

  it.effect("leaves the places effect/ui/kit writes to it, beside the caller's override", () =>
    Effect.gen(function* () {
      const all = yield* notes(false);
      const [content, viewport, root] = withText(all, note).ancestors;

      if (content === undefined || viewport === undefined || root === undefined) {
        throw new Error("The note is in no scroll area.");
      }

      expect(root.attributes.get("style")).toBe(
        "position:relative;--scroll-area-corner-width:0px;--scroll-area-corner-height:0px",
      );
      expect(properties(root)).not.toContain("position");
      // The app sizes the root, and the viewport fills it along its corner.
      expect(valueOf(root, "block-size")).toBe("14rem");
      expect(valueOf(viewport, "block-size")).toBe("100%");
      expect(valueOf(viewport, "border-radius")).toBe("inherit");
      expect(viewport.attributes.get("style")).toBe("overflow:scroll;scrollbar-width:none");
      expect(properties(viewport)).not.toContain("overflow");
      expect(content.attributes.get("style")).toBe("min-width:fit-content");
    }),
  );

  it.effect("draws the viewport's focus ring inside it", () =>
    Effect.gen(function* () {
      const viewport = withAttribute(yield* notes(false), "aria-label", "Release notes");

      expect(valuesWhen(viewport, "outline-offset", ":focus-visible")).toEqual(["-2px"]);
      expect(properties(viewport)).toContain("box-shadow");
    }),
  );

  it.effect("draws no scrollbar and no corner before the browser has measured an overflow", () =>
    Effect.gen(function* () {
      const all = yield* notes(false);

      expect(scrollbarsOf(all)).toEqual([]);
      expect(all.some(({ attributes }) => attributes.has("data-scroll-area-corner"))).toBe(false);
    }),
  );

  it.effect("draws a kept scrollbar along its edge, hidden until the pointer or a scroll", () =>
    Effect.gen(function* () {
      const all = yield* notes(true);
      const [down, across] = scrollbarsOf(all);

      if (down === undefined || across === undefined) throw new Error("Two scrollbars are kept.");

      expect(down.attributes.get("data-orientation")).toBe("vertical");
      expect(across.attributes.get("data-orientation")).toBe("horizontal");
      expect(valueOf(down, "flex-direction")).toBe("column");
      expect(properties(down)).toContain("inline-size");
      expect(properties(down)).not.toContain("block-size");
      expect(properties(across)).toContain("block-size");
      expect(properties(across)).not.toContain("inline-size");

      for (const scrollbar of [down, across]) {
        expect(valueOf(scrollbar, "opacity")).toBe("0");
        expect(valueOf(scrollbar, "pointer-events")).toBe("none");
        // effect/ui/kit places it against the root.
        expect(scrollbar.attributes.get("style")).toContain("position:absolute");
        expect(properties(scrollbar)).not.toContain("position");
      }
    }),
  );

  // effect/ui/kit's parts say whether the pointer is over the area and whether it scrolls: a
  // wheel or a key scrolls an area the pointer is not over, and its scrollbar shows then too.
  it.effect.each([
    { name: "the pointer is over the area", hovering: true, scrolling: false },
    { name: "the area scrolls", hovering: false, scrolling: true },
  ])("shows a scrollbar while $name", ({ hovering, scrolling }) =>
    Effect.gen(function* () {
      const all = yield* drawn((h: Html.H<Message>) =>
        ScrollArea(h, {
          view: (scrollArea) =>
            ScrollAreaRoot(h, scrollArea).children(
              ScrollAreaScrollbar(h, { ...scrollArea, hovering, scrolling }, { keepMounted: true }),
            ),
        }),
      );

      const [scrollbar] = scrollbarsOf(all);

      if (scrollbar === undefined) throw new Error("The scrollbar is kept.");

      expect(valueOf(scrollbar, "opacity")).toBe("1");
      expect(valueOf(scrollbar, "pointer-events")).toBe("auto");
    }),
  );

  it.effect(
    "draws a thumb in each scrollbar, as thick as its room, with the length effect/ui/kit writes",
    () =>
      Effect.gen(function* () {
        const all = yield* notes(true);

        const [down = [], across = []] = scrollbarsOf(all).map((scrollbar) =>
          all.filter((element) => element.ancestors[0] === scrollbar),
        );

        const [vertical] = down;
        const [horizontal] = across;

        if (
          vertical === undefined ||
          horizontal === undefined ||
          down.length + across.length !== 2
        ) {
          throw new Error("Each scrollbar holds one thumb.");
        }

        expect(vertical.attributes.get("data-orientation")).toBe("vertical");
        expect(horizontal.attributes.get("data-orientation")).toBe("horizontal");
        expect(valueOf(vertical, "inline-size")).toBe("100%");
        expect(valueOf(horizontal, "block-size")).toBe("100%");
        expect(properties(vertical)).not.toContain("block-size");
        expect(properties(horizontal)).not.toContain("inline-size");

        for (const thumb of [vertical, horizontal]) {
          expect(valueOf(thumb, "flex-shrink")).toBe("0");
          expect(properties(thumb)).toContain("background-color");
        }

        // Unmeasured on the server, so effect/ui/kit hides it beside the length it writes.
        expect(vertical.attributes.get("style")).toBe(
          "height:var(--scroll-area-thumb-height);visibility:hidden",
        );
        expect(horizontal.attributes.get("style")).toBe(
          "width:var(--scroll-area-thumb-width);visibility:hidden",
        );
      }),
  );

  // effect/ui/kit's scrollbar part takes the scrollbar and its thumb at once. The function
  // returns the scrollbar, so a caller's attribute is the scrollbar's.
  it.effect("returns the scrollbar: what a caller chains is written to it, not to the thumb", () =>
    Effect.gen(function* () {
      const all = yield* drawn((h: Html.H<Message>) =>
        ScrollArea(h, {
          view: (scrollArea) =>
            ScrollAreaRoot(h, scrollArea).children(
              ScrollAreaScrollbar(h, scrollArea, { keepMounted: true })?.attr("id", "down"),
            ),
        }),
      );

      const named = withAttribute(all, "id", "down");

      expect(named.attributes.has("data-scroll-area-scrollbar-y")).toBe(true);
      expect(named.attributes.has("data-scroll-area-thumb-y")).toBe(false);
      expect(all.filter((element) => element.ancestors[0] === named)).toHaveLength(1);
    }),
  );
});
