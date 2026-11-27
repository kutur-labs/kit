// Runs in Chromium: the themed Checkbox's box and mark, which key on the `checked`,
// `indeterminate`, `readOnly` and `disabled` states.
import { BrowserHost, Html } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect, Schema } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Checkbox } from "../../src/checkbox.ts";
import { Preferences } from "../app/preferences.ts";
import { colorOf, container } from "./page.ts";

// A checkbox by itself, in whatever font the page gives the element around it.
const Alone = Html.component({
  name: "Alone",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Checkbox(h, {
      props: { checked: true },
      view: (checkbox) =>
        checkbox
          .root(h.button.attr("aria-label", "Alone"))
          .children(checkbox.indicator(h.span).children(Checkbox.mark(h, checkbox))),
    }),
});

const rest = { disabled: false, readOnly: false, validated: false, keepMounted: false };

const box = (name: string) => page.getByRole("checkbox", { name });

// Whether a box is filled with the accent, its edge, and what its mark shows: the tick's path is
// hidden by a dash offset as long as the path, and the dash is another path. An empty box has the
// surface's fill, which forced colors replace with the page's.
const lookOf = (name: string) => {
  const element = box(name).element();
  const { backgroundColor, borderTopColor } = getComputedStyle(element);
  const path = element.querySelector("path");

  const mark =
    path?.getAttribute("d") === "M4 8h8"
      ? "dash"
      : getComputedStyle(path ?? element).strokeDashoffset === "0px"
        ? "tick"
        : "none";

  return [
    backgroundColor === colorOf("accent") ? "filled" : "empty",
    borderTopColor === colorOf("accent") ? "accent" : borderTopColor,
    mark,
  ];
};

it.live("fills the box with the accent and draws the tick once checked", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(Preferences, rest, yield* container());

    expect(lookOf("I accept the terms")).toEqual(["empty", colorOf("control"), "none"]);

    yield* Effect.promise(() => box("I accept the terms").click());
    yield* Effect.promise(() =>
      expect.poll(() => lookOf("I accept the terms")).toEqual(["filled", "accent", "tick"]),
    );
  }),
);

it.live("fills an indeterminate box too, with a dash for its mark", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(Preferences, rest, yield* container());

    // One topic of three is ticked, so their parent is neither checked nor unchecked.
    expect(box("Everything").element().getAttribute("aria-checked")).toBe("mixed");
    expect(lookOf("Everything")).toEqual(["filled", "accent", "dash"]);
    expect(lookOf("Security advisories")).toEqual(["filled", "accent", "tick"]);
    expect(lookOf("Releases")).toEqual(["empty", colorOf("control"), "none"]);
  }),
);

it.live("keeps a size.mark box on the first line of its label, with the mark inside its edge", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(Preferences, rest, yield* container());

    const element = box("Security advisories").element();
    const frame = element.getBoundingClientRect();
    const mark = element.querySelector("svg")?.getBoundingClientRect();
    const label = element.parentElement?.getBoundingClientRect();

    expect([frame.width, frame.height]).toEqual([16, 16]);
    expect([mark?.width, mark?.height, (mark?.left ?? 0) - frame.left]).toEqual([14, 14, 1]);
    // The label is one line tall, and the box sits in its middle.
    expect(frame.top + frame.height / 2).toBe((label?.top ?? 0) + (label?.height ?? 0) / 2);
  }),
);

// A label beside the box is set in a control's font, whatever the row around the two inherits.
it.live("keeps the box one line of a control's font tall, its margins included", () =>
  Effect.gen(function* () {
    const root = yield* container();

    root.style.font = "24px / 2 system-ui";
    yield* BrowserHost.mountEffect(Alone, {}, root);

    const { marginTop, marginBottom } = getComputedStyle(box("Alone").element());

    // A 16px box in a 20px line.
    expect([marginTop, marginBottom]).toEqual(["2px", "2px"]);
  }),
);

it.live("keeps the box's size beside a label that wraps", () =>
  Effect.gen(function* () {
    const root = yield* container();

    root.style.inlineSize = "6rem";
    yield* BrowserHost.mountEffect(Preferences, rest, root);

    const element = box("Security advisories").element();
    const label = element.parentElement?.getBoundingClientRect();

    expect(label?.height).toBeGreaterThan(2 * element.getBoundingClientRect().height);
    expect(element.getBoundingClientRect().width).toBe(16);
  }),
);

it.live("dims a disabled box and gives a read-only one the default cursor", () =>
  Effect.gen(function* () {
    const looks = () => {
      const { opacity, cursor } = getComputedStyle(box("I accept the terms").element());

      return `${opacity} ${cursor}`;
    };

    const enabled = yield* container();

    yield* BrowserHost.mountEffect(Preferences, rest, enabled);
    expect(looks()).toBe("1 pointer");
    enabled.remove();

    const readOnly = yield* container();

    yield* BrowserHost.mountEffect(Preferences, { ...rest, readOnly: true }, readOnly);
    expect(looks()).toBe("1 default");
    readOnly.remove();

    yield* BrowserHost.mountEffect(Preferences, { ...rest, disabled: true }, yield* container());
    expect(looks()).toBe("0.5 not-allowed");
  }),
);

it.live("draws the edge of an invalid field's checkbox in the danger color", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(Preferences, { ...rest, validated: true }, yield* container());

    expect(lookOf("I accept the terms")[1]).toBe(colorOf("danger"));

    // Ticked, the field is valid, and the edge is the fill's again.
    yield* Effect.promise(() => box("I accept the terms").click());
    yield* Effect.promise(() => expect.poll(() => lookOf("I accept the terms")[1]).toBe("accent"));
  }),
);
