// What VirtualListStyle relies on that no type shows: the data attributes the view of
// @effect/ui-kit's VirtualList writes on each part, which ItemState is read from, and the inline
// declarations it writes on the list and the items, which `Owns` keeps out of their styles and
// `Leaves` names where they depend on the props. test/types/parts.ts checks the parts.
import { VirtualList } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import { expect, it } from "vitest";

import { initialModel, observed } from "../scene.ts";
import { writes } from "./owns.ts";

const parts = ["viewport", "table", "list", "item"] as const;

type Props = Parameters<typeof VirtualList.init>[0];

const scene = (props: Omit<Props, "itemSize" | "initialCount">) =>
  Scene.start(
    VirtualList,
    { ...props, itemSize: 32, initialCount: 3 },
    {
      elements: Html,
      view: (virtualList, h) =>
        virtualList.viewport(h.div.attr("data-testid", "viewport")).children(
          virtualList.list(h.ul.attr("data-testid", "list")).children(
            virtualList.items.map((index) =>
              virtualList.item({
                element: h.li.key(`row-${index}`).attr("data-testid", "item"),
                index,
              }),
            ),
          ),
        ),
    },
  );

// A list that is the `<tbody>` of a table.
const table = () =>
  Scene.start(
    VirtualList,
    { count: 100, itemSize: 32, initialCount: 3 },
    {
      elements: Html,
      view: (virtualList, h) =>
        virtualList.table(h.table.attr("data-testid", "table")).children(
          virtualList.list(h.tbody.attr("data-testid", "list")).children(
            virtualList.items.map((index) =>
              virtualList.item({
                element: h.tr.key(`row-${index}`).attr("data-testid", "item"),
                index,
              }),
            ),
          ),
        ),
    },
  );

const unmeasured = initialModel(VirtualList, { itemSize: 32 });

// An item that has the focus stays rendered with its neighbours, apart from the first three.
const focused = { ...unmeasured, focused: { index: 50, key: null } };

// Every state the view draws a part in: the first items of a list, with keys, with an item kept
// apart, with exact sizes, placed absolutely, and as the rows of a table.
const scenes = () => [
  scene({ count: 100 }),
  scene({ keys: ["a", "b", "c", "d"] }),
  scene({ count: 100 }).given(focused),
  scene({ count: 100, measure: false }),
  scene({ count: 100, layout: "absolute" }),
  table(),
];

const seen = () => {
  const found = Object.fromEntries(parts.map((part) => [part, observed()]));

  for (const drawn of scenes()) {
    for (const part of parts) {
      for (const element of drawn.all(Locator.testId(part))) found[part]?.add(element);
    }
  }

  return found;
};

it("@effect/ui-kit writes the data attributes VirtualListStyle's ItemState is read from", () => {
  const found = seen();

  // How the mount finds its elements: each attribute holds the list's id.
  const own = [
    scene({ count: 1 }).get(Locator.testId("viewport")).attrs?.["data-virtual-list-viewport"],
  ];

  expect(own).toEqual([expect.stringMatching(/\S/)]);

  expect(
    Object.fromEntries(parts.map((part) => [part, found[part]?.data()])),
    "The data attributes VirtualList's view writes changed. Read ItemState in src/virtual-list-style.ts from the new ones, and give a part that now has some a State.",
  ).toEqual({
    viewport: { "data-virtual-list-viewport": own },
    table: {},
    list: {},
    item: {
      "data-virtual-list-item": own,
      "data-index": ["0", "1", "2", "49", "50", "51"],
      // The item's key, which the mount keeps its measured size under: no state.
      "data-key": ["a", "b", "c"],
    },
  });
});

it("@effect/ui-kit's view writes inline what Owns and Leaves say of VirtualListStyle's parts", () => {
  const found = seen();

  expect(Object.fromEntries(parts.map((part) => [part, found[part]?.inline()]))).toEqual(
    writes<"VirtualList">()({
      viewport: [],
      table: [],
      list: ["paddingBlockStart", "paddingBlockEnd", "overflowAnchor", "position"],
      item: [
        "marginBlockStart",
        "boxSizing",
        "blockSize",
        "position",
        "insetInline",
        "top",
        "transform",
      ],
    }),
  );
});

it("@effect/ui-kit writes on the list and the items, by the props, only what their Styles say", () => {
  const styles = (drawn: ReturnType<typeof scene>, id: string) =>
    drawn.all(Locator.testId(id)).map((element) => element.attrs?.["style"]);

  // By default: the list's padding in place of the 97 items left out, and nothing on an item.
  const flow = scene({ count: 100 });

  expect(styles(flow, "list")).toEqual([
    "padding-block-start:0px;padding-block-end:3104px;overflow-anchor:none",
  ]);
  expect(styles(flow, "item")).toEqual([undefined, undefined, undefined]);

  // A top margin on the first item of those kept apart, in place of the 46 items between.
  expect(styles(scene({ count: 100 }).given(focused), "item")).toEqual([
    undefined,
    undefined,
    undefined,
    "margin-block-start:1472px",
    undefined,
    undefined,
  ]);

  expect(styles(scene({ count: 100, measure: false }), "item")).toEqual([
    "box-sizing:border-box;block-size:32px",
    "box-sizing:border-box;block-size:32px",
    "box-sizing:border-box;block-size:32px",
  ]);

  const absolute = scene({ count: 100, layout: "absolute" });

  expect(styles(absolute, "list")).toEqual([
    "position:relative;padding-block-start:0px;padding-block-end:3200px;overflow-anchor:none",
  ]);
  expect(styles(absolute, "item")).toEqual([
    "position:absolute;inset-inline:0;top:0;transform:translateY(0px)",
    "position:absolute;inset-inline:0;top:0;transform:translateY(32px)",
    "position:absolute;inset-inline:0;top:0;transform:translateY(64px)",
  ]);

  // A <tbody> takes no padding: spacer rows stand in for the rows left out.
  expect(table().get(Locator.testId("list")).attrs?.["style"]).toBe("overflow-anchor:none");
});
