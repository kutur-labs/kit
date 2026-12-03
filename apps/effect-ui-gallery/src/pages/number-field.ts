// The NumberField page: a number between a minus and a plus in the field's caps, a drag across
// the label, a format and a step, its sizes, and its states.

import type { Size } from "@kutur-kit/effect-ui-stylex/looks";

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldRoot,
} from "@kutur-kit/effect-ui-stylex/field";
import {
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
  NumberFieldRoot,
  NumberFieldScrubArea,
  NumberFieldScrubAreaCursor,
} from "@kutur-kit/effect-ui-stylex/number-field";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { pageHeader, section, stack } from "../kit.ts";

const sizes = [
  { size: "sm", label: "Small" },
  { size: "md", label: "Medium" },
  { size: "lg", label: "Large" },
] as const satisfies ReadonlyArray<Readonly<{ size: Size; label: string }>>;

const Name = Schema.Literals([
  "seats",
  "price",
  "sm",
  "md",
  "lg",
  "replicas",
  "included",
  "guests",
]);

type Name = typeof Name.Type;

const s = stylex.create({
  narrow: { inlineSize: "100%", maxInlineSize: "12rem" },
  columns: {
    display: "grid",
    gridTemplateColumns: {
      default: "repeat(3, minmax(0, 1fr))",
      "@media (max-width: 48rem)": "minmax(0, 1fr)",
    },
    gap: space.x4,
    // Controls of three heights stand on one line, each label right over its own.
    alignItems: "end",
    inlineSize: "100%",
    maxInlineSize: "36rem",
  },
  states: {
    display: "grid",
    gridTemplateColumns: {
      default: "repeat(3, minmax(0, 1fr))",
      "@media (max-width: 48rem)": "minmax(0, 1fr)",
    },
    gap: space.x5,
    alignItems: "start",
    inlineSize: "100%",
  },
});

const Message = UiSchema.TaggedEnum({
  Updated: { name: Name, value: Schema.NullOr(Schema.Finite) },
});

type Props = Readonly<{
  value: number | null;
  min?: number;
  max?: number;
  step?: number;
  format?: Readonly<{ style: "currency"; currency: string }>;
  locale?: string;
  readOnly?: boolean;
}>;

type Options = Readonly<{
  name: Name;
  label: string;
  props: Props;
  caption?: string;
  error?: string;
  invalid?: boolean;
  disabled?: boolean;
  size?: Size;
  /** A drag across the label changes the number. */
  scrub?: boolean;
}>;

/** NumberField's page. */
export const NumberFieldPage = Html.component({
  name: "NumberFieldPage",
  model: Schema.Record(Name, Schema.NullOr(Schema.Finite)),
  message: Message,
}).make({
  init: () => ({
    seats: 3,
    price: 12.5,
    sm: 8,
    md: 8,
    lg: 8,
    replicas: 0,
    included: 5,
    guests: 0,
  }),

  update: {
    Updated: ($, { name, value }) => $.evolve({ [name]: value }),
  },

  view: (h, model) => {
    // A labelled number field in a Field, with what explains it under it.
    const numberField = (options: Options) =>
      Field(h, {
        key: options.name,
        props: {
          invalid: options.invalid,
          disabled: options.disabled,
          described: options.caption !== undefined,
        },
        view: (field) =>
          FieldRoot(h, field, { size: options.size }).children(
            NumberField(h, {
              props: {
                ...options.props,
                locale: options.props.locale ?? "en-GB",
                disabled: field.disabled,
              },
              onEmit: {
                Updated: ({ value }) => Message.Updated({ name: options.name, value }),
                Committed: () => undefined,
              },
              view: (parts) =>
                NumberFieldRoot(h, parts).children(
                  options.scrub === true
                    ? NumberFieldScrubArea(h, parts).children(
                        FieldLabel(h, field).children(options.label),
                        NumberFieldScrubAreaCursor(h, parts),
                      )
                    : FieldLabel(h, field).children(options.label),
                  NumberFieldGroup(h, parts).children(
                    NumberFieldDecrement(h, parts),
                    NumberFieldInput(h, parts, {
                      element: field.control(h.input),
                      invalid: field.invalid && !field.disabled,
                    }),
                    NumberFieldIncrement(h, parts),
                  ),
                ),
            }),
            options.caption !== undefined && FieldDescription(h, field).children(options.caption),
            options.error !== undefined && FieldError(h, field)?.children(options.error),
          ),
      });

    const seats = model.seats;

    return stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui-stylex/number-field",
        title: "NumberField",
        lead: "The elements of effect/ui/kit's NumberField, drawn: a field for a number with a minus in its start cap and a plus in its end cap, stepped with the buttons, the arrow keys or a drag across its label.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "Step, type or drag",
          caption:
            "The buttons fill the caps, so their marks are where icons would be. At a bound the button gives out, and nothing moves. Drag across the label to change the number.",
          code: "NumberFieldGroup(h, numberField).children(NumberFieldDecrement(h, numberField), NumberFieldInput(h, numberField), NumberFieldIncrement(h, numberField))",
        },
        h.div.attrs(stylex.attrs(s.narrow)).children(
          numberField({
            name: "seats",
            label: "Seats",
            props: { value: seats, min: 1, max: 10 },
            scrub: true,
            caption: seats === null ? "No seats chosen." : `€${seats * 12} a month.`,
          }),
        ),
      ),

      section(
        h,
        {
          id: "format",
          heading: "A format and a step",
          caption:
            "The field writes and reads the number as its locale writes a price, and each press adds or takes half a euro. The digits are of one width, so the number holds still as it steps.",
          code: 'NumberField(h, { props: { value, step: 0.5, format: { style: "currency", currency: "EUR" } }, onEmit, view })',
        },
        h.div.attrs(stylex.attrs(s.narrow)).children(
          numberField({
            name: "price",
            label: "Price a copy",
            props: {
              value: model.price,
              min: 0,
              step: 0.5,
              format: { style: "currency", currency: "EUR" },
              locale: "en-IE",
            },
          }),
        ),
      ),

      section(
        h,
        {
          id: "sizes",
          heading: "Sizes",
          caption:
            "The Field's size sets the label, the field and its buttons: each button stays as wide as the field is tall.",
          code: 'FieldRoot(h, field, { size: "lg" })',
        },
        h.div
          .attrs(stylex.attrs(s.columns))
          .children(
            sizes.map(({ size, label }) =>
              numberField({ name: size, label, size, props: { value: model[size], min: 0 } }),
            ),
          ),
      ),

      section(
        h,
        {
          id: "states",
          heading: "States",
          caption:
            "An invalid field takes the danger edge and says why. A read-only one keeps focus and the arrow keys and steps nothing; a disabled one dims and leaves the tab order.",
          code: "NumberField(h, { props: { value, readOnly: true }, view })",
        },
        h.div.attrs(stylex.attrs(s.states)).children(
          numberField({
            name: "replicas",
            label: "Replicas",
            props: { value: model.replicas, min: 0, max: 8 },
            invalid: model.replicas === 0 || model.replicas === null,
            error: "Run at least one.",
          }),
          numberField({
            name: "included",
            label: "In your plan",
            props: { value: model.included, readOnly: true },
            caption: "Set by your plan.",
          }),
          numberField({
            name: "guests",
            label: "Guest seats",
            props: { value: model.guests },
            disabled: true,
          }),
        ),
      ),
    );
  },
});
