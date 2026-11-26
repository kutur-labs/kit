import { Dialog, Drawer, DrawerProvider } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { DrawerStyle } from "../../src/index.ts";
import { dialog as rules } from "../../src/internal/functional-styles.ts";
import { classesOf, initialModel, tokensOf } from "../scene.ts";

// Each part's style sets one property to a value of its own, so a part that got another part's
// styles shows.
const s = stylex.create({
  trigger: { zIndex: 1 },
  // The property this package's rule sets on each, so the part's class replaces the rule's.
  backdrop: { position: "absolute" },
  viewport: { position: "sticky" },
  popup: { zIndex: 4 },
  content: { zIndex: 5 },
  title: { zIndex: 6 },
  description: { zIndex: 7 },
  close: { zIndex: 8 },
  swipeArea: { zIndex: 9 },
  snapTrigger: { zIndex: 10 },
  snapStatus: { zIndex: 11 },
  indent: { zIndex: 12 },
  indentBackground: { zIndex: 13 },
});

// Each flag's style sets its own property, so StyleX keeps the class of every flag that is on.
const on = stylex.create({
  popupOpen: { fontWeight: 700 },
  open: { visibility: "visible" },
  starting: { opacity: 0 },
  ending: { scale: "0.9" },
  nested: { outlineWidth: 1 },
  nestedDialogOpen: { textDecorationLine: "underline" },
  swiping: { cursor: "grabbing" },
  swipeDismiss: { transitionDuration: "100ms" },
  expanded: { borderRadius: 0 },
  nestedDrawerOpen: { outlineStyle: "dashed" },
  nestedDrawerSwiping: { outlineColor: "red" },
  disabled: { fontStyle: "italic" },
  active: { transformOrigin: "top" },
});

// A style for each value the swipe direction takes, so a value read wrongly shows.
const directions = stylex.create({
  down: { translate: "0 1px" },
  up: { translate: "0 -1px" },
  left: { translate: "-1px 0" },
  right: { translate: "1px 0" },
});

const transition = (state: DrawerStyle.ViewportState | DrawerStyle.BackdropState) => [
  state.open && on.open,
  state.transitionStatus === "starting" && on.starting,
  state.transitionStatus === "ending" && on.ending,
];

const nesting = (state: DrawerStyle.ViewportState) => [
  transition(state),
  state.nested && on.nested,
  state.nestedDialogOpen && on.nestedDialogOpen,
];

const look = {
  trigger: (state) => [s.trigger, state.popupOpen && on.popupOpen],
  backdrop: (state) => [
    s.backdrop,
    transition(state),
    state.swiping && on.swiping,
    state.swipeDismiss && on.swipeDismiss,
  ],
  viewport: (state) => [s.viewport, nesting(state)],
  popup: (state) => [
    s.popup,
    nesting(state),
    directions[state.swipeDirection],
    state.swiping && on.swiping,
    state.swipeDismiss && on.swipeDismiss,
    state.expanded && on.expanded,
    state.nestedDrawerOpen && on.nestedDrawerOpen,
    state.nestedDrawerSwiping && on.nestedDrawerSwiping,
  ],
  content: s.content,
  title: s.title,
  description: s.description,
  close: s.close,
  swipeArea: (state) => [
    s.swipeArea,
    state.open && on.open,
    state.disabled && on.disabled,
    directions[state.swipeDirection],
    state.swiping && on.swiping,
  ],
  snapTrigger: (state) => [s.snapTrigger, state.disabled && on.disabled],
  snapStatus: s.snapStatus,
  indent: (state) => [s.indent, state.active && on.active],
  indentBackground: (state) => [s.indentBackground, state.active && on.active],
} satisfies DrawerStyle.Styles;

const Sheet = DrawerStyle.styled(Drawer, look);

const Shell = DrawerStyle.styledProvider(DrawerProvider, look);

// A second styles object that sets, on each part, the property the first sets there.
const later = stylex.create({
  trigger: { zIndex: 101 },
  backdrop: { position: "relative" },
  viewport: { position: "static" },
  popup: { zIndex: 104 },
  content: { zIndex: 105 },
  title: { zIndex: 106 },
  description: { zIndex: 107 },
  close: { zIndex: 108 },
  swipeArea: { zIndex: 109 },
  snapTrigger: { zIndex: 110 },
  snapStatus: { zIndex: 111 },
  indent: { zIndex: 112 },
  indentBackground: { zIndex: 113 },
});

