// Runs in Chromium: the themed Field's stack, the invalid edge it gives a control drawn with
// another themed part in either order, and the dimming of a disabled field.
import { BrowserHost, Html } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect, Schema } from "effect";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Field } from "../../src/field.ts";
import { Input } from "../../src/input.ts";
import { colorOf, container, fontOf, media } from "./page.ts";

const Fields = Html.component({
  name: "Fields",
  props: Schema.Struct({ invalid: Schema.Boolean, disabled: Schema.Boolean }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div(
      // The field's part first, as @effect/ui-kit documents: the input's styles are applied last.
      Field(h, {
        key: "first",
        props: { ...h.props, described: true },
        view: (field) =>
          field
            .root(h.div.attr("data-testid", "stack"))
            .children(
              field.label(h.label).children("Field first"),
              Input(h, { element: field.control(h.input), props: { value: "" } }),
              field.description(h.p).children("Shown on your profile."),
              field.error(h.div)?.children("Enter a name."),
            ),
      }),
      // The other order: the field's styles are applied last.
      Field(h, {
        key: "last",
        props: h.props,
        view: (field) =>
          field
            .root(h.div)
            .children(
              field.label(h.label).children("Field last"),
              field.control(Input(h, { props: { value: "" } })),
            ),
      }),
      Field(h, {
        key: "input",
        props: h.props,
        view: (field) =>
          field
            .root(h.div)
            .children(field.label(h.label).children("Helper"), field.control(Field.input(h))),
      }),
      Field(h, {
        key: "textarea",
        props: h.props,
        view: (field) =>
          field
            .root(h.div)
            .children(
              field.label(h.label).children("Textarea"),
              field.control(Field.textarea(h)).attr("rows", "3"),
            ),
      }),
      Field(h, {
        key: "group",
        props: h.props,
        view: (field) =>
          field
            .root(h.div)
            .children(
              field.legend(h.div).children("Range"),
              field
                .group(h.div)
                .children(
                  field.member(Field.input(h)).attr("aria-label", "From"),
                  field.member(Field.input(h)).attr("aria-label", "To"),
                ),
            ),
      }),
    ),
});

const controls = ["Field first", "Field last", "Helper", "Textarea", "From", "To"];

const control = (name: string) => page.getByRole("textbox", { name }).element();

const edges = () => controls.map((name) => getComputedStyle(control(name)).borderTopColor);

const mount = (invalid: boolean, disabled: boolean) =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Fields, { invalid, disabled }, root);

    return root;
  });

it.live("draws an invalid field's edge on its control, whichever part is applied last", () =>
  Effect.gen(function* () {
    yield* mount(true, false);

    expect(edges()).toEqual(controls.map(() => colorOf("danger")));
  }),
);

// Forced colors draw every edge in the system's color, which color.danger also is there.
it.live.runIf(!media.forcedColors)("keeps the danger color off the edge of a valid field", () =>
  Effect.gen(function* () {
    yield* mount(false, false);

    expect(edges()).toEqual(controls.map(() => colorOf("border")));
  }),
);

// @effect/ui-kit hides the error of a disabled field and takes `aria-invalid` off its control, so
// the edge says nothing the field does not.
it.live.runIf(!media.forcedColors)(
  "keeps the danger color off the edge of a disabled field, invalid as it may be",
  () =>
    Effect.gen(function* () {
      yield* mount(true, true);

      expect(edges()).toEqual(controls.map(() => colorOf("border")));
    }),
);

for (const invalid of [true, false]) {
  it.live(`rings a focused ${invalid ? "invalid" : "valid"} control in its edge's color`, () =>
    Effect.gen(function* () {
      yield* mount(invalid, false);
      yield* Effect.promise(() => userEvent.tab());

      const { outlineColor, outlineStyle } = getComputedStyle(control("Field first"));

      expect(document.activeElement).toBe(control("Field first"));
      expect(outlineStyle).toBe("solid");
      expect(outlineColor).toBe(colorOf(invalid ? "danger" : "accent"));
    }),
  );
}

it.live("stacks the label, the control, the description and the error in the danger color", () =>
  Effect.gen(function* () {
    const root = yield* mount(true, false);

    const boxes = [...(root.querySelector("[data-testid=stack]")?.children ?? [])].map((part) =>
      part.getBoundingClientRect(),
    );

    expect(boxes).toHaveLength(4);
    expect(boxes.map((box) => box.left)).toEqual(boxes.map(() => boxes[0]?.left));

    // space.xs apart, a <p>'s own margins included.
    for (const [index, box] of boxes.entries()) {
      if (index > 0) expect(box.top - (boxes[index - 1]?.bottom ?? 0), `part ${index}`).toBe(4);
    }

    const error = page.getByRole("alert").element();
    const description = page.getByText("Shown on your profile.").element();

    expect(getComputedStyle(error).color).toBe(colorOf("danger"));
    expect(getComputedStyle(description).color).toBe(colorOf("muted"));
    // The label and a group's legend are set smaller than the control and heavier, and the two
    // lines under the control as small.
    expect(
      [page.getByText("Field first").element(), page.getByText("Range").element()].map(fontOf),
    ).toEqual(["13px/18px 500", "13px/18px 500"]);
    expect([description, error].map(fontOf)).toEqual(["13px/18px 400", "13px/18px 400"]);
  }),
);

it.live("dims the label, the legend, the description and each control of a disabled field", () =>
  Effect.gen(function* () {
    const dimmed = (root: Element) =>
      [...root.querySelectorAll("label, p, input, textarea, [data-testid=stack] ~ div > div[id]")]
        .map((part) => getComputedStyle(part).opacity)
        .join(" ");

    const enabled = yield* mount(false, false);

    // Four labels, a description, five inputs, a textarea and the legend.
    expect(enabled.querySelectorAll("label, p, input, textarea")).toHaveLength(11);
    expect(dimmed(enabled)).toMatch(/^1( 1){11}$/);
    enabled.remove();

    expect(dimmed(yield* mount(false, true))).toMatch(/^0\.5( 0\.5){11}$/);
  }),
);

it.live("draws the helpers' input and textarea as the themed Input", () =>
  Effect.gen(function* () {
    yield* mount(false, false);

    const look = (name: string) => {
      const { backgroundColor, borderTopLeftRadius, borderTopWidth, paddingLeft, fontSize } =
        getComputedStyle(control(name));

      return [backgroundColor, borderTopLeftRadius, borderTopWidth, paddingLeft, fontSize];
    };

    expect(look("Helper")).toEqual(look("Field first"));
    expect(look("Textarea")).toEqual(look("Field first"));

    // Forced colors replace the fill with the page's.
    if (!media.forcedColors) expect(look("Field first")[0]).toBe(colorOf("subtle"));

    const { width, height } = control("Field first").getBoundingClientRect();
    const textarea = control("Textarea");

    // As wide as the input and two lines taller, for its three rows, with a handle for its
    // height only.
    expect(textarea.getBoundingClientRect().width).toBe(width);
    expect(textarea.getBoundingClientRect().height).toBe(
      height + 2 * Number.parseFloat(getComputedStyle(textarea).lineHeight),
    );
    expect(getComputedStyle(textarea).resize).toBe("vertical");
  }),
);
