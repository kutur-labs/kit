// Runs in Chromium: the themed NumberField's row, its buttons at a bound and in a read-only
// field, and the cursor that stands in for the pointer during a drag.
import { BrowserHost, Html } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect, Schema } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { NumberField } from "../../src/number-field.ts";
import { colorOf, container, edgeEases, hoverMoves, media } from "./page.ts";

const Seats = Html.component({
  name: "Seats",
  props: Schema.Struct({
    value: Schema.Finite,
    disabled: Schema.Boolean,
    readOnly: Schema.Boolean,
  }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    NumberField(h, {
      props: { ...h.props, min: 1, max: 5, locale: "en-US" },
      onEmit: { Updated: () => undefined, Committed: () => undefined },
      view: (numberField) =>
        numberField
          .root(h.div)
          .children(
            numberField
              .scrubArea({ element: h.span.attr("data-testid", "area") })
              .children(
                "Seats",
                numberField
                  .scrubAreaCursor(h.span.attr("data-testid", "cursor"))
                  ?.children(NumberField.scrub(h)),
              ),
            numberField
              .group(h.div.attr("data-testid", "group"))
              .children(
                numberField.decrement({ element: h.button }).children(NumberField.minus(h)),
                numberField.input(h.input.attr("aria-label", "Seats")),
                numberField.increment({ element: h.button }).children(NumberField.plus(h)),
              ),
          ),
    }),
});

const rest = { value: 3, disabled: false, readOnly: false };

const minus = page.getByRole("button", { name: "Decrease" });

const plus = page.getByRole("button", { name: "Increase" });

const input = page.getByRole("textbox", { name: "Seats" });

const dimmed = (...parts: ReadonlyArray<Element>) =>
  parts
    .map((part) => {
      const { opacity, pointerEvents } = getComputedStyle(part);

      return `${opacity} ${pointerEvents}`;
    })
    .join(", ");

for (const dir of ["ltr", "rtl"] as const) {
  it.live(`draws the input between two square buttons in a row it fills, in ${dir}`, () =>
    Effect.gen(function* () {
      const root = yield* container(dir);

      // Narrower than an <input> is by itself: the input gives way to the buttons.
      root.style.inlineSize = "10rem";
      yield* BrowserHost.mountEffect(Seats, rest, root);

      const group = root.querySelector("[data-testid=group]");
      const frame = group?.getBoundingClientRect();
      const gap = Number.parseFloat(getComputedStyle(group ?? root).columnGap);

      const boxes = [minus, input, plus].map((part) => part.element().getBoundingClientRect());
      const [before, field, after] = dir === "ltr" ? boxes : [...boxes].reverse();

      expect(gap).toBeGreaterThan(0);
      expect(boxes.map((box) => [box.top, box.height])).toEqual(
        boxes.map(() => [frame?.top, frame?.height]),
      );
      expect([boxes[0]?.width, boxes[2]?.width]).toEqual([frame?.height, frame?.height]);
      // From the row's left edge to its right: a part, a gap, a part, a gap, a part.
      expect([before?.left, field?.left, after?.left, after?.right]).toEqual([
        frame?.left,
        (before?.right ?? 0) + gap,
        (field?.right ?? 0) + gap,
        frame?.right,
      ]);
      expect(boxes.map((box) => box.width > 0)).toEqual([true, true, true]);

      // The row stands space.xs under the label, as a field's control does.
      const area = root.querySelector("[data-testid=area]")?.getBoundingClientRect();

      expect((frame?.top ?? 0) - (area?.bottom ?? 0)).toBe(4);
    }),
  );
}

// Forced colors replace the fill with the page's and draw every edge in the system's color.
it.live.runIf(!media.forcedColors)(
  "draws the input as a field: a hairline on the subtle fill",
  () =>
    Effect.gen(function* () {
      yield* BrowserHost.mountEffect(Seats, rest, yield* container());

      const { backgroundColor, borderTopColor, borderTopStyle, borderTopWidth } = getComputedStyle(
        input.element(),
      );

      expect([backgroundColor, borderTopColor, borderTopStyle, borderTopWidth]).toEqual([
        colorOf("subtle"),
        colorOf("border"),
        "solid",
        "1px",
      ]);
    }),
);

it.live.runIf(media.hover && !media.forcedColors)(
  "eases the input's edge in under the pointer, and snaps it back as the pointer leaves",
  () =>
    Effect.gen(function* () {
      yield* BrowserHost.mountEffect(Seats, rest, yield* container());

      expect(yield* hoverMoves(input.element())).toEqual(edgeEases);
    }),
);

it.live("draws a minus and a plus in the buttons, and the number in digits of one width", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(Seats, rest, yield* container());

    const paths = (button: Element) =>
      [...button.querySelectorAll("path")].map((path) => path.getAttribute("d"));

    expect(paths(minus.element())).toEqual(["M4 8h8"]);
    expect(paths(plus.element())).toEqual(["M4 8h8", "M8 4v8"]);
    expect(getComputedStyle(input.element()).fontVariantNumeric).toBe("tabular-nums");
  }),
);

