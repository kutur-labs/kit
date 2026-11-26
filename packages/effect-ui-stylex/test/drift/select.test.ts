// What SelectStyle relies on that no type shows: the data attributes the view of @effect/ui-kit's
// Select writes on each part, which the State types are read from, and the inline declarations it
// writes, which `Owns` keeps out of the parts' styles and `Leaves` names where a part's styles
// set them in other states. test/types/parts.ts checks the parts, and
// test/browser/select.test.ts what the mount writes.
import { Select } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import { expect, it } from "vitest";

import { initialModel, observed } from "../scene.ts";
import { writes } from "./owns.ts";

const parts = [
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
] as const;

const items = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark", disabled: true },
];

type Props = Omit<Parameters<typeof Select.init>[0], "items">;

// `listed` draws the items in a `list` part: the popup is the scroller without one.
const scene = (props: Props, listed = true) =>
  Scene.start(
    Select,
    { ...props, items },
    {
      elements: Html,
      view: (select, h) => {
        const options = items.map(({ value }) =>
          select
            .item({ element: h.div.attr("data-testid", "item"), value })
            .children(
              select.itemText(h.div.attr("data-testid", "itemText")),
              select.itemIndicator({ element: h.span.attr("data-testid", "itemIndicator"), value }),
            ),
        );

        return h.div(
          select.label(h.div.attr("data-testid", "label")),
          select
            .trigger(h.button.attr("data-testid", "trigger"))
            .children(
              select.value(h.span.attr("data-testid", "value")),
              select.icon(h.span.attr("data-testid", "icon")),
            ),
          select.backdrop(h.div.attr("data-testid", "backdrop")),
          select.positioner(h.div.attr("data-testid", "positioner")).children(
            select.popup(h.div.attr("data-testid", "popup")).children(
              select.arrow(h.div.attr("data-testid", "arrow")),
              select.scrollUpArrow({
                element: h.div.attr("data-testid", "scrollUpArrow"),
                keepMounted: true,
              }),
              listed
                ? select.list(h.div.attr("data-testid", "list")).children(
                    select
                      .group({ element: h.div.attr("data-testid", "group"), group: "themes" })
                      .children(
                        select.groupLabel({
                          element: h.div.attr("data-testid", "groupLabel"),
                          group: "themes",
                        }),
                        options,
                      ),
                    select.separator(h.div.attr("data-testid", "separator")),
                  )
                : options,
              select.scrollDownArrow({
                element: h.div.attr("data-testid", "scrollDownArrow"),
                keepMounted: true,
              }),
            ),
          ),
        );
      },
    },
  );

const rest = initialModel(Select, { open: false, items });

// The popup showed its first frame.
const shown = { ...rest, mounted: true, started: true };

// Next to the trigger, not over it.
const beside = { alignItemWithTrigger: false };

// Every state the view draws a part in: closed, its first frame open, open over the trigger with
// and without a list, next to it in each phase, side and alignment, where the browser placed it, with an
// item selected and one highlighted, scrolled, closing, disabled, read-only and required with a
// form input, and drawn in place.
const scenes = () => [
  scene({ open: false, value: "light" }),
  scene({ open: true }),
  scene({ open: true, value: "light" }).given({ ...shown, active: "dark" }),
  scene({ open: true }, false).given(shown),
  scene({ open: true, ...beside }),
  scene({ open: true, ...beside }).given(shown),
  scene({ open: false, ...beside }).given(shown),
  scene({ open: true, ...beside, side: "top", align: "start" }).given(shown),
  scene({ open: true, ...beside, side: "left", align: "end" }).given(shown),
  scene({ open: true, ...beside, side: "right" }).given(shown),
  scene({ open: true, ...beside, side: "inline-start" }).given(shown),
  scene({ open: true, ...beside, side: "inline-end" }).given(shown),
  scene({ open: true }).given({
    ...shown,
    fellBack: true,
    placement: { side: "top", align: "end", anchorHidden: true, arrowUncentered: true },
  }),
  scene({ open: true }).given({ ...shown, scrollUp: true, scrollDown: true }),
  scene({ open: false }).given(shown),
  scene({ open: false, disabled: true, readOnly: true, required: true, name: "theme" }),
  scene({ open: false, topLayer: false }),
];

const seen = () => {
  // The trigger's `popupOpen` is read from `aria-expanded`.
  const found = Object.fromEntries(
    parts.map((part) => [part, observed(part === "trigger" ? ["aria-expanded"] : [])]),
  );

  for (const drawn of scenes()) {
    for (const part of parts) {
      for (const element of drawn.all(Locator.testId(part))) found[part]?.add(element);
    }
  }

  return found;
};

