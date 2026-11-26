import { Autocomplete } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { AutocompleteStyle } from "../../src/index.ts";
import { popoverBox } from "../../src/internal/functional-styles.ts";
import { classesOf, initialModel, tokensOf } from "../scene.ts";

// Each part's and each flag's style sets its own property, so StyleX keeps the class of every
// flag that is on, and a part that got another part's styles shows. The backdrop's and the
// positioner's each set a property of `popoverBox.reset`, so the order of the two shows: the
// rule's other classes stay beside the part's, and the part's replaces the rule's for that one.
const s = stylex.create({
  inputGroup: { columnGap: 4 },
  input: { caretColor: "red" },
  trigger: { cursor: "pointer" },
  icon: { rotate: "0deg" },
  clear: { verticalAlign: "middle" },
  label: { fontSize: 12 },
  value: { textOverflow: "ellipsis" },
  backdrop: { backgroundColor: "black" },
  positioner: { overflow: "clip" },
  popup: { minHeight: 40 },
  arrow: { width: 8 },
  list: { rowGap: 2 },
  row: { gridAutoFlow: "column" },
  item: { lineHeight: 2 },
  group: { marginBlock: 4 },
  groupLabel: { letterSpacing: 1 },
  separator: { flexShrink: 0 },
  empty: { fontFamily: "serif" },
  status: { wordSpacing: 1 },
  popupOpen: { fontWeight: 700 },
  pressed: { fontStyle: "italic" },
  listEmpty: { textDecorationLine: "underline" },
  disabled: { filter: "grayscale(1)" },
  readOnly: { textTransform: "uppercase" },
  required: { textIndent: 4 },
  visible: { contentVisibility: "visible" },
  open: { visibility: "visible" },
  starting: { opacity: 0 },
  ending: { scale: "0.9" },
  anchorHidden: { outlineWidth: 1 },
  uncentered: { outlineStyle: "dashed" },
  none: { outlineColor: "red" },
  highlighted: { boxShadow: "0 0 0 1px blue" },
});

// A style for each value an enumerated attribute takes, so a value read wrongly shows.
const sides = stylex.create({
  bottom: { transformOrigin: "top" },
  top: { transformOrigin: "bottom" },
  left: { transformOrigin: "right" },
  right: { transformOrigin: "left" },
  "inline-start": { transformOrigin: "100% 50%" },
  "inline-end": { transformOrigin: "0% 50%" },
});

// The side the popup is on, as the control's parts have it.
const popupSides = stylex.create({
  bottom: { translate: "0 1px" },
  top: { translate: "0 -1px" },
  left: { translate: "-1px 0" },
  right: { translate: "1px 0" },
  "inline-start": { translate: "-2px 0" },
  "inline-end": { translate: "2px 0" },
});

const aligns = stylex.create({
  center: { textAlign: "center" },
  start: { textAlign: "start" },
  end: { textAlign: "end" },
});

// What the input, the group around it and the trigger all have.
const control = (state: AutocompleteStyle.InputGroupState) => [
  state.popupOpen && s.popupOpen,
  state.pressed && s.pressed,
  state.popupSide !== null && popupSides[state.popupSide],
  state.listEmpty && s.listEmpty,
  state.disabled && s.disabled,
  state.readOnly && s.readOnly,
];

const transition = (state: AutocompleteStyle.BackdropState) => [
  state.open && s.open,
  state.transitionStatus === "starting" && s.starting,
  state.transitionStatus === "ending" && s.ending,
];

const placed = (state: AutocompleteStyle.ArrowState | AutocompleteStyle.PositionerState) => [
  transition(state),
  sides[state.side],
  aligns[state.align],
];

const layer = (state: AutocompleteStyle.PositionerState) => [
  placed(state),
  state.anchorHidden && s.anchorHidden,
  state.empty && s.none,
];

