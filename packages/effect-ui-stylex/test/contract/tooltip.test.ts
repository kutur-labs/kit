import { Tooltip, TooltipProvider } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { TooltipStyle } from "../../src/index.ts";
import { hidden, popoverBox } from "../../src/internal/functional-styles.ts";
import { classesOf, initialModel, tokensOf } from "../scene.ts";

// Each part's and each flag's style sets its own property, so StyleX keeps the class of every
// flag that is on, and a part that got another part's styles shows.
const s = stylex.create({
  trigger: { cursor: "help" },
  // A property of `popoverBox.reset`, so the part's class replaces the rule's for it.
  positioner: { overflow: "clip" },
  popup: { paddingInline: 8 },
  arrow: { width: 8 },
  popupOpen: { fontWeight: 700 },
  triggerDisabled: { textDecorationLine: "line-through" },
  open: { visibility: "visible" },
  anchorHidden: { outlineWidth: 1 },
  uncentered: { outlineStyle: "dashed" },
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
  focus: { transitionDuration: "1ms" },
  dismiss: { transitionDuration: "2ms" },
  delay: { transitionDuration: "3ms" },
});

const placed = (state: TooltipStyle.PopupState | TooltipStyle.PositionerState) => [
  state.open && s.open,
  sides[state.side],
  aligns[state.align],
];

const look = {
  trigger: (state) => [
    s.trigger,
    state.popupOpen && s.popupOpen,
    state.triggerDisabled && s.triggerDisabled,
  ],
  positioner: (state) => [s.positioner, placed(state), state.anchorHidden && s.anchorHidden],
  popup: (state) => [s.popup, placed(state), state.instant !== null && instants[state.instant]],
  arrow: (state) => [
    s.arrow,
    placed(state),
    state.instant !== null && instants[state.instant],
    state.uncentered && s.uncentered,
  ],
} satisfies TooltipStyle.Styles;

const Hint = TooltipStyle.styled(Tooltip, look);

// A second styles object that sets, on each part, the property the first sets there.
const later = stylex.create({
  trigger: { cursor: "pointer" },
  positioner: { overflow: "hidden" },
  popup: { paddingInline: 12 },
  arrow: { width: 12 },
});

const relook = {
  trigger: later.trigger,
  positioner: later.positioner,
  popup: later.popup,
  arrow: later.arrow,
} satisfies TooltipStyle.Styles;

const Relooked = TooltipStyle.styled(Tooltip, look, relook);

const Props = Schema.Struct({
  open: Schema.Boolean,
  disabled: Schema.optional(Schema.Boolean),
  side: Schema.optional(
    Schema.Literals(["top", "bottom", "left", "right", "inline-start", "inline-end"]),
  ),
  align: Schema.optional(Schema.Literals(["start", "center", "end"])),
  topLayer: Schema.optional(Schema.Boolean),
});

const onEmit = { RequestedOpen: () => undefined, RequestedClose: () => undefined };

const page = (Styled: typeof Hint) =>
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
        view: (tooltip) =>
          h.div(
            tooltip.trigger(h.button.attr("data-testid", "trigger")).children("B"),
            tooltip.positioner(h.div.attr("data-testid", "positioner")).children(
              tooltip
                .popup(h.div.class("before").attr("data-testid", "popup"))
                .class("after")
                .children(tooltip.arrow(h.div.attr("data-testid", "arrow")), "Bold"),
            ),
          ),
      }),
  });

const Page = page(Hint);

const rest = initialModel(Tooltip, { open: false });

const classes = (scene: Scene.Steps.Any, id: string) => classesOf(scene.get(Locator.testId(id)));

// The popup's classes, without the class the app chained on the part's result.
const popupClasses = (scene: Scene.Steps.Any) =>
  classes(scene, "popup").filter((token) => token !== "after");

// What the placed parts show above the trigger's centre, where a tooltip starts.
const above = [sides.top, aligns.center];

