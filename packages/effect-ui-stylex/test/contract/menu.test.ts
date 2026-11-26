import { ContextMenu, Menu, MenuTrigger } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { MenuStyle } from "../../src/index.ts";
import { popoverBox } from "../../src/internal/functional-styles.ts";
import { classesOf, initialModel, tokensOf } from "../scene.ts";

// Each part's and each flag's style sets its own property, so StyleX keeps the class of every
// flag that is on, and a part that got another part's styles shows. The backdrop's and the
// positioner's each set a property of `popoverBox.reset`, so the order of the two shows: the
// rule's other classes stay beside the part's, and the part's replaces the rule's for that one.
const s = stylex.create({
  trigger: { color: "black" },
  contextTrigger: { cursor: "context-menu" },
  submenuTrigger: { fontVariant: "small-caps" },
  backdrop: { backgroundColor: "black" },
  positioner: { overflow: "clip" },
  popup: { minWidth: 160 },
  list: { rowGap: 2 },
  arrow: { width: 8 },
  viewport: { contain: "layout" },
  item: { lineHeight: 2 },
  linkItem: { textDecorationLine: "none" },
  checkboxItem: { letterSpacing: 1 },
  checkboxItemIndicator: { height: 12 },
  radioGroup: { columnGap: 4 },
  radioItem: { wordSpacing: 1 },
  radioItemIndicator: { aspectRatio: "1" },
  group: { marginBlock: 4 },
  groupLabel: { fontSize: 12 },
  separator: { flexShrink: 0 },
  input: { caretColor: "red" },
  clear: { verticalAlign: "middle" },
  empty: { fontFamily: "serif" },
  popupOpen: { fontWeight: 700 },
  pressed: { fontStyle: "italic" },
  disabled: { filter: "grayscale(1)" },
  open: { visibility: "visible" },
  starting: { opacity: 0 },
  ending: { scale: "0.9" },
  anchorHidden: { outlineWidth: 1 },
  uncentered: { outlineStyle: "dashed" },
  nested: { outlineColor: "red" },
  transitioning: { willChange: "transform" },
  rightDown: { translate: "8px 8px" },
  highlighted: { boxShadow: "0 0 0 1px blue" },
  checked: { accentColor: "green" },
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

const aligns = stylex.create({
  center: { textAlign: "center" },
  start: { textAlign: "start" },
  end: { textAlign: "end" },
});

const instants = stylex.create({
  click: { transitionDuration: "1ms" },
  dismiss: { transitionDuration: "2ms" },
  "trigger-change": { transitionDuration: "3ms" },
  group: { transitionDuration: "4ms" },
});

const orientations = stylex.create({
  horizontal: { writingMode: "horizontal-tb" },
  vertical: { writingMode: "vertical-lr" },
});

const transition = (state: MenuStyle.BackdropState) => [
  state.open && s.open,
  state.transitionStatus === "starting" && s.starting,
  state.transitionStatus === "ending" && s.ending,
];

// What the positioner, the popup and the arrow all have.
const placed = (
  state: Pick<MenuStyle.PopupState, "open" | "transitionStatus" | "side" | "align">,
) => [transition(state), sides[state.side], aligns[state.align]];

const item = (state: MenuStyle.ItemState) => [
  state.highlighted && s.highlighted,
  state.disabled && s.disabled,
];

const indicator = (state: MenuStyle.IndicatorState) => [
  state.checked && s.checked,
  state.disabled && s.disabled,
];

const look = {
  trigger: (state) => [
    s.trigger,
    state.popupOpen && s.popupOpen,
    state.pressed && s.pressed,
    state.disabled && s.disabled,
  ],
  contextTrigger: (state) => [
    s.contextTrigger,
    state.popupOpen && s.popupOpen,
    state.pressed && s.pressed,
  ],
  submenuTrigger: (state) => [
    s.submenuTrigger,
    state.popupOpen && s.popupOpen,
    state.disabled && s.disabled,
  ],
  backdrop: (state) => [s.backdrop, transition(state)],
  positioner: (state) => [
    s.positioner,
    placed(state),
    state.anchorHidden && s.anchorHidden,
    state.instant !== null && instants[state.instant],
  ],
  popup: (state) => [
    s.popup,
    placed(state),
    state.instant !== null && instants[state.instant],
    state.nested && s.nested,
  ],
  list: s.list,
  arrow: (state) => [s.arrow, placed(state), state.uncentered && s.uncentered],
  viewport: (state) => [
    s.viewport,
    state.transitioning && s.transitioning,
    state.activationDirection === "right down" && s.rightDown,
    state.instant !== null && instants[state.instant],
  ],
  item: (state) => [s.item, item(state)],
  linkItem: (state) => [s.linkItem, item(state)],
  checkboxItem: (state) => [s.checkboxItem, item(state), state.checked && s.checked],
  checkboxItemIndicator: (state) => [s.checkboxItemIndicator, indicator(state)],
  radioGroup: (state) => [s.radioGroup, state.disabled && s.disabled],
  radioItem: (state) => [s.radioItem, item(state), state.checked && s.checked],
  radioItemIndicator: (state) => [s.radioItemIndicator, indicator(state)],
  group: s.group,
  groupLabel: s.groupLabel,
  separator: (state) => [s.separator, orientations[state.orientation]],
  input: (state) => [s.input, state.highlighted && s.highlighted],
  clear: (state) => [s.clear, state.disabled && s.disabled],
  empty: s.empty,
} satisfies MenuStyle.Styles;

const Edit = MenuStyle.styled(Menu, look);

const EditButton = MenuStyle.styledTrigger(MenuTrigger, look);

const Area = MenuStyle.styledContext(ContextMenu, look);

// A second styles object that sets, on each part, the property the first sets there.
const later = stylex.create({
  trigger: { color: "navy" },
  contextTrigger: { cursor: "default" },
  submenuTrigger: { fontVariant: "normal" },
  backdrop: { backgroundColor: "gray" },
  positioner: { overflow: "hidden" },
  popup: { minWidth: 200 },
  list: { rowGap: 4 },
  arrow: { width: 12 },
  viewport: { contain: "paint" },
  item: { lineHeight: 3 },
  linkItem: { textDecorationLine: "underline" },
  checkboxItem: { letterSpacing: 2 },
  checkboxItemIndicator: { height: 16 },
  radioGroup: { columnGap: 8 },
  radioItem: { wordSpacing: 2 },
  radioItemIndicator: { aspectRatio: "2" },
  group: { marginBlock: 8 },
  groupLabel: { fontSize: 14 },
  separator: { flexShrink: 1 },
  input: { caretColor: "blue" },
  clear: { verticalAlign: "top" },
  empty: { fontFamily: "monospace" },
});

const relook = {
  trigger: later.trigger,
  contextTrigger: later.contextTrigger,
  submenuTrigger: later.submenuTrigger,
  backdrop: later.backdrop,
  positioner: later.positioner,
  popup: later.popup,
  list: later.list,
  arrow: later.arrow,
  viewport: later.viewport,
  item: later.item,
  linkItem: later.linkItem,
  checkboxItem: later.checkboxItem,
  checkboxItemIndicator: later.checkboxItemIndicator,
  radioGroup: later.radioGroup,
  radioItem: later.radioItem,
  radioItemIndicator: later.radioItemIndicator,
  group: later.group,
  groupLabel: later.groupLabel,
  separator: later.separator,
  input: later.input,
  clear: later.clear,
  empty: later.empty,
} satisfies MenuStyle.Styles;

// Every part, by its key in a styles object.
const parts = [
  "trigger",
  "contextTrigger",
  "submenuTrigger",
  "backdrop",
  "positioner",
  "popup",
  "list",
  "arrow",
  "viewport",
  "item",
  "linkItem",
  "checkboxItem",
  "checkboxItemIndicator",
  "radioGroup",
  "radioItem",
  "radioItemIndicator",
  "group",
  "groupLabel",
  "separator",
  "input",
  "clear",
  "empty",
] as const;

const Relooked = MenuStyle.styled(Menu, look, relook);

const RelookedButton = MenuStyle.styledTrigger(MenuTrigger, look, relook);

const RelookedArea = MenuStyle.styledContext(ContextMenu, look, relook);

const items = [
  { value: "copy", label: "Copy" },
  { value: "docs", label: "Docs" },
  { value: "wrap", label: "Wrap lines" },
  { value: "left", label: "Left" },
  { value: "share", label: "Share" },
  { value: "paste", label: "Paste", disabled: true },
];

const targets = [{ value: "email", label: "Email" }];

const Side = Schema.Literals(["top", "bottom", "left", "right", "inline-start", "inline-end"]);

const Props = Schema.Struct({
  open: Schema.Boolean,
  disabled: Schema.optional(Schema.Boolean),
  side: Schema.optional(Side),
  align: Schema.optional(Schema.Literals(["start", "center", "end"])),
  orientation: Schema.optional(Schema.Literals(["horizontal", "vertical"])),
  query: Schema.optional(Schema.String),
  // What the app holds for the items: the checkbox item's value, the radio group's, and whether
  // an unchecked item keeps its indicator.
  wrap: Schema.optional(Schema.Boolean),
  radio: Schema.optional(Schema.String),
  keepMounted: Schema.optional(Schema.Boolean),
  // The submenu's own props.
  share: Schema.optional(Schema.Boolean),
  shareDisabled: Schema.optional(Schema.Boolean),
});

const page = (Styled: typeof Edit) =>
  Html.component({
    name: "Page",
    props: Props,
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) => {
      const { wrap, radio, keepMounted, share, shareDisabled, ...props } = h.props;

      return Styled(h, {
        props: { ...props, items },
        view: (menu) =>
          h.div(
            // The menu knows a trigger by the id on the builder it gets.
            menu
              .trigger({ element: h.button.attrs({ id: "edit", "data-testid": "trigger" }) })
              .children("Edit"),
            menu
              .trigger({
                element: h.button.attrs({ id: "more", "data-testid": "other" }),
                disabled: true,
              })
              .children("More"),
            menu.contextTrigger(h.div.attrs({ id: "area", "data-testid": "contextTrigger" })),
            menu.backdrop(h.div.attr("data-testid", "backdrop")),
            menu.positioner(h.div.attr("data-testid", "positioner")).children(
              menu
                .popup(h.div.class("before").attr("data-testid", "popup"))
                .class("after")
                .children(
                  menu.arrow(h.div.attr("data-testid", "arrow")),
                  menu.input(h.input.attr("data-testid", "input")),
                  menu.clear(h.button.attr("data-testid", "clear"))?.children("Clear"),
                  menu.viewport(h.div.attr("data-testid", "viewport")).children(
                    menu.list(h.div.attr("data-testid", "list")).children(
                      menu
                        .item({ element: h.div.attr("data-testid", "item"), value: "copy" })
                        .children("Copy"),
                      menu
                        .item({ element: h.div.attr("data-testid", "off"), value: "paste" })
                        .children("Paste"),
                      menu
                        .linkItem({ element: h.a.attr("data-testid", "linkItem"), value: "docs" })
                        .children("Docs"),
                      menu.separator(h.div.attr("data-testid", "separator")),
                      menu
                        .group({ element: h.div.attr("data-testid", "group"), group: "view" })
                        .children(
                          menu
                            .groupLabel({
                              element: h.div.attr("data-testid", "groupLabel"),
                              group: "view",
                            })
                            .children("View"),
                          menu
                            .checkboxItem({
                              element: h.div.attr("data-testid", "checkboxItem"),
                              value: "wrap",
                              checked: wrap === true,
                            })
                            .children(
                              menu
                                .checkboxItemIndicator({
                                  element: h.span.attr("data-testid", "checkboxItemIndicator"),
                                  value: "wrap",
                                  keepMounted,
                                })
                                ?.children("✓"),
                            ),
                          menu
                            .radioGroup({
                              element: h.div.attr("data-testid", "radioGroup"),
                              value: radio ?? null,
                            })
                            .children(
                              menu
                                .radioItem({
                                  element: h.div.attr("data-testid", "radioItem"),
                                  value: "left",
                                })
                                .children(
                                  menu
                                    .radioItemIndicator({
                                      element: h.span.attr("data-testid", "radioItemIndicator"),
                                      value: "left",
                                      keepMounted,
                                    })
                                    ?.children("•"),
                                ),
                            ),
                        ),
                      menu.empty(h.div.attr("data-testid", "empty"))?.children("No match"),
                      // A submenu is a second menu inside the parent's popup. Its trigger is the
                      // parent's item, and is drawn once more on its own, to show what the part
                      // itself reads.
                      Styled(h, {
                        key: "share",
                        props: {
                          open: share === true,
                          items: targets,
                          parentItem: "share",
                          disabled: shareDisabled,
                        },
                        view: (submenu) =>
                          h.div(
                            menu
                              .item({
                                element: submenu.submenuTrigger(h.div.attr("data-testid", "share")),
                                value: "share",
                              })
                              .children("Share"),
                            submenu.submenuTrigger(h.div.attr("data-testid", "bare")),
                            submenu
                              .positioner(h.div.attr("data-testid", "nested positioner"))
                              .children(
                                submenu.popup(h.div.attr("data-testid", "nested popup")).children(
                                  submenu
                                    .item({
                                      element: h.div.attr("data-testid", "email"),
                                      value: "email",
                                    })
                                    .children("Email"),
                                ),
                              ),
                          ),
                      }),
                    ),
                  ),
                ),
            ),
          ),
      });
    },
  });

const Page = page(Edit);

// The Model a Scene expands the menu from unless it is given one, and one that has shown for a
// frame.
const rest = initialModel(Menu, { open: false, items });

const shown = { ...rest, mounted: true, started: true };

// Open for the first trigger by a press on it.
const pressed = { ...shown, trigger: "edit", reason: "trigger-press" };

// Open from the context area, at the pointer.
const atPointer = { ...shown, context: true, trigger: "area" };

const classes = (scene: Scene.Steps.Any, id: string) => classesOf(scene.get(Locator.testId(id)));

// The popup's classes, without the class the app chained on the part's result.
const popupClasses = (scene: Scene.Steps.Any) =>
  classes(scene, "popup").filter((token) => token !== "after");

// What the placed parts show below the trigger's centre, where a menu starts.
const below = [sides.bottom, aligns.center];

describe("MenuStyle.styled", () => {
  it.each([
    {
      phase: "its first frame open",
      props: { open: true },
      model: rest,
      layers: [s.open, s.starting],
    },
    { phase: "open", props: { open: true }, model: shown, layers: [s.open] },
    { phase: "closing", props: { open: false }, model: shown, layers: [s.ending] },
    { phase: "closed", props: { open: false }, model: rest, layers: [] },
  ])("styles each layer of a menu in $phase", ({ props, model, layers }) => {
    const scene = Scene.start(Page, props).givenChild(Menu, model);

    expect(classes(scene, "backdrop")).toEqual(tokensOf(popoverBox.reset, s.backdrop, layers));

    expect(classes(scene, "positioner")).toEqual(
      tokensOf(popoverBox.reset, s.positioner, layers, below),
    );

    expect(popupClasses(scene)).toEqual(tokensOf(s.popup, layers, below));
    expect(classes(scene, "arrow")).toEqual(tokensOf(s.arrow, layers, below));
  });

  it.each([
    {
      opened: "for the first trigger",
      props: { open: true },
      model: pressed,
      trigger: [s.popupOpen, s.pressed],
      other: [s.disabled],
    },
    {
      opened: "for the other trigger",
      props: { open: true },
      model: { ...pressed, trigger: "more" },
      trigger: [],
      other: [s.popupOpen, s.pressed, s.disabled],
    },
    {
      opened: "from the context area",
      props: { open: true },
      model: atPointer,
      trigger: [],
      other: [s.disabled],
      area: [s.popupOpen, s.pressed],
    },
    {
      opened: "not at all",
      props: { open: false },
      model: pressed,
      trigger: [],
      other: [s.disabled],
    },
    {
      opened: "not at all, and is disabled",
      props: { open: false, disabled: true },
      model: rest,
      trigger: [s.disabled],
      other: [s.disabled],
    },
  ])(
    "styles the triggers of a menu opened $opened",
    ({ props, model, trigger, other, area = [] }) => {
      const scene = Scene.start(Page, props).givenChild(Menu, model);

      expect(classes(scene, "trigger")).toEqual(tokensOf(s.trigger, trigger));
      expect(classes(scene, "other")).toEqual(tokensOf(s.trigger, other));
      expect(classes(scene, "contextTrigger")).toEqual(tokensOf(s.contextTrigger, area));
    },
  );

  it.each([
    { submenu: "closed", props: {}, on: [], item: [] },
    { submenu: "open", props: { share: true }, on: [s.popupOpen], item: [] },
    // The parent is disabled, so its item is, and the submenu with it.
    {
      submenu: "of a disabled menu",
      props: { disabled: true },
      on: [s.disabled],
      item: [s.disabled],
    },
  ])(
    "styles the trigger of a submenu $submenu, with the parent's item it is applied to",
    ({ props, on, item: parent }) => {
      const scene = Scene.start(Page, { open: true, ...props }).givenChild(Menu, shown);

      expect(classes(scene, "bare")).toEqual(tokensOf(s.submenuTrigger, on));
      expect(classes(scene, "share")).toEqual(tokensOf(s.submenuTrigger, on, s.item, parent));
    },
  );

  it("reads a submenu trigger's disabled from the parent's item once that item is applied to it", () => {
    const scene = Scene.start(Page, { open: true, shareDisabled: true }).givenChild(Menu, shown);

    expect(classes(scene, "bare")).toEqual(tokensOf(s.submenuTrigger, s.disabled));
    // The item writes `data-disabled` after the submenu's trigger, and it is not disabled.
    expect(classes(scene, "share")).toEqual(tokensOf(s.submenuTrigger, s.item));
  });

  it("styles the popup of a submenu as nested, where a submenu starts", () => {
    const scene = Scene.start(Page, { open: true, share: true })
      .givenChild(Menu, shown)
      .givenChild(Menu, "share", shown);

    const beside = [s.open, sides["inline-end"], aligns.start];

    expect(classes(scene, "nested popup")).toEqual(tokensOf(s.popup, beside, s.nested));

    expect(classes(scene, "nested positioner")).toEqual(
      tokensOf(popoverBox.reset, s.positioner, beside),
    );

    expect(popupClasses(scene)).toEqual(tokensOf(s.popup, s.open, below));
    expect(classes(scene, "email")).toEqual(tokensOf(s.item));
  });

  it.each([
    { side: "top", align: "start" },
    { side: "bottom", align: "center" },
    { side: "left", align: "end" },
    { side: "right", align: "start" },
    { side: "inline-start", align: "center" },
    { side: "inline-end", align: "end" },
  ] as const)("styles the placed parts of a menu at $side $align", ({ side, align }) => {
    const scene = Scene.start(Page, { open: true, side, align }).givenChild(Menu, shown);
    const at = [s.open, sides[side], aligns[align]];

    expect(classes(scene, "positioner")).toEqual(tokensOf(popoverBox.reset, s.positioner, at));
    expect(popupClasses(scene)).toEqual(tokensOf(s.popup, at));
    expect(classes(scene, "arrow")).toEqual(tokensOf(s.arrow, at));
  });

  it("styles the placed parts by where the popup ended up, not by the props", () => {
    const flipped = { side: "top", align: "end", anchorHidden: true, arrowUncentered: true };

    const scene = Scene.start(Page, { open: true, side: "bottom", align: "start" }).givenChild(
      Menu,
      { ...shown, placement: flipped },
    );

    const at = [s.open, sides.top, aligns.end];

    expect(classes(scene, "positioner")).toEqual(
      tokensOf(popoverBox.reset, s.positioner, at, s.anchorHidden),
    );

    expect(popupClasses(scene)).toEqual(tokensOf(s.popup, at));
    expect(classes(scene, "arrow")).toEqual(tokensOf(s.arrow, at, s.uncentered));
  });

  it.each(["click", "dismiss", "trigger-change", "group"] as const)(
    "styles a menu whose change is instant by %s",
    (instant) => {
      const scene = Scene.start(Page, { open: true }).givenChild(Menu, { ...shown, instant });
      const at = [s.open, below, instants[instant]];

      expect(classes(scene, "positioner")).toEqual(tokensOf(popoverBox.reset, s.positioner, at));
      expect(popupClasses(scene)).toEqual(tokensOf(s.popup, at));
      expect(classes(scene, "viewport")).toEqual(tokensOf(s.viewport, instants[instant]));
    },
  );

  it.each([
    { direction: "right down", moved: [s.rightDown] },
    { direction: "left ", moved: [] },
  ])("styles the viewport of a menu that moves $direction", ({ direction, moved }) => {
    const scene = Scene.start(Page, { open: true }).givenChild(Menu, {
      ...shown,
      transitioning: true,
      direction,
    });

    expect(classes(scene, "viewport")).toEqual(tokensOf(s.viewport, s.transitioning, moved));
  });

  it.each([
    { active: "copy", on: "item" },
    { active: "docs", on: "linkItem" },
    { active: "wrap", on: "checkboxItem" },
    { active: "left", on: "radioItem" },
  ] as const)("styles the $on that is highlighted, and no other item", ({ active, on }) => {
    const scene = Scene.start(Page, { open: true }).givenChild(Menu, { ...shown, active });
    const lit = (part: typeof on) => (part === on ? [s.highlighted] : []);

    expect(classes(scene, "item")).toEqual(tokensOf(s.item, lit("item")));
    expect(classes(scene, "linkItem")).toEqual(tokensOf(s.linkItem, lit("linkItem")));
    expect(classes(scene, "checkboxItem")).toEqual(tokensOf(s.checkboxItem, lit("checkboxItem")));
    expect(classes(scene, "radioItem")).toEqual(tokensOf(s.radioItem, lit("radioItem")));
  });

  it("styles a checked checkbox item and the radio item of its group's value, with their indicators", () => {
    const scene = Scene.start(Page, { open: true, wrap: true, radio: "left" });

    expect(classes(scene, "checkboxItem")).toEqual(tokensOf(s.checkboxItem, s.checked));

    expect(classes(scene, "checkboxItemIndicator")).toEqual(
      tokensOf(s.checkboxItemIndicator, s.checked),
    );

    expect(classes(scene, "radioItem")).toEqual(tokensOf(s.radioItem, s.checked));
    expect(classes(scene, "radioItemIndicator")).toEqual(tokensOf(s.radioItemIndicator, s.checked));
  });

  it("draws no indicator in an unchecked item, and an unchecked one with keepMounted", () => {
    const bare = Scene.start(Page, { open: true, radio: "right" });

    expect(bare.query(Locator.testId("checkboxItemIndicator"))).toBeUndefined();
    expect(bare.query(Locator.testId("radioItemIndicator"))).toBeUndefined();
    expect(classes(bare, "checkboxItem")).toEqual(tokensOf(s.checkboxItem));
    expect(classes(bare, "radioItem")).toEqual(tokensOf(s.radioItem));

    const kept = Scene.start(Page, { open: true, keepMounted: true });

    expect(classes(kept, "checkboxItemIndicator")).toEqual(tokensOf(s.checkboxItemIndicator));
    expect(classes(kept, "radioItemIndicator")).toEqual(tokensOf(s.radioItemIndicator));
  });

  it.each([
    { menu: "an enabled", disabled: false, off: [] },
    { menu: "a disabled", disabled: true, off: [s.disabled] },
  ])("styles the items and the parts around them in $menu menu", ({ disabled, off }) => {
    const scene = Scene.start(Page, { open: true, disabled, keepMounted: true, query: "p" });

    expect(classes(scene, "item")).toEqual(tokensOf(s.item, off));
    // Disabled by its own entry in `items`.
    expect(classes(scene, "off")).toEqual(tokensOf(s.item, s.disabled));
    expect(classes(scene, "checkboxItem")).toEqual(tokensOf(s.checkboxItem, off));
    expect(classes(scene, "checkboxItemIndicator")).toEqual(tokensOf(s.checkboxItemIndicator, off));
    expect(classes(scene, "radioGroup")).toEqual(tokensOf(s.radioGroup, off));
    expect(classes(scene, "radioItemIndicator")).toEqual(tokensOf(s.radioItemIndicator, off));
    expect(classes(scene, "clear")).toEqual(tokensOf(s.clear, off));
  });

  it.each([
    { orientation: "vertical", line: orientations.horizontal },
    { orientation: "horizontal", line: orientations.vertical },
  ] as const)(
    "styles the separator of a $orientation menu as lying across it",
    ({ orientation, line }) => {
      const scene = Scene.start(Page, { open: true, orientation });

      expect(classes(scene, "separator")).toEqual(tokensOf(s.separator, line));
    },
  );

  it.each([
    {
      input: "has focus and no item is highlighted",
      model: { inputFocused: true },
      on: [s.highlighted],
    },
    {
      input: "has focus while the keyboard highlights an item",
      model: { inputFocused: true, keyboard: true, active: "copy" },
      on: [],
    },
    { input: "has no focus", model: {}, on: [] },
  ])("styles the filter input that $input", ({ model, on }) => {
    const scene = Scene.start(Page, { open: true, query: "" }).givenChild(Menu, {
      ...shown,
      ...model,
    });

    expect(classes(scene, "input")).toEqual(tokensOf(s.input, on));
  });

  it("gives the parts without state their own styles", () => {
    const scene = Scene.start(Page, { open: true });

    expect(classes(scene, "list")).toEqual(tokensOf(s.list));
    expect(classes(scene, "group")).toEqual(tokensOf(s.group));
    expect(classes(scene, "groupLabel")).toEqual(tokensOf(s.groupLabel));
    expect(classes(scene, "viewport")).toEqual(tokensOf(s.viewport));
    // Drawn only while the input has text, and while that text matches nothing.
    expect(scene.query(Locator.testId("clear"))).toBeUndefined();
    expect(scene.query(Locator.testId("empty"))).toBeUndefined();

    const unmatched = Scene.start(Page, { open: true, query: "zzz" });

    expect(classes(unmatched, "clear")).toEqual(tokensOf(s.clear));
    expect(classes(unmatched, "empty")).toEqual(tokensOf(s.empty));
  });

  it("lets a later styles object win property by property on each part", () => {
    const Later = page(Relooked);

    const scene = Scene.start(Later, { open: true, wrap: true, radio: "left", share: true })
      .givenChild(Menu, pressed)
      .givenChild(Menu, "share", shown);

    const unmatched = Scene.start(Later, { open: true, query: "zzz" });

    expect(classes(scene, "trigger")).toEqual(tokensOf(later.trigger, s.popupOpen, s.pressed));
    expect(classes(scene, "contextTrigger")).toEqual(tokensOf(later.contextTrigger));
    expect(classes(scene, "bare")).toEqual(tokensOf(later.submenuTrigger, s.popupOpen));

    expect(classes(scene, "backdrop")).toEqual(tokensOf(popoverBox.reset, later.backdrop, s.open));

    expect(classes(scene, "positioner")).toEqual(
      tokensOf(popoverBox.reset, later.positioner, s.open, below),
    );

    expect(popupClasses(scene)).toEqual(tokensOf(later.popup, s.open, below));
    expect(classes(scene, "list")).toEqual(tokensOf(later.list));
    expect(classes(scene, "arrow")).toEqual(tokensOf(later.arrow, s.open, below));
    expect(classes(scene, "viewport")).toEqual(tokensOf(later.viewport));
    expect(classes(scene, "item")).toEqual(tokensOf(later.item));
    expect(classes(scene, "linkItem")).toEqual(tokensOf(later.linkItem));
    expect(classes(scene, "checkboxItem")).toEqual(tokensOf(later.checkboxItem, s.checked));

    expect(classes(scene, "checkboxItemIndicator")).toEqual(
      tokensOf(later.checkboxItemIndicator, s.checked),
    );

    expect(classes(scene, "radioGroup")).toEqual(tokensOf(later.radioGroup));
    expect(classes(scene, "radioItem")).toEqual(tokensOf(later.radioItem, s.checked));

    expect(classes(scene, "radioItemIndicator")).toEqual(
      tokensOf(later.radioItemIndicator, s.checked),
    );

    expect(classes(scene, "group")).toEqual(tokensOf(later.group));
    expect(classes(scene, "groupLabel")).toEqual(tokensOf(later.groupLabel));
    expect(classes(scene, "separator")).toEqual(tokensOf(later.separator, orientations.horizontal));
    expect(classes(scene, "input")).toEqual(tokensOf(later.input));
    expect(classes(unmatched, "clear")).toEqual(tokensOf(later.clear));
    expect(classes(unmatched, "empty")).toEqual(tokensOf(later.empty));

    // Each later style sets only the property the first sets, so it replaces that class.
    for (const part of parts) {
      expect(tokensOf(s[part], later[part])).toEqual(tokensOf(later[part]));
      expect(tokensOf(later[part])).not.toEqual(tokensOf(s[part]));
    }
  });

  it("keeps a part's class beside the one the app chains on the part's result", () => {
    const scene = Scene.start(Page, { open: true }).givenChild(Menu, shown);

    expect(classes(scene, "popup")).toEqual(["after", ...tokensOf(s.popup, s.open, below)].sort());
  });
});

const TriggerProps = Schema.Struct({
  open: Schema.Boolean,
  disabled: Schema.optional(Schema.Boolean),
});

const toolbar = (Styled: typeof EditButton) =>
  Html.component({
    name: "Toolbar",
    props: TriggerProps,
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) =>
      h.div(
        Styled(h, { props: { ...h.props, popupId: "edit" } }).attr("data-testid", "button"),
        // The app's own builder, found by what it holds, with a class chained after the call.
        Styled(h, {
          props: { ...h.props, popupId: "edit" },
          element: h.button.attrs({ "data-testid": "chained", name: "edit" }),
        }).class("after"),
      ),
  });

