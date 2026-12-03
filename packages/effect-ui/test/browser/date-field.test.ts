// Runs in Chromium: the DateField as the browser computes it: a date typed and committed in a
// Field, in a box as tall as every other field.

import { it } from "@effect/vitest";
import { Effect } from "effect";
import { BrowserHost } from "effect/ui/html";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Trip } from "../app/trip.ts";
import { colorOf, container, focusByKeyboard, media, ringOf, heightOf } from "./page.ts";

type Props = typeof Trip.props.Type;

const back = page.getByRole("textbox", { name: "Return" });

const mounted = (props: Partial<Props> = {}) =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Trip, { back: null, due: null, open: false, ...props }, root);

    return root;
  });

it.live(
  "commits a typed date with Enter, writes it as the locale does, drops one that is not",
  () =>
    Effect.gen(function* () {
      const root = yield* mounted({ back: "2026-11-18" });

      expect(back.element()).toHaveValue("18/11/2026");
      expect(back.element().getAttribute("placeholder")).toBe("dd/mm/yyyy");
      // The form's value is the ISO date.
      expect(root.querySelector<HTMLInputElement>('input[name="back"]')?.value).toBe("2026-11-18");

      yield* Effect.promise(() => back.fill("2026-12-01"));
      yield* Effect.promise(() => userEvent.keyboard("{Enter}"));
      yield* Effect.promise(() => expect.element(back).toHaveValue("01/12/2026"));

      yield* Effect.promise(() => back.fill("31/02/2026"));
      // Focus leaves for the next field.
      yield* Effect.promise(() => userEvent.keyboard("{Tab}"));
      yield* Effect.promise(() => expect.element(back).toHaveValue("01/12/2026"));
    }),
);

it.live("takes the Field's verdict: a danger edge and ring, and the error under it", () =>
  Effect.gen(function* () {
    const root = yield* mounted({ back: "2026-11-18", invalid: true });

    expect(back.element().getAttribute("aria-invalid")).toBe("true");
    expect(root.querySelector("[role=alert]")?.textContent).toBe(
      "Pick a day after the trip starts.",
    );
    yield* focusByKeyboard(back.element());
    expect(ringOf(back.element(), media.forcedColors ? "ring" : "danger")).toBe("outside");
  }),
);

it.live("draws the date in the text color, a muted placeholder, as tall as an input", () =>
  Effect.gen(function* () {
    yield* mounted();

    expect(getComputedStyle(back.element()).color).toBe(colorOf("fg"));

    if (!media.forcedColors) {
      expect(getComputedStyle(back.element(), "::placeholder").color).toBe(colorOf("fgMuted"));
    }

    expect(back.element().getBoundingClientRect().height).toBe(heightOf("md"));
  }),
);
