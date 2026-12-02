// Drawer and Toast on the server, with no browser: the sheet `DrawerSheet` draws at its edge,
// and the toasts' region.
import { HtmlServer } from "@effect/ui/html";
import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import { Filters } from "./app/filters.ts";
import { Notices } from "./app/notices.ts";
import { elements, withAttribute, withText } from "./html.ts";

const page = (open: "down" | "right" | null) =>
  Effect.map(HtmlServer.renderToHtml(Filters, { open }), ({ html }) => elements(html));

describe("Drawer", () => {
  it.effect("draws no portal while it is closed, and the page in its indent", () =>
    Effect.gen(function* () {
      const all = yield* page(null);
      const main = all.find(({ tag }) => tag === "main");

      expect(all.some(({ attributes }) => attributes.has("data-dialog-portal"))).toBe(false);
      expect(main?.ancestors[0]?.classes).not.toEqual([]);
    }),
  );

  it.effect(
    "draws the sheet at its edge, with a grip across the bottom and a corner button at the side",
    () =>
      Effect.gen(function* () {
        const down = yield* page("down");
        const right = yield* page("right");

        const sheetOf = (all: typeof down, title: string) =>
          all.find((element) => element.tag === "h2" && element.text === title)?.ancestors[2];

        const bottom = sheetOf(down, "Filters");
        const side = sheetOf(right, "Outline");

        expect(bottom?.ancestors[1]?.attributes.has("data-dialog-portal")).toBe(true);
        expect(bottom?.classes).not.toEqual([]);
        expect(side?.classes).not.toEqual(bottom?.classes);
        // The grip is the sheet's first child; the side sheet has a close button instead.
        expect(
          down.find((element) => element.ancestors[0] === bottom)?.attributes.get("aria-hidden"),
        ).toBe("true");
        expect(down.some((element) => element.attributes.get("aria-label") === "Close")).toBe(
          false,
        );
        expect(withAttribute(right, "aria-label", "Close").ancestors[0]).toBe(side);
        // The caller's children are in the content part, inside the sheet.
        expect(withText(down, "Open drafts only, newest first.").ancestors[0]?.ancestors[0]).toBe(
          bottom,
        );
      }),
  );
});

describe("Toast", () => {
  it.effect("draws the region the toasts lie in, in its look", () =>
    Effect.gen(function* () {
      const { html } = yield* HtmlServer.renderToHtml(Notices, {});
      const region = withAttribute(elements(html), "role", "region");

      expect(region.attributes.get("aria-label")).toBe("Notifications");
      expect(region.classes).not.toEqual([]);
    }),
  );
});
