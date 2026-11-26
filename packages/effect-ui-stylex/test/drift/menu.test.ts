// What MenuStyle relies on that no type shows: the data attributes the view of @effect/ui-kit's
// Menu writes on each part, on a MenuTrigger and on a ContextMenu's parts, which the State types
// are read from, and the inline declarations it writes, which `Owns` and `Leaves` hold.
// test/types/parts.ts checks the parts. The viewport's `data-current` and `data-previous`
// containers get their transition attributes from a mount, which a Scene does not run.
import { ContextMenu, Menu, MenuTrigger } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import { Schema } from "effect";
import { expect, it } from "vitest";

import { initialModel, observed } from "../scene.ts";
import { writes } from "./owns.ts";

const parts = [
  "trigger",
  "contextTrigger",
  "submenuTrigger",
  "backdrop",
  "positioner",
  "popup",
  "list",
  "arrow",
  "viewport",
  "item",
  "linkItem",
  "checkboxItem",
  "checkboxItemIndicator",
  "radioGroup",
  "radioItem",
  "radioItemIndicator",
  "group",
  "groupLabel",
  "separator",
  "input",
  "clear",
  "empty",
] as const;

const items = [
  { value: "copy", label: "Copy" },
  { value: "docs", label: "Docs" },
  { value: "wrap", label: "Wrap lines" },
  { value: "left", label: "Left" },
  { value: "share", label: "Share" },
];

const targets = [{ value: "email", label: "Email" }];

type Props = Parameters<typeof Menu.init>[0];

// What the view draws besides the props: the items' own state, which the app holds, and the
// submenu's props.
type Drawn = Readonly<{
  wrap?: boolean;
  align?: string | null;
  keepMounted?: boolean;
  triggerDisabled?: boolean;
  share?: Partial<Props>;
}>;

const scene = (
  given: Partial<Props>,
  {
    wrap = false,
    align = null,
    keepMounted = false,
    triggerDisabled = false,
    share = {},
  }: Drawn = {},
) => {
  const props = { open: true, items, ...given };

  return Scene.start(Menu, props, {
    elements: Html,
    view: (menu, h) =>
      h.div(
        // The menu knows a trigger by the id on the builder it gets.
        menu.trigger({
          element: h.button.attrs({ id: "edit", "data-testid": "trigger" }),
          disabled: triggerDisabled,
        }),
        menu.contextTrigger(h.div.attrs({ id: "area", "data-testid": "contextTrigger" })),
        menu.backdrop(h.div.attr("data-testid", "backdrop")),
        menu.positioner(h.div.attr("data-testid", "positioner")).children(
          menu.popup(h.div.attr("data-testid", "popup")).children(
            menu.arrow(h.div.attr("data-testid", "arrow")),
            menu.input(h.input.attr("data-testid", "input")),
            menu.clear(h.button.attr("data-testid", "clear")),
            menu.viewport(h.div.attr("data-testid", "viewport")).children(
              menu.list(h.div.attr("data-testid", "list")).children(
                menu.item({ element: h.div.attr("data-testid", "item"), value: "copy" }),
                menu.linkItem({ element: h.a.attr("data-testid", "linkItem"), value: "docs" }),
                menu.separator(h.div.attr("data-testid", "separator")),
                menu.group({ element: h.div.attr("data-testid", "group"), group: "view" }).children(
                  menu.groupLabel({
                    element: h.div.attr("data-testid", "groupLabel"),
                    group: "view",
                  }),
                  menu
                    .checkboxItem({
                      element: h.div.attr("data-testid", "checkboxItem"),
                      value: "wrap",
                      checked: wrap,
                    })
                    .children(
                      menu.checkboxItemIndicator({
                        element: h.span.attr("data-testid", "checkboxItemIndicator"),
                        value: "wrap",
                        keepMounted,
                      }),
                    ),
                  menu
                    .radioGroup({ element: h.div.attr("data-testid", "radioGroup"), value: align })
                    .children(
                      menu
                        .radioItem({
                          element: h.div.attr("data-testid", "radioItem"),
                          value: "left",
                        })
                        .children(
                          menu.radioItemIndicator({
                            element: h.span.attr("data-testid", "radioItemIndicator"),
                            value: "left",
                            keepMounted,
                          }),
                        ),
                    ),
                ),
                menu.empty(h.div.attr("data-testid", "empty")),
                // A submenu is a second Menu, drawn inside the parent's popup. Its trigger is
                // drawn on its own here, not on the parent's item, so that it shows what the part
                // itself writes.
                Menu(h, {
                  key: "share",
                  props: { open: false, items: targets, parentItem: "share", ...share },
                  view: (submenu) =>
                    h.div(
                      submenu.submenuTrigger(h.div.attr("data-testid", "submenuTrigger")),
                      submenu.backdrop(h.div.attr("data-testid", "nested backdrop")),
                      submenu
                        .positioner(h.div.attr("data-testid", "nested positioner"))
                        .children(submenu.popup(h.div.attr("data-testid", "nested popup"))),
                    ),
                }),
              ),
            ),
          ),
        ),
      ),
  });
};

