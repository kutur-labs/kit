// NavigationMenu on the server, with no browser: the landmark, its list and its links, the one to
// the page being shown marked.

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { HtmlServer } from "effect/ui/html";

import { Editor, pages } from "./app/editor.ts";
import { elements, withText, type Rendered } from "./html.ts";

type Props = typeof Editor.props.Type;

const page = (props: Props) =>
  Effect.map(HtmlServer.renderToHtml(Editor, props), ({ html }) => elements(html));

const link = (all: ReadonlyArray<Rendered>, label: string) => withText(all, label);

describe("NavigationMenu", () => {
  it.effect("draws a link in an item of the list in the landmark, each in a look", () =>
    Effect.gen(function* () {
      const all = yield* page({ current: "#published" });
      const drafts = link(all, "Drafts");
      const [item, list, nav] = drafts.ancestors;

      expect([drafts.tag, item?.tag, list?.tag, nav?.tag]).toEqual(["a", "li", "ul", "nav"]);
      expect(nav?.attributes.get("aria-label")).toBe("Pages");
      expect(drafts.attributes.get("href")).toBe("#drafts");

      for (const element of [nav, list, item, drafts]) {
        expect(element?.classes, element?.tag).not.toEqual([]);
      }
    }),
  );

  it.effect("marks the link to the page being shown, and only it, with a look of its own", () =>
    Effect.gen(function* () {
      const all = yield* page({ current: "#published" });
      const current = all.filter(({ attributes }) => attributes.get("aria-current") === "page");

      expect(current.map(({ text }) => text)).toEqual(["Published"]);
      expect(link(all, "Published").classes).not.toEqual(link(all, "Drafts").classes);
      expect(link(all, "Drafts").classes).toEqual(link(all, "Archive").classes);
    }),
  );

  it.effect("stands the list as a column when vertical", () =>
    Effect.gen(function* () {
      const row = yield* page({ current: "#drafts" });
      const column = yield* page({ current: "#drafts", orientation: "vertical" });
      const listOf = (all: ReadonlyArray<Rendered>) => link(all, pages[0].label).ancestors[1];

      expect(listOf(column)?.classes).not.toEqual(listOf(row)?.classes);
    }),
  );
});
