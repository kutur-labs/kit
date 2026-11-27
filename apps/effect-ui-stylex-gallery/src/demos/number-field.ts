import type { Demo } from "../demo.ts";

import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { NumberField } from "@kutur-kit/effect-ui-stylex-theme/number-field";
import {
  color,
  fontSize,
  fontWeight,
  lineHeight,
  space,
} from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

import { canvas, example, sections } from "../demo.ts";

const styles = stylex.create({
  column: { display: "grid", gap: space.md },
  row: { display: "flex", flexWrap: "wrap", justifyContent: "center", gap: space.xl },
  // The root stacks the label over the group, which is as wide as this.
  field: { inlineSize: "11rem" },
  label: { fontSize: fontSize.md, fontWeight: fontWeight.medium },
  status: { color: color.muted, fontSize: fontSize.sm, lineHeight: lineHeight.sm },
});

/** What one seat costs a month, in euros. */
const seatPrice = 12;

const Field = Schema.Literals(["seats", "price"]);

const NumberFieldDemoMessage = UiSchema.TaggedEnum({
  UpdatedNumber: { field: Field, value: Schema.NullOr(Schema.Finite) },
});

type NumberFieldDemoMessage = typeof NumberFieldDemoMessage.Type;

// A field that shows a number and changes nothing: read-only or disabled, with both buttons.
const fixed = (
  h: Html.H<NumberFieldDemoMessage>,
  name: string,
  label: string,
  props: Readonly<{ value: number; readOnly?: boolean; disabled?: boolean }>,
) =>
  NumberField(h, {
    key: name,
    props: { ...props, locale: "en-GB" },
    view: (numberField) =>
      numberField
        .root(h.div.class(sx(styles.field)))
        .children(
          h.label.attr("for", name).class(sx(styles.label)).children(label),
          numberField
            .group(h.div)
            .children(
              numberField.decrement({ element: h.button }).children(NumberField.minus(h)),
              numberField.input(h.input.id(name)),
              numberField.increment({ element: h.button }).children(NumberField.plus(h)),
            ),
        ),
  });

const NumberFieldDemo = Html.component({
  name: "NumberFieldDemo",
  model: Schema.Struct({
    seats: Schema.NullOr(Schema.Finite),
    price: Schema.NullOr(Schema.Finite),
  }),
  message: NumberFieldDemoMessage,
}).make({
  init: () => ({ seats: 3, price: 12.5 }),
  update: {
    UpdatedNumber: ($, { field, value }) => $.evolve({ [field]: value }),
  },
  view: (h, model) =>
    sections(h).children(
      canvas(h, "demo").children(
        h.div.class(sx(styles.column)).children(
          NumberField(h, {
            key: "seats",
            props: { value: model.seats, min: 1, max: 5, name: "seats", locale: "en-GB" },
            onEmit: {
              Updated: ({ value }) =>
                NumberFieldDemoMessage.UpdatedNumber({ field: "seats", value }),
              Committed: () => undefined,
            },
            view: (numberField) =>
              numberField.root(h.div.class(sx(styles.field))).children(
                // A drag across the label changes the number, with a cursor of the field's own
                // while the pointer is locked.
                numberField
                  .scrubArea({ element: h.span })
                  .children(
                    h.label.attr("for", "seats").class(sx(styles.label)).children("Seats"),
                    numberField.scrubAreaCursor(h.span)?.children(NumberField.scrub(h)),
                  ),
                numberField
                  .group(h.div)
                  .children(
                    numberField.decrement({ element: h.button }).children(NumberField.minus(h)),
                    numberField.input(h.input.id("seats")),
                    numberField.increment({ element: h.button }).children(NumberField.plus(h)),
                  ),
              ),
          }),
          h.output
            .class(sx(styles.status))
            .children(
              model.seats === null
                ? "No seats chosen"
                : `${model.seats} of 5 seats, €${model.seats * seatPrice} a month`,
            ),
        ),
      ),
      example(
        h,
        {
          heading: "A format and a step",
          caption:
            "The field writes and reads the number as its locale writes a price, and each press adds or takes half a euro.",
          code: 'NumberField(h, { props: { value, step: 0.5, format: { style: "currency", currency: "EUR" } }, onEmit, view })',
        },
        canvas(h, "format").children(
          NumberField(h, {
            key: "price",
            props: {
              value: model.price,
              min: 0,
              step: 0.5,
              format: { style: "currency", currency: "EUR" },
              locale: "en-IE",
            },
            onEmit: {
              Updated: ({ value }) =>
                NumberFieldDemoMessage.UpdatedNumber({ field: "price", value }),
              Committed: () => undefined,
            },
            view: (numberField) =>
              numberField
                .root(h.div.class(sx(styles.field)))
                .children(
                  h.label.attr("for", "price").class(sx(styles.label)).children("Price a copy"),
                  numberField
                    .group(h.div)
                    .children(
                      numberField.decrement({ element: h.button }).children(NumberField.minus(h)),
                      numberField.input(h.input.id("price")),
                      numberField.increment({ element: h.button }).children(NumberField.plus(h)),
                    ),
                ),
          }),
        ),
      ),
      example(
        h,
        {
          heading: "Read-only and disabled",
          caption:
            "A read-only field is a well that takes focus and steps nothing. A disabled one is dimmed and out of the tab order.",
          code: "NumberField(h, { props: { value, readOnly: true }, view })",
        },
        canvas(h, "states").children(
          h.div
            .class(sx(styles.row))
            .children(
              fixed(h, "included", "Seats in your plan", { value: 5, readOnly: true }),
              fixed(h, "guests", "Guest seats", { value: 0, disabled: true }),
            ),
        ),
      ),
    ),
});

export const demo: Demo = {
  group: "Forms",
  summary: "A field for a number, stepped with its buttons, the arrow keys or a drag.",
  page: (h) => NumberFieldDemo(h, {}),
};