const rest = initialModel(Menu, { open: false, items });

const shown = { ...rest, mounted: true, started: true };

// Open for the trigger by a press on it.
const pressed = { ...shown, trigger: "edit", reason: "trigger-press" };

const placement = { side: "top", align: "end", anchorHidden: true, arrowUncentered: true };

// Every state the view draws a part in: its first frame open, open by a press, by hover and from
// the context area, disabled as a whole and by the trigger's option, on each side and alignment,
// where the browser placed it, each change that skips its transition, moving to another trigger,
// lying across, with each item highlighted, checked, filtered out and with no match, with the
// input highlighted, with its submenu open and disabled, closing and closed.
const scenes = () => [
  scene({}),
  scene({}).given(pressed),
  scene({}).given({ ...pressed, reason: "trigger-hover" }),
  scene({}).given({
    ...shown,
    context: true,
    trigger: "area",
    point: { x: 8, y: 8, width: 0, height: 0 },
  }),
  scene({ open: false, disabled: true, query: "c" }, { keepMounted: true }),
  scene({ open: false }, { triggerDisabled: true }),
  scene({ side: "top", align: "start" }),
  scene({ side: "left", align: "end" }),
  scene({ side: "right" }),
  scene({ side: "inline-start" }),
  scene({ side: "inline-end" }),
  scene({}).given({ ...shown, placement }),
  scene({}).given({ ...shown, instant: "click" }),
  scene({ open: false }).given({ ...shown, instant: "dismiss" }),
  scene({}).given({ ...shown, instant: "trigger-change" }),
  scene({}).given({ ...shown, instant: "group" }),
  scene({}).given({ ...shown, transitioning: true, direction: "right down" }),
  scene({ orientation: "horizontal" }),
  scene({}).given({ ...shown, active: "copy" }),
  scene({}).given({ ...shown, active: "docs" }),
  scene({}).given({ ...shown, active: "wrap" }),
  scene({}, { wrap: true, align: "left" }).given({ ...shown, active: "left" }),
  scene({}, { keepMounted: true }),
  scene({ query: "share" }),
  scene({ query: "nothing" }),
  scene({ query: "" }).given({ ...shown, inputFocused: true }),
  scene({}, { share: { open: true } }).given(shown),
  scene({}, { share: { disabled: true } }).given(shown),
  scene({ open: false }).given(shown),
  scene({ open: false }),
];

// The elements of the submenu are parts of a Menu too.
const drawnAs = [
  ...parts.map((part) => [part, part] as const),
  ["nested backdrop", "backdrop"] as const,
  ["nested positioner", "positioner"] as const,
  ["nested popup", "popup"] as const,
];

// A trigger's `popupOpen` is read from `aria-expanded`.
const also = (part: string) =>
  part === "trigger" || part === "submenuTrigger" ? ["aria-expanded"] : [];

const seen = () => {
  const found = Object.fromEntries(parts.map((part) => [part, observed(also(part))]));

  for (const drawn of scenes()) {
    for (const [id, part] of drawnAs) {
      const element = drawn.query(Locator.testId(id));

      if (element !== undefined) found[part]?.add(element);
    }
  }

  return found;
};

