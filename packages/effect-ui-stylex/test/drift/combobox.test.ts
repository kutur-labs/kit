// What ComboboxStyle relies on that no type shows: the data attributes the view of
// @effect/ui-kit's Combobox writes on each part, which the State types are read from, and the
// inline declarations it writes, which `Owns` and `Leaves` hold. test/types/parts.ts checks the
// parts.
import { Combobox } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import { expect, it } from "vitest";

import { initialModel, observed } from "../scene.ts";
import { writes } from "./owns.ts";

const parts = [
  "inputGroup",
  "input",
  "trigger",
  "icon",
  "clear",
  "chips",
  "chip",
  "chipRemove",
  "label",
  "value",
  "backdrop",
  "positioner",
  "popup",
  "arrow",
  "list",
  "row",
  "item",
  "itemIndicator",
  "group",
  "groupLabel",
  "separator",
  "empty",
  "status",
] as const;

const items = [
  { value: "apple", label: "Apple", group: "pome" },
  { value: "pear", label: "Pear", group: "pome", disabled: true },
];

type Props = Parameters<typeof Combobox.init>[0];

const scene = (given: Partial<Props>, keepMounted = false) =>
  Scene.start(
    Combobox,
    { open: true, inputValue: "", items, ...given },
    {
      elements: Html,
      view: (combobox, h) =>
        h.div(
          combobox.label(h.div.attr("data-testid", "label")),
          combobox.inputGroup(h.div.attr("data-testid", "inputGroup")).children(
            combobox.chips(h.div.attr("data-testid", "chips")).children(
              combobox
                .chip({ element: h.div.attr("data-testid", "chip"), value: "apple" })
                .children(
                  combobox.chipRemove({
                    element: h.button.attr("data-testid", "chipRemove"),
                    value: "apple",
                  }),
                ),
              combobox.input(h.input.attr("data-testid", "input")),
            ),
            combobox.clear({ element: h.button.attr("data-testid", "clear"), keepMounted }),
            combobox
              .trigger(h.button.attr("data-testid", "trigger"))
              .children(
                combobox.value(h.span.attr("data-testid", "value")),
                combobox.icon(h.span.attr("data-testid", "icon")),
              ),
          ),
          combobox.backdrop(h.div.attr("data-testid", "backdrop")),
          combobox.positioner(h.div.attr("data-testid", "positioner")).children(
            combobox.popup(h.div.attr("data-testid", "popup")).children(
              combobox.arrow(h.div.attr("data-testid", "arrow")),
              combobox.status(h.div.attr("data-testid", "status")),
              combobox.empty(h.div.attr("data-testid", "empty")).children("No fruit"),
              combobox.list(h.div.attr("data-testid", "list")).children(
                combobox
                  .group({ element: h.div.attr("data-testid", "group"), group: "pome" })
                  .children(
                    combobox.groupLabel({
                      element: h.div.attr("data-testid", "groupLabel"),
                      group: "pome",
                    }),
                    combobox.row(h.div.attr("data-testid", "row")).children(
                      combobox
                        .item({ element: h.div.attr("data-testid", "item"), value: "apple" })
                        .children(
                          combobox.itemIndicator({
                            element: h.span.attr("data-testid", "itemIndicator"),
                            value: "apple",
                            keepMounted,
                          }),
                        ),
                      combobox.item({ element: h.div.attr("data-testid", "off"), value: "pear" }),
                    ),
                  ),
                combobox.separator(h.div.attr("data-testid", "separator")),
              ),
            ),
          ),
        ),
    },
  );

const rest = initialModel(Combobox, { open: false, inputValue: "", items });

const shown = { ...rest, mounted: true, started: true };

const placement = { side: "top", align: "end", anchorHidden: true, arrowUncentered: true };

// Every state the view draws a part in: its first frame open, open, with a value and without one,
// with the clear button and the indicator kept, disabled, read-only and required, with a form
// input beside the input, on each side and alignment, where the browser placed it, with no item
// left, with an item highlighted, closing and closed.
const scenes = () => [
  scene({}),
  scene({}).given(shown),
  scene({ value: "apple" }).given(shown),
  scene({ value: ["apple"], multiple: true }).given(shown),
  scene({}, true).given(shown),
  scene({ open: false, disabled: true, value: "apple" }),
  scene({ open: false, readOnly: true, required: true, name: "fruit" }),
  scene({ side: "top", align: "start" }),
  scene({ side: "left", align: "end" }),
  scene({ side: "right" }),
  scene({ side: "inline-start" }),
  scene({ side: "inline-end" }),
  scene({}).given({ ...shown, placement }),
  scene({ inputValue: "kiwi" }).given(shown),
  scene({}).given({ ...shown, active: "apple" }),
  scene({ open: false }).given(shown),
  scene({ open: false }),
];

