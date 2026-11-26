import { Select } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { SelectStyle } from "../../src/index.ts";
import { hidden, popoverBox } from "../../src/internal/functional-styles.ts";
import { classesOf, initialModel, tokensOf } from "../scene.ts";

// Each part's style sets one property to a value of its own, so a part that got another part's
// styles shows.
const s = stylex.create({
  label: { zIndex: 1 },
  trigger: { zIndex: 2 },
  value: { zIndex: 3 },
  icon: { zIndex: 4 },
  // Each sets a property of `popoverBox.reset`, so the part's class replaces the rule's for it.
  backdrop: { backgroundColor: "black" },
  positioner: { overflow: "clip" },
  popup: { zIndex: 7 },
  list: { zIndex: 8 },
  arrow: { zIndex: 9 },
  item: { zIndex: 10 },
  itemText: { zIndex: 11 },
  itemIndicator: { zIndex: 12 },
  group: { zIndex: 13 },
  groupLabel: { zIndex: 14 },
  separator: { zIndex: 15 },
  scrollUpArrow: { zIndex: 16 },
  scrollDownArrow: { zIndex: 17 },
});

// Each flag's style sets its own property, so StyleX keeps the class of every flag that is on.
const on = stylex.create({
  popupOpen: { fontWeight: 700 },
  pressed: { fontStyle: "italic" },
  disabled: { textDecorationLine: "line-through" },
  readOnly: { cursor: "default" },
  required: { outlineStyle: "dotted" },
  placeholder: { opacity: 0.5 },
  open: { visibility: "visible" },
  starting: { opacity: 0 },
  ending: { scale: "0.9" },
  anchorHidden: { outlineWidth: 1 },
  uncentered: { outlineStyle: "dashed" },
  selected: { fontWeight: 600 },
  highlighted: { outlineColor: "blue" },
  visible: { opacity: 1 },
});

// A style for each value an enumerated attribute takes, so a value read wrongly shows.
const sides = stylex.create({
  bottom: { transformOrigin: "top" },
  top: { transformOrigin: "bottom" },
  left: { transformOrigin: "right" },
  right: { transformOrigin: "left" },
  "inline-start": { transformOrigin: "100% 50%" },
  "inline-end": { transformOrigin: "0% 50%" },
  none: { transformOrigin: "center" },
});

const aligns = stylex.create({
  center: { textAlign: "center" },
  start: { textAlign: "start" },
  end: { textAlign: "end" },
});

const directions = stylex.create({
  up: { translate: "0 -1px" },
  down: { translate: "0 1px" },
});

const popupSides = stylex.create({
  bottom: { rotate: "0deg" },
  top: { rotate: "180deg" },
  left: { rotate: "90deg" },
  right: { rotate: "-90deg" },
  "inline-start": { rotate: "91deg" },
  "inline-end": { rotate: "-91deg" },
});

const transition = (state: SelectStyle.BackdropState) => [
  state.open && on.open,
  state.transitionStatus === "starting" && on.starting,
  state.transitionStatus === "ending" && on.ending,
];

const placed = (state: SelectStyle.PopupState) => [
  transition(state),
  sides[state.side],
  aligns[state.align],
];

const scrollArrow = (state: SelectStyle.ScrollArrowState) => [
  directions[state.direction],
  sides[state.side],
  state.visible && on.visible,
];

const look = {
  label: s.label,
  trigger: (state) => [
    s.trigger,
    state.popupOpen && on.popupOpen,
    state.pressed && on.pressed,
    state.disabled && on.disabled,
    state.readOnly && on.readOnly,
    state.required && on.required,
    state.placeholder && on.placeholder,
    state.popupSide !== null && popupSides[state.popupSide],
  ],
  value: (state) => [s.value, state.placeholder && on.placeholder],
  icon: (state) => [s.icon, state.popupOpen && on.popupOpen],
  backdrop: (state) => [s.backdrop, transition(state)],
  positioner: (state) => [s.positioner, placed(state), state.anchorHidden && on.anchorHidden],
  popup: (state) => [s.popup, placed(state)],
  list: s.list,
  arrow: (state) => [s.arrow, placed(state), state.uncentered && on.uncentered],
  item: (state) => [
    s.item,
    state.selected && on.selected,
    state.highlighted && on.highlighted,
    state.disabled && on.disabled,
  ],
  itemText: s.itemText,
  itemIndicator: s.itemIndicator,
  group: s.group,
  groupLabel: s.groupLabel,
  separator: s.separator,
  scrollUpArrow: (state) => [s.scrollUpArrow, scrollArrow(state)],
  scrollDownArrow: (state) => [s.scrollDownArrow, scrollArrow(state)],
} satisfies SelectStyle.Styles;