const relook = {
  trigger: later.trigger,
  backdrop: later.backdrop,
  viewport: later.viewport,
  popup: later.popup,
  content: later.content,
  title: later.title,
  description: later.description,
  close: later.close,
  swipeArea: later.swipeArea,
  snapTrigger: later.snapTrigger,
  snapStatus: later.snapStatus,
  indent: later.indent,
  indentBackground: later.indentBackground,
} satisfies DrawerStyle.Styles;

const Relooked = DrawerStyle.styled(Drawer, look, relook);

const RelookedShell = DrawerStyle.styledProvider(DrawerProvider, look, relook);

const Direction = Schema.Literals(["up", "down", "left", "right"]);

const Props = Schema.Struct({
  open: Schema.Boolean,
  keepMounted: Schema.optional(Schema.Boolean),
  swipeDirection: Schema.optional(Direction),
  snapPoint: Schema.optional(Schema.Finite),
  // The test's own: what it passes the second swipe area beside its element.
  areaDirection: Schema.optional(Direction),
});

const onEmit = {
  RequestedOpen: () => undefined,
  RequestedClose: () => undefined,
  Settled: () => undefined,
  Snapped: () => undefined,
};

const page = (StyledProvider: typeof Shell, Styled: typeof Sheet) =>
  Html.component({
    name: "Page",
    props: Props,
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) => {
      const { areaDirection, snapPoint, ...props } = h.props;

      return StyledProvider(h, {
        props: {},
        view: (drawerProvider) =>
          h.div(
            drawerProvider.indentBackground(h.div.attr("data-testid", "indentBackground")),
            drawerProvider.indent(h.div.attr("data-testid", "indent")).children(
              Styled(h, {
                props:
                  snapPoint === undefined ? props : { ...props, snapPoints: [0.5, 1], snapPoint },
                onEmit,
                view: (drawer) =>
                  h.div(
                    drawer.trigger(h.button.attr("data-testid", "trigger")).children("Filters"),
                    drawer.swipeArea({ element: h.div.attr("data-testid", "area") }),
                    drawer.swipeArea({
                      element: h.div.attr("data-testid", "other"),
                      swipeDirection: areaDirection,
                      disabled: true,
                    }),
                    drawer.portal(h.dialog.attr("data-testid", "portal"))?.children(
                      drawer.backdrop(h.div.attr("data-testid", "backdrop")),
                      drawer.viewport(h.div.attr("data-testid", "viewport")).children(
                        drawer
                          .popup(h.div.class("before").attr("data-testid", "popup"))
                          .class("after")
                          .children(
                            drawer.snapTrigger(h.button.attr("data-testid", "snapTrigger")),
                            drawer.snapStatus(h.div.attr("data-testid", "snapStatus")),
                            drawer.title(h.h2.attr("data-testid", "title")).children("Filters"),
                            drawer
                              .description(h.p.attr("data-testid", "description"))
                              .children("Pick"),
                            drawer.content(h.div.attr("data-testid", "content")).children("…"),
                            drawer.close(h.button.attr("data-testid", "close")).children("Done"),
                          ),
                      ),
                    ),
                  ),
              }),
            ),
          ),
      });
    },
  });

const Page = page(Shell, Sheet);

const rest = initialModel(Drawer, { open: false });

// The Models of the Dialog a drawer draws: closed, and once it showed its first frame.
const closed = initialModel(Dialog, { open: false });

const shown = { ...closed, mounted: true, started: true };

const classes = (scene: Scene.Steps.Any, id: string) => classesOf(scene.get(Locator.testId(id)));

// The popup's classes, without the class the app chained on the part's result.
const popupClasses = (scene: Scene.Steps.Any) =>
  classes(scene, "popup").filter((token) => token !== "after");

// The key of the page's first swipe area, which the Model names while a swipe on that area runs.
// No attribute holds it: @effect/ui makes it as it makes the drawer's id, which the popup holds,
// from the name `swipe-area`, with the hyphen escaped, and the area's index.
const areaKey = () =>
  Scene.start(Page, { open: true })
    .get(Locator.testId("popup"))
    .attrs?.["data-drawer-popup"]?.replace(/drawer$/, "swipe_19_area-0");