// The disabled item is an item too.
const drawnAs = [...parts.map((part) => [part, part] as const), ["off", "item"] as const];

const seen = () => {
  // The trigger's `popupOpen` is read from `aria-expanded`.
  const found = Object.fromEntries(
    parts.map((part) => [part, observed(part === "trigger" ? ["aria-expanded"] : [])]),
  );

  for (const drawn of scenes()) {
    for (const [id, part] of drawnAs) {
      const element = drawn.query(Locator.testId(id));

      if (element !== undefined) found[part]?.add(element);
    }
  }

  return found;
};

it("@effect/ui-kit writes the attributes ComboboxStyle's states are read from", () => {
  const open = { "data-open": [""], "data-closed": [""] };
  const transition = { "data-starting-style": [""], "data-ending-style": [""] };
  const sides = ["bottom", "inline-end", "inline-start", "left", "right", "top"];
  const placed = { "data-side": sides, "data-align": ["center", "end", "start"] };
  const hidden = { "data-anchor-hidden": [""], "data-empty": [""] };
  const layer = { ...open, ...transition, ...placed, ...hidden };
  const found = seen();

  // The data-combobox-* attributes are how a combobox finds its own elements: each holds the
  // combobox's own id, which ends as its popup's does, and a chip's holds its value.
  const own = [
    scene({})
      .get(Locator.testId("popup"))
      .attrs?.["id"]?.replace(/-popup$/, "-combobox"),
  ];

  const control = {
    "data-popup-open": [""],
    "data-pressed": [""],
    "data-popup-side": sides,
    "data-list-empty": [""],
    "data-disabled": [""],
    "data-readonly": [""],
    "data-combobox-inside": own,
  };

  expect(own).toEqual([expect.stringMatching(/-combobox$/)]);

  expect(
    Object.fromEntries(parts.map((part) => [part, found[part]?.data()])),
    "The attributes Combobox's view writes changed. Read each State in src/combobox-style.ts and src/internal/combobox.ts from the new ones, and document a new one as a State field.",
  ).toEqual({
    inputGroup: { ...control, "data-placeholder": [""], "data-combobox-group": own },
    input: { ...control, "data-required": [""], "data-combobox-input": own },
    trigger: {
      ...control,
      "aria-expanded": ["false", "true"],
      "data-required": [""],
      "data-placeholder": [""],
      "data-combobox-trigger": own,
    },
    icon: { "data-popup-open": [""] },
    clear: {
      "data-popup-open": [""],
      "data-disabled": [""],
      "data-visible": [""],
      "data-combobox-inside": own,
    },
    chips: { "data-combobox-inside": own, "data-combobox-chips": own },
    chip: { "data-disabled": [""], "data-combobox-chip": ["apple"] },
    chipRemove: { "data-disabled": [""], "data-combobox-inside": own },
    label: {},
    value: { "data-placeholder": [""] },
    backdrop: { ...open, ...transition },
    positioner: { ...layer, "data-combobox-positioner": own },
    popup: layer,
    arrow: { ...open, ...transition, ...placed, "data-uncentered": [""] },
    list: { "data-empty": [""] },
    row: {},
    item: { "data-selected": [""], "data-highlighted": [""], "data-disabled": [""] },
    itemIndicator: {},
    group: {},
    groupLabel: {},
    // One value, so the separator has no state. A second one needs a State field.
    separator: { "data-orientation": ["horizontal"] },
    empty: {},
    status: {},
  });
});

it("@effect/ui-kit writes inline what Combobox's parts own or leave, and the custom properties they document", () => {
  const found = seen();

  expect(Object.fromEntries(parts.map((part) => [part, found[part]?.inline()]))).toEqual(
    writes<"Combobox">()({
      inputGroup: [],
      input: [],
      trigger: [],
      icon: [],
      clear: [],
      chips: [],
      chip: [],
      chipRemove: [],
      label: [],
      value: [],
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
      positioner: ["position", "inset", "margin"],
      popup: [],
      arrow: ["position", "left", "top"],
      list: [],
      row: [],
      item: [],
      itemIndicator: [],
      group: [],
      groupLabel: [],
      separator: [],
      empty: [],
      status: [],
    }),
  );

  expect(found["positioner"]?.custom()).toEqual(["--available-height", "--available-width"]);
});
