// Runs in Chromium: the themed Toggle's mark, which keys on the `pressed` and `disabled` states.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Editor } from "../app/editor.ts";
import { colorOf, container, media } from "./page.ts";

it.live("marks a pressed toggle with the accent on its edge and a deeper fill", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(
      Editor,
      { orientation: "horizontal", disabled: false },
      yield* container(),
    );

    const bold = page.getByRole("button", { name: "Bold" });
    // Read out, as the computed style follows the element.
    const { borderTopColor, backgroundColor, color } = getComputedStyle(bold.element());
    const rest = { borderTopColor, backgroundColor, color };

    expect(rest.borderTopColor).not.toBe(colorOf("accent"));

    yield* Effect.promise(() => bold.click());
    yield* Effect.promise(() => expect.element(bold).toHaveAttribute("aria-pressed", "true"));

    const pressed = getComputedStyle(bold.element());

    // The button eases its colors under the pointer, which the click left over it.
    yield* Effect.promise(() => expect.poll(() => pressed.borderTopColor).toBe(colorOf("accent")));
    expect(pressed.backgroundColor).not.toBe(rest.backgroundColor);

    // Forced colors give the pressed toggle the system's selection colors, text included.
    if (media.forcedColors) {
      expect(pressed.backgroundColor).toBe(colorOf("accent"));
      expect(pressed.color).not.toBe(rest.color);
    } else {
      expect(pressed.color).toBe(rest.color);
    }
  }),
);

it.live("dims a disabled toggle", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(
      Editor,
      { orientation: "horizontal", disabled: false },
      yield* container(),
    );

    const opacityOf = (name: string) =>
      getComputedStyle(page.getByRole("button", { name }).element()).opacity;

    expect(opacityOf("Bold")).toBe("1");
    expect(opacityOf("Wrap lines")).toBe("0.5");
  }),
);
