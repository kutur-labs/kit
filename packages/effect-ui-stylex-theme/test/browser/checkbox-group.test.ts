// Runs in Chromium: the themed CheckboxGroup's column, which keeps its checkboxes' targets apart.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Preferences } from "../app/preferences.ts";
import { container } from "./page.ts";

it.live("stacks its checkboxes, their centres a pointer target apart at least", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(
      Preferences,
      { disabled: false, readOnly: false, validated: false, keepMounted: false },
      yield* container(),
    );

    const group = page.getByRole("group", { name: "Email me about" });

    const boxes = [...group.element().querySelectorAll("[role=checkbox]")].map((box) =>
      box.getBoundingClientRect(),
    );

    // The target is the box's `::before`, size.target square: 24px under a mouse, 44px under a
    // finger.
    const [first] = group.element().querySelectorAll("[role=checkbox]");
    const target = Number.parseFloat(getComputedStyle(first ?? document.body, "::before").height);

    expect(boxes).toHaveLength(4);
    expect(target).toBeGreaterThanOrEqual(24);
    expect(boxes.map((box) => box.left)).toEqual(boxes.map(() => boxes[0]?.left));

    for (const [index, box] of boxes.entries()) {
      if (index > 0) {
        expect(box.top - (boxes[index - 1]?.top ?? 0), `row ${index}`).toBeGreaterThanOrEqual(
          target,
        );
      }
    }
  }),
);