const Toolbar = toolbar(EditButton);

describe("MenuStyle.styledTrigger", () => {
  it.each([
    { props: { open: false }, trigger: [] },
    { props: { open: true }, trigger: [s.popupOpen, s.pressed] },
    { props: { open: false, disabled: true }, trigger: [s.disabled] },
  ])("styles a detached trigger with $props as the trigger part", ({ props, trigger }) => {
    const scene = Scene.start(Toolbar, props);

    expect(classes(scene, "button")).toEqual(tokensOf(s.trigger, trigger));
  });

  it("styles the builder the app passes as element, beside a class chained after the call", () => {
    const scene = Scene.start(Toolbar, { open: true });

    expect(scene.get(Locator.testId("chained")).attrs).toMatchObject({ name: "edit" });
    expect(scene.get(Locator.testId("button")).attrs).not.toHaveProperty("name");

    expect(classes(scene, "chained")).toEqual(
      ["after", ...tokensOf(s.trigger, s.popupOpen, s.pressed)].sort(),
    );
  });

  it("lets a later styles object win property by property", () => {
    const scene = Scene.start(toolbar(RelookedButton), { open: true });

    expect(classes(scene, "button")).toEqual(tokensOf(later.trigger, s.popupOpen, s.pressed));
  });
});

const ContextProps = Schema.Struct({
  open: Schema.Boolean,
  disabled: Schema.optional(Schema.Boolean),
  wrap: Schema.optional(Schema.Boolean),
  radio: Schema.optional(Schema.String),
});

