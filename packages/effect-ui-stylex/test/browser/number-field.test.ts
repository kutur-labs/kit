// What NumberFieldStyle relies on that only a browser shows: what @effect/ui-kit's mount writes
// inline on the scrub cursor while a drag holds the pointer lock, which `Owns` in
// src/internal/owned.ts keeps out of the cursor's styles. A Scene runs no mount. A browser grants
// the lock to a real press only, so the test stands in for the lock itself, as @effect/ui-kit's
// own tests do, and everything after it is the real mount.
import { NumberField } from "@effect/ui-kit";
import { BrowserHost, Html } from "@effect/ui/html";
import { it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect, Schema } from "effect";
import { expect } from "vitest";

import { NumberFieldStyle } from "../../src/index.ts";

const s = stylex.create({
  area: { cursor: "ew-resize" },
  cursor: { inlineSize: 20, blockSize: 20, backgroundColor: "CanvasText" },
});

const Amount = NumberFieldStyle.styled(NumberField, {
  scrubArea: s.area,
  scrubAreaCursor: s.cursor,
});

const Page = Html.component({
  name: "Page",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Amount(h, {
      props: { value: 5 },
      onEmit: { Updated: () => undefined, Committed: () => undefined },
      view: (numberField) =>
        numberField
          .root(h.div)
          .children(
            numberField
              .scrubArea({ element: h.label.attr("data-testid", "area") })
              .children(
                "Amount",
                numberField.scrubAreaCursor(h.span.attr("data-testid", "cursor")),
              ),
            numberField.input(h.input),
          ),
    }),
});

// A pointer lock that is granted when asked for, in place of the browser's, which needs a press
// of a real pointer.
const pointerLock = Effect.acquireRelease(
  Effect.sync(() => {
    let held: Element | null = null;

    const change = (element: Element | null) => {
      held = element;
      document.dispatchEvent(new Event("pointerlockchange"));
    };

    Object.defineProperty(document, "pointerLockElement", {
      configurable: true,
      get: () => held,
    });

    Object.assign(document, { exitPointerLock: () => change(null) });

    Object.assign(document.body, {
      requestPointerLock: () => Promise.resolve().then(() => change(document.body)),
    });
  }),
  () =>
    Effect.sync(() => {
      Reflect.deleteProperty(document, "pointerLockElement");
      Reflect.deleteProperty(document, "exitPointerLock");
      Reflect.deleteProperty(document.body, "requestPointerLock");
    }),
);

const container = Effect.acquireRelease(
  Effect.sync(() => document.body.appendChild(document.createElement("div"))),
  (element) => Effect.sync(() => element.remove()),
);

// The properties of an element's inline style, each longhand by its CSS name, sorted.
const inlineOf = (element: HTMLElement | null) => [...(element?.style ?? [])].sort();

const pressedAt = { x: 60, y: 40 };

it.live("@effect/ui-kit's mount moves the scrub cursor with the transform its family owns", () =>
  Effect.gen(function* () {
    yield* pointerLock;

    const root = yield* container;

    yield* BrowserHost.mountEffect(Page, {}, root);

    root.querySelector("[data-testid=area]")?.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        cancelable: true,
        button: 0,
        pointerId: 1,
        pointerType: "mouse",
        clientX: pressedAt.x,
        clientY: pressedAt.y,
      }),
    );

    const cursor = () => root.querySelector<HTMLElement>("[data-testid=cursor]");

    yield* Effect.promise(() => expect.poll(() => cursor()?.style.transform ?? "").not.toBe(""));

    expect(
      inlineOf(cursor()),
      "What @effect/ui-kit writes inline on the scrub cursor changed. NumberFieldScrubAreaCursor in src/internal/owned.ts owns position, the insets, the margins, pointer-events and transform: own what is new, and take out what is gone.",
    ).toEqual([
      "bottom",
      "left",
      "margin-bottom",
      "margin-left",
      "margin-right",
      "margin-top",
      "pointer-events",
      "position",
      "right",
      "top",
      "transform",
    ]);

    // Centred on the pointer, with the size its styles give it: the popover's own border and
    // padding are gone.
    yield* Effect.promise(() =>
      expect
        .poll(() => {
          const { x, y, width, height } = cursor()?.getBoundingClientRect() ?? new DOMRect();

          return { x: x + width / 2, y: y + height / 2, width, height };
        })
        .toEqual({ ...pressedAt, width: 20, height: 20 }),
    );
  }),
);
