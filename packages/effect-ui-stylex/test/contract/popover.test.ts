import { Dialog, Popover, PopoverTrigger } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { PopoverStyle } from "../../src/index.ts";
import { popover as rules } from "../../src/internal/functional-styles.ts";
import { classesOf, initialModel, tokensOf } from "../scene.ts";

// Each part's and each flag's style sets its own property, so StyleX keeps the class of every
// flag that is on, and a part that got another part's styles shows.
const s = stylex.create({
  trigger: { color: "black" },
  backdrop: { backgroundColor: "gray" },
  positioner: { zIndex: 1 },
  popup: { padding: 16 },
  arrow: { width: 8 },
  viewport: { overflow: "hidden" },
  title: { fontSize: 20 },
  description: { lineHeight: 1.5 },
  close: { cursor: "pointer" },
  popupOpen: { fontWeight: 700 },
  pressed: { fontStyle: "italic" },
  disabled: { textDecorationLine: "line-through" },
  open: { visibility: "visible" },
  starting: { opacity: 0 },
  ending: { scale: "0.9" },
  anchorHidden: { outlineWidth: 1 },
  uncentered: { outlineStyle: "dashed" },
  nestedDialogOpen: { outlineColor: "red" },
  transitioning: { willChange: "transform" },
  leftUp: { translate: "-8px -8px" },
  right: { translate: "8px 0" },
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
  focus: { transitionDuration: "3ms" },
  "trigger-change": { transitionDuration: "4ms" },
});

const placed = (state: PopoverStyle.ArrowState | PopoverStyle.PositionerState) => [
  state.open && s.open,
  sides[state.side],
  aligns[state.align],
];

const transition = (state: PopoverStyle.BackdropState) => [
  state.open && s.open,
  state.transitionStatus === "starting" && s.starting,
  state.transitionStatus === "ending" && s.ending,
];

const look = {
  trigger: (state) => [
    s.trigger,
    state.popupOpen && s.popupOpen,
    state.pressed && s.pressed,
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
    transition(state),
    sides[state.side],
    aligns[state.align],
    state.instant !== null && instants[state.instant],
    state.nestedDialogOpen && s.nestedDialogOpen,
  ],
  arrow: (state) => [s.arrow, placed(state), state.uncentered && s.uncentered],
  viewport: (state) => [
    s.viewport,
    state.transitioning && s.transitioning,
    state.activationDirection === "left up" && s.leftUp,
    state.activationDirection === "right " && s.right,
    state.instant !== null && instants[state.instant],
  ],
  title: s.title,
  description: s.description,
  close: s.close,
} satisfies PopoverStyle.Styles;

const Inbox = PopoverStyle.styled(Popover, look);

const Bell = PopoverStyle.styledTrigger(PopoverTrigger, look);

// A second styles object that sets, on each part, the property the first sets there.
const later = stylex.create({
  trigger: { color: "navy" },
  backdrop: { backgroundColor: "black" },
  positioner: { zIndex: 2 },
  popup: { padding: 24 },
  arrow: { width: 12 },
  viewport: { overflow: "clip" },
  title: { fontSize: 24 },
  description: { lineHeight: 2 },
  close: { cursor: "default" },
});

const relook = {
  trigger: later.trigger,
  backdrop: later.backdrop,
  positioner: later.positioner,
  popup: later.popup,
  arrow: later.arrow,
  viewport: later.viewport,
  title: later.title,
  description: later.description,
  close: later.close,
} satisfies PopoverStyle.Styles;

const Relooked = PopoverStyle.styled(Popover, look, relook);

const RelookedBell = PopoverStyle.styledTrigger(PopoverTrigger, look, relook);

const Side = Schema.Literals(["top", "bottom", "left", "right", "inline-start", "inline-end"]);

const Props = Schema.Struct({
  open: Schema.Boolean,
  keepMounted: Schema.optional(Schema.Boolean),
  side: Schema.optional(Side),
  align: Schema.optional(Schema.Literals(["start", "center", "end"])),
  openMethod: Schema.optional(Schema.Literals(["mouse", "keyboard"])),
});

const onEmit = {
  RequestedOpen: () => undefined,
  RequestedClose: () => undefined,
  Settled: () => undefined,
};