const Theme = SelectStyle.styled(Select, look);

// A second styles object that sets, on each part, the property the first sets there.
const later = stylex.create({
  label: { zIndex: 101 },
  trigger: { zIndex: 102 },
  value: { zIndex: 103 },
  icon: { zIndex: 104 },
  backdrop: { backgroundColor: "gray" },
  positioner: { overflow: "hidden" },
  popup: { zIndex: 107 },
  list: { zIndex: 108 },
  arrow: { zIndex: 109 },
  item: { zIndex: 110 },
  itemText: { zIndex: 111 },
  itemIndicator: { zIndex: 112 },
  group: { zIndex: 113 },
  groupLabel: { zIndex: 114 },
  separator: { zIndex: 115 },
  scrollUpArrow: { zIndex: 116 },
  scrollDownArrow: { zIndex: 117 },
});

const relook = {
  label: later.label,
  trigger: later.trigger,
  value: later.value,
  icon: later.icon,
  backdrop: later.backdrop,
  positioner: later.positioner,
  popup: later.popup,
  list: later.list,
  arrow: later.arrow,
  item: later.item,
  itemText: later.itemText,
  itemIndicator: later.itemIndicator,
  group: later.group,
  groupLabel: later.groupLabel,
  separator: later.separator,
  scrollUpArrow: later.scrollUpArrow,
  scrollDownArrow: later.scrollDownArrow,
} satisfies SelectStyle.Styles;

const Relooked = SelectStyle.styled(Select, look, relook);

const items = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark", disabled: true },
  { value: "system", label: "System" },
];

const Props = Schema.Struct({
  open: Schema.Boolean,
  value: Schema.optional(Schema.String),
  disabled: Schema.optional(Schema.Boolean),
  readOnly: Schema.optional(Schema.Boolean),
  required: Schema.optional(Schema.Boolean),
  name: Schema.optional(Schema.String),
  alignItemWithTrigger: Schema.optional(Schema.Boolean),
  topLayer: Schema.optional(Schema.Boolean),
  side: Schema.optional(
    Schema.Literals(["top", "bottom", "left", "right", "inline-start", "inline-end"]),
  ),
  align: Schema.optional(Schema.Literals(["start", "center", "end"])),
  // The test's own: keeps the indicators and the scroll arrows drawn.
  keepMounted: Schema.optional(Schema.Boolean),
});

const onEmit = {
  RequestedOpen: () => undefined,
  RequestedClose: () => undefined,
  Picked: () => undefined,
  Settled: () => undefined,
};

