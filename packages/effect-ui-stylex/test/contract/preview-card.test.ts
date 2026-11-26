import { PreviewCard, PreviewCardTrigger } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { PreviewCardStyle } from "../../src/index.ts";
import { previewCard as rules } from "../../src/internal/functional-styles.ts";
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
  popupOpen: { fontWeight: 700 },
  open: { visibility: "visible" },
  starting: { opacity: 0 },
  ending: { scale: "0.9" },
  anchorHidden: { outlineWidth: 1 },
  uncentered: { outlineStyle: "dashed" },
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
  focus: { transitionDuration: "1ms" },
  dismiss: { transitionDuration: "2ms" },
});

const placed = (state: PreviewCardStyle.ArrowState | PreviewCardStyle.PositionerState) => [
  state.open && s.open,
  sides[state.side],
  aligns[state.align],
];

const transition = (state: PreviewCardStyle.BackdropState) => [
  state.open && s.open,
  state.transitionStatus === "starting" && s.starting,
  state.transitionStatus === "ending" && s.ending,
];

const look = {
  trigger: (state) => [s.trigger, state.popupOpen && s.popupOpen],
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
  ],
  arrow: (state) => [s.arrow, placed(state), state.uncentered && s.uncentered],
  viewport: (state) => [
    s.viewport,
    state.transitioning && s.transitioning,
    state.activationDirection === "left up" && s.leftUp,
    state.activationDirection === "right " && s.right,
    state.instant !== null && instants[state.instant],
  ],
} satisfies PreviewCardStyle.Styles;

const Preview = PreviewCardStyle.styled(PreviewCard, look);

const Link = PreviewCardStyle.styledTrigger(PreviewCardTrigger, look);

// A second styles object that sets, on each part, the property the first sets there.
const later = stylex.create({
  trigger: { color: "navy" },
  backdrop: { backgroundColor: "black" },
  positioner: { zIndex: 2 },
  popup: { padding: 24 },
  arrow: { width: 12 },
  viewport: { overflow: "clip" },
});

const relook = {
  trigger: later.trigger,
  backdrop: later.backdrop,
  positioner: later.positioner,
  popup: later.popup,
  arrow: later.arrow,
  viewport: later.viewport,
} satisfies PreviewCardStyle.Styles;

const Relooked = PreviewCardStyle.styled(PreviewCard, look, relook);

const RelookedLink = PreviewCardStyle.styledTrigger(PreviewCardTrigger, look, relook);

const Props = Schema.Struct({
  open: Schema.Boolean,
  triggerId: Schema.optional(Schema.String),
  keepMounted: Schema.optional(Schema.Boolean),
  side: Schema.optional(
    Schema.Literals(["top", "bottom", "left", "right", "inline-start", "inline-end"]),
  ),
  align: Schema.optional(Schema.Literals(["start", "center", "end"])),
});

const onEmit = {
  RequestedOpen: () => undefined,
  RequestedClose: () => undefined,
  Settled: () => undefined,
};

const page = (Styled: typeof Preview) =>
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
        view: (previewCard) =>
          h.div(
            // The card knows a trigger by the id on the builder it gets.
            previewCard
              .trigger({ element: h.a.attrs({ id: "type", "data-testid": "trigger" }) })
              .children("typography"),
            previewCard
              .trigger({ element: h.a.attrs({ id: "kerning", "data-testid": "other" }) })
              .children("kerning"),
            previewCard.portal(h.div.attr("data-testid", "portal"))?.children(
              previewCard.backdrop(h.div.attr("data-testid", "backdrop")),
              previewCard.positioner(h.div.attr("data-testid", "positioner")).children(
                previewCard
                  .popup(h.div.class("before").attr("data-testid", "popup"))
                  .class("after")
                  .children(
                    previewCard.arrow(h.div.attr("data-testid", "arrow")),
                    previewCard.viewport(h.div.attr("data-testid", "viewport")).children("Type"),
                  ),
              ),
            ),
          ),
      }),
  });

const Page = page(Preview);

const rest = initialModel(PreviewCard, { open: false });

// The card showed its first frame.
const shown = { ...rest, mounted: true, started: true };

const classes = (scene: Scene.Steps.Any, id: string) => classesOf(scene.get(Locator.testId(id)));

// The popup's classes, without the class the app chained on the part's result.
const popupClasses = (scene: Scene.Steps.Any) =>
  classes(scene, "popup").filter((token) => token !== "after");

