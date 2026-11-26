import { ScrollArea } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { ScrollAreaStyle } from "../../src/index.ts";
import { scrollArea as rules } from "../../src/internal/functional-styles.ts";
import { classesOf, initialModel, tokensOf } from "../scene.ts";

// Each part's and each flag's style sets its own property, so StyleX keeps the class of every
// flag that is on, and a part that got another part's styles shows.
const s = stylex.create({
  root: { color: "black" },
  viewport: { outlineStyle: "solid" },
  content: { padding: 8 },
  scrollbar: { backgroundColor: "gray" },
  thumb: { borderRadius: 4 },
  corner: { cursor: "default" },
  vertical: { flexDirection: "column" },
  horizontal: { flexDirection: "row" },
  hasOverflowX: { borderTopWidth: 1 },
  hasOverflowY: { borderBottomWidth: 1 },
  overflowXStart: { borderLeftWidth: 1 },
  overflowXEnd: { borderRightWidth: 1 },
  overflowYStart: { marginTop: 1 },
  overflowYEnd: { marginBottom: 1 },
  scrolling: { fontWeight: 700 },
  hovering: { opacity: 0.5 },
});

const overflow = (state: ScrollAreaStyle.OverflowState) => [
  state.hasOverflowX && s.hasOverflowX,
  state.hasOverflowY && s.hasOverflowY,
  state.overflowXStart && s.overflowXStart,
  state.overflowXEnd && s.overflowXEnd,
  state.overflowYStart && s.overflowYStart,
  state.overflowYEnd && s.overflowYEnd,
];

const area = (state: ScrollAreaStyle.State) => [overflow(state), state.scrolling && s.scrolling];

// A style for each value the orientation takes, so a value read wrongly shows.
const axis = (state: ScrollAreaStyle.ThumbState) => [
  s[state.orientation],
  state.scrolling && s.scrolling,
];

const look = {
  root: (state) => [s.root, area(state)],
  viewport: (state) => [s.viewport, area(state)],
  content: (state) => [s.content, area(state)],
  scrollbar: (state) => [s.scrollbar, overflow(state), axis(state), state.hovering && s.hovering],
  thumb: (state) => [s.thumb, axis(state)],
  corner: s.corner,
} satisfies ScrollAreaStyle.Styles;

const Scroller = ScrollAreaStyle.styled(ScrollArea, look);

// A second styles object that sets, on each part, the property the first sets there.
const later = stylex.create({
  root: { color: "navy" },
  // Also the property this package's rule sets there: the rule's class shows beside the first
  // styles object's, and this one replaces it, as a rule applied before the app's styles must.
  viewport: { outlineStyle: "dotted", "::-webkit-scrollbar": { display: "block" } },
  content: { padding: 12 },
  scrollbar: { backgroundColor: "silver" },
  thumb: { borderRadius: 8 },
  corner: { cursor: "pointer" },
});

const Relooked = ScrollAreaStyle.styled(ScrollArea, look, {
  root: later.root,
  viewport: later.viewport,
  content: later.content,
  scrollbar: later.scrollbar,
  thumb: later.thumb,
  corner: later.corner,
});

// A vertical scrollbar drawn with the default orientation, kept mounted on request, and a
// horizontal one.
const panel = (Styled: typeof Scroller) =>
  Html.component({
    name: "Panel",
    props: Schema.Struct({ keepMounted: Schema.optional(Schema.Boolean) }),
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) =>
      Styled(h, {
        view: (scrollArea) =>
          scrollArea.root(h.div.attr("data-testid", "root")).children(
            scrollArea
              .viewport(h.div.attr("data-testid", "viewport"))
              .children(scrollArea.content(h.div.attr("data-testid", "content")).children("Text")),
            scrollArea
              .scrollbar({
                element: h.div.class("before").attr("data-testid", "scrollbar-y"),
                thumb: h.div.attr("data-testid", "thumb-y"),
                keepMounted: h.props.keepMounted === true,
              })
              ?.class("after"),
            scrollArea.scrollbar({
              element: h.div.attr("data-testid", "scrollbar-x"),
              thumb: h.div.attr("data-testid", "thumb-x"),
              orientation: "horizontal",
            }),
            scrollArea.corner(h.div.attr("data-testid", "corner")),
          ),
      }),
  });

const Panel = panel(Scroller);

const unmeasured = initialModel(ScrollArea, {});

const measured = { ...unmeasured, measured: true };

// A part's classes, without the class the app chained on the vertical scrollbar's result, and
// "not drawn" for a part the scroll area leaves out.
const classes = (scene: Scene.Steps.Any, id: string) => {
  const element = scene.query(Locator.testId(id));

  return element === undefined
    ? "not drawn"
    : classesOf(element).filter((token) => token !== "after");
};

const drawn = (scene: Scene.Steps.Any) =>
  Object.fromEntries(
    [
      "root",
      "viewport",
      "content",
      "scrollbar-y",
      "thumb-y",
      "scrollbar-x",
      "thumb-x",
      "corner",
    ].map((id) => [id, classes(scene, id)]),
  );

