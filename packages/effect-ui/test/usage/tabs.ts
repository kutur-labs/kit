// Tabs: panels behind a list of tabs. `TabsElements` takes the `variant` the list, each tab and
// the indicator share, once: `segment`, the default, or `line`.

import type { Html } from "effect/ui/html";

import { Tabs, TabsElements } from "@kutur-kit/effect-ui/tabs";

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
    view: (tabs) => {
      const ui = TabsElements(h, tabs, { variant: "line" });

      return ui.root().children(
        ui
          .list()
          .attr("aria-label", "Project")
          .children(
            sections.map((section) => ui.tab(section).children(section.label)),
            ui.indicator(),
          ),
        sections.map((section) => ui.panel(section.value)?.children(h.p.children(section.text))),
      );
    },
  });
