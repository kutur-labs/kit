// What AutocompleteStyle relies on that no type shows: the data attributes the view of
// @effect/ui-kit's Autocomplete writes on each part, which the State types are read from, and the
// inline declarations it writes, which `Owns` and `Leaves` hold. test/types/parts.ts checks the
// parts.
import { Autocomplete } from "@effect/ui-kit";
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
  "label",
  "value",
  "backdrop",
  "positioner",
  "popup",
  "arrow",
  "list",
  "row",
  "item",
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

type Props = Parameters<typeof Autocomplete.init>[0];

const scene = (given: Partial<Props>, keepMounted = false) =>
  Scene.start(
    Autocomplete,
    { open: true, value: "", items, ...given },
    {
      elements: Html,
      view: (autocomplete, h) =>
        h.div(
          autocomplete.label(h.div.attr("data-testid", "label")),
          autocomplete
            .inputGroup(h.div.attr("data-testid", "inputGroup"))
            .children(
              autocomplete.input(h.input.attr("data-testid", "input")),
              autocomplete.clear({ element: h.button.attr("data-testid", "clear"), keepMounted }),
              autocomplete
                .trigger(h.button.attr("data-testid", "trigger"))
                .children(
                  autocomplete.value(h.span.attr("data-testid", "value")),
                  autocomplete.icon(h.span.attr("data-testid", "icon")),
                ),
            ),
          autocomplete.backdrop(h.div.attr("data-testid", "backdrop")),
          autocomplete.positioner(h.div.attr("data-testid", "positioner")).children(
            autocomplete.popup(h.div.attr("data-testid", "popup")).children(
              autocomplete.arrow(h.div.attr("data-testid", "arrow")),
              autocomplete.status(h.div.attr("data-testid", "status")),
              autocomplete.empty(h.div.attr("data-testid", "empty")).children("No fruit"),
              autocomplete.list(h.div.attr("data-testid", "list")).children(
                autocomplete
                  .group({ element: h.div.attr("data-testid", "group"), group: "pome" })
                  .children(
                    autocomplete.groupLabel({
                      element: h.div.attr("data-testid", "groupLabel"),
                      group: "pome",
                    }),
                    autocomplete.row(h.div.attr("data-testid", "row")).children(
                      autocomplete.item({
                        element: h.div.attr("data-testid", "item"),
                        value: "apple",
                      }),
                      autocomplete.item({
                        element: h.div.attr("data-testid", "off"),
                        value: "pear",
                      }),
                    ),
                  ),
                autocomplete.separator(h.div.attr("data-testid", "separator")),
              ),
            ),
          ),
        ),
    },
  );

const rest = initialModel(Autocomplete, { open: false, value: "", items });

const shown = { ...rest, mounted: true, started: true };

const placement = { side: "top", align: "end", anchorHidden: true, arrowUncentered: true };

// Every state the view draws a part in: its first frame open, open, with text and without, with
// the clear button kept, disabled, read-only and required, on each side and alignment, where the
// browser placed it, with no item left, with an item highlighted, closing and closed.
const scenes = () => [
  scene({}),
  scene({}).given(shown),
  scene({ value: "app" }).given(shown),
  scene({}, true).given(shown),
  scene({ open: false, disabled: true, value: "app" }),
  scene({ open: false, readOnly: true, required: true, name: "fruit" }),
  scene({ side: "top", align: "start" }),
  scene({ side: "left", align: "end" }),
  scene({ side: "right" }),
  scene({ side: "inline-start" }),
  scene({ side: "inline-end" }),
  scene({}).given({ ...shown, placement }),
  scene({ value: "kiwi" }).given(shown),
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

it("@effect/ui-kit writes the attributes AutocompleteStyle's states are read from", () => {
  const open = { "data-open": [""], "data-closed": [""] };
  const transition = { "data-starting-style": [""], "data-ending-style": [""] };
  const sides = ["bottom", "inline-end", "inline-start", "left", "right", "top"];
  const placed = { "data-side": sides, "data-align": ["center", "end", "start"] };
  const hidden = { "data-anchor-hidden": [""], "data-empty": [""] };
  const layer = { ...open, ...transition, ...placed, ...hidden };
  const found = seen();

  // The data-combobox-* attributes are how an autocomplete finds its own elements: each holds the
  // autocomplete's own id, which ends as its popup's does.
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
    "The attributes Autocomplete's view writes changed. Read each State in src/autocomplete-style.ts and src/internal/combobox.ts from the new ones, and document a new one as a State field.",
  ).toEqual({
    // An autocomplete selects nothing, so nothing has data-placeholder and no item data-selected.
    inputGroup: { ...control, "data-combobox-group": own },
    input: { ...control, "data-required": [""], "data-combobox-input": own },
    trigger: {
      ...control,
      "aria-expanded": ["false", "true"],
      "data-required": [""],
      "data-combobox-trigger": own,
    },
    icon: { "data-popup-open": [""] },
    clear: {
      "data-popup-open": [""],
      "data-disabled": [""],
      "data-visible": [""],
      "data-combobox-inside": own,
    },
    label: {},
    value: {},
    backdrop: { ...open, ...transition },
    positioner: { ...layer, "data-combobox-positioner": own },
    popup: layer,
    arrow: { ...open, ...transition, ...placed, "data-uncentered": [""] },
    list: { "data-empty": [""] },
    row: {},
    item: { "data-highlighted": [""], "data-disabled": [""] },
    group: {},
    groupLabel: {},
    // One value, so the separator has no state. A second one needs a State field.
    separator: { "data-orientation": ["horizontal"] },
    empty: {},
    status: {},
  });
});

it("@effect/ui-kit writes inline what Autocomplete's parts own or leave, and the custom properties they document", () => {
  const found = seen();

  expect(Object.fromEntries(parts.map((part) => [part, found[part]?.inline()]))).toEqual(
    writes<"Autocomplete">()({
      inputGroup: [],
      input: [],
      trigger: [],
      icon: [],
      clear: [],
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
      group: [],
      groupLabel: [],
      separator: [],
      empty: [],
      status: [],
    }),
  );

  expect(found["positioner"]?.custom()).toEqual(["--available-height", "--available-width"]);
});
