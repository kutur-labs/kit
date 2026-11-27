// Runs in Chromium: the themed Fieldset's frameless group, headed by its legend, and the legend of
// a disabled one.
import { BrowserHost, Html } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect, Schema } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Field } from "../../src/field.ts";
import { Fieldset } from "../../src/fieldset.ts";
import { container } from "./page.ts";

const Billing = Html.component({
  name: "Billing",
  props: Schema.Struct({
    disabled: Schema.Boolean,
    // A <legend>, which a browser notches into the fieldset's frame, or the usual <div>.
    native: Schema.Boolean,
  }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Fieldset(h, {
      props: { disabled: h.props.disabled },
      view: (fieldset) =>
        fieldset.root(h.fieldset).children(
          h.props.native
            ? fieldset.legend(h.legend).children("Billing details")
            : fieldset.legend(h.div).children("Billing details"),
          ["Company", "Tax ID"].map((name) =>
            Field(h, {
              key: name,
              view: (field) =>
                field
                  .root(h.div)
                  .children(field.label(h.label).children(name), field.control(Field.input(h))),
            }),
          ),
        ),
    }),
});

const group = page.getByRole("group", { name: "Billing details" });

for (const native of [false, true]) {
  it.live(
    `heads its fields with a ${native ? "<legend>" : "<div>"} as its first row, with no frame`,
    () =>
      Effect.gen(function* () {
        yield* BrowserHost.mountEffect(Billing, { disabled: false, native }, yield* container());

        const fieldset = group.element();
        const { borderTopWidth, paddingLeft, marginLeft, rowGap } = getComputedStyle(fieldset);
        const frame = fieldset.getBoundingClientRect();
        const rows = [...fieldset.children].map((row) => row.getBoundingClientRect());
        const gap = Number.parseFloat(rowGap);

        expect([borderTopWidth, paddingLeft, marginLeft]).toEqual(["0px", "0px", "0px"]);
        expect(gap).toBeGreaterThan(0);
        expect(rows).toHaveLength(3);
        // The legend spans the fieldset at its top, and each row starts a gap under the one before.
        expect([rows[0]?.top, rows[0]?.left, rows[0]?.width]).toEqual([
          frame.top,
          frame.left,
          frame.width,
        ]);
        expect((rows[1]?.top ?? 0) - (rows[0]?.bottom ?? 0)).toBe(gap);
        expect((rows[2]?.top ?? 0) - (rows[1]?.bottom ?? 0)).toBe(gap);
      }),
  );
}

it.live("dims the legend of a disabled fieldset, and each field's parts once", () =>
  Effect.gen(function* () {
    const opacities = () =>
      [group.element(), group.element().firstElementChild, page.getByLabelText("Company").element()]
        .map((part) => getComputedStyle(part ?? document.body).opacity)
        .join(" ");

    const enabled = yield* container();

    yield* BrowserHost.mountEffect(Billing, { disabled: false, native: false }, enabled);
    expect(opacities()).toBe("1 1 1");
    enabled.remove();

    yield* BrowserHost.mountEffect(Billing, { disabled: true, native: false }, yield* container());
    // The fieldset itself stays opaque, so the legend and the field's input dim once.
    expect(opacities()).toBe("1 0.5 0.5");
  }),
);
