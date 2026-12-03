// Tabs on the server, with no browser: the list, its tabs, the indicator and the active panel, as
// the HTML an app's first paint has, in both looks.

import { describe, expect, it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect } from "effect";
import { HtmlServer } from "effect/ui/html";

import { control, segments } from "../src/design/looks.ts";
import { Sections, sections } from "./app/sections.ts";
import { elements, has, tokens, withAttribute, withText, type Rendered } from "./html.ts";

type Props = typeof Sections.props.Type;

const page = (props: Props) =>
  Effect.map(HtmlServer.renderToHtml(Sections, props), ({ html }) => elements(html));

const tab = (all: ReadonlyArray<Rendered>, label: string) => withText(all, label);

describe("Tabs", () => {
  it.effect("draws the tabs in the list and the active tab's panel alone", () =>
    Effect.gen(function* () {
      const all = yield* page({ value: "activity", indicator: true });
      const list = withAttribute(all, "role", "tablist");
      const panel = withText(all, "Ada pushed to main.").ancestors[0];
      const indicator = withAttribute(all, "role", "presentation");

      expect(tab(all, "Activity").attributes.get("aria-selected")).toBe("true");
      expect(tab(all, "Overview").ancestors[0]).toBe(list);
      expect(panel?.attributes.get("role")).toBe("tabpanel");
      expect(all.filter((element) => element.attributes.get("role") === "tabpanel")).toHaveLength(
        1,
      );
      // effect/ui/kit keeps the indicator hidden until the browser has measured the active tab,
      // so the tab marks itself in the server's HTML.
      expect(indicator.ancestors[0]).toBe(list);
      expect(indicator.attributes.has("hidden")).toBe(true);

      for (const element of [list, list.ancestors[1], tab(all, "Activity"), indicator, panel]) {
        expect(element?.classes, element?.tag).not.toEqual([]);
      }
    }),
  );

  it.effect("marks the active tab with a look of its own, in each look", () =>
    Effect.gen(function* () {
      for (const variant of ["segment", "line"] as const) {
        const all = yield* page({ value: "activity", variant });

        expect(tab(all, "Activity").classes, variant).not.toEqual(tab(all, "Settings").classes);
        // Two inactive tabs look alike.
        expect(tab(all, "Overview").classes, variant).toEqual(tab(all, "Settings").classes);
        // A tab is quiet, in the color of a segment that is not pressed, until it is active.
        expect(has(tab(all, "Settings"), segments.off), variant).toBe(true);
        expect(has(tab(all, "Activity"), segments.off), variant).toBe(false);
      }
    }),
  );

  it.effect("draws the two looks apart, the list, the tabs and the indicator alike", () =>
    Effect.gen(function* () {
      const segment = yield* page({ value: "overview", variant: "segment", indicator: true });
      const line = yield* page({ value: "overview", variant: "line", indicator: true });

      for (const read of [
        (all: ReadonlyArray<Rendered>) => withAttribute(all, "role", "tablist"),
        (all: ReadonlyArray<Rendered>) => tab(all, "Overview"),
        (all: ReadonlyArray<Rendered>) => withAttribute(all, "role", "presentation"),
      ]) {
        expect(read(segment).classes).not.toEqual(read(line).classes);
      }
    }),
  );

  it.effect("dims a disabled tab, which keeps its place in the list", () =>
    Effect.gen(function* () {
      const all = yield* page({ value: "overview" });

      expect(tab(all, "Archive").classes).toEqual(
        expect.arrayContaining([...tokens(stylex.attrs(control.disabled))]),
      );
      expect(sections.map(({ label }) => tab(all, label).ancestors[0])).toEqual(
        sections.map(() => withAttribute(all, "role", "tablist")),
      );
    }),
  );
});
