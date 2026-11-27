// Runs in Chromium: the themed Input at rest, under the pointer, as a read-only well and while
// disabled.
import { BrowserHost, Html } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect, Schema } from "effect";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Input } from "../../src/input.ts";
import { colorOf, container, edgeEases, hoverMoves, isClear, media } from "./page.ts";

const Inputs = Html.component({
  name: "Inputs",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.attr("data-testid", "column").children(
      Input(h, { props: { value: "Ada" } }).attr("aria-label", "Name"),
      Input(h, { props: { value: "ada@example.com" } }).attrs({
        "aria-label": "Email",
        readonly: "",
      }),
      Input(h, { props: { value: "Admin", disabled: true } }).attr("aria-label", "Role"),
    ),
});

const input = (name: string) => page.getByRole("textbox", { name });

const styleOf = (name: string) => getComputedStyle(input(name).element());

it.live("fills its container on the subtle fill and dims while disabled", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Inputs, {}, root);

    const column = root.querySelector("[data-testid=column]")?.getBoundingClientRect();

    expect(input("Name").element().getBoundingClientRect().width).toBe(column?.width);

    // Forced colors replace the fill with the page's.
    if (!media.forcedColors) expect(styleOf("Name").backgroundColor).toBe(colorOf("subtle"));

    expect(styleOf("Name").opacity).toBe("1");
    expect(styleOf("Role").opacity).toBe("0.5");
  }),
);

// Forced colors draw every edge in the system's color, at rest too, and a finger has no hover.
it.live.runIf(media.hover && !media.forcedColors)(
  "turns its edge to color.control under the pointer, and keeps a read-only well's clear",
  () =>
    Effect.gen(function* () {
      yield* BrowserHost.mountEffect(Inputs, {}, yield* container());

      expect(styleOf("Name").borderTopColor).toBe(colorOf("border"));

      yield* Effect.promise(() => userEvent.hover(input("Name")));
      yield* Effect.promise(() =>
        expect.poll(() => styleOf("Name").borderTopColor).toBe(colorOf("control")),
      );

      yield* Effect.promise(() => userEvent.hover(input("Email")));
      yield* Effect.promise(() =>
        expect.poll(() => styleOf("Name").borderTopColor).toBe(colorOf("border")),
      );
      expect(isClear(styleOf("Email").borderTopColor)).toBe(true);
    }),
);

it.live.runIf(media.hover && !media.forcedColors)(
  "eases the edge in under the pointer, and snaps it back as the pointer leaves",
  () =>
    Effect.gen(function* () {
      yield* BrowserHost.mountEffect(Inputs, {}, yield* container());

      expect(yield* hoverMoves(input("Name").element())).toEqual(edgeEases);
    }),
);

it.live("draws a readonly input as a well: a deeper fill, and no text cursor", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(Inputs, {}, yield* container());

    expect(styleOf("Email").cursor).toBe("default");
    expect(styleOf("Name").cursor).toBe("text");

    // Forced colors replace both fills with the page's and draw the transparent edge.
    if (!media.forcedColors) {
      expect(styleOf("Email").backgroundColor).not.toBe(colorOf("subtle"));
      expect(isClear(styleOf("Email").borderTopColor)).toBe(true);
    }
  }),
);
