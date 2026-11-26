import { NumberField } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { NumberFieldStyle } from "../../src/index.ts";
import { popoverBox } from "../../src/internal/functional-styles.ts";
import { classesOf, initialModel, tokensOf } from "../scene.ts";

// Each part's and each flag's style sets its own property, so StyleX keeps the class of every
// flag that is on, and a part that got another part's styles shows.
const s = stylex.create({
  root: { display: "grid" },
  group: { gap: 4 },
  input: { textAlign: "end" },
  decrement: { order: 1 },
  increment: { order: 3 },
  scrubArea: { cursor: "ew-resize" },
  // A property of `popoverBox.reset`, so the part's class replaces the rule's for it.
  scrubAreaCursor: { backgroundColor: "black" },
  disabled: { opacity: 0.5 },
  readOnly: { fontStyle: "italic" },
  required: { textDecorationLine: "underline" },
  scrubbing: { fontWeight: 700 },
});

const flags = (state: NumberFieldStyle.State) => [
  state.disabled && s.disabled,
  state.readOnly && s.readOnly,
  state.required && s.required,
  state.scrubbing && s.scrubbing,
];

const parts = [
  "root",
  "group",
  "input",
  "decrement",
  "increment",
  "scrubArea",
  "scrubAreaCursor",
] as const;

const look = {
  root: (state) => [s.root, flags(state)],
  group: (state) => [s.group, flags(state)],
  input: (state) => [s.input, flags(state)],
  decrement: (state) => [s.decrement, flags(state)],
  increment: (state) => [s.increment, flags(state)],
  scrubArea: (state) => [s.scrubArea, flags(state)],
  scrubAreaCursor: (state) => [s.scrubAreaCursor, flags(state)],
} satisfies NumberFieldStyle.Styles;

const Amount = NumberFieldStyle.styled(NumberField, look);

// A second styles object that sets, on each part, the property the first sets there.
const later = stylex.create({
  root: { display: "flex" },
  group: { gap: 8 },
  input: { textAlign: "start" },
  decrement: { order: 0 },
  increment: { order: 2 },
  scrubArea: { cursor: "ns-resize" },
  scrubAreaCursor: { backgroundColor: "gray" },
});

const Relooked = NumberFieldStyle.styled(NumberField, look, {
  root: later.root,
  group: later.group,
  input: later.input,
  decrement: later.decrement,
  increment: later.increment,
  scrubArea: later.scrubArea,
  scrubAreaCursor: later.scrubAreaCursor,
});

const Props = Schema.Struct({
  value: Schema.Finite,
  max: Schema.optional(Schema.Finite),
  disabled: Schema.optional(Schema.Boolean),
  readOnly: Schema.optional(Schema.Boolean),
  required: Schema.optional(Schema.Boolean),
  // The increment button's own `disabled`.
  capped: Schema.optional(Schema.Boolean),
});

const cart = (Styled: typeof Amount) =>
  Html.component({
    name: "Cart",
    props: Props,
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) => {
      const { capped, ...props } = h.props;

      return Styled(h, {
        props: { ...props, locale: "en-US" },
        onEmit: { Updated: () => undefined, Committed: () => undefined },
        view: (numberField) =>
          numberField.root(h.div.attr("data-testid", "root")).children(
            numberField
              .scrubArea({ element: h.label.attr("data-testid", "scrubArea") })
              .children(numberField.scrubAreaCursor(h.span.attr("data-testid", "scrubAreaCursor"))),
            numberField.group(h.div.attr("data-testid", "group")).children(
              numberField.decrement({ element: h.button.attr("data-testid", "decrement") }),
              // The app's own classes: one on the builder it passes in, replaced by one chained
              // after.
              numberField
                .input(h.input.class("before").attr("data-testid", "input"))
                .class("after"),
              numberField.increment({
                element: h.button.attr("data-testid", "increment"),
                disabled: capped,
              }),
            ),
          ),
      });
    },
  });

const Cart = cart(Amount);

// The Model of a field whose scrub area is being dragged with the pointer locked.
const dragging = { ...initialModel(NumberField, { value: 5 }), scrubbing: true, cursor: true };

// A part's classes, without the class the app chained on the input.
const classes = (scene: Scene.Steps.Any, part: (typeof parts)[number]) =>
  classesOf(scene.get(Locator.testId(part))).filter((token) => token !== "after");

const withoutCursor = parts.filter((part) => part !== "scrubAreaCursor");

describe("NumberFieldStyle.styled", () => {
  it.each([
    { props: { value: 5 }, on: [] },
    { props: { value: 5, disabled: true }, on: [s.disabled] },
    { props: { value: 5, readOnly: true }, on: [s.readOnly] },
    { props: { value: 5, required: true }, on: [s.required] },
  ])("styles every part of a field at rest with $props, which draws no cursor", ({ props, on }) => {
    const scene = Scene.start(Cart, props);

    for (const part of withoutCursor) {
      expect(classes(scene, part), part).toEqual(tokensOf(s[part], on));
    }

    expect(scene.query(Locator.testId("scrubAreaCursor"))).toBeUndefined();
  });

  it("styles every part of a field that is scrubbed, with the cursor reset from a popover's box", () => {
    const scene = Scene.start(Cart, { value: 5 }).givenChild(NumberField, dragging);

    for (const part of withoutCursor) {
      expect(classes(scene, part), part).toEqual(tokensOf(s[part], s.scrubbing));
    }

    expect(classes(scene, "scrubAreaCursor")).toEqual(
      tokensOf(popoverBox.reset, s.scrubAreaCursor, s.scrubbing),
    );
  });

  it.each([
    { reason: "the value is at its bound", props: { value: 10, max: 10 } },
    { reason: "the button has its own disabled", props: { value: 5, capped: true } },
  ])("styles one stepper button alone as disabled while $reason", ({ props }) => {
    const scene = Scene.start(Cart, props);

    expect(classes(scene, "increment")).toEqual(tokensOf(s.increment, s.disabled));
    expect(classes(scene, "decrement")).toEqual(tokensOf(s.decrement));
    expect(classes(scene, "input")).toEqual(tokensOf(s.input));
  });

  it("lets a later styles object win property by property on each part", () => {
    const scene = Scene.start(cart(Relooked), { value: 5, required: true }).givenChild(
      NumberField,
      dragging,
    );

    for (const part of withoutCursor) {
      expect(classes(scene, part), part).toEqual(tokensOf(later[part], s.required, s.scrubbing));
    }

    expect(classes(scene, "scrubAreaCursor")).toEqual(
      tokensOf(popoverBox.reset, later.scrubAreaCursor, s.required, s.scrubbing),
    );

    // Each later style sets only the property the first sets, so it replaces that class.
    for (const part of parts) {
      expect(tokensOf(s[part], later[part])).toEqual(tokensOf(later[part]));
      expect(tokensOf(later[part])).not.toEqual(tokensOf(s[part]));
    }
  });

  it("keeps the input's class beside the one the app chains on the part's result", () => {
    const scene = Scene.start(Cart, { value: 5 });

    expect(classesOf(scene.get(Locator.testId("input")))).toEqual(
      ["after", ...tokensOf(s.input)].sort(),
    );
  });
});
