// ScrollArea on the server, with no browser: the root, the viewport and the content, each in a
// look. The scrollbars need the browser to measure the overflow.
import { HtmlServer } from "@effect/ui/html";
import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import { Logs, notes } from "./app/logs.ts";
import { elements, withAttribute, withText } from "./html.ts";

const drawn = Effect.map(HtmlServer.renderToHtml(Logs, {}), ({ html }) => elements(html));

describe("ScrollArea", () => {
  it.effect("draws the content in the named viewport in the root, each in a look", () =>
    Effect.gen(function* () {
      const all = yield* drawn;
      const note = withText(all, notes[0] ?? "");
      const [content, viewport, root] = note.ancestors;

      expect(viewport).toBe(withAttribute(all, "aria-label", "Release notes"));
      expect(viewport?.attributes.get("role")).toBe("region");

      for (const element of [root, viewport, content]) {
        expect(element?.classes, element?.tag).not.toEqual([]);
      }
    }),
  );

  it.effect("draws no scrollbar before the browser has measured an overflow", () =>
    Effect.gen(function* () {
      const all = yield* drawn;

      expect(all.some(({ attributes }) => attributes.has("data-orientation"))).toBe(false);
    }),
  );
});
