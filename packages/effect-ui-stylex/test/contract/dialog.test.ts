import { Dialog, DialogTrigger } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { DialogStyle } from "../../src/index.ts";
import { dialog as rules } from "../../src/internal/functional-styles.ts";
import { classesOf, initialModel, tokensOf } from "../scene.ts";

// Each part's and each flag's style sets its own property, so StyleX keeps the class of every
// flag that is on, and a part that got another part's styles shows.
const s = stylex.create({
  trigger: { color: "black" },
  backdrop: { backgroundColor: "gray" },
  viewport: { display: "grid" },
  popup: { padding: 16 },
  title: { fontSize: 20 },
  description: { lineHeight: 1.5 },
  close: { cursor: "pointer" },
  popupOpen: { fontWeight: 700 },
  open: { visibility: "visible" },
  starting: { opacity: 0 },
  ending: { scale: "0.9" },
  nested: { outlineWidth: 1 },
  nestedDialogOpen: { textDecorationLine: "underline" },
});

const transition = (state: DialogStyle.BackdropState) => [
  state.open && s.open,
  state.transitionStatus === "starting" && s.starting,
  state.transitionStatus === "ending" && s.ending,
];

const nesting = (state: DialogStyle.PopupState) => [
  transition(state),
  state.nested && s.nested,
  state.nestedDialogOpen && s.nestedDialogOpen,
];

const look = {
  trigger: (state) => [s.trigger, state.popupOpen && s.popupOpen],
  backdrop: (state) => [s.backdrop, transition(state)],
  viewport: (state) => [s.viewport, nesting(state)],
  popup: (state) => [s.popup, nesting(state)],
  title: s.title,
  description: s.description,
  close: s.close,
} satisfies DialogStyle.Styles;

const Confirm = DialogStyle.styled(Dialog, look);

const Opener = DialogStyle.styledTrigger(DialogTrigger, look);

// A second styles object that sets, on each part, the property the first sets there.
const later = stylex.create({
  trigger: { color: "navy" },
  backdrop: { backgroundColor: "black" },
  viewport: { display: "flex" },
  popup: { padding: 24 },
  title: { fontSize: 24 },
  description: { lineHeight: 2 },
  close: { cursor: "default" },
});

const relook = {
  trigger: later.trigger,
  backdrop: later.backdrop,
  viewport: later.viewport,
  popup: later.popup,
  title: later.title,
  description: later.description,
  close: later.close,
} satisfies DialogStyle.Styles;

const Relooked = DialogStyle.styled(Dialog, look, relook);

const RelookedOpener = DialogStyle.styledTrigger(DialogTrigger, look, relook);

const Props = Schema.Struct({ open: Schema.Boolean, keepMounted: Schema.optional(Schema.Boolean) });

const page = (Styled: typeof Confirm) =>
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
        onEmit: {
          RequestedOpen: () => undefined,
          RequestedClose: () => undefined,
          Settled: () => undefined,
        },
        view: (dialog) =>
          h.div(
            dialog.trigger(h.button.attr("data-testid", "trigger")).children("Delete"),
            dialog.portal(h.dialog.attr("data-testid", "portal"))?.children(
              dialog.backdrop(h.div.attr("data-testid", "backdrop")),
              dialog.viewport(h.div.attr("data-testid", "viewport")).children(
                dialog
                  .popup(h.div.class("before").attr("data-testid", "popup"))
                  .class("after")
                  .children(
                    dialog.title(h.h2.attr("data-testid", "title")).children("Delete?"),
                    dialog.description(h.p.attr("data-testid", "description")).children("Sure?"),
                    dialog.close(h.button.attr("data-testid", "close")).children("Cancel"),
                  ),
              ),
            ),
          ),
      }),
  });

const Page = page(Confirm);

const closed = initialModel(Dialog, { open: false });

const shown = { ...closed, mounted: true, started: true };

const classes = (scene: Scene.Steps.Any, id: string) => classesOf(scene.get(Locator.testId(id)));

// The popup's classes, without the class the app chained on the part's result.
const popupClasses = (scene: Scene.Steps.Any) =>
  classes(scene, "popup").filter((token) => token !== "after");

