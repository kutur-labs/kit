// A NumberField as an app writes it: compiles only while `NumberFieldStyle.styled` keeps
// `NumberField`'s call shape and each part's own, options objects included.
import { UiSchema } from "@effect/ui";
import { NumberField } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { NumberFieldStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  field: { display: "grid", gap: 4 },
  label: { cursor: "ew-resize" },
  dragged: { color: "royalblue" },
  group: { display: "flex" },
  input: { minBlockSize: 44, textAlign: "end" },
  step: { inlineSize: 44, cursor: { default: "pointer", ":active": "grabbing" } },
  dimmed: { opacity: 0.5 },
  cursor: { inlineSize: 24, blockSize: 24, backgroundColor: "CanvasText", borderRadius: "50%" },
});

const stepper = (state: NumberFieldStyle.State) => [styles.step, state.disabled && styles.dimmed];

const Amount = NumberFieldStyle.styled(NumberField, {
  root: styles.field,
  group: styles.group,
  input: (state) => [styles.input, state.disabled && styles.dimmed],
  decrement: stepper,
  increment: stepper,
  scrubArea: (state) => [styles.label, state.scrubbing && styles.dragged],
  scrubAreaCursor: styles.cursor,
});

const Stored = Schema.NullOr(Schema.Finite);

// Two cases, so a wrapper that inferred Msg from one onEmit alone would reject the other's `h`.
const CartMessage = UiSchema.TaggedEnum({
  UpdatedPrice: { value: Stored },
  UpdatedCount: { value: Stored },
});

export const Cart = Html.component({
  name: "Cart",
  model: Schema.Struct({ price: Stored, count: Stored }),
  message: CartMessage,
}).make({
  init: () => ({ price: 12.5, count: 1 }),
  update: {
    UpdatedPrice: ($, { value }) => $.evolve({ price: value }),
    UpdatedCount: ($, { value }) => $.evolve({ count: value }),
  },
  view: (h, model) =>
    h.form(
      Amount(h, {
        key: "price",
        props: { value: model.price, min: 0, format: { style: "currency", currency: "EUR" } },
        onEmit: {
          Updated: ({ value }) => CartMessage.UpdatedPrice({ value }),
          Committed: () => undefined,
        },
        view: (numberField) =>
          numberField.root(h.div).children(
            numberField
              .scrubArea({ element: h.label, direction: "horizontal", pixelSensitivity: 4 })
              // The optional part stays optional.
              .children("Price", numberField.scrubAreaCursor(h.span)?.children("↔")),
            numberField
              .group(h.div)
              .children(
                numberField.decrement({ element: h.button }).children("−"),
                numberField.input(h.input),
                numberField.increment({ element: h.button }).children("+"),
              ),
          ),
      }),
      Amount(h, {
        key: "count",
        props: { value: model.count, min: 1, max: 9, name: "count" },
        onEmit: {
          Updated: ({ value }) => CartMessage.UpdatedCount({ value }),
          Committed: () => undefined,
        },
        view: (numberField) =>
          numberField.root(h.div).children(
            // The result still chains, and the parts' plain values stay.
            numberField.input(h.input.attr("aria-label", "Count")).class("narrow"),
            numberField
              .increment({ element: h.button, disabled: model.price === null })
              .attr("aria-label", "One more")
              .children(numberField.scrubbing ? "…" : "+"),
            numberField.inputValue,
          ),
      }),
    ),
});