// What the placed parts show below the trigger's centre, where the card starts.
const below = [sides.bottom, aligns.center];

describe("PreviewCardStyle.styled", () => {
  it.each([
    {
      phase: "its first frame open",
      props: { open: true },
      model: rest,
      layers: [s.open, s.starting],
      open: [s.open],
    },
    { phase: "open", props: { open: true }, model: shown, layers: [s.open], open: [s.open] },
    { phase: "closing", props: { open: false }, model: shown, layers: [s.ending], open: [] },
    {
      phase: "closed and kept mounted",
      props: { open: false, keepMounted: true },
      model: rest,
      layers: [],
      open: [],
    },
  ])("styles each layer of a card in $phase", ({ props, model, layers, open }) => {
    const scene = Scene.start(Page, props).givenChild(PreviewCard, model);

    expect(classes(scene, "backdrop")).toEqual(tokensOf(rules.backdrop, s.backdrop, layers));
    expect(classes(scene, "positioner")).toEqual(tokensOf(s.positioner, open, below));
    expect(popupClasses(scene)).toEqual(tokensOf(s.popup, layers, below));
    expect(classes(scene, "arrow")).toEqual(tokensOf(s.arrow, open, below));
    expect(classes(scene, "viewport")).toEqual(tokensOf(s.viewport));
    expect(classes(scene, "portal")).toEqual([]);
  });

  it.each([
    { state: "open for it", props: { open: true }, trigger: [s.popupOpen] },
    { state: "closed", props: { open: false }, trigger: [] },
  ])("styles the trigger of a card that is $state", ({ props, trigger }) => {
    const scene = Scene.start(Page, props).givenChild(PreviewCard, { ...rest, trigger: "type" });

    expect(classes(scene, "trigger")).toEqual(tokensOf(s.trigger, trigger));
    // The card is never open for the other trigger.
    expect(classes(scene, "other")).toEqual(tokensOf(s.trigger));
  });

  it("styles the trigger the triggerId prop names as the one the card is open for", () => {
    const scene = Scene.start(Page, { open: true, triggerId: "kerning" }).givenChild(PreviewCard, {
      ...rest,
      trigger: "type",
    });

    expect(classes(scene, "trigger")).toEqual(tokensOf(s.trigger));
    expect(classes(scene, "other")).toEqual(tokensOf(s.trigger, s.popupOpen));
  });

  it.each([
    { side: "top", align: "start" },
    { side: "bottom", align: "center" },
    { side: "left", align: "end" },
    { side: "right", align: "start" },
    { side: "inline-start", align: "center" },
    { side: "inline-end", align: "end" },
  ] as const)("styles the placed parts of a card at $side $align", ({ side, align }) => {
    const scene = Scene.start(Page, { open: true, side, align }).givenChild(PreviewCard, shown);
    const at = [s.open, sides[side], aligns[align]];

    expect(classes(scene, "positioner")).toEqual(tokensOf(s.positioner, at));
    expect(popupClasses(scene)).toEqual(tokensOf(s.popup, at));
    expect(classes(scene, "arrow")).toEqual(tokensOf(s.arrow, at));
  });

  it("styles the placed parts by where the popup ended up, not by the props", () => {
    const flipped = { side: "top", align: "end", anchorHidden: true, arrowUncentered: true };

    const scene = Scene.start(Page, { open: true, side: "bottom", align: "start" }).givenChild(
      PreviewCard,
      { ...shown, placement: flipped },
    );

    const at = [s.open, sides.top, aligns.end];

    expect(classes(scene, "positioner")).toEqual(tokensOf(s.positioner, at, s.anchorHidden));
    expect(popupClasses(scene)).toEqual(tokensOf(s.popup, at));
    expect(classes(scene, "arrow")).toEqual(tokensOf(s.arrow, at, s.uncentered));
  });

  it.each([
    {
      change: "keyboard focus opened it",
      props: { open: true },
      model: { ...shown, reason: "trigger-focus" },
      instant: instants.focus,
    },
    {
      change: "Escape closed it",
      props: { open: false },
      model: { ...shown, closeReason: "escape-key" },
      instant: instants.dismiss,
    },
  ] as const)("styles a card as instant once $change", ({ props, model, instant }) => {
    const scene = Scene.start(Page, props).givenChild(PreviewCard, model);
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
  ])("styles the viewport of a card that moves $direction", ({ direction, moved }) => {
    const scene = Scene.start(Page, { open: true }).givenChild(PreviewCard, {
      ...shown,
      transition: { direction, entered: false },
    });

    expect(classes(scene, "viewport")).toEqual(tokensOf(s.viewport, s.transitioning, moved));
  });

  it("lets a later styles object win property by property on each part", () => {
    const scene = Scene.start(page(Relooked), { open: true }).givenChild(PreviewCard, {
      ...shown,
      trigger: "type",
    });

    expect(classes(scene, "trigger")).toEqual(tokensOf(later.trigger, s.popupOpen));
    expect(classes(scene, "backdrop")).toEqual(tokensOf(rules.backdrop, later.backdrop, s.open));
    expect(classes(scene, "positioner")).toEqual(tokensOf(later.positioner, s.open, below));
    expect(popupClasses(scene)).toEqual(tokensOf(later.popup, s.open, below));
    expect(classes(scene, "arrow")).toEqual(tokensOf(later.arrow, s.open, below));
    expect(classes(scene, "viewport")).toEqual(tokensOf(later.viewport));

    // Each later style sets only the property the first sets, so it replaces that class.
    for (const part of [
      "trigger",
      "backdrop",
      "positioner",
      "popup",
      "arrow",
      "viewport",
    ] as const) {
      expect(tokensOf(s[part], later[part])).toEqual(tokensOf(later[part]));
      expect(tokensOf(later[part])).not.toEqual(tokensOf(s[part]));
    }
  });

  it("keeps a part's class beside the one the app chains on the part's result", () => {
    const scene = Scene.start(Page, { open: true }).givenChild(PreviewCard, shown);

    expect(classes(scene, "popup")).toEqual(["after", ...tokensOf(s.popup, s.open, below)].sort());
  });

  it("lets the app replace the position this package gives the backdrop", () => {
    const t = stylex.create({ fixed: { position: "fixed" }, absolute: { position: "absolute" } });
    const [fixed] = tokensOf(t.fixed);
    const [absolute] = tokensOf(t.absolute);

    // A card drawn in place, with `topLayer: false`, covers an ancestor with its backdrop.
    const InPlace = PreviewCardStyle.styled(PreviewCard, { backdrop: t.absolute });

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
          view: (previewCard) =>
            h.div(
              previewCard
                .portal(h.div)
                ?.children(previewCard.backdrop(h.div.attr("data-testid", "backdrop"))),
            ),
        }),
    });

    expect(classes(Scene.start(Page, { open: true }), "backdrop")).toContain(fixed);

    const card = classes(Scene.start(Card, { open: true }), "backdrop");

    expect(card).toContain(absolute);
    expect(card).not.toContain(fixed);
  });
});

