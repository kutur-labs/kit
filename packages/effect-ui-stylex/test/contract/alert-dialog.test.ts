import { AlertDialog, Dialog } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { AlertDialogStyle } from "../../src/index.ts";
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

const transition = (state: AlertDialogStyle.BackdropState) => [
  state.open && s.open,
  state.transitionStatus === "starting" && s.starting,
  state.transitionStatus === "ending" && s.ending,
];

const nesting = (state: AlertDialogStyle.PopupState) => [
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
} satisfies AlertDialogStyle.Styles;

const Discard = AlertDialogStyle.styled(AlertDialog, look);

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
} satisfies AlertDialogStyle.Styles;

const Relooked = AlertDialogStyle.styled(AlertDialog, look, relook);

const Props = Schema.Struct({ open: Schema.Boolean, keepMounted: Schema.optional(Schema.Boolean) });

const page = (Styled: typeof Discard) =>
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
        view: (alertDialog) =>
          h.div(
            alertDialog.trigger(h.button.attr("data-testid", "trigger")).children("Discard"),
            alertDialog.portal(h.dialog.attr("data-testid", "portal"))?.children(
              alertDialog.backdrop(h.div.attr("data-testid", "backdrop")),
              alertDialog.viewport(h.div.attr("data-testid", "viewport")).children(
                alertDialog
                  .popup(h.div.class("before").attr("data-testid", "popup"))
                  .class("after")
                  .children(
                    alertDialog.title(h.h2.attr("data-testid", "title")).children("Discard?"),
                    alertDialog
                      .description(h.p.attr("data-testid", "description"))
                      .children("You cannot undo this."),
                    alertDialog.close(h.button.attr("data-testid", "close")).children("Cancel"),
                  ),
              ),
            ),
          ),
      }),
  });

const Page = page(Discard);

// An AlertDialog draws a Dialog, so a Scene names its child `Dialog`.
const closed = initialModel(Dialog, { open: false });

const shown = { ...closed, mounted: true, started: true };

const classes = (scene: Scene.Steps.Any, id: string) => classesOf(scene.get(Locator.testId(id)));

// The popup's classes, without the class the app chained on the part's result.
const popupClasses = (scene: Scene.Steps.Any) =>
  classes(scene, "popup").filter((token) => token !== "after");

describe("AlertDialogStyle.styled", () => {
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
  ])(
    "styles each part of an alert dialog in $phase",
    ({ props, model, trigger, layers, inside = [] }) => {
      const scene = Scene.start(Page, props).givenChild(Dialog, model);

      expect(classes(scene, "trigger")).toEqual(tokensOf(s.trigger, trigger));
      expect(classes(scene, "backdrop")).toEqual(tokensOf(rules.backdrop, s.backdrop, layers));
      expect(classes(scene, "viewport")).toEqual(
        tokensOf(rules.viewport, s.viewport, layers, inside),
      );
      expect(popupClasses(scene)).toEqual(tokensOf(s.popup, layers, inside));
    },
  );

  it("styles an alert dialog drawn inside a dialog as nested, where no backdrop is drawn", () => {
    const scene = Scene.start(Page, { open: true })
      .givenChild(Dialog, shown)
      .shared(Dialog, { open: true });

    expect(classes(scene, "viewport")).toEqual(
      tokensOf(rules.viewport, s.viewport, s.open, s.nested),
    );
    expect(popupClasses(scene)).toEqual(tokensOf(s.popup, s.open, s.nested));
    expect(scene.query(Locator.testId("backdrop"))).toBeUndefined();
  });

  it("gives the parts without state their own styles, and leaves the portal an alert dialog without a class", () => {
    const scene = Scene.start(Page, { open: true });

    expect(classes(scene, "title")).toEqual(tokensOf(s.title));
    expect(classes(scene, "description")).toEqual(tokensOf(s.description));
    expect(classes(scene, "close")).toEqual(tokensOf(s.close));
    expect(classes(scene, "portal")).toEqual([]);
    // What AlertDialog adds to a Dialog's portal, after the parts this package wraps.
    expect(scene.get(Locator.testId("portal")).attrs).toMatchObject({ role: "alertdialog" });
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
});