describe("DrawerStyle.styled", () => {
  it.each([
    {
      phase: "its first frame open",
      props: { open: true },
      dialog: closed,
      trigger: [on.popupOpen],
      layers: [on.open, on.starting],
      area: [on.open],
    },
    {
      phase: "open",
      props: { open: true },
      dialog: shown,
      trigger: [on.popupOpen],
      layers: [on.open],
      area: [on.open],
    },
    {
      phase: "closing",
      props: { open: false },
      dialog: shown,
      trigger: [],
      layers: [on.ending],
      area: [],
    },
    {
      phase: "closed and kept mounted",
      props: { open: false, keepMounted: true },
      dialog: closed,
      trigger: [],
      layers: [],
      area: [],
    },
  ])("styles each part of a drawer in $phase", ({ props, dialog, trigger, layers, area }) => {
    const scene = Scene.start(Page, props).givenChild(Dialog, dialog);

    expect(classes(scene, "trigger")).toEqual(tokensOf(s.trigger, trigger));
    expect(classes(scene, "backdrop")).toEqual(tokensOf(rules.backdrop, s.backdrop, layers));
    expect(classes(scene, "viewport")).toEqual(tokensOf(rules.viewport, s.viewport, layers));
    expect(popupClasses(scene)).toEqual(tokensOf(s.popup, layers, directions.down));
    // A swipe on an area opens the drawer the other way than a swipe dismisses it.
    expect(classes(scene, "area")).toEqual(tokensOf(s.swipeArea, area, directions.up));
  });

  it.each([
    { from: "its popup", model: () => ({ ...rest, swiping: true }), area: [] },
    { from: "a swipe area", model: () => ({ ...rest, area: areaKey() }), area: [on.swiping] },
  ])("styles a drawer that a swipe from $from moves", ({ model, area }) => {
    const scene = Scene.start(Page, { open: true })
      .givenChild(Drawer, model())
      .givenChild(Dialog, shown);

    expect(classes(scene, "backdrop")).toEqual(
      tokensOf(rules.backdrop, s.backdrop, on.open, on.swiping),
    );

    expect(popupClasses(scene)).toEqual(tokensOf(s.popup, on.open, directions.down, on.swiping));
    expect(classes(scene, "area")).toEqual(tokensOf(s.swipeArea, on.open, directions.up, area));
    // The swipe is never the other area's.
    expect(classes(scene, "other")).toEqual(
      tokensOf(s.swipeArea, on.open, on.disabled, directions.up),
    );
  });

  it("styles the backdrop and the popup of a drawer that a swipe dismissed", () => {
    const scene = Scene.start(Page, { open: false })
      .givenChild(Drawer, { ...rest, dismissed: true })
      .givenChild(Dialog, shown);

    expect(classes(scene, "backdrop")).toEqual(
      tokensOf(rules.backdrop, s.backdrop, on.ending, on.swipeDismiss),
    );

    expect(popupClasses(scene)).toEqual(
      tokensOf(s.popup, on.ending, directions.down, on.swipeDismiss),
    );
  });

  it.each([
    { swipeDirection: "down", opposite: "up" },
    { swipeDirection: "up", opposite: "down" },
    { swipeDirection: "left", opposite: "right" },
    { swipeDirection: "right", opposite: "left" },
  ] as const)(
    "styles the popup of a drawer that swipes $swipeDirection, and its areas the other way or their own",
    ({ swipeDirection, opposite }) => {
      const scene = Scene.start(Page, {
        open: true,
        swipeDirection,
        areaDirection: swipeDirection,
      });

      expect(popupClasses(scene)).toEqual(
        tokensOf(s.popup, on.open, on.starting, directions[swipeDirection]),
      );

      expect(classes(scene, "area")).toEqual(tokensOf(s.swipeArea, on.open, directions[opposite]));

      expect(classes(scene, "other")).toEqual(
        tokensOf(s.swipeArea, on.open, on.disabled, directions[swipeDirection]),
      );
    },
  );

  it.each([
    { at: "its full height", props: { open: true, snapPoint: 1 }, popup: [on.expanded], snap: [] },
    { at: "half its height", props: { open: true, snapPoint: 0.5 }, popup: [], snap: [] },
    // Without snap points, the snap trigger has nowhere to move the drawer to.
    { at: "no snap point", props: { open: true }, popup: [], snap: [on.disabled] },
  ])("styles a drawer that rests at $at", ({ props, popup, snap }) => {
    const scene = Scene.start(Page, props).givenChild(Dialog, shown);

    expect(popupClasses(scene)).toEqual(tokensOf(s.popup, on.open, directions.down, popup));
    expect(classes(scene, "snapTrigger")).toEqual(tokensOf(s.snapTrigger, snap));
  });

  it("styles a drawer by the drawers and dialogs open inside it, and by the one it is inside", () => {
    const scene = Scene.start(Page, { open: true })
      .givenChild(Drawer, { ...rest, nestedOpen: 1, nestedSwiping: true })
      .givenChild(Dialog, { ...shown, nestedOpen: 1 })
      .shared(Dialog, { open: true });

    const inside = [on.open, on.nested, on.nestedDialogOpen];

    expect(classes(scene, "viewport")).toEqual(tokensOf(rules.viewport, s.viewport, inside));

    expect(popupClasses(scene)).toEqual(
      tokensOf(s.popup, inside, directions.down, on.nestedDrawerOpen, on.nestedDrawerSwiping),
    );

    // A nested dialog draws no backdrop.
    expect(scene.query(Locator.testId("backdrop"))).toBeUndefined();
  });

  it("gives the parts without state their own styles, and leaves the portal alone", () => {
    const scene = Scene.start(Page, { open: true });

    expect(classes(scene, "content")).toEqual(tokensOf(s.content));
    expect(classes(scene, "title")).toEqual(tokensOf(s.title));
    expect(classes(scene, "description")).toEqual(tokensOf(s.description));
    expect(classes(scene, "close")).toEqual(tokensOf(s.close));
    expect(classes(scene, "snapStatus")).toEqual(tokensOf(s.snapStatus));
    expect(classes(scene, "portal")).toEqual([]);
  });

  it("lets a later styles object win property by property on each part", () => {
    const scene = Scene.start(page(Shell, Relooked), { open: true }).givenChild(Dialog, shown);

    expect(classes(scene, "trigger")).toEqual(tokensOf(later.trigger, on.popupOpen));
    expect(classes(scene, "backdrop")).toEqual(tokensOf(rules.backdrop, later.backdrop, on.open));
    expect(classes(scene, "viewport")).toEqual(tokensOf(rules.viewport, later.viewport, on.open));
    expect(popupClasses(scene)).toEqual(tokensOf(later.popup, on.open, directions.down));
    expect(classes(scene, "content")).toEqual(tokensOf(later.content));
    expect(classes(scene, "title")).toEqual(tokensOf(later.title));
    expect(classes(scene, "description")).toEqual(tokensOf(later.description));
    expect(classes(scene, "close")).toEqual(tokensOf(later.close));
    expect(classes(scene, "area")).toEqual(tokensOf(later.swipeArea, on.open, directions.up));
    expect(classes(scene, "snapTrigger")).toEqual(tokensOf(later.snapTrigger, on.disabled));
    expect(classes(scene, "snapStatus")).toEqual(tokensOf(later.snapStatus));

    // Each later style sets only the property the first sets, so it replaces that class.
    for (const part of [
      "trigger",
      "backdrop",
      "viewport",
      "popup",
      "content",
      "title",
      "description",
      "close",
      "swipeArea",
      "snapTrigger",
      "snapStatus",
      "indent",
      "indentBackground",
    ] as const) {
      expect(tokensOf(s[part], later[part])).toEqual(tokensOf(later[part]));
      expect(tokensOf(later[part])).not.toEqual(tokensOf(s[part]));
    }
  });

  it("keeps a part's class beside the one the app chains on the part's result", () => {
    const scene = Scene.start(Page, { open: true }).givenChild(Dialog, shown);

    expect(classes(scene, "popup")).toEqual(
      ["after", ...tokensOf(s.popup, on.open, directions.down)].sort(),
    );
  });
});

describe("DrawerStyle.styledProvider", () => {
  it.each([
    { active: true, flags: [on.active] },
    { active: false, flags: [] },
  ])("styles a provider's parts with a drawer open below it: $active", ({ active, flags }) => {
    const scene = Scene.start(Page, { open: active }).givenChild(DrawerProvider, {
      ...initialModel(DrawerProvider, {}),
      active,
    });

    expect(classes(scene, "indent")).toEqual(tokensOf(s.indent, flags));
    expect(classes(scene, "indentBackground")).toEqual(tokensOf(s.indentBackground, flags));
  });

  it("lets a later styles object win property by property on each part", () => {
    const scene = Scene.start(page(RelookedShell, Sheet), { open: false });

    expect(classes(scene, "indent")).toEqual(tokensOf(later.indent));
    expect(classes(scene, "indentBackground")).toEqual(tokensOf(later.indentBackground));
  });
});