const article = (Styled: typeof Link) =>
  Html.component({
    name: "Article",
    props: Schema.Struct({ open: Schema.Boolean }),
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) =>
      h.p(
        Styled(h, { props: { ...h.props, popupId: "card" } }).attr("data-testid", "link"),
        // The app's own builder, found by what it holds, with a class chained after the call.
        Styled(h, {
          props: { ...h.props, popupId: "card" },
          element: h.a.attrs({ "data-testid": "chained", href: "/typography" }),
        }).class("after"),
      ),
  });

const Article = article(Link);

describe("PreviewCardStyle.styledTrigger", () => {
  it.each([
    { props: { open: false }, trigger: [] },
    { props: { open: true }, trigger: [s.popupOpen] },
  ])("styles a detached trigger with $props as the trigger part", ({ props, trigger }) => {
    const scene = Scene.start(Article, props);

    expect(classes(scene, "link")).toEqual(tokensOf(s.trigger, trigger));
  });

  it("styles the builder the app passes as element, beside a class chained after the call", () => {
    const scene = Scene.start(Article, { open: true });

    expect(scene.get(Locator.testId("chained")).attrs).toMatchObject({ href: "/typography" });
    expect(scene.get(Locator.testId("link")).attrs).not.toHaveProperty("href");

    expect(classes(scene, "chained")).toEqual(
      ["after", ...tokensOf(s.trigger, s.popupOpen)].sort(),
    );
  });

  it("lets a later styles object win property by property", () => {
    const scene = Scene.start(article(RelookedLink), { open: true });

    expect(classes(scene, "link")).toEqual(tokensOf(later.trigger, s.popupOpen));
  });
});