const look = {
  inputGroup: (state) => [s.inputGroup, control(state)],
  input: (state) => [s.input, control(state), state.required && s.required],
  trigger: (state) => [s.trigger, control(state), state.required && s.required],
  icon: (state) => [s.icon, state.popupOpen && s.popupOpen],
  clear: (state) => [
    s.clear,
    state.popupOpen && s.popupOpen,
    state.disabled && s.disabled,
    state.visible && s.visible,
  ],
  label: s.label,
  value: s.value,
  backdrop: (state) => [s.backdrop, transition(state)],
  positioner: (state) => [s.positioner, layer(state)],
  popup: (state) => [s.popup, layer(state)],
  arrow: (state) => [s.arrow, placed(state), state.uncentered && s.uncentered],
  list: (state) => [s.list, state.empty && s.none],
  row: s.row,
  item: (state) => [s.item, state.highlighted && s.highlighted, state.disabled && s.disabled],
  group: s.group,
  groupLabel: s.groupLabel,
  separator: s.separator,
  empty: s.empty,
  status: s.status,
} satisfies AutocompleteStyle.Styles;

const Search = AutocompleteStyle.styled(Autocomplete, look);

// A second styles object that sets, on each part, the property the first sets there.
const later = stylex.create({
  inputGroup: { columnGap: 8 },
  input: { caretColor: "blue" },
  trigger: { cursor: "default" },
  icon: { rotate: "180deg" },
  clear: { verticalAlign: "top" },
  label: { fontSize: 14 },
  value: { textOverflow: "clip" },
  backdrop: { backgroundColor: "gray" },
  positioner: { overflow: "hidden" },
  popup: { minHeight: 80 },
  arrow: { width: 12 },
  list: { rowGap: 4 },
  row: { gridAutoFlow: "row" },
  item: { lineHeight: 3 },
  group: { marginBlock: 8 },
  groupLabel: { letterSpacing: 2 },
  separator: { flexShrink: 1 },
  empty: { fontFamily: "monospace" },
  status: { wordSpacing: 2 },
});

// Every part, by its key in a styles object.
const parts = [
  "inputGroup",
  "input",
  "trigger",
  "icon",
  "clear",
  "label",
  "value",
  "backdrop",
  "positioner",
  "popup",
  "arrow",
  "list",
  "row",
  "item",
  "group",
  "groupLabel",
  "separator",
  "empty",
  "status",
] as const;

const relook = {
  inputGroup: later.inputGroup,
  input: later.input,
  trigger: later.trigger,
  icon: later.icon,
  clear: later.clear,
  label: later.label,
  value: later.value,
  backdrop: later.backdrop,
  positioner: later.positioner,
  popup: later.popup,
  arrow: later.arrow,
  list: later.list,
  row: later.row,
  item: later.item,
  group: later.group,
  groupLabel: later.groupLabel,
  separator: later.separator,
  empty: later.empty,
  status: later.status,
} satisfies AutocompleteStyle.Styles;

const Relooked = AutocompleteStyle.styled(Autocomplete, look, relook);

const items = [
  { value: "apple", label: "Apple", group: "pome" },
  { value: "pear", label: "Pear", group: "pome", disabled: true },
];

const Side = Schema.Literals(["top", "bottom", "left", "right", "inline-start", "inline-end"]);

const Props = Schema.Struct({
  open: Schema.Boolean,
  value: Schema.optional(Schema.String),
  disabled: Schema.optional(Schema.Boolean),
  readOnly: Schema.optional(Schema.Boolean),
  required: Schema.optional(Schema.Boolean),
  inline: Schema.optional(Schema.Boolean),
  side: Schema.optional(Side),
  align: Schema.optional(Schema.Literals(["start", "center", "end"])),
  // Whether the app keeps the clear button drawn.
  keepMounted: Schema.optional(Schema.Boolean),
});