describe("ScrollAreaStyle.styled", () => {
  it("styles the area alone before it is measured, when no scrollbar is drawn", () => {
    const scene = Scene.start(Panel, {});

    expect(drawn(scene)).toEqual({
      root: tokensOf(s.root),
      viewport: tokensOf(rules.viewport, s.viewport),
      content: tokensOf(s.content),
      "scrollbar-y": "not drawn",
      "thumb-y": "not drawn",
      "scrollbar-x": "not drawn",
      "thumb-x": "not drawn",
      corner: "not drawn",
    });
  });

  it("styles a scrollbar that is kept mounted, and its thumb, while nothing overflows", () => {
    const scene = Scene.start(Panel, { keepMounted: true });

    expect(classes(scene, "scrollbar-y")).toEqual(tokensOf(s.scrollbar, s.vertical));
    expect(classes(scene, "thumb-y")).toEqual(tokensOf(s.thumb, s.vertical));
    expect(classes(scene, "scrollbar-x")).toBe("not drawn");
  });

  it("styles a tall area scrolled to its middle, with the pointer over it", () => {
    const flags = [s.hasOverflowY, s.overflowYStart, s.overflowYEnd];

    const scene = Scene.start(Panel, {}).givenChild(ScrollArea, {
      ...measured,
      hasOverflowY: true,
      overflowYStart: true,
      overflowYEnd: true,
      hovering: true,
    });

    expect(drawn(scene)).toEqual({
      root: tokensOf(s.root, flags),
      viewport: tokensOf(rules.viewport, s.viewport, flags),
      content: tokensOf(s.content, flags),
      "scrollbar-y": tokensOf(s.scrollbar, flags, s.vertical, s.hovering),
      "thumb-y": tokensOf(s.thumb, s.vertical),
      "scrollbar-x": "not drawn",
      "thumb-x": "not drawn",
      corner: "not drawn",
    });
  });

  it("styles a wide area scrolled to its middle", () => {
    const flags = [s.hasOverflowX, s.overflowXStart, s.overflowXEnd];

    const scene = Scene.start(Panel, {}).givenChild(ScrollArea, {
      ...measured,
      hasOverflowX: true,
      overflowXStart: true,
      overflowXEnd: true,
    });

    expect(drawn(scene)).toEqual({
      root: tokensOf(s.root, flags),
      viewport: tokensOf(rules.viewport, s.viewport, flags),
      content: tokensOf(s.content, flags),
      "scrollbar-y": "not drawn",
      "thumb-y": "not drawn",
      "scrollbar-x": tokensOf(s.scrollbar, flags, s.horizontal),
      "thumb-x": tokensOf(s.thumb, s.horizontal),
      corner: "not drawn",
    });
  });

  it.each([
    { along: "vertically", model: { scrollingY: true }, y: [s.scrolling], x: [] },
    { along: "sideways", model: { scrollingX: true }, y: [], x: [s.scrolling] },
  ])(
    "styles the area as scrolling, and only the scrollbar of that axis, while it scrolls $along",
    ({ model, y, x }) => {
      const flags = [s.hasOverflowX, s.hasOverflowY];

      const scene = Scene.start(Panel, {}).givenChild(ScrollArea, {
        ...measured,
        hasOverflowX: true,
        hasOverflowY: true,
        ...model,
      });

      expect(drawn(scene)).toEqual({
        root: tokensOf(s.root, flags, s.scrolling),
        viewport: tokensOf(rules.viewport, s.viewport, flags, s.scrolling),
        content: tokensOf(s.content, flags, s.scrolling),
        "scrollbar-y": tokensOf(s.scrollbar, flags, s.vertical, y),
        "thumb-y": tokensOf(s.thumb, s.vertical, y),
        "scrollbar-x": tokensOf(s.scrollbar, flags, s.horizontal, x),
        "thumb-x": tokensOf(s.thumb, s.horizontal, x),
        corner: tokensOf(s.corner),
      });
    },
  );

  it("lets a later styles object win property by property on each part", () => {
    const flags = [s.hasOverflowX, s.hasOverflowY];

    const scene = Scene.start(panel(Relooked), {}).givenChild(ScrollArea, {
      ...measured,
      hasOverflowX: true,
      hasOverflowY: true,
    });

    expect(drawn(scene)).toEqual({
      root: tokensOf(later.root, flags),
      viewport: tokensOf(rules.viewport, later.viewport, flags),
      content: tokensOf(later.content, flags),
      "scrollbar-y": tokensOf(later.scrollbar, flags, s.vertical),
      "thumb-y": tokensOf(later.thumb, s.vertical),
      "scrollbar-x": tokensOf(later.scrollbar, flags, s.horizontal),
      "thumb-x": tokensOf(later.thumb, s.horizontal),
      corner: tokensOf(later.corner),
    });

    // Each later style sets only the property the first sets, so it replaces that class.
    for (const part of ["root", "viewport", "content", "scrollbar", "thumb", "corner"] as const) {
      expect(tokensOf(s[part], later[part])).toEqual(tokensOf(later[part]));
      expect(tokensOf(later[part])).not.toEqual(tokensOf(s[part]));
    }
  });

  it("keeps a scrollbar's class beside the one the app chains on the part's result", () => {
    const scene = Scene.start(Panel, { keepMounted: true });

    expect(classesOf(scene.get(Locator.testId("scrollbar-y")))).toEqual(
      ["after", ...tokensOf(s.scrollbar, s.vertical)].sort(),
    );
  });
});