describe("TooltipStyle.styled", () => {
  it.each([
    { state: "open", props: { open: true }, trigger: [s.popupOpen], open: [s.open] },
    { state: "closed", props: { open: false }, trigger: [], open: [] },
    // A disabled tooltip never shows, whatever `open` says.
    {
      state: "open and disabled",
      props: { open: true, disabled: true },
      trigger: [s.triggerDisabled],
      open: [],
    },
  ])("styles each part of a tooltip that is $state", ({ props, trigger, open }) => {
    const scene = Scene.start(Page, props);

    expect(classes(scene, "trigger")).toEqual(tokensOf(s.trigger, trigger));

    expect(classes(scene, "positioner")).toEqual(
      tokensOf(popoverBox.reset, s.positioner, open, above),
    );

    expect(popupClasses(scene)).toEqual(tokensOf(s.popup, open, above));
    expect(classes(scene, "arrow")).toEqual(tokensOf(s.arrow, open, above));
  });

  it.each([
    { side: "top", align: "start" },
    { side: "bottom", align: "center" },
    { side: "left", align: "end" },
    { side: "right", align: "start" },
    { side: "inline-start", align: "center" },
    { side: "inline-end", align: "end" },
  ] as const)("styles the placed parts of a tooltip at $side $align", ({ side, align }) => {
    const scene = Scene.start(Page, { open: true, side, align });
    const at = [s.open, sides[side], aligns[align]];

    expect(classes(scene, "positioner")).toEqual(tokensOf(popoverBox.reset, s.positioner, at));
    expect(popupClasses(scene)).toEqual(tokensOf(s.popup, at));
    expect(classes(scene, "arrow")).toEqual(tokensOf(s.arrow, at));
  });

  it("styles the placed parts by where the popup ended up, not by the props", () => {
    const flipped = { side: "bottom", align: "end", anchorHidden: true, arrowUncentered: true };

    const scene = Scene.start(Page, { open: true, side: "top", align: "start" }).givenChild(
      Tooltip,
      { ...rest, placement: flipped },
    );

    const at = [s.open, sides.bottom, aligns.end];

    expect(classes(scene, "positioner")).toEqual(
      tokensOf(popoverBox.reset, s.positioner, at, s.anchorHidden),
    );

    expect(popupClasses(scene)).toEqual(tokensOf(s.popup, at));
    expect(classes(scene, "arrow")).toEqual(tokensOf(s.arrow, at, s.uncentered));
  });

  it.each(["focus", "dismiss", "delay"] as const)(
    "styles the popup and the arrow of a tooltip as instant by %s, and not the positioner",
    (instant) => {
      const scene = Scene.start(Page, { open: true }).givenChild(Tooltip, { ...rest, instant });
      const at = [s.open, above];

      expect(classes(scene, "positioner")).toEqual(tokensOf(popoverBox.reset, s.positioner, at));
      expect(popupClasses(scene)).toEqual(tokensOf(s.popup, at, instants[instant]));
      expect(classes(scene, "arrow")).toEqual(tokensOf(s.arrow, at, instants[instant]));
    },
  );

  it("styles a tooltip that another of its provider's group replaced as instant by delay", () => {
    const scene = Scene.start(Page, { open: false })
      .givenChild(Tooltip, { ...rest, instant: "focus" })
      .shared(TooltipProvider, { open: true, instant: true, turns: [1], next: 2 });

    expect(popupClasses(scene)).toEqual(tokensOf(s.popup, above, instants.delay));
    expect(classes(scene, "arrow")).toEqual(tokensOf(s.arrow, above, instants.delay));
  });

  it("keeps a closed positioner drawn in place hidden, whatever display its styles set", () => {
    const closed = Scene.start(Page, { open: false, topLayer: false });
    const open = Scene.start(Page, { open: true, topLayer: false });

    expect(classes(closed, "positioner")).toEqual(
      tokensOf(popoverBox.reset, s.positioner, above, hidden.element),
    );

    expect(classes(open, "positioner")).toEqual(
      tokensOf(popoverBox.reset, s.positioner, s.open, above),
    );
  });

  it("lets a later styles object win property by property on each part", () => {
    const scene = Scene.start(page(Relooked), { open: true });
    const at = [s.open, above];

    expect(classes(scene, "trigger")).toEqual(tokensOf(later.trigger, s.popupOpen));
    expect(classes(scene, "positioner")).toEqual(tokensOf(popoverBox.reset, later.positioner, at));
    expect(popupClasses(scene)).toEqual(tokensOf(later.popup, at));
    expect(classes(scene, "arrow")).toEqual(tokensOf(later.arrow, at));

    // Each later style sets only the property the first sets, so it replaces that class.
    for (const part of ["trigger", "positioner", "popup", "arrow"] as const) {
      expect(tokensOf(s[part], later[part])).toEqual(tokensOf(later[part]));
      expect(tokensOf(later[part])).not.toEqual(tokensOf(s[part]));
    }
  });

  it("keeps a part's class beside the one the app chains on the part's result", () => {
    const scene = Scene.start(Page, { open: true });

    expect(classes(scene, "popup")).toEqual(["after", ...tokensOf(s.popup, s.open, above)].sort());
  });
});