const page = (Styled: typeof Inbox) =>
  Html.component({
    name: "Page",
    props: Props,
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) =>
      Styled(h, {
        props: h.props,
        onEmit,
        view: (popover) =>
          h.div(
            // The popover knows a trigger by the id on the builder it gets.
            popover
              .trigger({ element: h.button.attrs({ id: "bell", "data-testid": "trigger" }) })
              .children("Notifications"),
            popover
              .trigger({
                element: h.button.attrs({ id: "off", "data-testid": "disabled" }),
                disabled: true,
              })
              .children("Archive"),
            popover.portal(h.dialog.attr("data-testid", "portal"))?.children(
              popover.backdrop(h.div.attr("data-testid", "backdrop")),
              popover.positioner(h.div.attr("data-testid", "positioner")).children(
                popover
                  .popup(h.div.class("before").attr("data-testid", "popup"))
                  .class("after")
                  .children(
                    popover.arrow(h.div.attr("data-testid", "arrow")),
                    popover
                      .viewport(h.div.attr("data-testid", "viewport"))
                      .children(
                        popover.title(h.h2.attr("data-testid", "title")).children("Inbox"),
                        popover.description(h.p.attr("data-testid", "description")).children("0"),
                        popover.close(h.button.attr("data-testid", "close")).children("Close"),
                      ),
                  ),
              ),
            ),
          ),
      }),
  });

const Page = page(Inbox);

// The Models of the popover and of the Dialog it draws its portal with. A Scene expands each
// from its `init` unless it is given one.
const rest = initialModel(Popover, { open: false });

const closed = initialModel(Dialog, { open: false });

const shown = { ...closed, mounted: true, started: true };

// Open for the first trigger by a press on it.
const pressed = { ...rest, trigger: "bell", reason: "trigger-press" };

const classes = (scene: Scene.Steps.Any, id: string) => classesOf(scene.get(Locator.testId(id)));

// The popup's classes, without the class the app chained on the part's result.
const popupClasses = (scene: Scene.Steps.Any) =>
  classes(scene, "popup").filter((token) => token !== "after");

// What the placed parts show below the trigger's centre, where the popover starts.
const below = [sides.bottom, aligns.center];

