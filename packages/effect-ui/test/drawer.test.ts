// Drawer on the server, with no browser: the sheet `DrawerSheet` draws at its edge, the strip a
// swipe opens it from, and the page a `DrawerProvider` steps back.
import type { Html } from "effect/ui/html";

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import { Button } from "../src/components/button.ts";
import {
  DrawerProvider,
  DrawerProviderIndent,
  DrawerProviderIndentBackground,
} from "../src/components/drawer-provider.ts";
import {
  Drawer,
  DrawerHeader,
  DrawerSheet,
  DrawerSwipeArea,
  DrawerTitle,
  type DrawerSwipeDirection,
} from "../src/components/drawer.ts";
import { did, done, drawn, type Message } from "./draw.ts";
import { type Rendered, properties, valueOf, withAttribute, withText, within } from "./html.ts";
import { Filters } from "./usage/drawer.ts";

const filters = (open: boolean) =>
  drawn((h) => Filters(h, open, { opened: did, closed: did, applied: did }));

const nothing = () => undefined;

// A drawer at an edge in a provider, with a strip to swipe it open from.
const page = (open: boolean, swipeDirection: DrawerSwipeDirection) =>
  drawn((h: Html.H<Message>) =>
    DrawerProvider(h, {
      props: {},
      view: (provider) =>
        h.div.children(
          DrawerProviderIndentBackground(h, provider).id("dim"),
          DrawerProviderIndent(h, provider).children(
            Drawer(h, {
              props: { open, swipeDirection },
              onEmit: {
                RequestedOpen: done,
                RequestedClose: done,
                Settled: nothing,
                Snapped: nothing,
              },
              view: (drawer) =>
                h.div.children(
                  drawer.trigger(Button(h)).children("Outline"),
                  DrawerSwipeArea(h, drawer),
                  DrawerSheet(h, drawer, { closeLabel: "Close the outline" })?.children(
                    DrawerHeader(h, drawer).children(DrawerTitle(h, drawer).children("Outline")),
                  ),
                ),
            }),
          ),
        ),
    }),
  );

const sheetOf = (all: ReadonlyArray<Rendered>) => withAttribute(all, "data-drawer-popup");

const childrenOf = (all: ReadonlyArray<Rendered>, parent: Rendered) =>
  all.filter((element) => element.ancestors[0] === parent);

