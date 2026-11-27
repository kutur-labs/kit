// Runs in Chromium: the themed Tabs' line, which the active tab draws until the indicator has
// been measured, and its panels.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Settings } from "../app/settings.ts";
import { colorOf, container, isClear, media, transitions } from "./page.ts";

const tab = (name: string) => page.getByRole("tab", { name }).element();

// A tab's line: its edge toward the panels, or `none` while that edge is transparent. Forced
// colors draw every edge, a transparent one in the system's own color, so there a tab without
// the theme's line reads as `system`.
const lineOf = (
  name: string,
  edge: "borderBottomColor" | "borderRightColor" = "borderBottomColor",
) => {
  const computed = getComputedStyle(tab(name))[edge];

  if (computed === colorOf("accent")) return "accent";

  return media.forcedColors ? "system" : isClear(computed) ? "none" : computed;
};

const unmarked = media.forcedColors ? "system" : "none";

it.live("underlines the active tab alone in a view without an indicator", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(
      Settings,
      { orientation: "horizontal", indicator: false },
      yield* container(),
    );

    expect(lineOf("General")).toBe("accent");
    expect(lineOf("Members")).toBe(unmarked);

    yield* Effect.promise(() => page.getByRole("tab", { name: "Members" }).click());
    yield* Effect.promise(() => expect.poll(() => lineOf("Members")).toBe("accent"));
    expect(lineOf("General")).toBe(unmarked);
  }),
);

it.live("hands the line to the indicator once it is measured, which follows the active tab", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Settings, { orientation: "horizontal", indicator: true }, root);

    const indicator = root.querySelector<HTMLElement>("[role=tablist] > span");

    // The line as the indicator draws it: under the tab named, as wide as it, 2px thick.
    const under = (name: string) => {
      const line = indicator?.getBoundingClientRect();
      const box = tab(name).getBoundingClientRect();

      return line === undefined
        ? "no indicator"
        : [line.left - box.left, line.width - box.width, line.bottom - box.bottom, line.height]
            .map((distance) => Math.round(distance))
            .join(" ");
    };

    yield* Effect.promise(() => expect.poll(() => indicator?.hidden).toBe(false));
    yield* Effect.promise(() => expect.poll(() => under("General")).toBe("0 0 0 2"));
    expect(getComputedStyle(indicator ?? root).backgroundColor).toBe(colorOf("accent"));
    // Forced colors leave the line as the tab's only mark, so there the tab keeps its own.
    expect(lineOf("General")).toBe(media.forcedColors ? "accent" : "none");

    yield* Effect.promise(() => page.getByRole("tab", { name: "Members" }).click());
    yield* Effect.promise(() => expect.poll(() => under("Members")).toBe("0 0 0 2"));
  }),
);

it.live("stands a vertical list beside its panel, the active tab's line at the list's end", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(
      Settings,
      { orientation: "vertical", indicator: false },
      yield* container(),
    );

    const list = page.getByRole("tablist").element().getBoundingClientRect();
    const panel = page.getByRole("tabpanel").element().getBoundingClientRect();

    expect(panel.left).toBeGreaterThanOrEqual(list.right);
    expect(panel.top).toBe(list.top);
    expect(lineOf("General", "borderRightColor")).toBe("accent");
    expect(lineOf("Members", "borderRightColor")).toBe(unmarked);
    expect(getComputedStyle(tab("General")).borderBottomWidth).toBe("0px");
  }),
);

for (const dir of ["ltr", "rtl"] as const) {
  it.live(`draws a vertical list's indicator over the list's end edge, ${dir}`, () =>
    Effect.gen(function* () {
      const root = yield* container(dir);

      yield* BrowserHost.mountEffect(Settings, { orientation: "vertical", indicator: true }, root);

      const indicator = root.querySelector<HTMLElement>("[role=tablist] > span");

      // The line as the indicator draws it: from the list's end edge, 2px wide, beside the tab
      // named and as tall as it.
      const beside = (name: string) => {
        const line = indicator?.getBoundingClientRect();
        const list = page.getByRole("tablist").element().getBoundingClientRect();
        const box = tab(name).getBoundingClientRect();

        return line === undefined
          ? "no indicator"
          : [
              dir === "ltr" ? list.right - line.right : line.left - list.left,
              line.width,
              line.top - box.top,
              line.height - box.height,
            ]
              .map((distance) => Math.round(distance))
              .join(" ");
      };

      yield* Effect.promise(() => expect.poll(() => indicator?.hidden).toBe(false));
      yield* Effect.promise(() => expect.poll(() => beside("General")).toBe("0 2 0 0"));

      yield* Effect.promise(() => page.getByRole("tab", { name: "Members" }).click());
      yield* Effect.promise(() => expect.poll(() => beside("Members")).toBe("0 2 0 0"));
    }),
  );
}

it.live("fades the new panel in, and takes the one before it out of the layout at once", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const { drain } = yield* transitions;

    yield* BrowserHost.mountEffect(Settings, { orientation: "horizontal", indicator: false }, root);

    // The panels that take room, in each state the page went through.
    const shown: Array<number> = [];

    const count = () =>
      [...root.querySelectorAll("[role=tabpanel]")].filter(
        (panel) => getComputedStyle(panel).display !== "none",
      ).length;

    const observer = new MutationObserver(() => shown.push(count()));

    observer.observe(root, { subtree: true, childList: true, attributes: true });
    drain();

    yield* Effect.promise(() => page.getByRole("tab", { name: "Members" }).click());
    yield* Effect.promise(() =>
      expect.element(page.getByText("Nobody else is here yet.")).toBeVisible(),
    );
    yield* Effect.promise(() =>
      expect.poll(() => getComputedStyle(page.getByRole("tabpanel").element()).opacity).toBe("1"),
    );
    observer.disconnect();

    expect(drain()(page.getByRole("tabpanel").element())).toEqual(["opacity 0.15s"]);
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.filter((panels) => panels !== 1)).toEqual([]);
  }),
);
