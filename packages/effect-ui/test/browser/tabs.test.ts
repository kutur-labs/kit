// Runs in Chromium: the Tabs' two looks beside a Button of the same size, the active tab's mark
// before and after effect/ui/kit has measured it for the indicator, the indicator's slide, and
// the panel's fade.

import { it } from "@effect/vitest";
import { Effect } from "effect";
import { BrowserHost } from "effect/ui/html";
import { describe, expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Sections } from "../app/sections.ts";
import {
  colorOf,
  container,
  cornerOf,
  eventually,
  fillOf,
  focusByKeyboard,
  isClear,
  media,
  ringOf,
  settle,
  systemColor,
  transitions,
  htmlElement,
  heightOf,
  radiusOf,
} from "./page.ts";

const tab = (name: string) => htmlElement(page.getByRole("tab", { name }));

const listOf = (root: Element) => root.querySelector<HTMLElement>("[role=tablist]") ?? root;

const indicatorOf = (root: Element) => root.querySelector<HTMLElement>("[role=presentation]");

const besideOf = (root: Element) => root.querySelector<HTMLElement>("[data-beside]") ?? root;

// The indicator shows once effect/ui/kit has measured the active tab, in the browser.
const measured = (root: Element) =>
  eventually(() => indicatorOf(root)?.hasAttribute("hidden"), false);

const box = (element: Element) => {
  const { left, top, width, height } = element.getBoundingClientRect();

  return [left, top, width, height].map(Math.round);
};

// Which ends of a list its mask fades: a stop with no alpha at the mask's start, at its end.
const fadedEnds = (list: Element) => {
  const stops = getComputedStyle(list).maskImage.match(/rgba?\([^)]*\)/g) ?? [];
  const clear = (stop: string | undefined) => stop !== undefined && isClear(stop);

  return { start: clear(stops[0]), end: clear(stops.at(-1)) };
};

it.live("fades the tabs out at an end of a scrolled list that more of them lie past", () =>
  Effect.gen(function* () {
    const root = yield* container();
    root.style.inlineSize = "60rem";

    yield* BrowserHost.mountEffect(Sections, { value: "overview" }, root);

    const list = listOf(root);

    // A list that fits has no mask.
    expect(list.scrollWidth).toBe(list.clientWidth);
    expect(getComputedStyle(list).maskImage).toBe("none");

    root.style.inlineSize = "12rem";
    yield* settle;
    expect(list.scrollWidth).toBeGreaterThan(list.clientWidth);

    // The scroll position drives the mask where the browser has scroll timelines. Elsewhere,
    // and under reduced motion, the list cuts its tabs.
    if (!CSS.supports("animation-timeline: scroll()") || media.reducedMotion) {
      expect(getComputedStyle(list).maskImage).toBe("none");

      return;
    }

    yield* eventually(() => fadedEnds(list), { start: false, end: true });
    list.scrollLeft = (list.scrollWidth - list.clientWidth) / 2;
    yield* eventually(() => fadedEnds(list), { start: true, end: true });
    list.scrollLeft = list.scrollWidth;
    yield* eventually(() => fadedEnds(list), { start: true, end: false });
    // The well's hairline is a shadow outside its box: the mask does not clip it.
    expect(getComputedStyle(list).maskClip).toBe("no-clip");
  }),
);

describe.each(["sm", "md", "lg"] as const)("at %s", (size) => {
  const height = heightOf(size);

  it.live("a segmented list is as tall as a Button beside it, its tabs inside its padding", () =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* BrowserHost.mountEffect(Sections, { value: "overview", size }, root);

      const list = listOf(root).getBoundingClientRect();
      const overview = tab("Overview").getBoundingClientRect();

      expect(list.height).toBe(height);
      expect(besideOf(root).getBoundingClientRect().height).toBe(height);
      expect(list.top).toBe(besideOf(root).getBoundingClientRect().top);
      // A segment of a ToggleGroup's well: 4px in on every side, and none under a finger, where
      // the segment is the 44px target.
      const inset = media.coarse ? 0 : 4;

      expect(overview.height).toBe(height - 2 * inset);
      expect([overview.top - list.top, overview.left - list.left]).toEqual([inset, inset]);
      // The tab's corner is the list's less its inset: the two are concentric.
      expect(getComputedStyle(listOf(root)).borderTopLeftRadius).toBe(cornerOf(radiusOf(size)));
      expect(getComputedStyle(tab("Overview")).borderTopLeftRadius).toBe(
        Math.max(0, Number.parseFloat(getComputedStyle(listOf(root)).borderTopLeftRadius) - inset) +
          "px",
      );
    }),
  );

  it.live("a line list's tabs are as tall as a Button beside them, over a gap and a hairline", () =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* BrowserHost.mountEffect(Sections, { value: "overview", size, variant: "line" }, root);

      expect(tab("Overview").getBoundingClientRect().height).toBe(height);
      expect(besideOf(root).getBoundingClientRect().height).toBe(height);
      expect(listOf(root).getBoundingClientRect().height).toBe(height + 4 + 1);
    }),
  );
});