it.live("dims the button that cannot step at a bound, and both in a read-only field", () =>
  Effect.gen(function* () {
    const buttons = () => dimmed(minus.element(), plus.element());

    const between = yield* container();

    yield* BrowserHost.mountEffect(Seats, rest, between);
    expect(buttons()).toBe("1 auto, 1 auto");
    between.remove();

    const atMin = yield* container();

    yield* BrowserHost.mountEffect(Seats, { ...rest, value: 1 }, atMin);
    expect(buttons()).toBe("0.5 none, 1 auto");
    atMin.remove();

    yield* BrowserHost.mountEffect(Seats, { ...rest, readOnly: true }, yield* container());
    expect(buttons()).toBe("0.5 none, 0.5 none");
  }),
);

it.live("dims a disabled field's input and buttons", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(Seats, { ...rest, disabled: true }, yield* container());

    expect(getComputedStyle(input.element()).opacity).toBe("0.5");
    expect(dimmed(minus.element(), plus.element())).toBe("0.5 none, 0.5 none");
  }),
);

it.live(
  "shows which way to drag on the scrub area, as wide as its text, unless nothing steps",
  () =>
    Effect.gen(function* () {
      const area = () => {
        const element = page.getByTestId("area").element();
        const group = element.nextElementSibling?.getBoundingClientRect();

        return [
          getComputedStyle(element).cursor,
          element.getBoundingClientRect().width < (group?.width ?? 0) / 2,
        ];
      };

      const enabled = yield* container();

      yield* BrowserHost.mountEffect(Seats, rest, enabled);
      expect(area()).toEqual(["ew-resize", true]);
      enabled.remove();

      const readOnly = yield* container();

      yield* BrowserHost.mountEffect(Seats, { ...rest, readOnly: true }, readOnly);
      expect(area()).toEqual(["default", true]);
      readOnly.remove();

      yield* BrowserHost.mountEffect(Seats, { ...rest, disabled: true }, yield* container());
      expect(area()).toEqual(["default", true]);
    }),
);

// A pointer lock that is granted when asked for, in place of the browser's, which needs a press
// of a real pointer. @effect/ui-kit draws the cursor only while a drag holds the lock.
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

it.live("draws the scrub cursor as a two-headed arrow in the text color, with no box", () =>
  Effect.gen(function* () {
    yield* pointerLock;
    yield* BrowserHost.mountEffect(Seats, rest, yield* container());

    const press = () =>
      page
        .getByTestId("area")
        .element()
        .dispatchEvent(
          new PointerEvent("pointerdown", {
            bubbles: true,
            cancelable: true,
            button: 0,
            pointerId: 1,
            pointerType: "mouse",
            clientX: 20,
            clientY: 20,
          }),
        );

    const cursor = () => document.querySelector<HTMLElement>("[data-testid=cursor]");

    // The scrub area listens once its mount has run, some time after the first render, so the
    // press is repeated until a drag has started. Each press starts the drag over.
    yield* Effect.promise(() =>
      expect
        .poll(() => {
          if (cursor() === null) press();

          return cursor()?.style.transform ?? "";
        })
        .not.toBe(""),
    );

    const { color, filter, paddingLeft, borderTopWidth } = getComputedStyle(
      cursor() ?? document.body,
    );

    const mark = cursor()?.querySelector("svg")?.getBoundingClientRect();
    const box = cursor()?.getBoundingClientRect();

    expect(color).toBe(colorOf("text"));
    // A halo, so the mark shows over a part as dark as itself.
    expect(filter).toMatch(/^drop-shadow\(/);
    // The box a browser gives a popover is gone, so the cursor is its mark.
    expect([paddingLeft, borderTopWidth]).toEqual(["0px", "0px"]);
    expect([mark?.width, mark?.height]).toEqual([16, 16]);
    expect([box?.width, box?.height]).toEqual([16, 16]);
    expect(cursor()?.querySelectorAll("path")).toHaveLength(3);

    document.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerId: 1 }));
  }),
);
