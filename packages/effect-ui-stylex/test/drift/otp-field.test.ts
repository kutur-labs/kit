// What OTPFieldStyle relies on that no type shows: the data attributes the view of
// @effect/ui-kit's OTPField writes on each part, which State is read from, and that it writes no
// inline declaration a part's styles would lose to. test/types/parts.ts checks the parts.
import { OTPField } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import { Redacted } from "effect";
import { expect, it } from "vitest";

import { initialModel, observed } from "../scene.ts";
import { writes } from "./owns.ts";

const parts = ["root", "input"] as const;

const length = 3;

type Props = Parameters<typeof OTPField.init>[0];

const scene = (code: string, props: Omit<Props, "value" | "length"> = {}) =>
  Scene.start(
    OTPField,
    { ...props, value: Redacted.make(code), length },
    {
      elements: Html,
      view: (otpField, h) =>
        otpField
          .root(h.div.attrs({ "data-testid": "root", "aria-label": "Code" }))
          .children(
            [0, 1, 2].map((index) =>
              otpField.input({ element: h.input.attr("data-testid", "input"), index }),
            ),
          ),
    },
  );

const focused = {
  ...initialModel(OTPField, { value: Redacted.make(""), length }),
  focused: true,
  focusedIndex: 1,
};

// Every state the view draws a part in: empty, partly filled, complete, with a slot focused, and
// with each prop that shows.
const scenes = () => [
  scene(""),
  scene("1", { name: "code" }),
  scene("123"),
  scene("1").given(focused),
  scene("", { disabled: true }),
  scene("", { readOnly: true }),
  scene("", { required: true }),
];

const seen = () => {
  const found = Object.fromEntries(parts.map((part) => [part, observed()]));

  for (const drawn of scenes()) {
    for (const part of parts) {
      for (const element of drawn.all(Locator.testId(part))) found[part]?.add(element);
    }
  }

  return found;
};

it("@effect/ui-kit writes the data attributes OTPFieldStyle's State is read from", () => {
  const state = {
    "data-complete": [""],
    "data-disabled": [""],
    "data-filled": [""],
    "data-focused": [""],
    "data-readonly": [""],
    "data-required": [""],
  };

  const found = seen();

  expect(
    Object.fromEntries(parts.map((part) => [part, found[part]?.data()])),
    "The data attributes OTPField's view writes changed. Read State in src/otp-field-style.ts from the new ones, and document a new one as a State field.",
  ).toEqual({ root: state, input: state });
});

it("@effect/ui-kit's view writes no inline style on OTPField's parts, which own nothing", () => {
  const found = seen();

  expect(Object.fromEntries(parts.map((part) => [part, found[part]?.inline()]))).toEqual(
    writes<"OTPField">()({ root: [], input: [] }),
  );
});

it("@effect/ui-kit adds a hidden span for each slot and one input after the root's children", () => {
  const added = (scene("12", { name: "code" }).get(Locator.testId("root")).children ?? []).filter(
    (child) => child.attrs?.["data-testid"] === undefined,
  );

  expect(
    added.map((child) => [child.tag, child.attrs?.["hidden"], child.attrs?.["name"]]),
    "What OTPField adds to its root changed. The TSDoc of Styles.root in src/otp-field-style.ts names these elements.",
  ).toEqual([
    ["span", "", undefined],
    ["span", "", undefined],
    ["span", "", undefined],
    ["input", undefined, "code"],
  ]);
});
