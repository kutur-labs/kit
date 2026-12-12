// The Tabs page: the segmented look with its sliding indicator, the line look, a vertical list
// beside its panels, and tabs with icons beside a button of the same size.

import { Button } from "@kutur-kit/effect-ui/button";
import { Icon } from "@kutur-kit/effect-ui/icons";
import { Input } from "@kutur-kit/effect-ui/input";
import { text } from "@kutur-kit/effect-ui/looks";
import { Tabs, TabsElements, type TabsVariant } from "@kutur-kit/effect-ui/tabs";
import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { Search, pageHeader, section, stack } from "../kit.ts";
import { tabs as looks } from "./pages.css.ts";

const List = Schema.Literals(["demo", "line", "vertical", "icons"]);

type List = typeof List.Type;

const sections = [
  {
    value: "overview",
    label: "Overview",
    title: "128 deployments",
    text: "Three this week, all from main.",
  },
  {
    value: "analytics",
    label: "Analytics",
    title: "41,200 visitors",
    text: "Up a tenth on the month before.",
  },
  {
    value: "logs",
    label: "Logs",
    title: "No errors",
    text: "In the last twenty-four hours.",
  },
  // There is nothing to bill on the free plan, so its tab is disabled: it takes focus, so a
  // screen reader finds it, and never activates.
  { value: "billing", label: "Billing", title: "", text: "", disabled: true },
];

const views = [
  { value: "grid", label: "Grid" },
  { value: "list", label: "List" },
];

const Grid = <Msg>(h: Html.H<Msg>) =>
  Icon(h, "M3 3h4v4H3z", "M9 3h4v4H9z", "M3 9h4v4H3z", "M9 9h4v4H9z");

const Rows = <Msg>(h: Html.H<Msg>) => Icon(h, "M3 4h10", "M3 8h10", "M3 12h10");

const TabsPageMessage = UiSchema.TaggedEnum({
  Selected: { list: List, value: Schema.String },
  Typed: { query: Schema.String },
});

type Message = typeof TabsPageMessage.Type;

const tabsOf = (
  h: Html.H<Message>,
  list: List,
  value: string,
  options: Readonly<{ variant: TabsVariant; orientation?: "horizontal" | "vertical" }>,
) =>
  Tabs(h, {
    key: list,
    props: {
      value,
      orientation: options.orientation,
      tabs: sections.map(({ value, disabled }) => ({ value, disabled })),
    },
    onEmit: { Selected: ({ value }) => TabsPageMessage.Selected({ list, value }) },
    view: (tabs) => {
      const ui = TabsElements(h, tabs, { variant: options.variant });

      return ui.root({ style: looks.root }).children(
        ui
          .list()
          .attr("aria-label", "Project")
          .children(
            sections.map((tab) => ui.tab(tab).children(tab.label)),
            ui.indicator(),
          ),
        sections.map((section) =>
          ui
            .panel(section.value, { style: looks.card })
            ?.children(
              Style.on(h, "div", looks.panel).children(
                Style.on(h, "h3", looks.title).children(section.title),
                Style.on(h, "p", text.muted).children(section.text),
              ),
            ),
        ),
      );
    },
  });

/** Tabs' page. */
export const TabsPage = Html.component({
  name: "TabsPage",
  model: Schema.Struct({
    demo: Schema.String,
    line: Schema.String,
    vertical: Schema.String,
    icons: Schema.String,
    query: Schema.String,
  }),
  message: TabsPageMessage,
}).make({
  init: () => ({
    demo: "overview",
    line: "overview",
    vertical: "overview",
    icons: "grid",
    query: "",
  }),

  update: {
    Selected: ($, { list, value }) => $.evolve({ [list]: value }),
    Typed: ($, { query }) => $.evolve({ query }),
  },

  view: (h, model) =>
    stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui/tabs",
        title: "Tabs",
        lead: "The elements of effect/ui/kit's Tabs, drawn in two looks: a segmented well as tall as a button, and quiet labels over a hairline. The indicator slides from tab to tab once the browser has measured them; until then the active tab marks itself.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "Segmented",
          caption:
            "The active tab is raised out of the well, as a pressed ToggleGroup item is. The arrow keys move focus, and Enter or Space activates.",
          code: "ui.list().children(tabs.map((tab) => ui.tab(tab)), ui.indicator())",
        },
        tabsOf(h, "demo", model.demo, { variant: "segment" }),
      ),

      section(
        h,
        {
          id: "line",
          heading: "Line",
          caption:
            "Quiet labels over a hairline, the active one in the text's color over a bar that slides.",
          code: 'TabsElements(h, tabs, { variant: "line" })',
        },
        tabsOf(h, "line", model.line, { variant: "line" }),
      ),

      section(
        h,
        {
          id: "vertical",
          heading: "Vertical",
          caption: "The list stands beside its panels, and Up and Down move between the tabs.",
          code: 'Tabs(h, { props: { orientation: "vertical", value, tabs }, onEmit, view })',
        },
        tabsOf(h, "vertical", model.vertical, { variant: "line", orientation: "vertical" }),
      ),

      section(
        h,
        {
          id: "icons",
          heading: "Beside other controls",
          caption:
            "The well is as tall as a button and an input, and an icon in a tab's cap is concentric with the well's corner.",
          code: 'ui.tab(tab, { icon: "only" }).attr("aria-label", "Grid").children(Grid(h))',
        },
        Tabs(h, {
          key: "icons",
          props: { value: model.icons, tabs: views.map(({ value }) => ({ value })) },
          onEmit: { Selected: ({ value }) => TabsPageMessage.Selected({ list: "icons", value }) },
          view: (tabs) => {
            const ui = TabsElements(h, tabs);

            return ui.root({ style: looks.root }).children(
              Style.on(h, "div", looks.bar).children(
                Style.on(h, "div", looks.grow).children(
                  Input(h, {
                    props: { value: model.query },
                    onUpdate: ({ value }) => TabsPageMessage.Typed({ query: value }),
                    leading: Search(h),
                  }).attrs({ "aria-label": "Search projects", placeholder: "Search projects" }),
                ),
                ui
                  .list()
                  .attr("aria-label", "View")
                  .children(
                    views.map((view) =>
                      ui
                        .tab(view, { icon: "only" })
                        .attr("aria-label", view.label)
                        .children(view.value === "grid" ? Grid(h) : Rows(h)),
                    ),
                    ui.indicator(),
                  ),
                Button(h, { variant: "solid" }).children("New project"),
              ),
              views.map((view) =>
                ui
                  .panel(view.value, { style: looks.card })
                  ?.children(
                    Style.on(h, "div", looks.panel).children(
                      Style.on(h, "p", text.muted).children(
                        model.query === ""
                          ? `Every project, as a ${view.label.toLowerCase()}.`
                          : `Projects that match “${model.query}”, as a ${view.label.toLowerCase()}.`,
                      ),
                    ),
                  ),
              ),
            );
          },
        }),
      ),
    ),
});