const canvas = (Styled: typeof Area) =>
  Html.component({
    name: "Canvas",
    props: ContextProps,
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) => {
      const { wrap, radio, ...props } = h.props;

      return Styled(h, {
        props: { ...props, items },
        view: (menu) =>
          h.div(
            menu
              .trigger(h.div.class("before").attrs({ id: "area", "data-testid": "trigger" }))
              .class("after"),
            menu.backdrop(h.div.attr("data-testid", "backdrop")),
            menu.positioner(h.div.attr("data-testid", "positioner")).children(
              menu.popup(h.div.attr("data-testid", "popup")).children(
                menu.arrow(h.div.attr("data-testid", "arrow")),
                menu
                  .item({ element: h.div.attr("data-testid", "item"), value: "copy" })
                  .children("Copy"),
                menu
                  .linkItem({ element: h.a.attr("data-testid", "linkItem"), value: "docs" })
                  .children("Docs"),
                menu.separator(h.div.attr("data-testid", "separator")),
                menu.group({ element: h.div.attr("data-testid", "group"), group: "view" }).children(
                  menu
                    .groupLabel({
                      element: h.div.attr("data-testid", "groupLabel"),
                      group: "view",
                    })
                    .children("View"),
                  menu
                    .checkboxItem({
                      element: h.div.attr("data-testid", "checkboxItem"),
                      value: "wrap",
                      checked: wrap === true,
                    })
                    .children(
                      menu
                        .checkboxItemIndicator({
                          element: h.span.attr("data-testid", "checkboxItemIndicator"),
                          value: "wrap",
                        })
                        ?.children("✓"),
                    ),
                  menu
                    .radioGroup({
                      element: h.div.attr("data-testid", "radioGroup"),
                      value: radio ?? null,
                    })
                    .children(
                      menu
                        .radioItem({
                          element: h.div.attr("data-testid", "radioItem"),
                          value: "left",
                        })
                        .children(
                          menu
                            .radioItemIndicator({
                              element: h.span.attr("data-testid", "radioItemIndicator"),
                              value: "left",
                            })
                            ?.children("•"),
                        ),
                    ),
                ),
              ),
            ),
          ),
      });
    },
  });

