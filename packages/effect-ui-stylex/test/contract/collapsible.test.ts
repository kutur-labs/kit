import { Collapsible } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { CollapsibleStyle } from "../../src/index.ts";
import { hidden } from "../../src/internal/functional-styles.ts";
import { classesOf, initialModel, tokensOf } from "../scene.ts";

// Each part's and each flag's style sets its own property, so StyleX keeps the class of every
// flag that is on, and a part that got another part's styles shows.
const s = stylex.create({
  root: { color: "black" },
  trigger: { cursor: "pointer" },
  // An author display, which beats the user agent's rule for the hidden attribute.
  panel: { display: "grid" },
  open: { visibility: "visible" },
  panelOpen: { fontWeight: 700 },
  disabled: { opacity: 0.5 },
  starting: { translate: "0 -8px" },
  ending: { scale: "0.9" },
});

const transition = (state: Pick<CollapsibleStyle.State, "disabled" | "transitionStatus">) => [
  state.disabled && s.disabled,
  state.transitionStatus === "starting" && s.starting,
  state.transitionStatus === "ending" && s.ending,
];

const look = {
  root: (state) => [s.root, state.open && s.open, transition(state)],
  trigger: (state) => [s.trigger, state.panelOpen && s.panelOpen, transition(state)],
  panel: (state) => [s.panel, state.open && s.open, transition(state)],
} satisfies CollapsibleStyle.Styles;

const Section = CollapsibleStyle.styled(Collapsible, look);

// A second styles object that sets, on each part, the property the first sets there.
const later = stylex.create({
  root: { color: "navy" },
  trigger: { cursor: "default" },
  panel: { display: "flex" },
});

const Relooked = CollapsibleStyle.styled(Collapsible, look, {
  root: later.root,
  trigger: later.trigger,
  panel: later.panel,
});

const Props = Schema.Struct({
  open: Schema.Boolean,
  disabled: Schema.optional(Schema.Boolean),
  keepMounted: Schema.optional(Schema.Union([Schema.Boolean, Schema.Literal("css")])),
  hiddenUntilFound: Schema.optional(Schema.Boolean),
});

const shipping = (Styled: typeof Section) =>
  Html.component({
    name: "Shipping",
    props: Props,
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) =>
      Styled(h, {
        props: h.props,
        onEmit: { Toggled: () => undefined, Settled: () => undefined },
        view: (collapsible) =>
          collapsible
            .root(h.div.attr("data-testid", "root"))
            .children(
              collapsible.trigger(h.button.attr("data-testid", "trigger")).children("Details"),
              collapsible
                .panel(h.div.class("before").attr("data-testid", "panel"))
                ?.class("after")
                .children("3 to 5 days."),
            ),
      }),
  });

const Shipping = shipping(Section);

const closed = initialModel(Collapsible, { open: false });

const classes = (scene: Scene.Steps.Any, id: string) => classesOf(scene.get(Locator.testId(id)));

// The panel's classes, without the class the app chained on the part's result.
const panelClasses = (scene: Scene.Steps.Any) =>
  classes(scene, "panel").filter((token) => token !== "after");

describe("CollapsibleStyle.styled", () => {
  it.each([
    {
      phase: "open on the first render",
      props: { open: true },
      model: initialModel(Collapsible, { open: true }),
      trigger: [s.panelOpen],
      layers: [s.open],
    },
    {
      phase: "its first frame open",
      props: { open: true },
      model: closed,
      trigger: [s.panelOpen, s.starting],
      layers: [s.open, s.starting],
    },
    {
      phase: "closing",
      props: { open: false },
      model: { ...closed, mounted: true, started: true, ending: true },
      trigger: [s.ending],
      layers: [s.ending],
    },
    {
      phase: "open and disabled",
      props: { open: true, disabled: true },
      model: initialModel(Collapsible, { open: true }),
      trigger: [s.panelOpen, s.disabled],
      layers: [s.open, s.disabled],
    },
  ])("styles every part of a collapsible that is $phase", ({ props, model, trigger, layers }) => {
    const scene = Scene.start(Shipping, props).givenChild(Collapsible, model);

    expect(classes(scene, "root")).toEqual(tokensOf(s.root, layers));
    expect(classes(scene, "trigger")).toEqual(tokensOf(s.trigger, trigger));
    expect(panelClasses(scene)).toEqual(tokensOf(s.panel, layers));
  });

  it("styles the root and the trigger of a closed collapsible, which draws no panel", () => {
    const scene = Scene.start(Shipping, { open: false });

    expect(classes(scene, "root")).toEqual(tokensOf(s.root));
    expect(classes(scene, "trigger")).toEqual(tokensOf(s.trigger));
    expect(scene.query(Locator.testId("panel"))).toBeUndefined();
  });

  it("hides a closed panel that is kept mounted, whatever display its styles set", () => {
    const scene = Scene.start(Shipping, { open: false, keepMounted: true });

    expect(panelClasses(scene)).toEqual(tokensOf(s.panel, hidden.element));
    // The same number of classes: this package's display replaced the styles' own.
    expect(panelClasses(scene)).toHaveLength(tokensOf(s.panel).length);
  });

  it("leaves a closed panel that CSS hides, or that find-in-page can reveal, to its styles", () => {
    const css = Scene.start(Shipping, { open: false, keepMounted: "css" });

    expect(panelClasses(css)).toEqual(tokensOf(s.panel));

    const found = Scene.start(Shipping, { open: false, hiddenUntilFound: true });

    // @effect/ui-kit keeps such a panel at its starting style until a match reveals it.
    expect(panelClasses(found)).toEqual(tokensOf(s.panel, s.starting));
    expect(found.get(Locator.testId("panel")).attrs?.["hidden"]).toBe("until-found");
  });

  it("lets a later styles object win property by property on each part", () => {
    const scene = Scene.start(shipping(Relooked), { open: true });

    expect(classes(scene, "root")).toEqual(tokensOf(later.root, s.open));
    expect(classes(scene, "trigger")).toEqual(tokensOf(later.trigger, s.panelOpen));
    expect(panelClasses(scene)).toEqual(tokensOf(later.panel, s.open));

    // Each later style sets only the property the first sets, so it replaces that class.
    for (const part of ["root", "trigger", "panel"] as const) {
      expect(tokensOf(s[part], later[part])).toEqual(tokensOf(later[part]));
      expect(tokensOf(later[part])).not.toEqual(tokensOf(s[part]));
    }
  });

  it("keeps the panel's class beside the one the app chains on the part's result", () => {
    const scene = Scene.start(Shipping, { open: true });

    expect(classes(scene, "panel")).toEqual(["after", ...tokensOf(s.panel, s.open)].sort());
  });
});
