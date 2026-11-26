// The CSS DialogStyle adds for a Dialog to work, measured in a browser: @effect/ui-kit resets the
// <dialog> to an empty box in the viewport's corner, so its layers cover nothing by themselves.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Project } from "../app/dialog.ts";

const container = Effect.acquireRelease(
  Effect.sync(() => document.body.appendChild(document.createElement("div"))),
  (element) => Effect.sync(() => element.remove()),
);

const boxOf = (element: Element | null | undefined) => {
  const { x, y, width, height } = element?.getBoundingClientRect() ?? new DOMRect();

  return { x, y, width, height };
};

it.live("a styled Dialog's backdrop and viewport cover the page", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(Project, {}, yield* container);
    yield* Effect.promise(() => page.getByRole("button", { name: "Delete project" }).click());

    const title = page.getByRole("heading", { name: "Delete the project?" });

    yield* Effect.promise(() => expect.element(title).toBeVisible());

    const popup = title.element().parentElement;
    const viewport = popup?.parentElement;
    const whole = { x: 0, y: 0, width: window.innerWidth, height: window.innerHeight };

    expect(boxOf(viewport)).toEqual(whole);
    expect(boxOf(viewport?.previousElementSibling)).toEqual(whole);
    // The <dialog> around them is the empty box they would otherwise be laid out in.
    expect(boxOf(viewport?.parentElement)).toEqual({ x: 0, y: 0, width: 0, height: 0 });
  }),
);