describe("PopoverStyle.styled", () => {
  it.each([
    {
      phase: "its first frame open",
      props: { open: true },
      dialog: closed,
      layers: [s.open, s.starting],
      open: [s.open],
    },
    { phase: "open", props: { open: true }, dialog: shown, layers: [s.open], open: [s.open] },
    { phase: "closing", props: { open: false }, dialog: shown, layers: [s.ending], open: [] },
    {
      phase: "closed and kept mounted",
      props: { open: false, keepMounted: true },
      dialog: closed,
      layers: [],
      open: [],
    },
    {
      phase: "open with a dialog open inside it",
      props: { open: true },
      dialog: { ...shown, nestedOpen: 1 },
      layers: [s.open],
      open: [s.open],
      inside: [s.nestedDialogOpen],
    },
  ])("styles each layer of a popover in $phase", ({ props, dialog, layers, open, inside = [] }) => {
    const scene = Scene.start(Page, props).givenChild(Dialog, dialog);

    expect(classes(scene, "backdrop")).toEqual(tokensOf(rules.backdrop, s.backdrop, layers));
    expect(classes(scene, "positioner")).toEqual(tokensOf(s.positioner, open, below));
    expect(popupClasses(scene)).toEqual(tokensOf(s.popup, layers, below, inside));
    expect(classes(scene, "arrow")).toEqual(tokensOf(s.arrow, open, below));
  });

  it.each([
    {
      opened: "by a press on it",
      props: { open: true },
      model: pressed,
      trigger: [s.popupOpen, s.pressed],
    },
    {
      opened: "by the mouse resting on it",
      props: { open: true },
      model: { ...pressed, reason: "trigger-hover" },
      trigger: [s.popupOpen],
    },
    { opened: "not at all", props: { open: false }, model: pressed, trigger: [] },
  ])("styles the trigger of a popover opened $opened", ({ props, model, trigger }) => {
    const scene = Scene.start(Page, props).givenChild(Popover, model);

    expect(classes(scene, "trigger")).toEqual(tokensOf(s.trigger, trigger));
    // The other trigger did not open it, and is disabled.
    expect(classes(scene, "disabled")).toEqual(tokensOf(s.trigger, s.disabled));
  });

  it.each([
    { side: "top", align: "start" },
    { side: "bottom", align: "center" },
    { side: "left", align: "end" },
    { side: "right", align: "start" },
    { side: "inline-start", align: "center" },
    { side: "inline-end", align: "end" },
  ] as const)("styles the placed parts of a popover at $side $align", ({ side, align }) => {
    const scene = Scene.start(Page, { open: true, side, align }).givenChild(Dialog, shown);
    const at = [s.open, sides[side], aligns[align]];

    expect(classes(scene, "positioner")).toEqual(tokensOf(s.positioner, at));
    expect(popupClasses(scene)).toEqual(tokensOf(s.popup, at));
    expect(classes(scene, "arrow")).toEqual(tokensOf(s.arrow, at));
  });

  it("styles the placed parts by where the popup ended up, not by the props", () => {
    const flipped = { side: "top", align: "end", anchorHidden: true, arrowUncentered: true };

    const scene = Scene.start(Page, { open: true, side: "bottom", align: "start" })
      .givenChild(Popover, { ...rest, placement: flipped })
      .givenChild(Dialog, shown);

    const at = [s.open, sides.top, aligns.end];

    expect(classes(scene, "positioner")).toEqual(tokensOf(s.positioner, at, s.anchorHidden));
    expect(popupClasses(scene)).toEqual(tokensOf(s.popup, at));
    expect(classes(scene, "arrow")).toEqual(tokensOf(s.arrow, at, s.uncentered));
  });

  it.each([
    {
      change: "a press on the trigger with the keyboard",
      props: { open: true, openMethod: "keyboard" },
      model: pressed,
      instant: instants.click,
    },
    {
      change: "a move to another trigger",
      props: { open: true },
      model: { ...rest, switched: true },
      instant: instants["trigger-change"],
    },
    {
      change: "Escape",
      props: { open: false },
      model: { ...rest, closeReason: "escape-key" },
      instant: instants.dismiss,
    },
    {
      change: "focus leaving",
      props: { open: false },
      model: { ...rest, closeReason: "focus-out" },
      instant: instants.focus,
    },
  ] as const)("styles a popover as instant after $change", ({ props, model, instant }) => {
    const scene = Scene.start(Page, props).givenChild(Popover, model).givenChild(Dialog, shown);
    const open = props.open ? [s.open] : [];
    const layers = props.open ? [s.open] : [s.ending];

    expect(classes(scene, "positioner")).toEqual(tokensOf(s.positioner, open, below, instant));
    expect(popupClasses(scene)).toEqual(tokensOf(s.popup, layers, below, instant));
    expect(classes(scene, "viewport")).toEqual(tokensOf(s.viewport, instant));
  });

  it.each([
    { direction: "left up", moved: [s.leftUp] },
    { direction: "right ", moved: [s.right] },
    { direction: null, moved: [] },
  ])("styles the viewport of a popover that moves $direction", ({ direction, moved }) => {
    const scene = Scene.start(Page, { open: true })
      .givenChild(Popover, { ...rest, transition: { direction, entered: false } })
      .givenChild(Dialog, shown);

    expect(classes(scene, "viewport")).toEqual(tokensOf(s.viewport, s.transitioning, moved));
  });

  it("gives the parts without state their own styles, and leaves the portal and a resting viewport alone", () => {
    const scene = Scene.start(Page, { open: true });

    expect(classes(scene, "title")).toEqual(tokensOf(s.title));
    expect(classes(scene, "description")).toEqual(tokensOf(s.description));
    expect(classes(scene, "close")).toEqual(tokensOf(s.close));
    expect(classes(scene, "viewport")).toEqual(tokensOf(s.viewport));
    expect(classes(scene, "portal")).toEqual([]);
  });

  it("lets a later styles object win property by property on each part", () => {
    const scene = Scene.start(page(Relooked), { open: true })
      .givenChild(Popover, pressed)
      .givenChild(Dialog, shown);

    expect(classes(scene, "trigger")).toEqual(tokensOf(later.trigger, s.popupOpen, s.pressed));
    expect(classes(scene, "backdrop")).toEqual(tokensOf(rules.backdrop, later.backdrop, s.open));
    expect(classes(scene, "positioner")).toEqual(tokensOf(later.positioner, s.open, below));
    expect(popupClasses(scene)).toEqual(tokensOf(later.popup, s.open, below));
    expect(classes(scene, "arrow")).toEqual(tokensOf(later.arrow, s.open, below));
    expect(classes(scene, "viewport")).toEqual(tokensOf(later.viewport));
    expect(classes(scene, "title")).toEqual(tokensOf(later.title));
    expect(classes(scene, "description")).toEqual(tokensOf(later.description));
    expect(classes(scene, "close")).toEqual(tokensOf(later.close));

    // Each later style sets only the property the first sets, so it replaces that class.
    for (const part of [
      "trigger",
      "backdrop",
      "positioner",
      "popup",
      "arrow",
      "viewport",
      "title",
      "description",
      "close",
    ] as const) {
      expect(tokensOf(s[part], later[part])).toEqual(tokensOf(later[part]));
      expect(tokensOf(later[part])).not.toEqual(tokensOf(s[part]));
    }
  });

  it("keeps a part's class beside the one the app chains on the part's result", () => {
    const scene = Scene.start(Page, { open: true }).givenChild(Dialog, shown);

    expect(classes(scene, "popup")).toEqual(["after", ...tokensOf(s.popup, s.open, below)].sort());
  });

  it("lets the app replace the position this package gives the backdrop", () => {
    const t = stylex.create({ fixed: { position: "fixed" }, absolute: { position: "absolute" } });
    const [fixed] = tokensOf(t.fixed);
    const [absolute] = tokensOf(t.absolute);

    // A popover drawn in place, with `topLayer: false`, covers an ancestor with its backdrop.
    const InPlace = PopoverStyle.styled(Popover, { backdrop: t.absolute });

    const Card = Html.component({
      name: "Card",
      props: Props,
      model: Schema.Struct({}),
      message: Schema.Never,
    }).make({
      init: () => ({}),
      update: ($) => $.model,
      view: (h) =>
        InPlace(h, {
          props: { ...h.props, topLayer: false },
          onEmit,
          view: (popover) =>
            h.div(
              popover
                .portal(h.dialog)
                ?.children(popover.backdrop(h.div.attr("data-testid", "backdrop"))),
            ),
        }),
    });

    expect(classes(Scene.start(Page, { open: true }), "backdrop")).toContain(fixed);

    const card = classes(Scene.start(Card, { open: true }), "backdrop");

    expect(card).toContain(absolute);
    expect(card).not.toContain(fixed);
  });
});

