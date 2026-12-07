// Tabs on the server, with no browser: the list, its tabs, the indicator and the active panel.
import type { Html } from "effect/ui/html";

import { describe, expect, it } from "@effect/vitest";
import { Effect, Schema } from "effect";
import { Html as Ui, HtmlServer } from "effect/ui/html";
import * as View from "effect/ui/View";

import { Tabs, TabsElements, type TabsVariant } from "../src/components/tabs.ts";
import { done, drawn, Message } from "./draw.ts";
import { elements, properties, valueOf, withAttribute, withText } from "./html.ts";

const sections = [
  { value: "overview", label: "Overview", text: "Two deployments today." },
  { value: "logs", label: "Logs", text: "No errors in the last hour." },
  { value: "billing", label: "Billing", text: "Next invoice on the first.", disabled: true },
] as const;

const tabs = (
  variant: TabsVariant | undefined,
  orientation: "horizontal" | "vertical" = "horizontal",
) =>
  drawn((h: Html.H<Message>) =>
    Tabs(h, {
      props: {
        value: "logs",
        orientation,
        tabs: sections.map((section) => ({
          value: section.value,
          disabled: "disabled" in section,
        })),
      },
      onEmit: { Selected: done },
      view: (parts) => {
        const ui = TabsElements(h, parts, { variant });

        return ui.root().children(
          ui
            .list()
            .attr("aria-label", "Project")
            .children(
              sections.map((section) =>
                ui
                  .tab({ value: section.value, disabled: "disabled" in section })
                  .children(section.label),
              ),
              ui.indicator(),
            ),
          sections.map((section) => ui.panel(section.value)?.children(h.p.children(section.text))),
        );
      },
    }),
  );

// What effect/ui matches siblings by: a tab that moves in the list keeps its element, and the
// focus the keyboard left on it, only where each tab and each panel is keyed by its value.
// effect/ui/kit's parts key them, so the functions here set no key of their own: this fails if
// a release of effect stops.
const keys = () =>
  Effect.map(
    HtmlServer.renderToHtml(
      Ui.component({ name: "Keyed", model: Schema.Struct({}), message: Message }).make({
        init: () => ({}),
        update: { Did: ($) => $.model },
        view: (h) =>
          Tabs(h, {
            props: { value: "logs", tabs: sections.map(({ value }) => ({ value })) },
            onEmit: { Selected: done },
            view: (parts) => {
              const ui = TabsElements(h, parts);

              const built = [
                ...sections.map((section) => View.build(ui.tab({ value: section.value }), [])),
                ...sections.flatMap((section) => {
                  const panel = ui.panel(section.value);

                  return panel === undefined ? [] : [View.build(panel, [])];
                }),
              ];

              return h.ul.children(
                built.map((element) =>
                  h.li.children(`${String(element.attrs["role"])}:${String(element.elementKey)}`),
                ),
              );
            },
          }),
      }),
      {},
    ),
    ({ html }) => elements(html).flatMap(({ tag, text }) => (tag === "li" ? [text] : [])),
  );

describe("Tabs", () => {
  it.effect("keys each tab and the drawn panel by its value", () =>
    Effect.gen(function* () {
      expect(yield* keys()).toEqual(["tab:overview", "tab:logs", "tab:billing", "tabpanel:logs"]);
    }),
  );

  it.effect("draws the tabs in the list and the active tab's panel alone", () =>
    Effect.gen(function* () {
      const all = yield* tabs(undefined);
      const list = withAttribute(all, "role", "tablist");
      const drawnTabs = all.filter((element) => element.attributes.get("role") === "tab");
      const panels = all.filter((element) => element.attributes.get("role") === "tabpanel");

      expect(list.attributes.get("aria-label")).toBe("Project");
      expect(drawnTabs.map(({ text }) => text)).toEqual(["Overview", "Logs", "Billing"]);
      expect(drawnTabs.every((tab) => tab.ancestors[0] === list)).toBe(true);
      expect(panels).toHaveLength(1);
      expect(panels[0]?.attributes.get("aria-labelledby")).toBe(
        withText(all, "Logs").attributes.get("id"),
      );
      expect(all.some(({ text }) => text === "No errors in the last hour.")).toBe(true);
    }),
  );

  it.effect("marks the active tab with a look of its own, in each variant", () =>
    Effect.forEach(["segment", "line"] as const, (variant) =>
      Effect.gen(function* () {
        const all = yield* tabs(variant);
        const active = withText(all, "Logs");
        const idle = withText(all, "Overview");

        expect(active.attributes.get("aria-selected")).toBe("true");
        expect(active.classes).not.toEqual(idle.classes);
        expect(valueOf(active, "color")).not.toBe(valueOf(idle, "color"));
      }),
    ),
  );

  it.effect("draws the two variants apart, the list, the tabs and the indicator alike", () =>
    Effect.gen(function* () {
      const segment = yield* tabs("segment");
      const line = yield* tabs("line");
      const byDefault = yield* tabs(undefined);

      const parts = (all: typeof segment) => [
        withAttribute(all, "role", "tablist"),
        withText(all, "Overview"),
        withAttribute(all, "role", "presentation"),
      ];

      parts(segment).forEach((part, index) => {
        expect(part.classes).not.toEqual(parts(line)[index]?.classes);
        // `segment` is the default.
        expect(part.classes).toEqual(parts(byDefault)[index]?.classes);
      });
      // A line's list stands over a hairline, which a border draws.
      expect(properties(withAttribute(line, "role", "tablist"))).toContain(
        "border-block-end-width",
      );
      expect(properties(withAttribute(segment, "role", "tablist"))).not.toContain(
        "border-block-end-width",
      );
    }),
  );

  it.effect("dims a disabled tab, which keeps its place in the list", () =>
    Effect.gen(function* () {
      const all = yield* tabs("line");
      const disabled = withText(all, "Billing");

      expect(valueOf(disabled, "opacity")).toBe(".5");
      expect(properties(withText(all, "Overview"))).not.toContain("opacity");
      expect(disabled.ancestors[0]).toBe(withAttribute(all, "role", "tablist"));
    }),
  );

  it.effect("stands a vertical list's tabs in a column, beside the panels", () =>
    Effect.gen(function* () {
      const vertical = yield* tabs("line", "vertical");
      const horizontal = yield* tabs("line");
      const list = (all: typeof vertical) => withAttribute(all, "role", "tablist");

      expect(valueOf(list(vertical), "flex-direction")).toBe("column");
      expect(properties(list(horizontal))).not.toContain("flex-direction");
      expect(list(vertical).ancestors[0]?.classes).not.toEqual(
        list(horizontal).ancestors[0]?.classes,
      );
    }),
  );
});
