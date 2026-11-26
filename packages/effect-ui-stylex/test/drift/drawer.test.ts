// What DrawerStyle relies on that no type shows: the data attributes the views of @effect/ui-kit's
// Drawer and DrawerProvider write on each part, which the State types are read from, and the
// inline declarations they write, which `Owns` keeps out of the parts' styles.
// test/types/parts.ts checks the parts.
import { Dialog, Drawer, DrawerProvider } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import { expect, it } from "vitest";

import { initialModel, observed } from "../scene.ts";
import { writes } from "./owns.ts";

const parts = [
  "trigger",
  "portal",
  "backdrop",
  "viewport",
  "popup",
  "content",
  "title",
  "description",
  "close",
  "swipeArea",
  "snapTrigger",
  "snapStatus",
] as const;

type Props = Parameters<typeof Drawer.init>[0];

// `area` is what the test passes the swipe area beside its element.
const scene = (props: Props, area: Readonly<{ disabled?: boolean }> = {}) =>
  Scene.start(Drawer, props, {
    elements: Html,
    view: (drawer, h) =>
      h.div(
        drawer.trigger(h.button.attr("data-testid", "trigger")),
        drawer.swipeArea({ ...area, element: h.div.attr("data-testid", "swipeArea") }),
        drawer
          .portal(h.dialog.attr("data-testid", "portal"))
          ?.children(
            drawer.backdrop(h.div.attr("data-testid", "backdrop")),
            drawer
              .viewport(h.div.attr("data-testid", "viewport"))
              .children(
                drawer
                  .popup(h.div.attr("data-testid", "popup"))
                  .children(
                    drawer.snapTrigger(h.button.attr("data-testid", "snapTrigger")),
                    drawer.snapStatus(h.div.attr("data-testid", "snapStatus")),
                    drawer.title(h.h2.attr("data-testid", "title")),
                    drawer.description(h.p.attr("data-testid", "description")),
                    drawer.content(h.div.attr("data-testid", "content")),
                    drawer.close(h.button.attr("data-testid", "close")),
                  ),
              ),
          ),
      ),
  });

const rest = initialModel(Drawer, { open: false });

// The Model of the Dialog a drawer draws, once it showed its first frame.
const shown = { ...initialModel(Dialog, { open: false }), mounted: true, started: true };

// The drawer's id, which its popup and its backdrop hold for @effect/ui-kit to find them by.
const drawerId = scene({ open: true }).get(Locator.testId("popup")).attrs?.["data-drawer-popup"];

// The key of the drawer's first swipe area, which the Model names while a swipe on that area runs.
// No attribute holds it: @effect/ui makes it as it makes the drawer's id, from the name
// `swipe-area`, with the hyphen escaped, and the area's index.
const areaKey = drawerId?.replace(/drawer$/, "swipe_19_area-0");

// Every state the view draws a part in: closed, its first frame open, open, swiped from its popup
// and from the area, dismissed by a swipe, in each direction, at its full and at half height,
// with a drawer and a dialog open inside and one of them swiped, with its swipe area disabled,
// closing, and nested with its backdrop forced.
const scenes = () => [
  scene({ open: false }),
  scene({ open: true }),
  scene({ open: true }).givenChild(Dialog, shown),
  scene({ open: true })
    .given({ ...rest, swiping: true })
    .givenChild(Dialog, shown),
  scene({ open: true })
    .given({ ...rest, area: areaKey })
    .givenChild(Dialog, shown),
  scene({ open: false })
    .given({ ...rest, dismissed: true })
    .givenChild(Dialog, shown),
  scene({ open: true, swipeDirection: "up" }),
  scene({ open: true, swipeDirection: "left" }),
  scene({ open: true, swipeDirection: "right" }),
  scene({ open: true, snapPoints: [0.5, 1], snapPoint: 1 }),
  scene({ open: true, snapPoints: [0.5, 1], snapPoint: 0.5 }).given({
    ...rest,
    height: 400,
    viewport: 800,
  }),
  scene({ open: true })
    .given({ ...rest, nestedOpen: 1, nestedSwiping: true, nestedHeight: 300 })
    .givenChild(Dialog, { ...shown, nestedOpen: 2 }),
  scene({ open: false }, { disabled: true }),
  scene({ open: false }).givenChild(Dialog, shown),
  scene({ open: true, forceRenderBackdrop: true })
    .givenChild(Dialog, shown)
    .shared(Dialog, { open: true }),
];

const seen = () => {
  // The trigger's `popupOpen` is read from `aria-expanded`.
  const found = Object.fromEntries(
    parts.map((part) => [part, observed(part === "trigger" ? ["aria-expanded"] : [])]),
  );

  for (const drawn of scenes()) {
    for (const part of parts) {
      const element = drawn.query(Locator.testId(part));

      if (element !== undefined) found[part]?.add(element);
    }
  }

  return found;
};