const TriggerProps = Schema.Struct({
  open: Schema.Boolean,
  pressed: Schema.optional(Schema.Boolean),
  disabled: Schema.optional(Schema.Boolean),
});

const toolbar = (Styled: typeof Bell) =>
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
        Styled(h, { props: { ...h.props, popupId: "inbox" } }).attr("data-testid", "bell"),
        // The app's own builder, found by what it holds, with a class chained after the call.
        Styled(h, {
          props: { ...h.props, popupId: "inbox" },
          element: h.button.attrs({ "data-testid": "chained", name: "inbox" }),
        }).class("after"),
      ),
  });

const Toolbar = toolbar(Bell);

describe("PopoverStyle.styledTrigger", () => {
  it.each([
    { props: { open: false }, trigger: [] },
    { props: { open: true }, trigger: [s.popupOpen] },
    { props: { open: true, pressed: true }, trigger: [s.popupOpen, s.pressed] },
    // A press opens nothing while the popover is closed, so the trigger is not pressed either.
    { props: { open: false, pressed: true }, trigger: [] },
    { props: { open: false, disabled: true }, trigger: [s.disabled] },
  ])("styles a detached trigger with $props as the trigger part", ({ props, trigger }) => {
    const scene = Scene.start(Toolbar, props);

    expect(classes(scene, "bell")).toEqual(tokensOf(s.trigger, trigger));
  });

  it("styles the builder the app passes as element, beside a class chained after the call", () => {
    const scene = Scene.start(Toolbar, { open: true });

    expect(scene.get(Locator.testId("chained")).attrs).toMatchObject({ name: "inbox" });
    expect(scene.get(Locator.testId("bell")).attrs).not.toHaveProperty("name");

    expect(classes(scene, "chained")).toEqual(
      ["after", ...tokensOf(s.trigger, s.popupOpen)].sort(),
    );
  });

  it("lets a later styles object win property by property", () => {
    const scene = Scene.start(toolbar(RelookedBell), { open: true, pressed: true });

    expect(classes(scene, "bell")).toEqual(tokensOf(later.trigger, s.popupOpen, s.pressed));
  });
});
