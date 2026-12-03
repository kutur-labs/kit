// Fieldset: fields under one legend. Disabled, it disables every control inside it.

import type { Html } from "effect/ui/html";

import { Field, FieldInput, FieldLabel, FieldRoot } from "@kutur-kit/effect-ui-stylex/field";
import { Fieldset, FieldsetLegend, FieldsetRoot } from "@kutur-kit/effect-ui-stylex/fieldset";

export const Address = <Msg>(
  h: Html.H<Msg>,
  model: Readonly<{ street: string; city: string; locked: boolean }>,
  typed: (name: "street" | "city", value: string) => Msg,
) =>
  Fieldset(h, {
    props: { disabled: model.locked },
    view: (fieldset) =>
      FieldsetRoot(h, fieldset).children(
        FieldsetLegend(h, fieldset).children("Address"),
        (["street", "city"] as const).map((name) =>
          Field(h, {
            key: name,
            props: {},
            view: (field) =>
              FieldRoot(h, field).children(
                FieldLabel(h, field).children(name === "street" ? "Street" : "City"),
                FieldInput(h, field, {
                  props: { value: model[name] },
                  onUpdate: (event) => typed(name, event.value),
                }).attr("name", name),
              ),
          }),
        ),
      ),
  });
