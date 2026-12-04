// A server render with no build: the classes are in the HTML because looks are strings, and the
// stylesheet is `Sheet.css()`. The page is the fixture's Button and Popover on effect/ui/kit's
// real parts, so this is also where the seal meets what kit writes after it.

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { HtmlServer } from "effect/ui/html";

import * as Sheet from "../src/Sheet.ts";
import { Share } from "./fixtures/share.ts";
import { elements, withAttribute, withText } from "./html.ts";

const page = (open: boolean) =>
  Effect.map(HtmlServer.renderToHtml(Share, { open, percent: 40 }), ({ html }) => elements(html));

describe("a server render", () => {
  it.effect("has a rule in the stylesheet for every class in the HTML", () =>
    Effect.gen(function* () {
      const all = yield* page(true);
      const css = Sheet.css();
      const classes = new Set(all.flatMap((element) => element.classes));

      expect(classes.size).toBeGreaterThan(30);
      expect([...classes].filter((name) => !css.includes(`.${name}`))).toEqual([]);
    }),
  );

  it.effect("writes neither a marker nor a tombstone into the HTML", () =>
    Effect.gen(function* () {
      const all = yield* page(true);

      expect(
        all
          .flatMap((element) => element.classes)
          .filter((name) => !/^[A-Za-z]+\d[\da-z]+$/.test(name)),
      ).toEqual([]);
    }),
  );

  it.effect("keeps what effect/ui/kit writes on a drawn part, after the part's looks", () =>
    Effect.gen(function* () {
      const all = yield* page(true);
      const positioner = withAttribute(all, "data-side");
      const disabled = withText(all, "Publish");

      // Kit places the positioner inline, in a hook that runs after the seal's check.
      expect(positioner.attributes.get("style")).toContain("position:absolute");
      expect(positioner.classes).toHaveLength(3);
      expect(disabled.attributes.has("data-disabled")).toBe(true);
      expect(disabled.attributes.get("type")).toBe("button");
    }),
  );

  it.effect("writes a dynamic value into the element's style", () =>
    Effect.gen(function* () {
      const bar = withAttribute(yield* page(false), "data-bar");

      expect(bar.attributes.get("style")).toMatch(/^--y[\da-z]{6}:40%$/);
      expect(Sheet.css()).toContain(`@property ${bar.attributes.get("style")?.split(":")[0]}{`);
    }),
  );

  it.effect("draws no popup while the popover is closed", () =>
    Effect.gen(function* () {
      const all = yield* page(false);

      expect(all.some((element) => element.attributes.has("data-side"))).toBe(false);
      expect(withText(all, "Share…").attributes.get("aria-expanded")).toBe("false");
    }),
  );
});
