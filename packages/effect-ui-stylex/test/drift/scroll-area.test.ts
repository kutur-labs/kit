// What ScrollAreaStyle relies on that no type shows: the data attributes the view of
// @effect/ui-kit's ScrollArea writes on each part and on a scrollbar's thumb, which the State
// types are read from, and the inline declarations it writes, which `Owns` keeps out of the
// parts' styles and `Leaves` names for the thumb. test/types/parts.ts checks the parts, and
// test/browser/scroll-area.test.ts what the mount writes.
import { ScrollArea } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import { expect, it } from "vitest";

import { initialModel, observed } from "../scene.ts";
import { writes } from "./owns.ts";

// `thumb` is the second builder of `scrollbar`.
const parts = ["root", "viewport", "content", "scrollbar", "thumb", "corner"] as const;

const scene = (keepMounted = false) =>
  Scene.start(
    ScrollArea,
    {},
    {
      elements: Html,
      view: (scrollArea, h) =>
        scrollArea.root(h.div.attr("data-testid", "root")).children(
          scrollArea
            .viewport(h.div.attr("data-testid", "viewport"))
            .children(scrollArea.content(h.div.attr("data-testid", "content"))),
          scrollArea.scrollbar({
            element: h.div.attr("data-testid", "scrollbar"),
            thumb: h.div.attr("data-testid", "thumb"),
            keepMounted,
          }),
          scrollArea.scrollbar({
            element: h.div.attr("data-testid", "scrollbar"),
            thumb: h.div.attr("data-testid", "thumb"),
            orientation: "horizontal",
            keepMounted,
          }),
          scrollArea.corner(h.div.attr("data-testid", "corner")),
        ),
    },
  );

const unmeasured = initialModel(ScrollArea, {});

const both = { ...unmeasured, measured: true, hasOverflowX: true, hasOverflowY: true };

// Every state the view draws a part in: before it is measured, with both scrollbars kept mounted;
// measured with nothing overflowing; overflowing on both axes, at rest, scrolled away from each
// edge, scrolling along each axis, and with the pointer over it.
const scenes = () => [
  scene(true),
  scene(true).given({ ...unmeasured, measured: true }),
  scene().given(both),
  scene().given({ ...both, overflowXStart: true, overflowYStart: true }),
  scene().given({ ...both, overflowXEnd: true, overflowYEnd: true }),
  scene().given({ ...both, scrollingY: true }),
  scene().given({ ...both, scrollingX: true }),
  scene().given({ ...both, hovering: true }),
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

it("@effect/ui-kit writes the data attributes ScrollAreaStyle's states are read from", () => {
  const overflow = {
    "data-has-overflow-x": [""],
    "data-has-overflow-y": [""],
    "data-overflow-x-start": [""],
    "data-overflow-x-end": [""],
    "data-overflow-y-start": [""],
    "data-overflow-y-end": [""],
  };

  const axis = { "data-orientation": ["horizontal", "vertical"], "data-scrolling": [""] };

  const found = seen();

  // How the mount finds each element: the attribute holds the scroll area's id.
  const own = [scene().get(Locator.testId("viewport")).attrs?.["data-scroll-area-viewport"]];

  expect(own).toEqual([expect.stringMatching(/\S/)]);

  expect(
    Object.fromEntries(parts.map((part) => [part, found[part]?.data()])),
    "The data attributes ScrollArea's view writes changed. Read each State in src/scroll-area-style.ts from the new ones, with every value an enumerated one takes, and document a new one as a State field.",
  ).toEqual({
    root: { ...overflow, "data-scrolling": [""] },
    viewport: { ...overflow, "data-scrolling": [""], "data-scroll-area-viewport": own },
    content: { ...overflow, "data-scrolling": [""], "data-scroll-area-content": own },
    scrollbar: {
      ...overflow,
      ...axis,
      "data-hovering": [""],
      "data-scroll-area-scrollbar-x": own,
      "data-scroll-area-scrollbar-y": own,
    },
    thumb: { ...axis, "data-scroll-area-thumb-x": own, "data-scroll-area-thumb-y": own },
    corner: { "data-scroll-area-corner": own },
  });
});

it("@effect/ui-kit's view writes inline what Owns and Leaves say of ScrollAreaStyle's parts", () => {
  const found = seen();

  expect(Object.fromEntries(parts.map((part) => [part, found[part]?.inline()]))).toEqual(
    writes<"ScrollArea">()({
      root: ["position"],
      viewport: ["overflow", "scrollbarWidth"],
      content: ["minWidth"],
      scrollbar: [
        "position",
        "touchAction",
        "userSelect",
        "WebkitUserSelect",
        "top",
        "bottom",
        "insetInlineStart",
        "insetInlineEnd",
      ],
      thumb: ["width", "height", "visibility"],
      corner: ["position", "bottom", "insetInlineEnd", "width", "height"],
    }),
  );
});

it("@effect/ui-kit writes a thumb's length along its scrollbar and leaves it its thickness", () => {
  const drawn = scene().given(both);

  const style = (id: string) =>
    drawn
      .all(Locator.testId(id))
      .map((element) => [element.attrs?.["data-orientation"], element.attrs?.["style"]]);

  expect(style("thumb")).toEqual([
    ["vertical", "height:var(--scroll-area-thumb-height)"],
    ["horizontal", "width:var(--scroll-area-thumb-width)"],
  ]);

  // Hidden only until the mount has measured the viewport.
  expect(
    scene(true)
      .all(Locator.testId("thumb"))
      .map((element) => element.attrs?.["style"]),
  ).toEqual([
    "height:var(--scroll-area-thumb-height);visibility:hidden",
    "width:var(--scroll-area-thumb-width);visibility:hidden",
  ]);
});

it("@effect/ui-kit hides the browser's scrollbars inline only with scrollbar-width", () => {
  // Which older WebKit ignores, so ScrollAreaStyle adds a ::-webkit-scrollbar rule.
  expect(scene().get(Locator.testId("viewport")).attrs?.["style"]).toBe(
    "overflow:scroll;scrollbar-width:none",
  );
});
