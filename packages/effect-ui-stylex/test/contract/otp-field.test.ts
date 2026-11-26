import { OTPField } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { Redacted, Schema } from "effect";
import { describe, expect, it } from "vitest";

import { OTPFieldStyle } from "../../src/index.ts";
import { classesOf, initialModel, tokensOf } from "../scene.ts";

// Each part's and each flag's style sets its own property, so StyleX keeps the class of every
// flag that is on, and a part that got another part's styles shows.
const s = stylex.create({
  root: { display: "flex" },
  input: { textAlign: "center" },
  disabled: { opacity: 0.5 },
  readOnly: { cursor: "default" },
  required: { textDecorationLine: "underline" },
  complete: { color: "green" },
  filled: { fontWeight: 700 },
  focused: { outlineStyle: "solid" },
});

const flags = (state: OTPFieldStyle.State) => [
  state.disabled && s.disabled,
  state.readOnly && s.readOnly,
  state.required && s.required,
  state.complete && s.complete,
  state.filled && s.filled,
  state.focused && s.focused,
];

const look = {
  root: (state) => [s.root, flags(state)],
  input: (state) => [s.input, flags(state)],
} satisfies OTPFieldStyle.Styles;

const Code = OTPFieldStyle.styled(OTPField, look);

// A second styles object that sets, on each part, the property the first sets there.
const later = stylex.create({ root: { display: "grid" }, input: { textAlign: "start" } });

const Relooked = OTPFieldStyle.styled(OTPField, look, { root: later.root, input: later.input });

const Props = Schema.Struct({
  code: Schema.String,
  disabled: Schema.optional(Schema.Boolean),
  readOnly: Schema.optional(Schema.Boolean),
  required: Schema.optional(Schema.Boolean),
});

const length = 3;

const slots = [0, 1, 2] as const;

const verify = (Styled: typeof Code) =>
  Html.component({
    name: "Verify",
    props: Props,
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) =>
      Styled(h, {
        props: { ...h.props, value: Redacted.make(h.props.code), length },
        onEmit: { Updated: () => undefined, Completed: () => undefined, Rejected: () => undefined },
        view: (otpField) =>
          otpField.root(h.div.attrs({ "data-testid": "root", "aria-label": "Code" })).children(
            slots.map((index) =>
              otpField
                .input({
                  element: h.input.class("before").attr("data-testid", `slot-${index}`),
                  index,
                })
                .class("after"),
            ),
          ),
      }),
  });

const Verify = verify(Code);

// The Model of a field whose second slot has focus.
const focused = {
  ...initialModel(OTPField, { value: Redacted.make(""), length }),
  focused: true,
  focusedIndex: 1,
};

const classes = (scene: Scene.Steps.Any, id: string) => classesOf(scene.get(Locator.testId(id)));

// Each slot's classes, without the class the app chained on the part's result.
const slotClasses = (scene: Scene.Steps.Any) =>
  slots.map((index) => classes(scene, `slot-${index}`).filter((token) => token !== "after"));

describe("OTPFieldStyle.styled", () => {
  it.each([
    { props: { code: "" }, root: [], each: [[], [], []] },
    { props: { code: "1" }, root: [s.filled], each: [[s.filled], [], []] },
    {
      props: { code: "123" },
      root: [s.complete, s.filled],
      each: [
        [s.complete, s.filled],
        [s.complete, s.filled],
        [s.complete, s.filled],
      ],
    },
    {
      props: { code: "", disabled: true },
      root: [s.disabled],
      each: [[s.disabled], [s.disabled], [s.disabled]],
    },
    {
      props: { code: "", readOnly: true },
      root: [s.readOnly],
      each: [[s.readOnly], [s.readOnly], [s.readOnly]],
    },
    {
      props: { code: "", required: true },
      root: [s.required],
      each: [[s.required], [s.required], [s.required]],
    },
  ])("styles the root and each slot for $props", ({ props, root, each }) => {
    const scene = Scene.start(Verify, props);

    expect(classes(scene, "root")).toEqual(tokensOf(s.root, root));
    expect(slotClasses(scene)).toEqual(each.map((on) => tokensOf(s.input, on)));
  });

  it("styles the root and every slot as focused while one slot has focus", () => {
    const scene = Scene.start(Verify, { code: "1" }).givenChild(OTPField, focused);

    expect(classes(scene, "root")).toEqual(tokensOf(s.root, s.filled, s.focused));
    expect(slotClasses(scene)).toEqual([
      tokensOf(s.input, s.filled, s.focused),
      tokensOf(s.input, s.focused),
      tokensOf(s.input, s.focused),
    ]);
  });

  it("styles no focus on a disabled field", () => {
    const scene = Scene.start(Verify, { code: "", disabled: true }).givenChild(OTPField, focused);

    expect(classes(scene, "root")).toEqual(tokensOf(s.root, s.disabled));
    expect(slotClasses(scene)[1]).toEqual(tokensOf(s.input, s.disabled));
  });

  it("lets a later styles object win property by property on each part", () => {
    const scene = Scene.start(verify(Relooked), { code: "1" });

    expect(classes(scene, "root")).toEqual(tokensOf(later.root, s.filled));
    expect(slotClasses(scene)).toEqual([
      tokensOf(later.input, s.filled),
      tokensOf(later.input),
      tokensOf(later.input),
    ]);

    // Each later style sets only the property the first sets, so it replaces that class.
    for (const part of ["root", "input"] as const) {
      expect(tokensOf(s[part], later[part])).toEqual(tokensOf(later[part]));
      expect(tokensOf(later[part])).not.toEqual(tokensOf(s[part]));
    }
  });

  it("keeps a slot's class beside the one the app chains on the part's result", () => {
    const scene = Scene.start(Verify, { code: "" });

    expect(classes(scene, "slot-2")).toEqual(["after", ...tokensOf(s.input)].sort());
  });
});
