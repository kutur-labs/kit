// Runs in Chromium: the themed Toolbar's layout and separators, which key on `orientation`, and
// the disabled look it gives its items, which only the toolbar knows of.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Editor } from "../app/editor.ts";
import { container } from "./page.ts";

const rectOf = (name: string) =>
  page.getByRole("button", { name }).element().getBoundingClientRect();

const opacityOf = (element: Element) => getComputedStyle(element).opacity;

for (const orientation of ["horizontal", "vertical"] as const) {
  it.live(`lays a ${orientation} toolbar's items out with hairlines across between them`, () =>
    Effect.gen(function* () {
      yield* BrowserHost.mountEffect(Editor, { orientation, disabled: false }, yield* container());

      const toolbar = page.getByRole("toolbar").element();
      const box = toolbar.getBoundingClientRect();
      const separator = toolbar.querySelector("[role=separator]")?.getBoundingClientRect();
      const bold = rectOf("Bold");
      const left = rectOf("Left");
      const undo = rectOf("Undo");
      const redo = rectOf("Redo");

      if (orientation === "horizontal") {
        // A row, which wraps on a narrow page: the first two items fit one line at 320px.
        expect(left.left).toBeGreaterThan(bold.right);
        expect(left.top + left.height / 2).toBe(bold.top + bold.height / 2);
        expect(separator?.width).toBe(1);
        expect(separator?.height).toBeGreaterThanOrEqual(bold.height);
        // A group lays its own items out as the toolbar does.
        expect(redo.top).toBe(undo.top);
        expect(redo.left).toBeGreaterThan(undo.right);
      } else {
        expect(left.top).toBeGreaterThan(bold.bottom);
        expect(left.left).toBe(bold.left);
        expect(separator?.height).toBe(1);
        expect(separator?.width).toBe(box.width);
        expect(redo.left).toBe(undo.left);
        expect(redo.top).toBeGreaterThan(undo.bottom);
      }
    }),
  );
}

it.live("dims the item the toolbar disables, under a Button that does not know of it", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(
      Editor,
      { orientation: "horizontal", disabled: false },
      yield* container(),
    );

    expect(opacityOf(page.getByRole("button", { name: "Undo" }).element())).toBe("1");
    expect(opacityOf(page.getByRole("button", { name: "Redo" }).element())).toBe("0.5");
    expect(opacityOf(page.getByRole("textbox", { name: "Find" }).element())).toBe("1");
  }),
);

it.live("dims every button and the input of a disabled toolbar", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Editor, { orientation: "horizontal", disabled: true }, root);

    // Disabled items are out of the roles' reach in some states, so they are found by their text.
    const toolbar = root.querySelector("[role=toolbar]");
    const buttons = [...(toolbar?.querySelectorAll("button") ?? [])];

    expect(buttons.map((button) => button.textContent)).toEqual([
      "Bold",
      "Left",
      "Centre",
      "Right",
      "Undo",
      "Redo",
    ]);
    expect(buttons.map(opacityOf)).toEqual(buttons.map(() => "0.5"));
    expect(opacityOf(toolbar?.querySelector("input") ?? root)).toBe("0.5");
  }),
);