describe("DialogStyle.styled", () => {
  it.each([
    {
      phase: "its first frame open",
      props: { open: true },
      model: closed,
      trigger: [s.popupOpen],
      layers: [s.open, s.starting],
    },
    {
      phase: "open",
      props: { open: true },
      model: shown,
      trigger: [s.popupOpen],
      layers: [s.open],
    },
    { phase: "closing", props: { open: false }, model: shown, trigger: [], layers: [s.ending] },
    {
      phase: "closed and kept mounted",
      props: { open: false, keepMounted: true },
      model: closed,
      trigger: [],
      layers: [],
    },
    {
      phase: "open with a dialog open inside it",
      props: { open: true },
      model: { ...shown, nestedOpen: 1 },
      trigger: [s.popupOpen],
      layers: [s.open],
      inside: [s.nestedDialogOpen],
    },
  ])("styles each part of a dialog in $phase", ({ props, model, trigger, layers, inside = [] }) => {
    const scene = Scene.start(Page, props).givenChild(Dialog, model);

    expect(classes(scene, "trigger")).toEqual(tokensOf(s.trigger, trigger));
    expect(classes(scene, "backdrop")).toEqual(tokensOf(rules.backdrop, s.backdrop, layers));
    expect(classes(scene, "viewport")).toEqual(
      tokensOf(rules.viewport, s.viewport, layers, inside),
    );
    expect(popupClasses(scene)).toEqual(tokensOf(s.popup, layers, inside));
  });

  it("styles a dialog drawn inside another as nested, where no backdrop is drawn", () => {
    const scene = Scene.start(Page, { open: true })
      .givenChild(Dialog, shown)
      .shared(Dialog, { open: true });

    expect(classes(scene, "viewport")).toEqual(
      tokensOf(rules.viewport, s.viewport, s.open, s.nested),
    );
    expect(popupClasses(scene)).toEqual(tokensOf(s.popup, s.open, s.nested));
    expect(scene.query(Locator.testId("backdrop"))).toBeUndefined();
  });

  it("gives the parts without state their own styles and leaves the portal alone", () => {
    const scene = Scene.start(Page, { open: true });

    expect(classes(scene, "title")).toEqual(tokensOf(s.title));
    expect(classes(scene, "description")).toEqual(tokensOf(s.description));
    expect(classes(scene, "close")).toEqual(tokensOf(s.close));
    expect(classes(scene, "portal")).toEqual([]);
  });

  it("lets a later styles object win property by property on each part", () => {
    const scene = Scene.start(page(Relooked), { open: true }).givenChild(Dialog, shown);

    expect(classes(scene, "trigger")).toEqual(tokensOf(later.trigger, s.popupOpen));

    expect(classes(scene, "backdrop")).toEqual(tokensOf(rules.backdrop, later.backdrop, s.open));

    expect(classes(scene, "viewport")).toEqual(tokensOf(rules.viewport, later.viewport, s.open));

    expect(popupClasses(scene)).toEqual(tokensOf(later.popup, s.open));
    expect(classes(scene, "title")).toEqual(tokensOf(later.title));
    expect(classes(scene, "description")).toEqual(tokensOf(later.description));
    expect(classes(scene, "close")).toEqual(tokensOf(later.close));

    // Each later style sets only the property the first sets, so it replaces that class.
    for (const part of [
      "trigger",
      "backdrop",
      "viewport",
      "popup",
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

    expect(classes(scene, "popup")).toEqual(["after", ...tokensOf(s.popup, s.open)].sort());
  });

  it("lets the app replace the position this package gives the backdrop and the viewport", () => {
    const t = stylex.create({ fixed: { position: "fixed" }, absolute: { position: "absolute" } });
    const [fixed] = tokensOf(t.fixed);
    const [absolute] = tokensOf(t.absolute);

    // A dialog drawn in place, with `topLayer: false`, positions its layers against an ancestor.
    const InPlace = DialogStyle.styled(Dialog, { backdrop: t.absolute, viewport: t.absolute });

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
          onEmit: {
            RequestedOpen: () => undefined,
            RequestedClose: () => undefined,
            Settled: () => undefined,
          },
          view: (dialog) =>
            h.div(
              dialog
                .portal(h.dialog)
                ?.children(
                  dialog.backdrop(h.div.attr("data-testid", "backdrop")),
                  dialog.viewport(h.div.attr("data-testid", "viewport")),
                ),
            ),
        }),
    });

    const page = Scene.start(Page, { open: true });
    const card = Scene.start(Card, { open: true });

    for (const part of ["backdrop", "viewport"]) {
      expect(classes(page, part)).toContain(fixed);
      expect(classes(card, part)).toContain(absolute);
      expect(classes(card, part)).not.toContain(fixed);
    }
  });
});

const toolbar = (Styled: typeof Opener) =>
  Html.component({
    name: "Toolbar",
    props: Schema.Struct({ open: Schema.Boolean }),
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) =>
      h.div(
        Styled(h, { props: h.props }).attr("data-testid", "opener"),
        // The app's own builder, found by what it holds, with a class chained after the call.
        Styled(h, {
          props: h.props,
          element: h.button.attrs({ "data-testid": "chained", name: "delete" }),
        }).class("after"),
      ),
  });

const Toolbar = toolbar(Opener);

describe("DialogStyle.styledTrigger", () => {
  it("styles a detached trigger as the trigger part, by whether its dialog is open", () => {
    const scene = Scene.start(Toolbar, { open: false });

    expect(classes(scene, "opener")).toEqual(tokensOf(s.trigger));

    scene.props({ open: true });
    expect(classes(scene, "opener")).toEqual(tokensOf(s.trigger, s.popupOpen));
  });

  it("styles the builder the app passes as element, beside a class chained after the call", () => {
    const scene = Scene.start(Toolbar, { open: true });

    expect(scene.get(Locator.testId("chained")).attrs).toMatchObject({ name: "delete" });
    expect(scene.get(Locator.testId("opener")).attrs).not.toHaveProperty("name");

    expect(classes(scene, "chained")).toEqual(
      ["after", ...tokensOf(s.trigger, s.popupOpen)].sort(),
    );
  });

  it("lets a later styles object win property by property", () => {
    const scene = Scene.start(toolbar(RelookedOpener), { open: true });

    expect(classes(scene, "opener")).toEqual(tokensOf(later.trigger, s.popupOpen));
  });
});
