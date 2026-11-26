// What AccordionStyle relies on that no type shows: the data attributes the views of
// @effect/ui-kit's Accordion and AccordionItem write on each part, which the State types are read
// from, and the inline declarations the Collapsible inside an item writes on its panel, which
// `Leaves` names. test/types/parts.ts checks the parts.
import { Accordion, AccordionItem, Collapsible } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import { expect, it } from "vitest";

import { initialModel, observed } from "../scene.ts";
import { writes } from "./owns.ts";

// AccordionItem's own `root` is `item` in AccordionStyle's `Styles`.
const parts = ["root", "item", "header", "trigger", "panel"] as const;

type Item = Parameters<typeof AccordionItem.init>[0];

const scene = (
  props: Parameters<typeof Accordion.init>[0],
  items: ReadonlyArray<Item>,
  loose: ReadonlyArray<Item> = [],
) =>
  Scene.start(Accordion, props, {
    elements: Html,
    view: (accordion, h) => {
      const drawn = (item: Item) =>
        AccordionItem(h, {
          key: item.value,
          props: item,
          view: (parts) =>
            parts
              .root(h.div.attr("data-testid", "item"))
              .children(
                parts
                  .header(h.h3.attr("data-testid", "header"))
                  .children(parts.trigger(h.button.attr("data-testid", "trigger"))),
                parts.panel(h.div.attr("data-testid", "panel")),
              ),
        });

      // The root numbers the items it holds, and no others.
      return h.div(
        accordion.root(h.div.attr("data-testid", "root")).children(items.map(drawn)),
        loose.map(drawn),
      );
    },
  });

const closed = initialModel(Collapsible, { open: false });

const shown = { ...closed, mounted: true, started: true };

// Every state the views draw a part in: three items of which one is open and one disabled, with
// the closed panels kept in the page; the other orientation; a disabled accordion; an item outside
// the root, with and without an `index` of its own; and one item, since a Scene sets the Model of
// one Collapsible only, in its first frame open, measured, closing, opened by find-in-page, closed
// and closed where find-in-page can reveal it.
const scenes = () => [
  scene({ value: ["a"], keepMounted: true }, [
    { value: "a" },
    { value: "b", disabled: true },
    { value: "c" },
  ]),
  scene({ value: ["a"], orientation: "horizontal" }, [{ value: "a" }, { value: "b" }]),
  scene({ value: [], disabled: true }, [{ value: "a" }]),
  scene({ value: ["a"] }, [], [{ value: "a" }]),
  scene({ value: ["a"] }, [], [{ value: "a", index: 7 }]),
  scene({ value: ["a"] }, [{ value: "a" }]).givenChild(Collapsible, closed),
  scene({ value: ["a"] }, [{ value: "a" }]).givenChild(Collapsible, {
    ...shown,
    size: { height: 120, width: 300 },
  }),
  scene({ value: [] }, [{ value: "a" }]).givenChild(Collapsible, { ...shown, ending: true }),
  scene({ value: ["a"] }, [{ value: "a" }]).givenChild(Collapsible, { ...shown, instant: true }),
  scene({ value: [] }, [{ value: "a" }]),
  scene({ value: [], hiddenUntilFound: true }, [{ value: "a" }]),
];

const seen = () => {
  const found = Object.fromEntries(parts.map((part) => [part, observed()]));

  for (const drawn of scenes()) {
    for (const part of parts) {
      for (const element of drawn.all(Locator.testId(part))) found[part]?.add(element);
    }
  }

  return found;
};

it("@effect/ui-kit writes the data attributes AccordionStyle's states are read from", () => {
  const root = { "data-orientation": ["horizontal", "vertical"], "data-disabled": [""] };

  const item = { ...root, "data-index": ["0", "1", "2", "7"] };

  const transition = { "data-starting-style": [""], "data-ending-style": [""] };

  const open = { "data-open": [""], "data-closed": [""] };

  const found = seen();

  expect(
    Object.fromEntries(parts.map((part) => [part, found[part]?.data()])),
    "The data attributes Accordion's or AccordionItem's view writes changed. Read each State in src/accordion-style.ts from the new ones, with every value an enumerated one takes, and document a new one as a State field.",
  ).toEqual({
    root,
    item: { ...item, ...open, ...transition },
    header: { ...item, ...open },
    trigger: { ...item, "data-panel-open": [""], ...transition },
    panel: { ...item, ...open, ...transition },
  });
});

it("@effect/ui-kit leaves an item without data-index where the root does not hold it", () => {
  const loose = scene({ value: ["a"] }, [], [{ value: "a" }]);

  for (const part of ["item", "header", "trigger", "panel"]) {
    expect(loose.get(Locator.testId(part)).attrs?.["data-index"]).toBeUndefined();
  }
});

it("@effect/ui-kit's view writes inline on the panel only what skips its transition", () => {
  const found = seen();

  expect(Object.fromEntries(parts.map((part) => [part, found[part]?.inline()]))).toEqual(
    writes<"Accordion">()({
      root: [],
      item: [],
      header: [],
      trigger: [],
      panel: ["animationDuration", "animationName", "transitionDuration"],
    }),
  );
});

it("@effect/ui-kit writes the panel's size as the custom properties its Styles documents", () => {
  expect(seen()["panel"]?.custom()).toEqual([
    "--accordion-panel-height",
    "--accordion-panel-width",
    "--collapsible-panel-height",
    "--collapsible-panel-width",
  ]);
});
