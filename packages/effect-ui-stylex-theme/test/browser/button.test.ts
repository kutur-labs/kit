// Runs in Chromium: the themed Button under the pointer and while disabled, and the primary
// layer's label against its hovered fill, under the README's presets in both schemes.
import { BrowserHost, Html } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect, Schema } from "effect";
import { afterEach, expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Button } from "../../src/button.ts";
import { applyPreset, Preset } from "../app/presets.ts";
import { colorOf, container, media } from "./page.ts";

const Primary = Button.restyle(Button.primary);

const Actions = Html.component({
  name: "Actions",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div(
      Primary(h).children("Save"),
      Button(h).children("Discard"),
      Button(h, { props: { disabled: true } }).children("Archive"),
      Button(h, { props: { disabled: true, focusableWhenDisabled: true } }).children("Locked"),
    ),
});

const canvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true });

const luminance = (color: string) => {
  if (canvas === null) throw new Error("The test reads colors through a 2D canvas.");

  canvas.clearRect(0, 0, 1, 1);
  canvas.fillStyle = color;
  canvas.fillRect(0, 0, 1, 1);

  const [red = 0, green = 0, blue = 0] = Array.from(
    canvas.getImageData(0, 0, 1, 1).data.slice(0, 3),
    (channel) => {
      const value = channel / 255;

      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    },
  );

  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

const contrast = (a: string, b: string) => {
  const [lighter = 0, darker = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);

  return (lighter + 0.05) / (darker + 0.05);
};

afterEach(() => {
  document.documentElement.removeAttribute("style");
});

// Ember's light accent reaches 4.92:1 and Paper's 4.84:1, close to the 4.5:1 a label needs. A
// finger has no hover, and forced colors replace the fill.
const cases = Preset.literals.flatMap((preset) =>
  (["light", "dark"] as const).map((scheme) => ({ preset, scheme })),
);

for (const { preset, scheme } of cases) {
  it.live.runIf(media.hover && !media.forcedColors)(
    `keeps a primary button's label at 4.5:1 on hover in ${preset} ${scheme}`,
    () =>
      Effect.gen(function* () {
        document.documentElement.style.colorScheme = scheme;
        applyPreset(preset);
        yield* BrowserHost.mountEffect(Actions, {}, yield* container());

        const save = page.getByRole("button", { name: "Save" });
        const rest = getComputedStyle(save.element()).backgroundColor;

        yield* Effect.promise(() => userEvent.hover(save));

        const { backgroundColor, color } = getComputedStyle(save.element());

        expect(backgroundColor).not.toBe(rest);
        expect(contrast(color, backgroundColor)).toBeGreaterThanOrEqual(4.5);
      }),
  );
}

// Forced colors draw every edge in the system's color, at rest too.
it.live.runIf(media.hover && !media.forcedColors)(
  "turns a button's edge to color.control under the pointer",
  () =>
    Effect.gen(function* () {
      yield* BrowserHost.mountEffect(Actions, {}, yield* container());

      const discard = page.getByRole("button", { name: "Discard" });

      expect(getComputedStyle(discard.element()).borderTopColor).not.toBe(colorOf("control"));

      yield* Effect.promise(() => userEvent.hover(discard));
      yield* Effect.promise(() =>
        expect
          .poll(() => getComputedStyle(discard.element()).borderTopColor)
          .toBe(colorOf("control")),
      );
    }),
);

it.live("dims a disabled button and keeps the pointer off it, focusable or not", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(Actions, {}, yield* container());

    const looks = ["Discard", "Archive", "Locked"].map((name) => {
      const { opacity, pointerEvents } = getComputedStyle(
        page.getByRole("button", { name }).element(),
      );

      return `${name} ${opacity} ${pointerEvents}`;
    });

    expect(looks).toEqual(["Discard 1 auto", "Archive 0.5 none", "Locked 0.5 none"]);
  }),
);
