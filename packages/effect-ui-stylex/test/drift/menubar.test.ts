// What MenubarStyle relies on that no type shows: the data attributes the view of
// @effect/ui-kit's Menubar writes on the root, which State is read from, and that it writes no
// inline declaration the root's styles would lose to. test/types/parts.ts checks the parts.
import { Menubar } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import { expect, it } from "vitest";

import { initialModel, observed } from "../scene.ts";
import { writes } from "./owns.ts";

const scene = (props: Parameters<typeof Menubar.init>[0]) =>
  Scene.start(Menubar, props, {
    elements: Html,
    view: (menubar, h) => menubar.root(h.div.attr("data-testid", "root")),
  });

const root = Locator.testId("root");

const model = initialModel(Menubar, {});

// Every state the view draws the root in: both orientations, modal or not, disabled, with a menu
// open, and with a menu that is open for no trigger of the bar.
const scenes = () => [
  scene({}),
  scene({ orientation: "vertical", modal: false }),
  scene({ orientation: "horizontal", disabled: true }),
  scene({}).given({ ...model, menus: [{ open: true, trigger: "file" }], tracked: true }),
  scene({}).given({ ...model, menus: [{ open: true, trigger: null }] }),
];

const seen = () => {
  const found = observed();

  for (const drawn of scenes()) found.add(drawn.get(root));

  return found;
};

it("@effect/ui-kit writes the data attributes MenubarStyle's State is read from", () => {
  expect(
    seen().data(),
    "The data attributes Menubar's view writes changed. Read State in src/menubar-style.ts from the new ones, with every value an enumerated one takes, and document a new one as a State field.",
  ).toEqual({
    "data-orientation": ["horizontal", "vertical"],
    "data-modal": [""],
    "data-has-submenu-open": [""],
  });

  // The flags are absent in the other states, so the record above holds both.
  const plain = scene({ modal: false }).get(root).attrs;

  expect(plain).not.toHaveProperty("data-modal");
  expect(plain).not.toHaveProperty("data-has-submenu-open");
});

it("@effect/ui-kit's view writes no inline style on Menubar's root, which owns nothing", () => {
  expect({ root: seen().inline() }).toEqual(writes<"Menubar">()({ root: [] }));
});
