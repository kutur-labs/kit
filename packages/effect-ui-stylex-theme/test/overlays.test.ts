// The components that share a look or a layer, rendered: a Scene's view is data, so each case
// reads the classes a part gets from each of the two components that should agree.
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { DateTime, Schema } from "effect";
import { describe, expect, it } from "vitest";

import { AlertDialog } from "../src/alert-dialog.ts";
import { Calendar } from "../src/calendar.ts";
import { DatePicker } from "../src/date-picker.ts";
import { Dialog } from "../src/dialog.ts";
import { Drawer, DrawerProvider } from "../src/drawer.ts";
import { Popover, PopoverTrigger } from "../src/popover.ts";
import { PreviewCard, PreviewCardTrigger } from "../src/preview-card.ts";
import { classesOf, tokensOf } from "./scene.ts";

const styles = stylex.create({
  wide: { maxInlineSize: "40rem" },
  pill: { borderRadius: 9999 },
  plain: { backgroundColor: "transparent" },
  heavy: { fontWeight: 700 },
});

const dialogEvents = {
  RequestedOpen: () => undefined,
  RequestedClose: () => undefined,
  Settled: () => undefined,
};

const today = DateTime.makeUnsafe("2026-11-26T00:00:00Z");

const month = DateTime.makeUnsafe("2026-11-01T00:00:00Z");

// One layer for a dialog and an alert dialog, a drawer and its provider, a popover and a preview
// card and their detached triggers, and a calendar on the page and in a date picker.
const WideDialog = Dialog.restyle({ popup: styles.wide });

const WideAlertDialog = AlertDialog.restyle({ popup: styles.wide });

const drawerLayer = { indent: styles.plain };

const PlainProvider = DrawerProvider.restyle(drawerLayer);

const PillPopoverTrigger = PopoverTrigger.restyle({ trigger: styles.pill });

const PillPopover = Popover.restyle({ trigger: styles.pill });

const HeavyCardTrigger = PreviewCardTrigger.restyle({ trigger: styles.heavy });

const HeavyCard = PreviewCard.restyle({ trigger: styles.heavy });

const heavyDays = { day: styles.heavy };

const HeavyCalendar = Calendar.restyle(heavyDays);

const HeavyPicker = DatePicker.restyle({ calendar: heavyDays });

// Every pair drawn once, open where a part shows only then, each part under a test id.
const Page = Html.component({
  name: "Page",
  props: Schema.Struct({ layered: Schema.Boolean }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => {
    const layered = h.props.layered;

    return h.div(
      (layered ? WideDialog : Dialog)(h, {
        key: "dialog",
        props: { open: true },
        onEmit: dialogEvents,
        view: (dialog) =>
          h.div(
            dialog
              .portal(h.dialog)
              ?.children(
                dialog
                  .viewport(h.div)
                  .children(dialog.popup(h.div.attr("data-testid", "dialog-popup"))),
              ),
          ),
      }),
      (layered ? WideAlertDialog : AlertDialog)(h, {
        key: "alert",
        props: { open: true },
        onEmit: dialogEvents,
        view: (alertDialog) =>
          h.div(
            alertDialog
              .portal(h.dialog)
              ?.children(
                alertDialog
                  .viewport(h.div)
                  .children(alertDialog.popup(h.div.attr("data-testid", "alert-popup"))),
              ),
          ),
      }),
      (layered ? PlainProvider : DrawerProvider)(h, {
        key: "provider",
        props: {},
        view: (provider) => provider.indent(h.div.attr("data-testid", "indent")),
      }),
      (layered ? PillPopoverTrigger : PopoverTrigger)(h, {
        props: { open: false, popupId: "elsewhere" },
      }).attr("data-testid", "popover-opener"),
      (layered ? PillPopover : Popover)(h, {
        key: "popover",
        props: { open: false },
        onEmit: dialogEvents,
        view: (popover) =>
          popover.trigger({ element: h.button.attr("data-testid", "popover-trigger") }),
      }),
      (layered ? HeavyCardTrigger : PreviewCardTrigger)(h, {
        props: { open: false, popupId: "elsewhere" },
      }).attr("data-testid", "card-opener"),
      (layered ? HeavyCard : PreviewCard)(h, {
        key: "card",
        props: { open: false },
        onEmit: dialogEvents,
        view: (previewCard) =>
          previewCard.trigger({ element: h.a.attr("data-testid", "card-trigger") }),
      }),
      (layered ? HeavyCalendar : Calendar)(h, {
        key: "calendar",
        props: { value: null, month, today },
        onEmit: { Picked: () => undefined, RequestedMonth: () => undefined },
        view: (calendar) =>
          calendar.day({ element: h.button.attr("data-testid", "calendar-day"), date: today }),
      }),
      (layered ? HeavyPicker : DatePicker)(h, {
        key: "picker",
        props: { value: null, open: true, month, today },
        onEmit: {
          Picked: () => undefined,
          RequestedOpen: () => undefined,
          RequestedClose: () => undefined,
          RequestedMonth: () => undefined,
        },
        view: (picker) =>
          picker.day({ element: h.button.attr("data-testid", "picker-day"), date: today }),
      }),
    );
  },
});

const classes = (id: string, layered = false) =>
  classesOf(Scene.start(Page, { layered }).get(Locator.testId(id)));

const without = (all: ReadonlyArray<string>, some: ReadonlyArray<string>) =>
  all.filter((token) => !some.includes(token));

describe("components that share a look", () => {
  it("gives an alert dialog's popup the dialog's look, and a dialog's layer", () => {
    expect(classes("alert-popup")).not.toEqual([]);
    expect(classes("alert-popup")).toEqual(classes("dialog-popup"));
    expect(classes("alert-popup", true)).toEqual(classes("dialog-popup", true));
    expect(without(tokensOf(styles.wide), classes("alert-popup", true))).toEqual([]);
    expect(without(tokensOf(styles.wide), classes("alert-popup"))).toEqual(tokensOf(styles.wide));
  });

  it("shares one corner button between the dialog, the alert dialog and the drawer", () => {
    expect(AlertDialog.closeButton).toBe(Dialog.closeButton);
    expect(Drawer.closeButton).toBe(Dialog.closeButton);
  });

  it("gives a drawer provider the look and the layers of the drawer's styles", () => {
    const themed = classes("indent");

    expect(themed).not.toEqual([]);
    expect(without(tokensOf(styles.plain), classes("indent", true))).toEqual([]);
    expect(without(tokensOf(styles.plain), themed)).toEqual(tokensOf(styles.plain));
  });

  it.each([
    { name: "popover", layer: styles.pill },
    { name: "card", layer: styles.heavy },
  ])("gives a detached $name trigger the trigger part's look, from the same layer", (pair) => {
    const opener = `${pair.name}-opener`;
    const trigger = `${pair.name}-trigger`;

    expect(classes(opener)).not.toEqual([]);
    expect(classes(opener)).toEqual(classes(trigger));
    expect(classes(opener, true)).toEqual(classes(trigger, true));
    expect(without(tokensOf(pair.layer), classes(opener, true))).toEqual([]);
    expect(without(tokensOf(pair.layer), classes(opener))).toEqual(tokensOf(pair.layer));
  });

  it("gives a date picker's days the calendar's look, and a calendar's layer under calendar", () => {
    expect(classes("picker-day")).not.toEqual([]);
    expect(classes("picker-day")).toEqual(classes("calendar-day"));
    expect(classes("picker-day", true)).toEqual(classes("calendar-day", true));
    expect(without(tokensOf(styles.heavy), classes("picker-day", true))).toEqual([]);
  });
});
