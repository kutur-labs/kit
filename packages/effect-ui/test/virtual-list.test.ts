// VirtualList on the server, with no browser: the viewport, the list and the first rows, as a
// list and as a table's body.
import type { Html } from "effect/ui/html";

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import {
  VirtualList,
  VirtualListItem,
  VirtualListList,
  VirtualListTable,
  VirtualListTableBody,
  VirtualListTableRow,
  VirtualListViewport,
} from "../src/components/virtual-list.ts";
import { drawn, type Message } from "./draw.ts";
import { properties, rules, valueOf, valuesWhen, withAttribute, withText } from "./html.ts";

const issues = drawn((h: Html.H<Message>) =>
  VirtualList(h, {
    props: { count: 10_000, itemSize: 36, measure: false },
    onEmit: () => undefined,
    view: (list) =>
      VirtualListViewport(h, list)
        .attrs({ role: "region", "aria-label": "Issues" })
        .children(
          VirtualListList(h, list).children(
            list.items.map((index) =>
              VirtualListItem(h, list, index).children(`Issue ${index + 1}`),
            ),
          ),
        ),
  }),
);

const rowsOfTable = drawn((h: Html.H<Message>) =>
  VirtualList(h, {
    props: { count: 10_000, itemSize: 36, measure: false },
    onEmit: () => undefined,
    view: (list) =>
      VirtualListViewport(h, list)
        .attrs({ role: "region", "aria-label": "Issues" })
        .children(
          VirtualListTable(h, list).children(
            VirtualListTableBody(h, list).children(
              list.items.map((index) =>
                VirtualListTableRow(h, list, index).children(h.td.children(`Issue ${index + 1}`)),
              ),
            ),
          ),
        ),
  }),
);

describe("VirtualList", () => {
  it.effect("draws the first rows alone, in the list in the named viewport", () =>
    Effect.gen(function* () {
      const all = yield* issues;
      const viewport = withAttribute(all, "aria-label", "Issues");
      const first = withText(all, "Issue 1");
      const [list] = first.ancestors;
      const rows = all.filter((element) => element.tag === "li");

      expect([first.tag, list?.tag]).toEqual(["li", "ul"]);
      expect(list?.ancestors[0]).toBe(viewport);
      expect(rows.length).toBeGreaterThan(0);
      expect(rows.length).toBeLessThan(100);
      // One look for every row.
      expect(new Set(rows.map(({ classes }) => classes.join(" "))).size).toBe(1);
    }),
  );

  it.effect("draws the viewport as a card that scrolls, 20rem tall", () =>
    Effect.gen(function* () {
      const viewport = withAttribute(yield* issues, "aria-label", "Issues");

      expect(valueOf(viewport, "block-size")).toBe("20rem");
      expect(valueOf(viewport, "overflow")).toBe("auto");
      expect(valueOf(viewport, "overscroll-behavior")).toBe("contain");
      // Its shadow holds the card's edge, and its focus ring is drawn around it.
      expect(properties(viewport)).toContain("box-shadow");
      expect(valuesWhen(viewport, "outline-width", ":focus-visible")).toEqual(["2px"]);
      expect(valuesWhen(viewport, "outline-offset", ":focus-visible")).toEqual(["2px"]);
    }),
  );

  it.effect("draws a row as one line over a hairline, and leaves its place to effect/ui/kit", () =>
    Effect.gen(function* () {
      const all = yield* issues;
      const row = withText(all, "Issue 1");
      const last = rules(row).filter(({ when }) => when.includes(":last-child"));

      expect(valueOf(row, "text-overflow")).toBe("ellipsis");
      expect(valueOf(row, "border-block-end-width")).toBe("1px");
      expect(last.flatMap(({ declares }) => declares)).toEqual(["border-block-end-width:0"]);
      expect(row.attributes.get("style")).toContain("block-size:36px");
      expect(properties(row)).not.toContain("block-size");
      // A list's marks and margins would show inside the card.
      expect(valueOf(row.ancestors[0] ?? row, "list-style-type")).toBe("none");
      expect(row.ancestors[0]?.attributes.get("style")).toContain("padding-block-end:");
    }),
  );

  it.effect("draws a table's body and its rows with the looks of the list's", () =>
    Effect.gen(function* () {
      const list = yield* issues;
      const table = yield* rowsOfTable;
      const cell = withText(table, "Issue 1");
      const [row, body, around] = cell.ancestors;

      expect([row?.tag, body?.tag, around?.tag]).toEqual(["tr", "tbody", "table"]);
      expect(row?.classes).toEqual(withText(list, "Issue 1").classes);
      expect(body?.classes).toEqual(withText(list, "Issue 1").ancestors[0]?.classes);
      expect(valueOf(around ?? cell, "border-collapse")).toBe("collapse");
      expect(valueOf(around ?? cell, "inline-size")).toBe("100%");
    }),
  );
});
