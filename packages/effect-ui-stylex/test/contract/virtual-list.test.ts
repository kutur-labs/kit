import { VirtualList } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { VirtualListStyle } from "../../src/index.ts";
import { virtualList as rules } from "../../src/internal/functional-styles.ts";
import { classesOf, initialModel, tokensOf } from "../scene.ts";

// Each part's and each flag's style sets its own property, so StyleX keeps the class of every
// flag that is on, and a part that got another part's styles shows.
const s = stylex.create({
  viewport: { color: "black" },
  table: { borderCollapse: "collapse" },
  list: { gap: 4 },
  item: { cursor: "pointer" },
  first: { fontWeight: 700 },
  even: { backgroundColor: "whitesmoke" },
});

const look = {
  viewport: s.viewport,
  table: s.table,
  list: s.list,
  item: (state) => [s.item, state.index === 0 && s.first, state.index % 2 === 0 && s.even],
} satisfies VirtualListStyle.Styles;

const Rows = VirtualListStyle.styled(VirtualList, look);

// A second styles object that sets, on each part, the property the first sets there.
const later = stylex.create({
  // Also the property this package's rule sets there: the rule's class shows beside the first
  // styles object's, and this one replaces it, as a rule applied before the app's styles must.
  viewport: { color: "navy", overflow: "scroll" },
  table: { borderCollapse: "separate" },
  list: { gap: 8 },
  item: { cursor: "default" },
});

const Relooked = VirtualListStyle.styled(VirtualList, look, {
  viewport: later.viewport,
  table: later.table,
  list: later.list,
  item: later.item,
});

// The three ways to draw a list: a viewport around a list, a table whose `<tbody>` is the list,
// and one element that is both the viewport and the list.
const Props = Schema.Struct({ drawnAs: Schema.Literals(["list", "table", "merged"]) });

const log = (Styled: typeof Rows) =>
  Html.component({
    name: "Log",
    props: Props,
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) =>
      Styled(h, {
        props: { count: 1000, itemSize: 32, initialCount: 3 },
        view: (virtualList) => {
          const viewport = h.div.attr("data-testid", "viewport");

          if (h.props.drawnAs === "table") {
            return virtualList.viewport(viewport).children(
              virtualList.table(h.table.attr("data-testid", "table")).children(
                virtualList.list(h.tbody.attr("data-testid", "list")).children(
                  virtualList.items.map((index) =>
                    virtualList
                      .item({
                        element: h.tr.key(`row-${index}`).attr("data-testid", `item-${index}`),
                        index,
                      })
                      .children(h.td(`Row ${index}`)),
                  ),
                ),
              ),
            );
          }

          const items = virtualList.items.map((index) =>
            virtualList
              .item({
                element: h.li
                  .key(`row-${index}`)
                  .class("before")
                  .attr("data-testid", `item-${index}`),
                index,
              })
              .class("after")
              .children(`Row ${index}`),
          );

          return h.props.drawnAs === "merged"
            ? virtualList
                .viewport(virtualList.list(h.ul.attr("data-testid", "merged")))
                .children(items)
            : virtualList
                .viewport(viewport)
                .children(virtualList.list(h.ul.attr("data-testid", "list")).children(items));
        },
      }),
  });

const Log = log(Rows);

const unmeasured = initialModel(VirtualList, { itemSize: 32 });

const classes = (scene: Scene.Steps.Any, id: string) => classesOf(scene.get(Locator.testId(id)));

// An item's classes, without the class the app chained on the part's result.
const itemClasses = (scene: Scene.Steps.Any, index: number) =>
  classes(scene, `item-${index}`).filter((token) => token !== "after");

describe("VirtualListStyle.styled", () => {
  it("gives the viewport, the list and each item its own styles", () => {
    const scene = Scene.start(Log, { drawnAs: "list" });

    expect(classes(scene, "viewport")).toEqual(tokensOf(rules.viewport, s.viewport));
    expect(classes(scene, "list")).toEqual(tokensOf(s.list));
    expect(itemClasses(scene, 0)).toEqual(tokensOf(s.item, s.first, s.even));
    expect(itemClasses(scene, 1)).toEqual(tokensOf(s.item));
    expect(itemClasses(scene, 2)).toEqual(tokensOf(s.item, s.even));
    expect(scene.query(Locator.testId("item-3"))).toBeUndefined();
  });

  it("styles an item by its place in the whole list, not among the rendered ones", () => {
    // The focused item stays rendered with its neighbours, far from the first three.
    const scene = Scene.start(Log, { drawnAs: "list" }).givenChild(VirtualList, {
      ...unmeasured,
      focused: { index: 501, key: null },
    });

    expect(itemClasses(scene, 500)).toEqual(tokensOf(s.item, s.even));
    expect(itemClasses(scene, 501)).toEqual(tokensOf(s.item));
    expect(itemClasses(scene, 502)).toEqual(tokensOf(s.item, s.even));
  });

  it("styles a table whose <tbody> is the list, beside the spacer rows @effect/ui-kit adds", () => {
    const scene = Scene.start(Log, { drawnAs: "table" });

    expect(classes(scene, "viewport")).toEqual(tokensOf(rules.viewport, s.viewport));
    expect(classes(scene, "table")).toEqual(tokensOf(s.table));
    expect(classes(scene, "list")).toEqual(tokensOf(s.list));
    expect(itemClasses(scene, 0)).toEqual(tokensOf(s.item, s.first, s.even));
    expect(itemClasses(scene, 1)).toEqual(tokensOf(s.item));
  });

  it("gives one element that is both the viewport and the list the styles of both", () => {
    const scene = Scene.start(Log, { drawnAs: "merged" });

    expect(classes(scene, "merged")).toEqual(tokensOf(rules.viewport, s.viewport, s.list));
    expect(itemClasses(scene, 1)).toEqual(tokensOf(s.item));
  });

  it("lets a later styles object win property by property on each part", () => {
    const scene = Scene.start(log(Relooked), { drawnAs: "table" });

    expect(classes(scene, "viewport")).toEqual(tokensOf(rules.viewport, later.viewport));
    expect(classes(scene, "table")).toEqual(tokensOf(later.table));
    expect(classes(scene, "list")).toEqual(tokensOf(later.list));
    expect(itemClasses(scene, 0)).toEqual(tokensOf(later.item, s.first, s.even));

    // Each later style sets only the property the first sets, so it replaces that class.
    for (const part of ["viewport", "table", "list", "item"] as const) {
      expect(tokensOf(s[part], later[part])).toEqual(tokensOf(later[part]));
      expect(tokensOf(later[part])).not.toEqual(tokensOf(s[part]));
    }
  });

  it("keeps an item's class beside the one the app chains on the part's result", () => {
    const scene = Scene.start(Log, { drawnAs: "list" });

    expect(classes(scene, "item-1")).toEqual(["after", ...tokensOf(s.item)].sort());
  });
});
