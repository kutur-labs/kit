// Tabs: panels behind a list of tabs. The list, each tab and the indicator take the same
// `variant`: `segment`, the default, or `line`.

import type { Html } from "effect/ui/html";

import {
  Tabs,
  TabsIndicator,
  TabsList,
  TabsPanel,
  TabsRoot,
  TabsTab,
} from "@kutur-kit/effect-ui-stylex/tabs";

const sections = [
  { value: "overview", label: "Overview", text: "Two deployments today." },
  { value: "logs", label: "Logs", text: "No errors in the last hour." },
] as const;

export const Sections = <Msg>(
  h: Html.H<Msg>,
  value: string | null,
  selected: (value: string) => Msg,
) =>
  Tabs(h, {
    props: { value, tabs: sections.map((section) => ({ value: section.value })) },
    onEmit: { Selected: (event) => selected(event.value) },
    view: (tabs) =>
      TabsRoot(h, tabs).children(
        TabsList(h, tabs, { variant: "line" })
          .attr("aria-label", "Project")
          .children(
            sections.map((section) =>
              TabsTab(h, tabs, section, { variant: "line" }).children(section.label),
            ),
            TabsIndicator(h, tabs, { variant: "line" }),
          ),
        sections.map((section) =>
          TabsPanel(h, tabs, section.value)?.children(h.p.children(section.text)),
        ),
      ),
  });