describe("Drawer", () => {
  it.effect("draws no portal while it is closed", () =>
    Effect.gen(function* () {
      const all = yield* filters(false);

      expect(all.some(({ attributes }) => attributes.has("data-dialog-portal"))).toBe(false);
      expect(withText(all, "Filters").tag).toBe("button");
    }),
  );

  it.effect("draws a sheet across the bottom with a grip over the caller's content", () =>
    Effect.gen(function* () {
      const all = yield* filters(true);
      const sheet = sheetOf(all);
      const [viewport, portal] = sheet.ancestors;
      const [grip, content, ...rest] = childrenOf(all, sheet);

      expect(portal?.attributes.has("data-dialog-portal")).toBe(true);
      expect(viewport === undefined ? undefined : valueOf(viewport, "display")).toBe("grid");
      expect(valueOf(sheet, "align-self")).toBe("end");
      // Square where it meets the screen's edge.
      expect(valueOf(sheet, "border-end-start-radius")).toBe("0");
      expect(valueOf(sheet, "border-start-start-radius")).not.toBe("0");
      expect(grip?.attributes.get("aria-hidden")).toBe("true");
      expect(content?.attributes.has("data-drawer-content")).toBe(true);
      expect(rest).toEqual([]);
      // The caller's children are in the content part, and no corner button is drawn.
      expect(withText(all, "Open drafts only, newest first.").ancestors[1]).toBe(content);
      expect(within(all, sheet).some(({ attributes }) => attributes.has("aria-label"))).toBe(false);
    }),
  );

  it.effect("draws a drawer down the side with a corner button and no grip", () =>
    Effect.gen(function* () {
      const all = yield* page(true, "right");
      const sheet = sheetOf(all);
      const [content, close, ...rest] = childrenOf(all, sheet);

      expect(valueOf(sheet, "justify-self")).toBe("end");
      expect(properties(sheet)).toContain("inline-size");
      expect(content?.attributes.has("data-drawer-content")).toBe(true);
      expect(close?.attributes.get("aria-label")).toBe("Close the outline");
      expect(close === undefined ? undefined : valueOf(close, "position")).toBe("absolute");
      expect(rest).toEqual([]);
    }),
  );

  it.effect("keeps the header clear of the corner button only where one is drawn", () =>
    Effect.gen(function* () {
      const headerOf = (all: ReadonlyArray<Rendered>) => {
        const title = all.find(({ tag }) => tag === "h2");

        if (title?.ancestors[0] === undefined) throw new Error("The drawer has no header.");

        return title.ancestors[0];
      };

      const side = headerOf(yield* page(true, "left"));
      const bottom = headerOf(yield* page(true, "down"));

      expect(properties(side)).toContain("padding-inline-end");
      expect(properties(bottom)).not.toContain("padding-inline-end");
    }),
  );

  it.effect("starts each sheet off the edge it stands at", () =>
    Effect.gen(function* () {
      const [down, up, left, right] = yield* Effect.all([
        page(true, "down"),
        page(true, "up"),
        page(true, "left"),
        page(true, "right"),
      ]);

      // The server draws the first frame: the sheet is a whole sheet away.
      expect(valueOf(sheetOf(down), "translate")).toBe("0 100%");
      expect(valueOf(sheetOf(up), "translate")).toBe("0 -100%");
      expect(valueOf(sheetOf(left), "translate")).toBe("-100% 0");
      expect(valueOf(sheetOf(right), "translate")).toBe("100% 0");
      // The backdrop only fades.
      expect(valueOf(withAttribute(down, "data-drawer-backdrop"), "opacity")).toBe("0");
    }),
  );

  it.effect("lays the swipe area along the edge the drawer comes from", () =>
    Effect.gen(function* () {
      const areaOf = (all: ReadonlyArray<Rendered>) => {
        const area = all.find(
          ({ attributes }) =>
            attributes.has("data-swipe-direction") && !attributes.has("data-drawer-popup"),
        );

        if (area === undefined) throw new Error("The drawer draws no swipe area.");

        return area;
      };

      const bottom = areaOf(yield* page(false, "down"));
      const side = areaOf(yield* page(false, "left"));

      // A drawer that leaves downwards is opened by a swipe up, from the bottom edge.
      expect(bottom.attributes.get("data-swipe-direction")).toBe("up");
      expect(valueOf(bottom, "position")).toBe("fixed");
      expect(valueOf(bottom, "inset-block-end")).toBe("0");
      expect(properties(bottom)).toContain("block-size");
      expect(side.attributes.get("data-swipe-direction")).toBe("right");
      expect(properties(side)).toContain("inline-size");
      expect(properties(side)).not.toContain("block-size");
    }),
  );
});

describe("DrawerProvider", () => {
  it.effect("draws the page in its indent, over a dim that does not show", () =>
    Effect.gen(function* () {
      const all = yield* page(false, "down");
      const dim = withAttribute(all, "id", "dim");
      const indent = withText(all, "Outline").ancestors[1];

      if (indent === undefined) throw new Error("The page has no indent around it.");

      expect(indent.attributes.has("data-inactive")).toBe(true);
      expect(valueOf(indent, "position")).toBe("relative");
      expect(valueOf(indent, "scale")).toBeUndefined();
      expect(valueOf(dim, "opacity")).toBe("0");
      expect(valueOf(dim, "pointer-events")).toBe("none");
    }),
  );

  it.effect("steps the page back and shows the dim while a drawer shows", () =>
    Effect.gen(function* () {
      const all = yield* page(true, "down");
      const dim = withAttribute(all, "id", "dim");
      const indent = withText(all, "Outline").ancestors[1];

      if (indent === undefined) throw new Error("The page has no indent around it.");

      expect(indent.attributes.has("data-active")).toBe(true);
      // By how far the swipe has left the drawer in: effect/ui/kit writes the progress.
      expect(valueOf(indent, "scale")).toContain("--drawer-swipe-progress");
      expect(indent.attributes.get("style")).toContain("--drawer-swipe-progress:0");
      expect(properties(indent)).toContain("border-radius");
      expect(valueOf(dim, "opacity")).toBe("1");
    }),
  );
});