it("@effect/ui-kit writes the attributes SelectStyle's states are read from", () => {
  const transition = {
    "data-open": [""],
    "data-closed": [""],
    "data-starting-style": [""],
    "data-ending-style": [""],
  };

  const side = ["bottom", "inline-end", "inline-start", "left", "none", "right", "top"];
  const placed = { ...transition, "data-side": side, "data-align": ["center", "end", "start"] };
  const found = seen();

  expect(
    Object.fromEntries(parts.map((part) => [part, found[part]?.data()])),
    "The attributes Select's view writes changed. Read each State in src/select-style.ts from the new ones, and document a new one as a State field.",
  ).toEqual({
    label: {},
    trigger: {
      "aria-expanded": ["false", "true"],
      "data-popup-open": [""],
      "data-pressed": [""],
      // Never `none`: the side the popup would be on next to the trigger.
      "data-popup-side": side.filter((value) => value !== "none"),
      "data-disabled": [""],
      "data-readonly": [""],
      "data-required": [""],
      "data-placeholder": [""],
    },
    // data-select-value, data-select-item-text and data-select-scroll-arrow are how the select
    // finds its own elements.
    value: { "data-select-value": [""], "data-placeholder": [""] },
    icon: { "data-popup-open": [""] },
    backdrop: transition,
    positioner: { ...placed, "data-anchor-hidden": [""] },
    popup: placed,
    list: {},
    // Not drawn over the trigger, so never `none`.
    arrow: {
      ...placed,
      "data-side": side.filter((value) => value !== "none"),
      "data-uncentered": [""],
    },
    item: { "data-selected": [""], "data-highlighted": [""], "data-disabled": [""] },
    itemText: { "data-select-item-text": [""] },
    itemIndicator: {},
    group: {},
    groupLabel: {},
    // SelectStyle gives the separator no state for an attribute with one value.
    separator: { "data-orientation": ["horizontal"] },
    scrollUpArrow: {
      "data-select-scroll-arrow": ["up"],
      "data-direction": ["up"],
      "data-side": side,
      "data-visible": [""],
    },
    scrollDownArrow: {
      "data-select-scroll-arrow": ["down"],
      "data-direction": ["down"],
      "data-side": side,
      "data-visible": [""],
    },
  });
});

it("@effect/ui-kit writes inline what Select's parts own or leave, and the custom properties they document", () => {
  const found = seen();

  expect(Object.fromEntries(parts.map((part) => [part, found[part]?.inline()]))).toEqual(
    writes<"Select">()({
      label: [],
      trigger: [],
      value: [],
      icon: [],
      backdrop: [
        "position",
        "inset",
        "width",
        "height",
        "maxWidth",
        "maxHeight",
        "margin",
        "userSelect",
        "WebkitUserSelect",
        "pointerEvents",
      ],
      // `margin` next to the trigger, and the two sides over it.
      positioner: ["position", "inset", "margin", "marginLeft", "marginRight"],
      popup: ["position", "maxHeight", "overflowX", "overflowY", "scrollbarWidth"],
      list: ["position", "maxHeight", "overflowX", "overflowY", "scrollbarWidth"],
      arrow: ["position", "left", "top"],
      item: [],
      itemText: [],
      itemIndicator: [],
      group: [],
      groupLabel: [],
      separator: [],
      scrollUpArrow: ["position"],
      scrollDownArrow: ["position"],
    }),
  );

  expect(found["positioner"]?.custom()).toEqual(["--available-height", "--available-width"]);
});

it("@effect/ui-kit writes the scroller's box only while the popup is laid over the trigger", () => {
  const inlineOf = (drawn: Scene.Steps.Any, part: string) => {
    const found = observed();

    found.add(drawn.get(Locator.testId(part)));

    return found.inline();
  };

  const scroller = ["maxHeight", "overflowX", "overflowY", "position", "scrollbarWidth"];
  const over = scene({ open: true }).given(shown);
  const overWithoutList = scene({ open: true }, false).given(shown);
  const next = scene({ open: true, ...beside }).given(shown);

  // What SelectStyle's Styles says of `popup` and `list`, and why `Leaves` holds these.
  expect(inlineOf(over, "list")).toEqual(scroller);
  expect(inlineOf(over, "popup")).toEqual([]);
  expect(inlineOf(overWithoutList, "popup")).toEqual(scroller);
  expect(inlineOf(next, "list")).toEqual([]);
  expect(inlineOf(next, "popup")).toEqual([]);
  // And of the positioner's margins: the block ones are the app's while it is over the trigger.
  expect(inlineOf(over, "positioner")).toEqual(["inset", "marginLeft", "marginRight", "position"]);
  expect(inlineOf(next, "positioner")).toEqual(["inset", "margin", "position"]);
});

it("@effect/ui-kit draws the backdrop and the positioner as manual popovers, and hides them drawn in place", () => {
  const attrsOf = (props: Props, part: string) => scene(props).get(Locator.testId(part)).attrs;

  // What SelectStyle gives both the shared reset for a popover's box for.
  for (const part of ["backdrop", "positioner"]) {
    expect(attrsOf({ open: true }, part)).toMatchObject({ popover: "manual" });
    expect(attrsOf({ open: false, topLayer: false }, part)).toMatchObject({ hidden: "" });
    expect(attrsOf({ open: false, topLayer: false }, part)).not.toHaveProperty("popover");
  }
});