const Canvas = canvas(Area);

// The trigger's classes, without the class the app chained on the part's result.
const areaClasses = (scene: Scene.Steps.Any) =>
  classes(scene, "trigger").filter((token) => token !== "after");

// A context menu opens below the pointer, from its start.
const fromPointer = [sides.bottom, aligns.start];

describe("MenuStyle.styledContext", () => {
  it.each([
    // Until it has opened from its area, it is placed as any menu.
    { menu: "closed", props: { open: false }, model: rest, area: [], layers: below },
    {
      menu: "open at the pointer",
      props: { open: true },
      model: atPointer,
      area: [s.popupOpen, s.pressed],
      layers: [s.open, fromPointer],
    },
  ])(
    "styles the area and the layers of a $menu context menu as a menu's",
    ({ props, model, area, layers }) => {
      const scene = Scene.start(Canvas, props).givenChild(Menu, model);
      const open = props.open ? [s.open] : [];

      expect(areaClasses(scene)).toEqual(tokensOf(s.contextTrigger, area));
      expect(classes(scene, "backdrop")).toEqual(tokensOf(popoverBox.reset, s.backdrop, open));
      expect(classes(scene, "positioner")).toEqual(
        tokensOf(popoverBox.reset, s.positioner, layers),
      );
      expect(classes(scene, "popup")).toEqual(tokensOf(s.popup, layers));
      expect(classes(scene, "arrow")).toEqual(tokensOf(s.arrow, layers));
    },
  );

  it.each([
    { menu: "an enabled", disabled: false, off: [] },
    { menu: "a disabled", disabled: true, off: [s.disabled] },
  ])(
    "styles each item of $menu context menu with the styles of its own part",
    ({ disabled, off }) => {
      const scene = Scene.start(Canvas, {
        open: true,
        disabled,
        wrap: true,
        radio: "left",
      }).givenChild(Menu, { ...atPointer, active: "copy" });

      expect(classes(scene, "item")).toEqual(tokensOf(s.item, s.highlighted, off));
      expect(classes(scene, "linkItem")).toEqual(tokensOf(s.linkItem, off));
      expect(classes(scene, "checkboxItem")).toEqual(tokensOf(s.checkboxItem, s.checked, off));

      expect(classes(scene, "checkboxItemIndicator")).toEqual(
        tokensOf(s.checkboxItemIndicator, s.checked, off),
      );

      expect(classes(scene, "radioGroup")).toEqual(tokensOf(s.radioGroup, off));
      expect(classes(scene, "radioItem")).toEqual(tokensOf(s.radioItem, s.checked, off));

      expect(classes(scene, "radioItemIndicator")).toEqual(
        tokensOf(s.radioItemIndicator, s.checked, off),
      );

      expect(classes(scene, "group")).toEqual(tokensOf(s.group));
      expect(classes(scene, "groupLabel")).toEqual(tokensOf(s.groupLabel));
      expect(classes(scene, "separator")).toEqual(tokensOf(s.separator, orientations.horizontal));
    },
  );

  it("lets a later styles object win property by property on each part", () => {
    const scene = Scene.start(canvas(RelookedArea), {
      open: true,
      wrap: true,
      radio: "left",
    }).givenChild(Menu, atPointer);

    const at = [s.open, fromPointer];

    expect(areaClasses(scene)).toEqual(tokensOf(later.contextTrigger, s.popupOpen, s.pressed));
    expect(classes(scene, "backdrop")).toEqual(tokensOf(popoverBox.reset, later.backdrop, s.open));
    expect(classes(scene, "positioner")).toEqual(tokensOf(popoverBox.reset, later.positioner, at));
    expect(classes(scene, "popup")).toEqual(tokensOf(later.popup, at));
    expect(classes(scene, "arrow")).toEqual(tokensOf(later.arrow, at));
    expect(classes(scene, "item")).toEqual(tokensOf(later.item));
    expect(classes(scene, "linkItem")).toEqual(tokensOf(later.linkItem));
    expect(classes(scene, "checkboxItem")).toEqual(tokensOf(later.checkboxItem, s.checked));

    expect(classes(scene, "checkboxItemIndicator")).toEqual(
      tokensOf(later.checkboxItemIndicator, s.checked),
    );

    expect(classes(scene, "radioGroup")).toEqual(tokensOf(later.radioGroup));
    expect(classes(scene, "radioItem")).toEqual(tokensOf(later.radioItem, s.checked));

    expect(classes(scene, "radioItemIndicator")).toEqual(
      tokensOf(later.radioItemIndicator, s.checked),
    );

    expect(classes(scene, "group")).toEqual(tokensOf(later.group));
    expect(classes(scene, "groupLabel")).toEqual(tokensOf(later.groupLabel));
    expect(classes(scene, "separator")).toEqual(tokensOf(later.separator, orientations.horizontal));
  });

  it("keeps the area's class beside the one the app chains on the part's result", () => {
    const scene = Scene.start(Canvas, { open: false });

    expect(classes(scene, "trigger")).toEqual(["after", ...tokensOf(s.contextTrigger)].sort());
  });
});