const page = (Styled: typeof Theme) =>
  Html.component({
    name: "Page",
    props: Props,
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) => {
      const { keepMounted, ...props } = h.props;

      return Styled(h, {
        props: { ...props, items, placeholder: "Theme" },
        onEmit,
        view: (select) =>
          h.div(
            select.label(h.div.attr("data-testid", "label")).children("Theme"),
            select
              .trigger(h.button.attr("data-testid", "trigger"))
              .children(
                select.value(h.span.attr("data-testid", "value")),
                select.icon(h.span.attr("data-testid", "icon")),
              ),
            select.backdrop(h.div.attr("data-testid", "backdrop")),
            select.positioner(h.div.attr("data-testid", "positioner")).children(
              select
                .popup(h.div.class("before").attr("data-testid", "popup"))
                .class("after")
                .children(
                  select.arrow(h.div.attr("data-testid", "arrow")),
                  select.scrollUpArrow({ element: h.div.attr("data-testid", "up"), keepMounted }),
                  select.list(h.div.attr("data-testid", "list")).children(
                    select
                      .group({ element: h.div.attr("data-testid", "group"), group: "themes" })
                      .children(
                        select
                          .groupLabel({
                            element: h.div.attr("data-testid", "groupLabel"),
                            group: "themes",
                          })
                          .children("Themes"),
                        items.map(({ label, value }) =>
                          select
                            .item({ element: h.div.attr("data-testid", value), value })
                            .children(
                              select
                                .itemText(h.div.attr("data-testid", `${value}-text`))
                                .children(label),
                              select.itemIndicator({
                                element: h.span.attr("data-testid", `${value}-indicator`),
                                value,
                                keepMounted,
                              }),
                            ),
                        ),
                      ),
                    select.separator(h.div.attr("data-testid", "separator")),
                  ),
                  select.scrollDownArrow({
                    element: h.div.attr("data-testid", "down"),
                    keepMounted,
                  }),
                ),
            ),
          ),
      });
    },
  });

const Page = page(Theme);

const rest = initialModel(Select, { open: false, items });

// The popup showed its first frame.
const shown = { ...rest, mounted: true, started: true };

const classes = (scene: Scene.Steps.Any, id: string) => classesOf(scene.get(Locator.testId(id)));

// The popup's classes, without the class the app chained on the part's result.
const popupClasses = (scene: Scene.Steps.Any) =>
  classes(scene, "popup").filter((token) => token !== "after");

// What the placed parts show while the popup is laid over the trigger, as it is by default.
const over = [sides.none, aligns.center];

// The same for a select that places its popup next to the trigger, where it starts below.
const below = [sides.bottom, aligns.center];

