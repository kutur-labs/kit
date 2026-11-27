// Runs in Chromium: the themed ToggleGroup's items, which key on `pressed` and `disabled`, and
// its root, which keys on `orientation`.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Editor } from "../app/editor.ts";
import { colorOf, container } from "./page.ts";

const item = (name: string) => page.getByRole("button", { name });

const edgeOf = (name: string) => getComputedStyle(item(name).element()).borderTopColor;

it.live("marks the pressed item alone with the accent, and dims a disabled one", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(
      Editor,
      { orientation: "horizontal", disabled: false },
      yield* container(),
    );

    expect(edgeOf("Write")).toBe(colorOf("accent"));
    expect(edgeOf("Preview")).not.toBe(colorOf("accent"));

    yield* Effect.promise(() => item("Preview").click());
    yield* Effect.promise(() => expect.poll(() => edgeOf("Preview")).toBe(colorOf("accent")));
    expect(edgeOf("Write")).not.toBe(colorOf("accent"));

    expect(getComputedStyle(item("Preview").element()).opacity).toBe("1");
    expect(getComputedStyle(item("Split").element()).opacity).toBe("0.5");
  }),
);

for (const orientation of ["horizontal", "vertical"] as const) {
  it.live(`lays a ${orientation} group's items out along its orientation`, () =>
    Effect.gen(function* () {
      yield* BrowserHost.mountEffect(Editor, { orientation, disabled: false }, yield* container());

      const first = item("Write").element().getBoundingClientRect();
      const second = item("Preview").element().getBoundingClientRect();

      if (orientation === "horizontal") {
        expect(second.top).toBe(first.top);
        expect(second.left).toBeGreaterThan(first.right);
      } else {
        expect(second.left).toBe(first.left);
        expect(second.top).toBeGreaterThan(first.bottom);
      }
    }),
  );
}