const page = (Styled: typeof Search) =>
  Html.component({
    name: "Page",
    props: Props,
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) => {
      const { keepMounted, value = "", ...props } = h.props;

      return Styled(h, {
        props: { ...props, value, items },
        view: (autocomplete) =>
          h.div(
            autocomplete.label(h.div.attr("data-testid", "label")).children("Fruit"),
            autocomplete
              .inputGroup(h.div.attr("data-testid", "inputGroup"))
              .children(
                autocomplete.input(h.input.attr("data-testid", "input")),
                autocomplete
                  .clear({ element: h.button.attr("data-testid", "clear"), keepMounted })
                  ?.children("Clear"),
                autocomplete
                  .trigger(h.button.attr("data-testid", "trigger"))
                  .children(
                    autocomplete.value(h.span.attr("data-testid", "value")),
                    autocomplete.icon(h.span.attr("data-testid", "icon")),
                  ),
              ),
            autocomplete.backdrop(h.div.attr("data-testid", "backdrop")),
            autocomplete.positioner(h.div.attr("data-testid", "positioner")).children(
              autocomplete
                .popup(h.div.class("before").attr("data-testid", "popup"))
                .class("after")
                .children(
                  autocomplete.arrow(h.div.attr("data-testid", "arrow")),
                  autocomplete.status(h.div.attr("data-testid", "status")).children("2 fruits"),
                  autocomplete.empty(h.div.attr("data-testid", "empty")).children("No fruit"),
                  autocomplete.list(h.div.attr("data-testid", "list")).children(
                    autocomplete
                      .group({ element: h.div.attr("data-testid", "group"), group: "pome" })
                      .children(
                        autocomplete
                          .groupLabel({
                            element: h.div.attr("data-testid", "groupLabel"),
                            group: "pome",
                          })
                          .children("Pome"),
                        autocomplete
                          .row(h.div.attr("data-testid", "row"))
                          .children(
                            autocomplete
                              .item({ element: h.div.attr("data-testid", "item"), value: "apple" })
                              .children("Apple"),
                            autocomplete
                              .item({ element: h.div.attr("data-testid", "off"), value: "pear" })
                              .children("Pear"),
                          ),
                      ),
                    autocomplete.separator(h.div.attr("data-testid", "separator")),
                  ),
                ),
            ),
          ),
      });
    },
  });

const Page = page(Search);

// The Model a Scene expands the autocomplete from unless it is given one, and one that has shown
// for a frame.
const rest = initialModel(Autocomplete, { open: false, value: "", items });

const shown = { ...rest, mounted: true, started: true };

const classes = (scene: Scene.Steps.Any, id: string) => classesOf(scene.get(Locator.testId(id)));

// The popup's classes, without the class the app chained on the part's result.
const popupClasses = (scene: Scene.Steps.Any) =>
  classes(scene, "popup").filter((token) => token !== "after");

// What the placed parts show below the input group's centre, where an autocomplete starts, and
// what the control's parts show while the popup is there.
const below = [sides.bottom, aligns.center];

const openBelow = [s.popupOpen, s.pressed, popupSides.bottom];