it("@effect/ui-kit writes the attributes DrawerStyle's states are read from", () => {
  const open = { "data-open": [""], "data-closed": [""] };
  const transition = { "data-starting-style": [""], "data-ending-style": [""] };
  const nesting = { "data-nested": [""], "data-nested-dialog-open": [""] };
  const swipe = { "data-swiping": [""], "data-swipe-dismiss": [""] };
  const directions = ["down", "left", "right", "up"];
  const found = seen();

  // data-dialog-trigger and data-dialog-backdrop are how the drawer's Dialog finds its own
  // elements: each holds the portal's id.
  const own = [scene({ open: true }).get(Locator.testId("portal")).attrs?.["id"]];

  expect(own).toEqual([expect.stringMatching(/\S/)]);
  expect(drawerId).toMatch(/drawer$/);

  expect(
    Object.fromEntries(parts.map((part) => [part, found[part]?.data()])),
    "The attributes Drawer's view writes changed. Read each State in src/drawer-style.ts from the new ones, and document a new one as a State field.",
  ).toEqual({
    trigger: {
      "aria-expanded": ["false", "true"],
      "data-popup-open": [""],
      "data-dialog-trigger": own,
    },
    portal: {},
    backdrop: {
      ...open,
      ...transition,
      ...swipe,
      "data-dialog-backdrop": own,
      "data-drawer-backdrop": [drawerId],
    },
    viewport: { ...open, ...transition, ...nesting },
    popup: {
      ...open,
      ...transition,
      ...nesting,
      ...swipe,
      "data-swipe-direction": directions,
      "data-expanded": [""],
      "data-nested-drawer-open": [""],
      "data-nested-drawer-swiping": [""],
      "data-drawer-popup": [drawerId],
    },
    // data-drawer-content is how a swipe finds where a mouse selects text instead.
    content: { "data-drawer-content": [""] },
    title: {},
    description: {},
    close: {},
    // Opposite to the drawer's direction unless the area names its own.
    swipeArea: {
      ...open,
      "data-disabled": [""],
      "data-swipe-direction": directions,
      "data-swiping": [""],
    },
    snapTrigger: { "data-disabled": [""] },
    snapStatus: {},
  });
});

it("@effect/ui-kit writes inline what Drawer's parts own, and the custom properties they document", () => {
  const found = seen();

  // The portal takes no styles: its whole box is reset inline.
  const styled = parts.filter((part) => part !== "portal");

  expect(Object.fromEntries(styled.map((part) => [part, found[part]?.inline()]))).toEqual(
    writes<"Drawer">()({
      trigger: [],
      backdrop: ["userSelect", "WebkitUserSelect", "pointerEvents"],
      viewport: ["pointerEvents"],
      popup: [],
      content: [],
      title: [],
      description: [],
      close: [],
      swipeArea: ["touchAction", "pointerEvents"],
      snapTrigger: [],
      snapStatus: [],
    }),
  );

  expect(found["backdrop"]?.custom()).toEqual(["--drawer-swipe-progress"]);

  expect(found["popup"]?.custom()).toEqual([
    "--drawer-frontmost-height",
    "--drawer-height",
    "--drawer-snap-point-offset",
    "--drawer-swipe-movement-x",
    "--drawer-swipe-movement-y",
    "--drawer-swipe-strength",
    "--nested-dialogs",
    "--nested-drawers",
  ]);
});

it("@effect/ui-kit resets the portal's whole box inline, in the top layer and in place", () => {
  const reset = [
    "background",
    "border",
    "color",
    "height",
    "inset",
    "margin",
    "maxHeight",
    "maxWidth",
    "overflow",
    "padding",
    "position",
    "width",
  ];

  // What DrawerStyle leaves the portal without styles for.
  for (const props of [
    { open: true },
    { open: true, topLayer: false },
    { open: false, keepMounted: true },
  ] as const) {
    const found = observed();

    found.add(scene(props).get(Locator.testId("portal")));

    expect(found.inline()).toEqual(reset);
  }
});

const provider = (active: boolean) =>
  Scene.start(
    DrawerProvider,
    {},
    {
      elements: Html,
      view: (drawerProvider, h) =>
        h.div(
          drawerProvider.indentBackground(h.div.attr("data-testid", "indentBackground")),
          drawerProvider.indent(h.div.attr("data-testid", "indent")),
        ),
    },
  ).given({ ...initialModel(DrawerProvider, {}), active });

it("@effect/ui-kit writes on a DrawerProvider's parts the attributes their state is read from, and nothing they own", () => {
  const found = { indent: observed(), indentBackground: observed() };

  for (const drawn of [provider(false), provider(true)]) {
    found.indent.add(drawn.get(Locator.testId("indent")));
    found.indentBackground.add(drawn.get(Locator.testId("indentBackground")));
  }

  const active = { "data-active": [""], "data-inactive": [""] };

  expect(
    { indent: found.indent.data(), indentBackground: found.indentBackground.data() },
    "The attributes DrawerProvider's view writes changed. Read IndentState in src/drawer-style.ts from the new ones.",
  ).toEqual({ indent: active, indentBackground: active });

  expect({
    indent: found.indent.inline(),
    indentBackground: found.indentBackground.inline(),
  }).toEqual(writes<"Drawer">()({ indent: [], indentBackground: [] }));

  expect(found.indent.custom()).toEqual(["--drawer-swipe-progress"]);
});
