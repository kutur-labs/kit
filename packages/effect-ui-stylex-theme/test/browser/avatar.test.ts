// Runs in Chromium: the themed Avatar's circle, around the picture and around the fallback.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Usage } from "../app/usage.ts";
import { container } from "./page.ts";

it.live("clips the picture to a circle, and centres the fallback in one as large", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(
      Usage,
      { orientation: "horizontal", uploaded: 30 },
      yield* container(),
    );

    // @effect/ui-kit draws the image once the browser has loaded it.
    const image = page.getByRole("img", { name: "Ada Lovelace" });

    yield* Effect.promise(() => expect.element(image).toBeVisible());

    const picture = image.element().getBoundingClientRect();
    const circle = image.element().parentElement ?? document.body;
    const round = circle.getBoundingClientRect();
    const initials = page.getByText("GH").element();
    const other = initials.parentElement?.getBoundingClientRect();
    const text = initials.getBoundingClientRect();

    expect(round.width).toBe(round.height);
    expect(round.width).toBeGreaterThan(0);
    expect(Number.parseFloat(getComputedStyle(circle).borderRadius)).toBeGreaterThan(round.width);
    expect(getComputedStyle(circle).overflow).toBe("hidden");

    // The picture fills the circle inside its hairline.
    expect([picture.left, picture.top, picture.width, picture.height]).toEqual([
      round.left + 1,
      round.top + 1,
      round.width - 2,
      round.height - 2,
    ]);

    // The fallback's circle is the picture's size, and its initials fill it, centred.
    expect([other?.width, other?.height]).toEqual([round.width, round.height]);
    expect([text.width, text.height]).toEqual([round.width - 2, round.height - 2]);
    expect(getComputedStyle(initials).justifyContent).toBe("center");
    expect(getComputedStyle(initials).alignItems).toBe("center");
  }),
);