describe("AutocompleteStyle.styled", () => {
  it.each([
    {
      phase: "its first frame open",
      props: { open: true },
      model: rest,
      layers: [s.open, s.starting],
      on: openBelow,
      open: [s.popupOpen],
    },
    {
      phase: "open",
      props: { open: true },
      model: shown,
      layers: [s.open],
      on: openBelow,
      open: [s.popupOpen],
    },
    // The popup still shows while it closes, so the control still says which side it is on.
    {
      phase: "closing",
      props: { open: false },
      model: shown,
      layers: [s.ending],
      on: [popupSides.bottom],
      open: [],
    },
    { phase: "closed", props: { open: false }, model: rest, layers: [], on: [], open: [] },
  ])(
    "styles the control and each layer of an autocomplete in $phase",
    ({ props, model, layers, on, open }) => {
      const scene = Scene.start(Page, { ...props, value: "a" }).givenChild(Autocomplete, model);

      expect(classes(scene, "inputGroup")).toEqual(tokensOf(s.inputGroup, on));
      expect(classes(scene, "input")).toEqual(tokensOf(s.input, on));
      expect(classes(scene, "trigger")).toEqual(tokensOf(s.trigger, on));
      expect(classes(scene, "icon")).toEqual(tokensOf(s.icon, open));
      expect(classes(scene, "clear")).toEqual(tokensOf(s.clear, open, s.visible));
      expect(classes(scene, "backdrop")).toEqual(tokensOf(popoverBox.reset, s.backdrop, layers));

      expect(classes(scene, "positioner")).toEqual(
        tokensOf(popoverBox.reset, s.positioner, layers, below),
      );

      expect(popupClasses(scene)).toEqual(tokensOf(s.popup, layers, below));
      expect(classes(scene, "arrow")).toEqual(tokensOf(s.arrow, layers, below));
    },
  );

  it.each([
    { props: { disabled: true }, control: [s.disabled], field: [s.disabled], off: [s.disabled] },
    { props: { readOnly: true }, control: [s.readOnly], field: [s.readOnly], off: [] },
    { props: { required: true }, control: [], field: [s.required], off: [] },
  ])(
    "styles the control and the clear button of an autocomplete with $props",
    ({ props, control: group, field, off }) => {
      const scene = Scene.start(Page, { open: false, value: "a", ...props });

      expect(classes(scene, "inputGroup")).toEqual(tokensOf(s.inputGroup, group));
      expect(classes(scene, "input")).toEqual(tokensOf(s.input, field));
      expect(classes(scene, "trigger")).toEqual(tokensOf(s.trigger, field));
      expect(classes(scene, "clear")).toEqual(tokensOf(s.clear, s.visible, off));
    },
  );

  it("draws the clear button only for text, unless it is kept mounted", () => {
    expect(Scene.start(Page, { open: false }).query(Locator.testId("clear"))).toBeUndefined();

    const kept = Scene.start(Page, { open: false, keepMounted: true });

    expect(classes(kept, "clear")).toEqual(tokensOf(s.clear));
  });

  it("reads the input's popupOpen from data-popup-open, not from an aria-expanded that an inline list sets", () => {
    const scene = Scene.start(Page, { open: false, inline: true });

    expect(scene.get(Locator.testId("input")).attrs).toMatchObject({ "aria-expanded": "true" });
    expect(classes(scene, "input")).toEqual(tokensOf(s.input));
  });

  it.each([
    { side: "top", align: "start" },
    { side: "bottom", align: "center" },
    { side: "left", align: "end" },
    { side: "right", align: "start" },
    { side: "inline-start", align: "center" },
    { side: "inline-end", align: "end" },
  ] as const)("styles an autocomplete whose popup is at $side $align", ({ side, align }) => {
    const scene = Scene.start(Page, { open: true, side, align }).givenChild(Autocomplete, shown);
    const at = [s.open, sides[side], aligns[align]];
    const on = [s.popupOpen, s.pressed, popupSides[side]];

    expect(classes(scene, "inputGroup")).toEqual(tokensOf(s.inputGroup, on));
    expect(classes(scene, "input")).toEqual(tokensOf(s.input, on));
    expect(classes(scene, "trigger")).toEqual(tokensOf(s.trigger, on));
    expect(classes(scene, "positioner")).toEqual(tokensOf(popoverBox.reset, s.positioner, at));
    expect(popupClasses(scene)).toEqual(tokensOf(s.popup, at));
    expect(classes(scene, "arrow")).toEqual(tokensOf(s.arrow, at));
  });

  it("styles the placed parts by where the popup ended up, not by the props", () => {
    const flipped = { side: "top", align: "end", anchorHidden: true, arrowUncentered: true };

    const scene = Scene.start(Page, { open: true, side: "bottom", align: "start" }).givenChild(
      Autocomplete,
      { ...shown, placement: flipped },
    );

    const at = [s.open, sides.top, aligns.end];

    expect(classes(scene, "input")).toEqual(
      tokensOf(s.input, s.popupOpen, s.pressed, popupSides.top),
    );

    expect(classes(scene, "positioner")).toEqual(
      tokensOf(popoverBox.reset, s.positioner, at, s.anchorHidden),
    );

    expect(popupClasses(scene)).toEqual(tokensOf(s.popup, at, s.anchorHidden));
    expect(classes(scene, "arrow")).toEqual(tokensOf(s.arrow, at, s.uncentered));
  });

  it.each([
    { list: "an item left", value: "app", none: [], control: [] },
    { list: "no item left", value: "kiwi", none: [s.none], control: [s.listEmpty] },
  ])("styles an autocomplete whose filter has $list", ({ value, none, control: flag }) => {
    const scene = Scene.start(Page, { open: true, value }).givenChild(Autocomplete, shown);
    const at = [s.open, below];

    expect(classes(scene, "inputGroup")).toEqual(tokensOf(s.inputGroup, openBelow, flag));
    expect(classes(scene, "input")).toEqual(tokensOf(s.input, openBelow, flag));
    expect(classes(scene, "trigger")).toEqual(tokensOf(s.trigger, openBelow, flag));

    expect(classes(scene, "positioner")).toEqual(
      tokensOf(popoverBox.reset, s.positioner, at, none),
    );

    expect(popupClasses(scene)).toEqual(tokensOf(s.popup, at, none));
    expect(classes(scene, "list")).toEqual(tokensOf(s.list, none));
  });

  it.each([
    { item: "a plain", model: {}, on: [] },
    { item: "the highlighted", model: { active: "apple" }, on: [s.highlighted] },
  ])("styles $item item, and a disabled one beside it", ({ model, on }) => {
    const scene = Scene.start(Page, { open: true }).givenChild(Autocomplete, {
      ...shown,
      ...model,
    });

    expect(classes(scene, "item")).toEqual(tokensOf(s.item, on));
    expect(classes(scene, "off")).toEqual(tokensOf(s.item, s.disabled));
  });

  it("gives the parts without state their own styles", () => {
    const scene = Scene.start(Page, { open: true });

    expect(classes(scene, "label")).toEqual(tokensOf(s.label));
    expect(classes(scene, "value")).toEqual(tokensOf(s.value));
    expect(classes(scene, "row")).toEqual(tokensOf(s.row));
    expect(classes(scene, "group")).toEqual(tokensOf(s.group));
    expect(classes(scene, "groupLabel")).toEqual(tokensOf(s.groupLabel));
    expect(classes(scene, "separator")).toEqual(tokensOf(s.separator));
    expect(classes(scene, "empty")).toEqual(tokensOf(s.empty));
    expect(classes(scene, "status")).toEqual(tokensOf(s.status));
  });

  it("lets a later styles object win property by property on each part", () => {
    const scene = Scene.start(page(Relooked), { open: true, value: "a" }).givenChild(
      Autocomplete,
      shown,
    );

    const at = [s.open, below];

    expect(classes(scene, "inputGroup")).toEqual(tokensOf(later.inputGroup, openBelow));
    expect(classes(scene, "input")).toEqual(tokensOf(later.input, openBelow));
    expect(classes(scene, "trigger")).toEqual(tokensOf(later.trigger, openBelow));
    expect(classes(scene, "icon")).toEqual(tokensOf(later.icon, s.popupOpen));
    expect(classes(scene, "clear")).toEqual(tokensOf(later.clear, s.popupOpen, s.visible));
    expect(classes(scene, "label")).toEqual(tokensOf(later.label));
    expect(classes(scene, "value")).toEqual(tokensOf(later.value));
    expect(classes(scene, "backdrop")).toEqual(tokensOf(popoverBox.reset, later.backdrop, s.open));
    expect(classes(scene, "positioner")).toEqual(tokensOf(popoverBox.reset, later.positioner, at));
    expect(popupClasses(scene)).toEqual(tokensOf(later.popup, at));
    expect(classes(scene, "arrow")).toEqual(tokensOf(later.arrow, at));
    expect(classes(scene, "list")).toEqual(tokensOf(later.list));
    expect(classes(scene, "row")).toEqual(tokensOf(later.row));
    expect(classes(scene, "item")).toEqual(tokensOf(later.item));
    expect(classes(scene, "group")).toEqual(tokensOf(later.group));
    expect(classes(scene, "groupLabel")).toEqual(tokensOf(later.groupLabel));
    expect(classes(scene, "separator")).toEqual(tokensOf(later.separator));
    expect(classes(scene, "empty")).toEqual(tokensOf(later.empty));
    expect(classes(scene, "status")).toEqual(tokensOf(later.status));

    // Each later style sets only the property the first sets, so it replaces that class.
    for (const part of parts) {
      expect(tokensOf(s[part], later[part])).toEqual(tokensOf(later[part]));
      expect(tokensOf(later[part])).not.toEqual(tokensOf(s[part]));
    }
  });

  it("keeps a part's class beside the one the app chains on the part's result", () => {
    const scene = Scene.start(Page, { open: true }).givenChild(Autocomplete, shown);

    expect(classes(scene, "popup")).toEqual(["after", ...tokensOf(s.popup, s.open, below)].sort());
  });
});