const idOf = (drawn: Scene.Steps.Any, id: string) => drawn.get(Locator.testId(id)).attrs?.["id"];

it("@effect/ui-kit writes the attributes MenuStyle's states are read from", () => {
  const open = { "data-open": [""], "data-closed": [""] };
  const transition = { "data-starting-style": [""], "data-ending-style": [""] };

  const placed = {
    "data-side": ["bottom", "inline-end", "inline-start", "left", "right", "top"],
    "data-align": ["center", "end", "start"],
  };

  const instant = { "data-instant": ["click", "dismiss", "group", "trigger-change"] };
  const expanded = { "aria-expanded": ["false", "true"], "data-popup-open": [""] };
  const item = { "data-highlighted": [""], "data-disabled": [""] };
  const checked = { "data-checked": [""], "data-unchecked": [""] };
  const found = seen();

  // data-menu-trigger, data-menu-context and data-menu-active are how a menu finds its own
  // triggers, and data-menu-popup, data-menu-viewport and data-menu-item its other elements. The
  // first two hold the popup's id, and an item's its value.
  const drawn = scene({}, { share: { open: true } });
  const own = idOf(drawn, "popup");
  const nested = idOf(drawn, "nested popup");

  expect(
    Object.fromEntries(parts.map((part) => [part, found[part]?.data()])),
    "The attributes Menu's view writes changed. Read each State in src/menu-style.ts from the new ones, and document a new one as a State field.",
  ).toEqual({
    trigger: {
      ...expanded,
      "data-pressed": [""],
      "data-disabled": [""],
      "data-menu-trigger": [own],
      "data-menu-active": [""],
    },
    contextTrigger: {
      "data-popup-open": [""],
      "data-pressed": [""],
      "data-menu-context": [own],
      "data-menu-active": [""],
    },
    submenuTrigger: {
      ...expanded,
      "data-disabled": [""],
      "data-menu-trigger": [nested],
      "data-menu-active": [""],
    },
    backdrop: { ...open, ...transition },
    positioner: { ...open, ...transition, ...placed, ...instant, "data-anchor-hidden": [""] },
    popup: {
      ...open,
      ...transition,
      ...placed,
      ...instant,
      "data-nested": [""],
      "data-menu-popup": [""],
    },
    list: {},
    arrow: { ...open, ...transition, ...placed, "data-uncentered": [""] },
    // The direction is whatever the Model holds: the browser measures it.
    viewport: {
      ...instant,
      "data-transitioning": [""],
      "data-activation-direction": ["right down"],
      "data-menu-viewport": [""],
    },
    item: { ...item, "data-menu-item": ["copy"] },
    linkItem: { ...item, "data-menu-item": ["docs"] },
    checkboxItem: { ...item, ...checked, "data-menu-item": ["wrap"] },
    checkboxItemIndicator: { ...checked, "data-disabled": [""] },
    radioGroup: { "data-disabled": [""] },
    radioItem: { ...item, ...checked, "data-menu-item": ["left"] },
    radioItemIndicator: { ...checked, "data-disabled": [""] },
    group: {},
    groupLabel: {},
    separator: { "data-orientation": ["horizontal", "vertical"] },
    input: { "data-highlighted": [""] },
    clear: { "data-disabled": [""] },
    empty: {},
  });
});

it("@effect/ui-kit writes inline what Menu's parts own or leave, and the custom properties they document", () => {
  const found = seen();

  expect(Object.fromEntries(parts.map((part) => [part, found[part]?.inline()]))).toEqual(
    writes<"Menu">()({
      trigger: [],
      contextTrigger: ["WebkitTouchCallout"],
      submenuTrigger: [],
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
      positioner: ["position", "inset", "margin", "pointerEvents"],
      popup: [],
      list: [],
      arrow: ["position", "left", "top"],
      viewport: [],
      // `display: none`, on an item the filter leaves out.
      item: ["display"],
      linkItem: ["display"],
      checkboxItem: ["display"],
      checkboxItemIndicator: [],
      radioGroup: [],
      radioItem: ["display"],
      radioItemIndicator: [],
      group: [],
      groupLabel: [],
      separator: [],
      input: [],
      clear: [],
      empty: [],
    }),
  );

  expect(found["positioner"]?.custom()).toEqual(["--available-height", "--available-width"]);
});

