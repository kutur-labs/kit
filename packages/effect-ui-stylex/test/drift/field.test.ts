// What FieldStyle relies on that no type shows: the data attributes the view of @effect/ui-kit's
// Field writes on each part, which State is read from, and that it writes no inline declaration a
// part's styles would lose to. test/types/parts.ts checks the parts.
import { Field } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import { expect, it } from "vitest";

import { observed } from "../scene.ts";
import { writes } from "./owns.ts";

const parts = [
  "root",
  "label",
  "control",
  "legend",
  "group",
  "focusWithin",
  "member",
  "description",
  "error",
] as const;

type Props = Parameters<typeof Field.init>[0];

const scene = (props: Omit<Props, "described">) =>
  Scene.start(
    Field,
    { ...props, described: true },
    {
      elements: Html,
      view: (field, h) =>
        field
          .root(h.div.attr("data-testid", "root"))
          .children(
            field.label(h.label.attr("data-testid", "label")),
            field.control(h.input.attr("data-testid", "control")),
            field.legend(h.span.attr("data-testid", "legend")),
            field
              .group(h.div.attr("data-testid", "group"))
              .children(field.member(h.input.attr("data-testid", "member"))),
            field.focusWithin(h.div.attr("data-testid", "focusWithin")),
            field.description(h.p.attr("data-testid", "description")),
            field.error(h.div.attr("data-testid", "error")),
          ),
    },
  );

// Every state the view draws a part in: not validated, valid, invalid with each of the flags the
// error can show, and disabled.
const scenes = () => [
  scene({}),
  scene({ invalid: false }),
  scene({ invalid: true, dirty: true, filled: true }).given({ focused: true, touched: true }),
  scene({ invalid: true, disabled: true }).given({ focused: true, touched: false }),
];

const seen = () => {
  const found = Object.fromEntries(parts.map((part) => [part, observed()]));

  for (const drawn of scenes()) {
    for (const part of parts) {
      const element = drawn.query(Locator.testId(part));

      if (element !== undefined) found[part]?.add(element);
    }
  }

  return found;
};

it("@effect/ui-kit writes the data attributes FieldStyle's State is read from", () => {
  // The error is drawn only while the field is invalid and enabled.
  const shown = {
    "data-invalid": [""],
    "data-touched": [""],
    "data-focused": [""],
    "data-dirty": [""],
    "data-filled": [""],
  };

  const state = { ...shown, "data-disabled": [""], "data-valid": [""] };
  const found = seen();

  expect(
    Object.fromEntries(parts.map((part) => [part, found[part]?.data()])),
    "The data attributes Field's view writes changed. Read State in src/field-style.ts from the new ones, and document a new one as a State field.",
  ).toEqual({
    root: state,
    label: state,
    control: state,
    legend: state,
    group: state,
    focusWithin: state,
    member: state,
    description: state,
    error: shown,
  });
});

it("@effect/ui-kit leaves data-disabled on the control and the members to an enabled Field's other parts", () => {
  const drawn = Scene.start(
    Field,
    {},
    {
      elements: Html,
      view: (field, h) =>
        h.div(
          field.control(h.input.attrs({ "data-testid": "control", "data-disabled": "" })),
          field.member(h.input.attrs({ "data-testid": "member", "data-disabled": "" })),
          field.label(h.label.attrs({ "data-testid": "label", "data-disabled": "" })),
        ),
    },
  );

  expect(
    ["control", "member", "label"].map(
      (part) => drawn.get(Locator.testId(part)).attrs?.["data-disabled"],
    ),
    "Field now writes data-disabled on its control another way. State.disabled in src/field-style.ts documents that an enabled field keeps the attribute another part wrote there.",
  ).toEqual(["", "", undefined]);
});

it("@effect/ui-kit's view writes no inline style on Field's parts, which own nothing", () => {
  const found = seen();

  expect(Object.fromEntries(parts.map((part) => [part, found[part]?.inline()]))).toEqual(
    writes<"Field">()({
      root: [],
      label: [],
      control: [],
      legend: [],
      group: [],
      focusWithin: [],
      member: [],
      description: [],
      error: [],
    }),
  );
});