it.live("raises the active tab out of the well, and leaves it to the indicator once measured", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Sections, { value: "activity", indicator: true }, root);

    const active = getComputedStyle(tab("Activity"));

    // Forced colors drop fills: the active tab takes the system's selection colors there.
    if (media.forcedColors) {
      expect(active.backgroundColor).toBe(systemColor("Highlight"));
      expect(active.color).toBe(systemColor("HighlightText"));
      expect(getComputedStyle(indicatorOf(root) ?? root).visibility).toBe("hidden");

      return;
    }

    expect(isClear(getComputedStyle(listOf(root)).backgroundColor)).toBe(false);
    yield* measured(root);
    yield* settle;

    const indicator = indicatorOf(root) ?? root;

    expect(isClear(getComputedStyle(tab("Activity")).backgroundColor)).toBe(true);
    expect(getComputedStyle(indicator).backgroundColor).toBe(fillOf("control", listOf(root)));
    expect(getComputedStyle(indicator).boxShadow).not.toBe("none");
    expect(box(indicator)).toEqual(box(tab("Activity")));
    expect(getComputedStyle(tab("Activity")).color).toBe(colorOf("fg"));
    expect(getComputedStyle(tab("Overview")).color).toBe(colorOf("fgMuted"));
  }),
);

it.live("draws the active tab's own fill and edge where no indicator is drawn", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Sections, { value: "activity" }, root);
    yield* settle;

    const active = getComputedStyle(tab("Activity"));

    expect(active.backgroundColor).toBe(
      media.forcedColors ? systemColor("Highlight") : colorOf("control", listOf(root)),
    );
    // Forced colors drop the edge, a shadow, and draw the tab in its pair.
    expect(active.boxShadow === "none").toBe(media.forcedColors);
    expect(isClear(getComputedStyle(tab("Overview")).backgroundColor)).toBe(true);
  }),
);

it.live("slides the indicator to the tab pressed, and snaps it under reduced motion", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const { drain } = yield* transitions;

    yield* BrowserHost.mountEffect(Sections, { value: "overview", indicator: true }, root);
    yield* measured(root);
    drain();

    yield* Effect.promise(() => page.elementLocator(tab("Settings")).click());
    yield* eventually(() => box(indicatorOf(root) ?? root).join(), box(tab("Settings")).join());

    const slid = drain()(indicatorOf(root));

    expect(slid).toEqual(media.reducedMotion ? [] : ["left 0.15s", "width 0.15s"]);
  }),
);

it.live(
  "underlines the active tab of a line list over the hairline, until the indicator shows",
  () =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* BrowserHost.mountEffect(
        Sections,
        { value: "activity", variant: "line", indicator: true },
        root,
      );

      const list = listOf(root).getBoundingClientRect();
      const bar = getComputedStyle(tab("Activity"), "::after");

      expect(getComputedStyle(listOf(root)).borderBottomWidth).toBe("1px");
      // A bar drawn by its edge: a pseudo-element paints no fill.
      expect(bar.borderTopWidth).toBe("2px");
      expect(Number.parseFloat(bar.bottom)).toBe(-5);
      expect(getComputedStyle(tab("Overview"), "::after").content).toBe("none");

      if (media.forcedColors) {
        // The bar is the tab's only mark there, so it stays, and the indicator hides.
        expect(bar.borderTopColor).toBe(systemColor("CanvasText"));

        return;
      }

      yield* measured(root);
      yield* settle;

      const indicator = (indicatorOf(root) ?? root).getBoundingClientRect();
      const active = tab("Activity").getBoundingClientRect();

      expect(isClear(getComputedStyle(tab("Activity"), "::after").borderTopColor)).toBe(true);
      expect(indicator.left).toBeCloseTo(active.left, 0);
      expect(indicator.width).toBeCloseTo(active.width, 0);
      expect(indicator.height).toBe(2);
      // Over the hairline: its bottom is the list's.
      expect(indicator.bottom).toBe(list.bottom);
    }),
);