describe("SelectStyle.styled", () => {
  it.each([
    {
      phase: "its first frame open",
      props: { open: true },
      model: rest,
      layers: [on.open, on.starting],
    },
    { phase: "open", props: { open: true }, model: shown, layers: [on.open] },
    { phase: "closing", props: { open: false }, model: shown, layers: [on.ending] },
    { phase: "closed", props: { open: false }, model: rest, layers: [] },
  ])("styles each layer of a select in $phase", ({ props, model, layers }) => {
    const scene = Scene.start(Page, props).givenChild(Select, model);

    expect(classes(scene, "backdrop")).toEqual(tokensOf(popoverBox.reset, s.backdrop, layers));

    expect(classes(scene, "positioner")).toEqual(
      tokensOf(popoverBox.reset, s.positioner, layers, over),
    );

    expect(popupClasses(scene)).toEqual(tokensOf(s.popup, layers, over));
    // No arrow points at a trigger the popup covers.
    expect(scene.query(Locator.testId("arrow"))).toBeUndefined();
  });

  it.each([
    { state: "closed with a value", props: { open: false, value: "light" }, trigger: [] },
    {
      state: "open",
      props: { open: true, value: "light" },
      trigger: [on.popupOpen, on.pressed, popupSides.bottom],
    },
    {
      state: "open above",
      props: { open: true, value: "light", side: "top" },
      trigger: [on.popupOpen, on.pressed, popupSides.top],
    },
    {
      state: "disabled",
      props: { open: false, value: "light", disabled: true },
      trigger: [on.disabled],
    },
    {
      state: "read-only",
      props: { open: false, value: "light", readOnly: true },
      trigger: [on.readOnly],
    },
    {
      state: "required and empty",
      props: { open: false, required: true },
      trigger: [on.required, on.placeholder],
    },
  ] as const)("styles the trigger of a select that is $state", ({ props, trigger }) => {
    const scene = Scene.start(Page, props);

    expect(classes(scene, "trigger")).toEqual(tokensOf(s.trigger, trigger));
  });

  it("styles the trigger @effect/ui-kit wraps with its form input, not the wrapper", () => {
    const scene = Scene.start(Page, { open: true, value: "light", name: "theme" });

    expect(scene.get(Locator.testId("trigger")).tag).toBe("button");

    expect(classes(scene, "trigger")).toEqual(
      tokensOf(s.trigger, on.popupOpen, on.pressed, popupSides.bottom),
    );
  });

  it.each([
    { props: { open: true, value: "light" }, value: [], icon: [on.popupOpen] },
    { props: { open: false }, value: [on.placeholder], icon: [] },
  ])("styles the value and the icon for $props", ({ props, value, icon }) => {
    const scene = Scene.start(Page, props);

    expect(classes(scene, "value")).toEqual(tokensOf(s.value, value));
    expect(classes(scene, "icon")).toEqual(tokensOf(s.icon, icon));
  });

  it.each([
    { side: "top", align: "start" },
    { side: "bottom", align: "center" },
    { side: "left", align: "end" },
    { side: "right", align: "start" },
    { side: "inline-start", align: "center" },
    { side: "inline-end", align: "end" },
  ] as const)("styles the placed parts of a select at $side $align", ({ side, align }) => {
    const scene = Scene.start(Page, {
      open: true,
      side,
      align,
      alignItemWithTrigger: false,
      keepMounted: true,
    }).givenChild(Select, shown);

    const at = [on.open, sides[side], aligns[align]];

    expect(classes(scene, "positioner")).toEqual(tokensOf(popoverBox.reset, s.positioner, at));

    expect(popupClasses(scene)).toEqual(tokensOf(s.popup, at));
    expect(classes(scene, "arrow")).toEqual(tokensOf(s.arrow, at));
    expect(classes(scene, "up")).toEqual(tokensOf(s.scrollUpArrow, directions.up, sides[side]));
  });

  it("styles the placed parts by where the popup ended up, once it fell back to the trigger's side", () => {
    const flipped = { side: "top", align: "end", anchorHidden: true, arrowUncentered: true };

    const scene = Scene.start(Page, { open: true }).givenChild(Select, {
      ...shown,
      fellBack: true,
      placement: flipped,
    });

    const at = [on.open, sides.top, aligns.end];

    expect(classes(scene, "positioner")).toEqual(
      tokensOf(popoverBox.reset, s.positioner, at, on.anchorHidden),
    );

    expect(popupClasses(scene)).toEqual(tokensOf(s.popup, at));
    expect(classes(scene, "arrow")).toEqual(tokensOf(s.arrow, at, on.uncentered));
  });

  it("styles each item by whether it is selected, highlighted and disabled", () => {
    const scene = Scene.start(Page, { open: true, value: "light" }).givenChild(Select, {
      ...shown,
      active: "system",
    });

    expect(classes(scene, "light")).toEqual(tokensOf(s.item, on.selected));
    expect(classes(scene, "dark")).toEqual(tokensOf(s.item, on.disabled));
    expect(classes(scene, "system")).toEqual(tokensOf(s.item, on.highlighted));
  });

  it.each([
    { can: "up", model: { ...shown, scrollUp: true }, up: [on.visible], down: [] },
    { can: "down", model: { ...shown, scrollDown: true }, up: [], down: [on.visible] },
  ])("styles the scroll arrows of a list that can scroll $can", ({ model, up, down }) => {
    const scene = Scene.start(Page, { open: true, keepMounted: true }).givenChild(Select, model);

    expect(classes(scene, "up")).toEqual(tokensOf(s.scrollUpArrow, directions.up, over[0], up));

    expect(classes(scene, "down")).toEqual(
      tokensOf(s.scrollDownArrow, directions.down, over[0], down),
    );
  });

  it("draws an indicator and a scroll arrow only where @effect/ui-kit does", () => {
    const scene = Scene.start(Page, { open: true, value: "light" }).givenChild(Select, {
      ...shown,
      scrollDown: true,
    });

    expect(classes(scene, "light-indicator")).toEqual(tokensOf(s.itemIndicator));
    expect(scene.query(Locator.testId("system-indicator"))).toBeUndefined();

    expect(classes(scene, "down")).toEqual(
      tokensOf(s.scrollDownArrow, directions.down, sides.none, on.visible),
    );

    expect(scene.query(Locator.testId("up"))).toBeUndefined();
  });

  it("gives the parts without state their own styles", () => {
    const scene = Scene.start(Page, { open: true, keepMounted: true });

    expect(classes(scene, "label")).toEqual(tokensOf(s.label));
    expect(classes(scene, "list")).toEqual(tokensOf(s.list));
    expect(classes(scene, "light-text")).toEqual(tokensOf(s.itemText));
    expect(classes(scene, "system-indicator")).toEqual(tokensOf(s.itemIndicator));
    expect(classes(scene, "group")).toEqual(tokensOf(s.group));
    expect(classes(scene, "groupLabel")).toEqual(tokensOf(s.groupLabel));
    expect(classes(scene, "separator")).toEqual(tokensOf(s.separator));
  });

  it("keeps a closed backdrop and positioner drawn in place hidden, whatever display their styles set", () => {
    const scene = Scene.start(Page, { open: false, topLayer: false });

    expect(classes(scene, "backdrop")).toEqual(
      tokensOf(popoverBox.reset, s.backdrop, hidden.element),
    );

    // A select drawn in place is never laid over its trigger.
    expect(classes(scene, "positioner")).toEqual(
      tokensOf(popoverBox.reset, s.positioner, below, hidden.element),
    );
  });

  it("lets a later styles object win property by property on each part", () => {
    const scene = Scene.start(page(Relooked), {
      open: true,
      value: "light",
      alignItemWithTrigger: false,
      keepMounted: true,
    }).givenChild(Select, shown);

    const at = [on.open, below];

    expect(classes(scene, "label")).toEqual(tokensOf(later.label));

    expect(classes(scene, "trigger")).toEqual(
      tokensOf(later.trigger, on.popupOpen, on.pressed, popupSides.bottom),
    );

    expect(classes(scene, "value")).toEqual(tokensOf(later.value));
    expect(classes(scene, "icon")).toEqual(tokensOf(later.icon, on.popupOpen));
    expect(classes(scene, "backdrop")).toEqual(tokensOf(popoverBox.reset, later.backdrop, on.open));
    expect(classes(scene, "positioner")).toEqual(tokensOf(popoverBox.reset, later.positioner, at));
    expect(popupClasses(scene)).toEqual(tokensOf(later.popup, at));
    expect(classes(scene, "list")).toEqual(tokensOf(later.list));
    expect(classes(scene, "arrow")).toEqual(tokensOf(later.arrow, at));
    expect(classes(scene, "light")).toEqual(tokensOf(later.item, on.selected));
    expect(classes(scene, "light-text")).toEqual(tokensOf(later.itemText));
    expect(classes(scene, "light-indicator")).toEqual(tokensOf(later.itemIndicator));
    expect(classes(scene, "group")).toEqual(tokensOf(later.group));
    expect(classes(scene, "groupLabel")).toEqual(tokensOf(later.groupLabel));
    expect(classes(scene, "separator")).toEqual(tokensOf(later.separator));

    expect(classes(scene, "up")).toEqual(
      tokensOf(later.scrollUpArrow, directions.up, sides.bottom),
    );

    expect(classes(scene, "down")).toEqual(
      tokensOf(later.scrollDownArrow, directions.down, sides.bottom),
    );

    // Each later style sets only the property the first sets, so it replaces that class.
    for (const part of [
      "label",
      "trigger",
      "value",
      "icon",
      "backdrop",
      "positioner",
      "popup",
      "list",
      "arrow",
      "item",
      "itemText",
      "itemIndicator",
      "group",
      "groupLabel",
      "separator",
      "scrollUpArrow",
      "scrollDownArrow",
    ] as const) {
      expect(tokensOf(s[part], later[part])).toEqual(tokensOf(later[part]));
      expect(tokensOf(later[part])).not.toEqual(tokensOf(s[part]));
    }
  });

  it("keeps a part's class beside the one the app chains on the part's result", () => {
    const scene = Scene.start(Page, { open: true }).givenChild(Select, shown);

    expect(classes(scene, "popup")).toEqual(["after", ...tokensOf(s.popup, on.open, over)].sort());
  });
});
