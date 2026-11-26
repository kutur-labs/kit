// The CSS TabsStyle adds for Tabs to work, measured in a browser, where the cascade decides: a
// Scene shows the classes and not which of them wins.
import { Tabs } from "@effect/ui-kit";
import { BrowserHost, Html } from "@effect/ui/html";
import { it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect, Schema } from "effect";
import { expect } from "vitest";

import { TabsStyle } from "../../src/index.ts";

const s = stylex.create({
  grid: { display: "grid" },
  // A condition key of its own is another key than `display` to StyleX, which ranks it higher.
  media: { "@media (min-width: 1px)": { display: "grid" } },
  attribute: { ":is([data-hidden])": { display: "grid" } },
  indicator: { position: "absolute", insetBlockEnd: 0, inlineSize: 8, blockSize: 2 },
});

const entries = [{ value: "shown" }, { value: "kept" }];

const settings = (name: string, Sections: ReturnType<typeof TabsStyle.styled>) =>
  Html.component({ name, model: Schema.Struct({}), message: Schema.Never }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) =>
      Sections(h, {
        props: { value: "shown", tabs: entries, keepMounted: true },
        onEmit: { Selected: () => undefined },
        view: (tabs) =>
          tabs.root(h.div).children(
            tabs.list(h.div.attr("data-testid", "list")).children(
              entries.map(({ value }) => tabs.tab({ element: h.button, value }).children(value)),
              tabs.indicator(h.span.attr("data-testid", "indicator")),
            ),
            entries.map(({ value }) =>
              tabs.panel({ element: h.div.attr("data-testid", value), value })?.children(value),
            ),
          ),
      }),
  });

const container = Effect.acquireRelease(
  Effect.sync(() => document.body.appendChild(document.createElement("div"))),
  (element) => Effect.sync(() => element.remove()),
);

const displayOf = (root: Element, id: string) => {
  const element = root.querySelector(`[data-testid=${id}]`);

  return element === null ? "not drawn" : getComputedStyle(element).display;
};

const panels = [
  {
    display: "its styles",
    Sections: TabsStyle.styled(Tabs, { panel: s.grid }),
    shown: "grid",
  },
  {
    display: "its styles under a media query",
    Sections: TabsStyle.styled(Tabs, { panel: s.media }),
    shown: "grid",
  },
  {
    display: "its styles under an attribute condition",
    Sections: TabsStyle.styled(Tabs, { panel: s.attribute }),
    shown: "block",
  },
];

const Marked = TabsStyle.styled(Tabs, { indicator: s.indicator });

for (const [index, { display, Sections, shown }] of panels.entries()) {
  it.live(`a panel that is kept mounted stays hidden with a display from ${display}`, () =>
    Effect.gen(function* () {
      const root = yield* container;

      yield* BrowserHost.mountEffect(settings(`Kept${index}`, Sections), {}, root);

      expect(displayOf(root, "kept")).toBe("none");
      // The same styles show the active panel, so they would show this one too.
      expect(displayOf(root, "shown")).toBe(shown);
    }),
  );
}

it.live("the list is what an absolutely positioned indicator is placed against", () =>
  Effect.gen(function* () {
    const root = yield* container;

    yield* BrowserHost.mountEffect(settings("Marked", Marked), {}, root);

    const list = root.querySelector("[data-testid=list]");
    const indicator = root.querySelector<HTMLElement>("[data-testid=indicator]");

    // The indicator is hidden, with no offset parent, until @effect/ui-kit measured the tab.
    yield* Effect.promise(() => expect.poll(() => indicator?.offsetParent).not.toBeNull());

    expect(indicator?.offsetParent).toBe(list);
  }),
);