it("@effect/ui-kit hides an item the filter leaves out, and a group without a match, with hidden", () => {
  const drawn = scene({ query: "copy" });
  const hidden = (id: string) => drawn.get(Locator.testId(id)).attrs?.["hidden"];

  expect({
    item: hidden("item"),
    linkItem: hidden("linkItem"),
    checkboxItem: hidden("checkboxItem"),
    radioItem: hidden("radioItem"),
    group: hidden("group"),
  }).toEqual({ item: undefined, linkItem: "", checkboxItem: "", radioItem: "", group: "" });

  expect(drawn.get(Locator.testId("linkItem")).attrs?.["style"]).toBe("display:none");
  expect(drawn.get(Locator.testId("item")).attrs?.["style"]).toBeUndefined();
});

// MenuTrigger and ContextMenu are view functions, so a component of the test's own draws them.
const Toolbar = Html.component({
  name: "Toolbar",
  props: Schema.Struct({ open: Schema.Boolean, disabled: Schema.optional(Schema.Boolean) }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    MenuTrigger(h, { props: { ...h.props, popupId: "edit" } }).attr("data-testid", "trigger"),
});

it("@effect/ui-kit writes on a MenuTrigger what it writes on the trigger part, and nothing inline", () => {
  const found = observed(["aria-expanded"]);

  for (const props of [{ open: false }, { open: true }, { open: false, disabled: true }]) {
    found.add(Scene.start(Toolbar, props).get(Locator.testId("trigger")));
  }

  expect(
    found.data(),
    "The attributes MenuTrigger writes changed. MenuStyle.styledTrigger reads the trigger part's State from them.",
  ).toEqual({
    "aria-expanded": ["false", "true"],
    "data-popup-open": [""],
    "data-pressed": [""],
    "data-disabled": [""],
    // The menu's id, which the menu finds its triggers by.
    "data-menu-trigger": ["edit"],
    "data-menu-active": [""],
  });

  expect({ trigger: found.inline() }).toEqual(writes<"Menu">()({ trigger: [] }));
});

const Canvas = Html.component({
  name: "Canvas",
  props: Schema.Struct({ open: Schema.Boolean }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    ContextMenu(h, {
      props: { ...h.props, items, id: "edit" },
      view: (menu) =>
        h.div(
          menu.trigger(h.div.attrs({ id: "area", "data-testid": "trigger" })),
          menu
            .positioner(h.div)
            .children(
              menu
                .popup(h.div.attr("data-testid", "popup"))
                .children(menu.item({ element: h.div.attr("data-testid", "item"), value: "copy" })),
            ),
        ),
    }),
});

it("@effect/ui-kit writes on a ContextMenu's trigger what it writes on a Menu's contextTrigger", () => {
  const found = observed();
  const atPointer = { ...shown, context: true, trigger: "area" };

  for (const drawn of [
    Scene.start(Canvas, { open: false }),
    Scene.start(Canvas, { open: true }).givenChild(Menu, atPointer),
  ]) {
    found.add(drawn.get(Locator.testId("trigger")));
  }

  expect(
    found.data(),
    "The attributes ContextMenu's trigger writes changed. MenuStyle.styledContext reads the contextTrigger part's State from them.",
  ).toEqual({
    "data-popup-open": [""],
    "data-pressed": [""],
    "data-menu-context": ["edit"],
    "data-menu-active": [""],
  });

  expect({ contextTrigger: found.inline() }).toEqual(
    writes<"Menu">()({ contextTrigger: ["WebkitTouchCallout"] }),
  );

  // The other parts are the Menu's own.
  const drawn = Scene.start(Canvas, { open: true });

  expect(drawn.get(Locator.testId("popup")).attrs).toHaveProperty("data-menu-popup");
  expect(drawn.get(Locator.testId("item")).attrs).toMatchObject({ "data-menu-item": "copy" });
});