it.live("fades the new panel in as another tab is chosen from the keyboard", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const { drain } = yield* transitions;

    yield* BrowserHost.mountEffect(Sections, { value: "overview" }, root);
    yield* focusByKeyboard(tab("Overview"));

    // Inside the segment, where the next one would cover a ring outside it. Forced colors fill
    // the active segment with Highlight, so its ring there is in the text's color on it.
    if (media.forcedColors) {
      const { outlineColor, outlineOffset, outlineStyle, outlineWidth } = getComputedStyle(
        tab("Overview"),
      );

      expect([outlineStyle, outlineWidth, outlineColor]).toEqual([
        "solid",
        "2px",
        systemColor("HighlightText"),
      ]);
      expect(outlineOffset.startsWith("-")).toBe(true);
    } else {
      expect(ringOf(tab("Overview"))).toBe("inside");
    }

    yield* Effect.promise(() => userEvent.keyboard("{ArrowRight}"));
    yield* eventually(() => document.activeElement === tab("Activity"), true);
    // Focus alone activates nothing.
    expect(tab("Overview").getAttribute("aria-selected")).toBe("true");

    yield* Effect.promise(() => userEvent.keyboard("{Enter}"));
    yield* eventually(
      () => root.querySelector("[role=tabpanel]")?.textContent,
      "Ada pushed to main.",
    );
    yield* eventually(
      () => getComputedStyle(root.querySelector("[role=tabpanel]") ?? root).opacity,
      "1",
    );
    expect(drain()(root.querySelector("[role=tabpanel]"))).toEqual(["opacity 0.15s"]);
  }),
);

it.live("keeps a disabled tab in the list, dimmed, and never activates it", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Sections, { value: "overview" }, root);

    tab("Archive").click();
    yield* settle;

    expect(getComputedStyle(tab("Archive")).opacity).toBe("0.5");
    expect(tab("Archive").getAttribute("aria-selected")).toBe("false");
    expect(tab("Overview").getAttribute("aria-selected")).toBe("true");
  }),
);

it.live("stands a vertical list beside its panels, its tabs as wide as the list", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(
      Sections,
      { value: "overview", orientation: "vertical", variant: "line" },
      root,
    );

    const widths = ["Overview", "Activity", "Settings"].map(
      (name) => tab(name).getBoundingClientRect().width,
    );

    const panel = root.querySelector("[role=tabpanel]")?.getBoundingClientRect();

    expect(new Set(widths).size).toBe(1);
    expect(panel?.left).toBeGreaterThan(listOf(root).getBoundingClientRect().right);
  }),
);

// The hairline, the room before it and the active tab's bar are one edge of the list: the end
// edge, which is the left one on a right-to-left page.
describe.each(["ltr", "rtl"] as const)("a vertical line list on a %s page", (dir) => {
  it.live("keeps its tabs one step from the hairline at its end edge", () =>
    Effect.gen(function* () {
      const root = yield* container(dir);

      yield* BrowserHost.mountEffect(
        Sections,
        { value: "overview", orientation: "vertical", variant: "line" },
        root,
      );

      const list = listOf(root);
      const computed = getComputedStyle(list);

      const [start, end] =
        dir === "ltr" ? (["Left", "Right"] as const) : (["Right", "Left"] as const);

      expect({
        paddingStart: computed[`padding${start}`],
        paddingEnd: computed[`padding${end}`],
        hairlineStart: computed[`border${start}Width`],
        hairlineEnd: computed[`border${end}Width`],
      }).toEqual({
        paddingStart: "0px",
        paddingEnd: "4px",
        hairlineStart: "0px",
        hairlineEnd: "1px",
      });

      const edges = list.getBoundingClientRect();
      const first = tab("Overview").getBoundingClientRect();

      // From the tab's end edge to the inside of the hairline.
      expect(dir === "ltr" ? edges.right - 1 - first.right : first.left - (edges.left + 1)).toBe(4);
      // The active tab's own bar lies over the hairline, at the same edge.
      expect(getComputedStyle(tab("Overview"), "::after")[dir === "ltr" ? "right" : "left"]).toBe(
        "-5px",
      );
    }),
  );
});

it.live("breaks a word a narrow panel beside a vertical list has no room for", () =>
  Effect.gen(function* () {
    const root = yield* container();
    // The list and its button leave the panel narrower than "deployments" in any font.
    root.style.inlineSize = "18rem";

    yield* BrowserHost.mountEffect(
      Sections,
      { value: "overview", orientation: "vertical", variant: "line" },
      root,
    );

    const text = root.querySelector("[role=tabpanel] p") ?? root;

    expect(text.clientWidth).toBeGreaterThan(0);
    expect(text.scrollWidth).toBe(text.clientWidth);
  }),
);
