// The Tabs page: the segmented look with its sliding indicator, the line look, a vertical list
// beside its panels, and tabs with icons beside a button of the same size.

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import { Icon } from "@kutur-kit/effect-ui-stylex/icons";
import { Input } from "@kutur-kit/effect-ui-stylex/input";
import { corner, surface, text } from "@kutur-kit/effect-ui-stylex/looks";
import {
  Tabs,
  TabsIndicator,
  TabsList,
  TabsPanel,
  TabsRoot,
  TabsTab,
  type TabsVariant,
} from "@kutur-kit/effect-ui-stylex/tabs";
import { font, space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { Search, pageHeader, section, stack } from "../kit.ts";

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

const s = stylex.create({
  root: { inlineSize: "100%", maxInlineSize: "30rem" },
  panel: {
    display: "grid",
    gap: space.x1,
    paddingBlock: space.x4,
    paddingInline: space.x5,
  },
  title: { margin: 0, fontSize: font.lg, fontWeight: font.semibold, lineHeight: font.lineLg },
  bar: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: space.x2 },
  grow: { flexGrow: 1, flexBasis: "10rem" },
});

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
    view: (tabs) =>
      TabsRoot(h, tabs, { style: s.root }).children(
        TabsList(h, tabs, { variant: options.variant })
          .attr("aria-label", "Project")
          .children(
            sections.map((tab) =>
              TabsTab(h, tabs, tab, { variant: options.variant }).children(tab.label),
            ),
            TabsIndicator(h, tabs, { variant: options.variant }),
          ),
        sections.map((section) =>
          TabsPanel(h, tabs, section.value, { style: corner.card })?.children(
            h.div
              .attrs(stylex.attrs(surface.card, s.panel))
              .children(
                h.h3.attrs(stylex.attrs(s.title)).children(section.title),
                h.p.attrs(stylex.attrs(text.muted)).children(section.text),
              ),
          ),
        ),
      ),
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
        eyebrow: "@kutur-kit/effect-ui-stylex/tabs",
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
          code: "TabsList(h, tabs).children(tabs.map(TabsTab), TabsIndicator(h, tabs))",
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
          code: 'TabsList(h, tabs, { variant: "line" })',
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
          code: 'TabsTab(h, tabs, tab, { icon: "only" }).attr("aria-label", "Grid").children(Grid(h))',
        },
        Tabs(h, {
          key: "icons",
          props: { value: model.icons, tabs: views.map(({ value }) => ({ value })) },
          onEmit: { Selected: ({ value }) => TabsPageMessage.Selected({ list: "icons", value }) },
          view: (tabs) =>
            TabsRoot(h, tabs, { style: s.root }).children(
              h.div.attrs(stylex.attrs(s.bar)).children(
                h.div.attrs(stylex.attrs(s.grow)).children(
                  Input(h, {
                    props: { value: model.query },
                    onUpdate: ({ value }) => TabsPageMessage.Typed({ query: value }),
                    leading: Search(h),
                  }).attrs({ "aria-label": "Search projects", placeholder: "Search projects" }),
                ),
                TabsList(h, tabs)
                  .attr("aria-label", "View")
                  .children(
                    views.map((view) =>
                      TabsTab(h, tabs, view, { icon: "only" })
                        .attr("aria-label", view.label)
                        .children(view.value === "grid" ? Grid(h) : Rows(h)),
                    ),
                    TabsIndicator(h, tabs),
                  ),
                Button(h, { variant: "solid" }).children("New project"),
              ),
              views.map((view) =>
                TabsPanel(h, tabs, view.value, { style: corner.card })?.children(
                  h.div
                    .attrs(stylex.attrs(surface.card, s.panel))
                    .children(
                      h.p
                        .attrs(stylex.attrs(text.muted))
                        .children(
                          model.query === ""
                            ? `Every project, as a ${view.label.toLowerCase()}.`
                            : `Projects that match “${model.query}”, as a ${view.label.toLowerCase()}.`,
                        ),
                    ),
                ),
              ),
            ),
        }),
      ),
    ),
});
