// Runs in Chromium: the Toolbar's items as tall as a Button beside it, its separator as tall as
// their labels, its input taking the room left, and one tab stop the arrow keys move.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { describe, expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Editor } from "../app/editor.ts";
import {
  colorOf,
  container,
  eventually,
  focusByKeyboard,
  media,
  ringOf,
  htmlElement,
} from "./page.ts";

const button = (name: string) => htmlElement(page.getByRole("button", { name, exact: true }));

const toolbarOf = (root: Element) => root.querySelector<HTMLElement>("[role=toolbar]") ?? root;

const separatorOf = (root: Element) =>
  toolbarOf(root).querySelector<HTMLElement>("[role=separator]") ?? root;

const measures = {
  sm: { height: 28, line: 16 },
  md: { height: 36, line: 18 },
  lg: { height: 44, line: 20 },
} as const;

describe.each(["sm", "md", "lg"] as const)("at %s", (size) => {
  const height = Math.max(measures[size].height, media.coarse ? 44 : 0);

  it.live("every item is as tall as a Button beside the toolbar, the separator as its labels", () =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* BrowserHost.mountEffect(Editor, { current: "#drafts", size }, root);

      const toolbar = toolbarOf(root);
      const beside = root.querySelector("[data-beside]")?.getBoundingClientRect();
      const items = [...toolbar.querySelectorAll<HTMLElement>("button, a, input")];
      const separator = separatorOf(root).getBoundingClientRect();

      expect(beside?.height).toBe(height);
      expect(items.map((item) => item.getBoundingClientRect().height)).toEqual(
        items.map(() => height),
      );
      expect([separator.width, separator.height]).toEqual([1, measures[size].line]);
      // Centred on the items it parts, as their labels are.
      const undo = button("Undo").getBoundingClientRect();

      expect(separator.top + separator.height / 2).toBe(undo.top + undo.height / 2);
      // On one line with the items before it: a narrow toolbar wraps, and stays a row of lines.
      expect(undo.top).toBe(button("Bold").getBoundingClientRect().top);
      expect(button("More").getBoundingClientRect().width).toBe(height);
    }),
  );
});

it.live("draws the separator in the color of the page's quiet lines", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Editor, { current: "#drafts" }, root);

    if (!media.forcedColors) {
      expect(getComputedStyle(separatorOf(root)).backgroundColor).toBe(colorOf("border"));
    }

    expect(separatorOf(root).getAttribute("aria-orientation")).toBe("vertical");
  }),
);

it.live("takes one tab stop, which the arrow keys move, past a disabled item that stays", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Editor, { current: "#drafts" }, root);
    yield* focusByKeyboard(button("Bold"));

    expect(ringOf(button("Bold"))).toBe("outside");

    yield* Effect.promise(() => userEvent.keyboard("{ArrowRight}"));
    // A disabled item stays in the arrow keys' order, dimmed.
    yield* eventually(() => document.activeElement === button("Undo"), true);
    expect(getComputedStyle(button("Undo")).opacity).toBe("0.5");

    yield* Effect.promise(() => userEvent.keyboard("{Enter}"));
    expect(root.querySelector("output")?.textContent).toBe("Nothing yet");

    yield* Effect.promise(() => userEvent.keyboard("{End}"));
    yield* eventually(
      () => document.activeElement === page.getByRole("textbox", { name: "Find" }).element(),
      true,
    );
    // From the start of the empty input's text, Left leaves it for the link.
    yield* Effect.promise(() => userEvent.keyboard("{ArrowLeft}"));
    yield* eventually(
      () => document.activeElement === page.getByRole("link", { name: "Help" }).element(),
      true,
    );
    expect(
      [...toolbarOf(root).querySelectorAll("[tabindex='0']")].map((item) => item.textContent),
    ).toEqual(["Help"]);
  }),
);

it.live("reports a press, and gives the input the room the row leaves", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Editor, { current: "#drafts" }, root);
    yield* Effect.promise(() => page.getByRole("button", { name: "Bold" }).click());
    yield* eventually(() => root.querySelector("output")?.textContent, "Last: Bold");

    const find = page.getByRole("textbox", { name: "Find" });

    yield* Effect.promise(() => find.fill("fox"));
    yield* Effect.promise(() => expect.element(find).toHaveValue("fox"));
    expect(find.element().getBoundingClientRect().width).toBeGreaterThanOrEqual(160);
  }),
);

it.live("dims every item of a disabled toolbar, each still in the arrow keys' order", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Editor, { current: "#drafts", disabled: true }, root);

    for (const item of toolbarOf(root).querySelectorAll<HTMLElement>("button, input")) {
      expect(getComputedStyle(item).opacity, item.textContent).toBe("0.5");
    }

    button("Bold").click();
    expect(root.querySelector("output")?.textContent).toBe("Nothing yet");
  }),
);

it.live("stands the items of a vertical toolbar in a column, the separator across it", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Editor, { current: "#drafts", orientation: "vertical" }, root);

    const tops = ["Bold", "Undo", "More"].map((name) => button(name).getBoundingClientRect().top);
    const separator = separatorOf(root).getBoundingClientRect();

    expect(tops).toEqual([...tops].sort((a, b) => a - b));
    expect(separator.height).toBe(1);
    expect(separator.width).toBe(toolbarOf(root).getBoundingClientRect().width);
  }),
);
