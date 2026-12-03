// The Fieldset page: fields grouped under a legend on their labels' edge, and a disabled group.

import {
  Field,
  FieldDescription,
  FieldInput,
  FieldLabel,
  FieldRoot,
  type FieldParts,
} from "@kutur-kit/effect-ui-stylex/field";
import { Fieldset, FieldsetLegend, FieldsetRoot } from "@kutur-kit/effect-ui-stylex/fieldset";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { At, Globe, User, pageHeader, section, stack } from "../kit.ts";

const s = stylex.create({
  narrow: { inlineSize: "100%", maxInlineSize: "22rem" },
  pair: {
    display: "grid",
    gridTemplateColumns: {
      default: "repeat(2, minmax(0, 1fr))",
      "@media (max-width: 40rem)": "minmax(0, 1fr)",
    },
    gap: space.x4,
  },
});

const Name = Schema.Literals(["name", "email", "city", "postcode"]);

type Name = typeof Name.Type;

const Message = UiSchema.TaggedEnum({
  Typed: { name: Name, value: Schema.String },
});

/** Fieldset's page. */
export const FieldsetPage = Html.component({
  name: "FieldsetPage",
  model: Schema.Record(Name, Schema.String),
  message: Message,
}).make({
  init: () => ({ name: "", email: "", city: "Kraków", postcode: "30-001" }),

  update: {
    Typed: ($, { name, value }) => $.evolve({ [name]: value }),
  },

  view: (h, model) => {
    const text = (
      field: Pick<FieldParts, "control" | "invalid" | "disabled">,
      name: Name,
      glyph?: typeof User,
    ) =>
      FieldInput(h, field, {
        props: { value: model[name] },
        onUpdate: ({ value }) => Message.Typed({ name, value }),
        leading: glyph?.(h),
      }).attr("name", name);

    return stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui-stylex/fieldset",
        title: "Fieldset",
        lead: "The elements of effect/ui/kit's Fieldset, drawn: fields grouped under a legend, with no frame. The legend stands on the labels' edge, at their size, set off by its weight, and the fields stand further apart than a field's own parts.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "A group of fields",
          caption:
            "The legend names the group for a screen reader, and heads it for the eye. Each field keeps its own label and description.",
          code: 'FieldsetRoot(h, fieldset).children(FieldsetLegend(h, fieldset).children("Contact"), …fields)',
        },
        h.div.attrs(stylex.attrs(s.narrow)).children(
          Fieldset(h, {
            key: "contact",
            view: (fieldset) =>
              FieldsetRoot(h, fieldset).children(
                FieldsetLegend(h, fieldset).children("Contact"),
                Field(h, {
                  key: "name",
                  props: { described: true, filled: model.name !== "" },
                  view: (field) =>
                    FieldRoot(h, field).children(
                      FieldLabel(h, field).children("Name"),
                      text(field, "name", User).attr("autocomplete", "name"),
                      FieldDescription(h, field).children("How we address our answer."),
                    ),
                }),
                Field(h, {
                  key: "email",
                  props: { filled: model.email !== "" },
                  view: (field) =>
                    FieldRoot(h, field).children(
                      FieldLabel(h, field).children("Email"),
                      text(field, "email", At).attrs({ type: "email", autocomplete: "email" }),
                    ),
                }),
              ),
          }),
        ),
      ),

      section(
        h,
        {
          id: "disabled",
          heading: "Disabled",
          caption:
            "A disabled fieldset disables every control inside it, and each field dims its own control. The legend, the labels and the descriptions still read.",
          code: "Fieldset(h, { props: { disabled: true }, view })",
        },
        h.div.attrs(stylex.attrs(s.narrow)).children(
          Fieldset(h, {
            key: "delivery",
            props: { disabled: true },
            view: (fieldset) =>
              FieldsetRoot(h, fieldset).children(
                FieldsetLegend(h, fieldset).children("Delivery, from the spring edition"),
                h.div.attrs(stylex.attrs(s.pair)).children(
                  Field(h, {
                    key: "city",
                    view: (field) =>
                      FieldRoot(h, field).children(
                        FieldLabel(h, field).children("City"),
                        text(field, "city", Globe),
                      ),
                  }),
                  Field(h, {
                    key: "postcode",
                    view: (field) =>
                      FieldRoot(h, field).children(
                        FieldLabel(h, field).children("Postcode"),
                        text(field, "postcode"),
                      ),
                  }),
                ),
              ),
          }),
        ),
      ),
    );
  },
});
