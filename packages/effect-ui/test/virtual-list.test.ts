// VirtualList on the server, with no browser: the viewport, the list and the first rows, each in
// a look, with the list padded for the rows it does not render.

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { HtmlServer } from "effect/ui/html";

import { Logs } from "./app/logs.ts";
import { elements, withAttribute, withText } from "./html.ts";

const drawn = Effect.map(HtmlServer.renderToHtml(Logs, {}), ({ html }) => elements(html));

describe("VirtualList", () => {
  it.effect("draws the first rows in the list in the named viewport, each in a look", () =>
    Effect.gen(function* () {
      const all = yield* drawn;
      const viewport = withAttribute(all, "aria-label", "Issues");
      const first = withText(all, "Issue 1");
      const list = first.ancestors[0];
      const rows = all.filter((element) => element.ancestors[0] === list);

      expect([first.tag, list?.tag]).toEqual(["li", "ul"]);
      expect(list?.ancestors[0]).toBe(viewport);
      expect(rows.length).toBeGreaterThan(0);
      expect(rows.length).toBeLessThan(100);

      for (const element of [viewport, list, first]) {
        expect(element?.classes, element?.tag).not.toEqual([]);
      }

      // Every row has the one look.
      expect(new Set(rows.map(({ classes }) => classes.join(" "))).size).toBe(1);
    }),
  );
});
