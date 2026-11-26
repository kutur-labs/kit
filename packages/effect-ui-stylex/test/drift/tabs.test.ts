// What TabsStyle relies on that no type shows: the data attributes the view of @effect/ui-kit's
// Tabs writes on each part, which the State types are read from, and that it writes no inline
// declaration a part's styles would lose to. test/types/parts.ts checks the parts.
import { Tabs } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import { expect, it } from "vitest";

import { observed } from "../scene.ts";
import { writes } from "./owns.ts";

const parts = ["root", "list", "tab", "panel", "indicator"] as const;

const entries = [{ value: "a" }, { value: "b", disabled: true }, { value: "c" }];

type Props = Parameters<typeof Tabs.init>[0];

const scene = (props: Omit<Props, "tabs">) =>
  Scene.start(
    Tabs,
    { ...props, tabs: entries },
    {
      elements: Html,
      view: (tabs, h) =>
        tabs.root(h.div.attr("data-testid", "root")).children(
          tabs.list(h.div.attr("data-testid", "list")).children(
            entries.map(({ value }) =>
              tabs.tab({ element: h.button.attr("data-testid", "tab"), value }),
            ),
            tabs.indicator(h.span.attr("data-testid", "indicator")),
          ),
          entries.map(({ value }) =>
            tabs.panel({ element: h.div.attr("data-testid", "panel"), value }),
          ),
        ),
    },
  );

// Every state the view draws a part in: at rest in both orientations with the other panels kept
// mounted, and moving to a later and to an earlier tab in both, which starts one panel and ends
// another.
const scenes = () => [
  scene({ value: "a", keepMounted: true }),
  scene({ value: "a", orientation: "vertical" }),
  scene({ value: "a" }).props((props) => ({ ...props, value: "c" })),
  scene({ value: "c" }).props((props) => ({ ...props, value: "a" })),
  scene({ value: "a", orientation: "vertical" }).props((props) => ({ ...props, value: "c" })),
  scene({ value: "c", orientation: "vertical" }).props((props) => ({ ...props, value: "a" })),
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

it("@effect/ui-kit writes the data attributes TabsStyle's states are read from", () => {
  const common = {
    "data-orientation": ["horizontal", "vertical"],
    "data-activation-direction": ["down", "left", "none", "right", "up"],
  };

  const found = seen();

  expect(
    Object.fromEntries(parts.map((part) => [part, found[part]?.data()])),
    "The data attributes Tabs' view writes changed. Read each State in src/tabs-style.ts from the new ones, with every value an enumerated one takes, and document a new one as a State field.",
  ).toEqual({
    root: common,
    list: common,
    tab: { ...common, "data-active": [""], "data-disabled": [""] },
    panel: {
      ...common,
      "data-index": ["0", "1", "2"],
      "data-hidden": [""],
      "data-starting-style": [""],
      "data-ending-style": [""],
    },
    indicator: common,
  });
});

it("@effect/ui-kit's view writes no inline style on Tabs' parts, which own nothing", () => {
  const found = seen();

  expect(Object.fromEntries(parts.map((part) => [part, found[part]?.inline()]))).toEqual(
    writes<"Tabs">()({ root: [], list: [], tab: [], panel: [], indicator: [] }),
  );
});
