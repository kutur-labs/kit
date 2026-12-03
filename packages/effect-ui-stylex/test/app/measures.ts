// Every size of control at every density, each with an icon in a cap, for the tests that hold
// the geometry to its rules: an icon's box is the line, a cap is half of what the height leaves
// around it, and a label and a caption start where the icon does.

import type { Size } from "@kutur-kit/effect-ui-stylex/looks";

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import {
  Combobox,
  ComboboxClear,
  ComboboxInput,
  ComboboxInputGroup,
  ComboboxTrigger,
} from "@kutur-kit/effect-ui-stylex/combobox";
import {
  Field,
  FieldDescription,
  FieldInput,
  FieldLabel,
  FieldRoot,
} from "@kutur-kit/effect-ui-stylex/field";
import { Check, Chevron, Cross } from "@kutur-kit/effect-ui-stylex/icons";
import { Input } from "@kutur-kit/effect-ui-stylex/input";
import { sizes as sizeLooks } from "@kutur-kit/effect-ui-stylex/looks";
import {
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
} from "@kutur-kit/effect-ui-stylex/number-field";
import { scale, space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { Html } from "effect/ui/html";

export const sizes = ["sm", "md", "lg"] as const satisfies ReadonlyArray<Size>;

/**
 * The densities the page draws, in its order: the package's own, which no theme sets, and two
 * themes over it. A test reads each one's value from the page (`knobsOf` in test/browser/page.ts),
 * so the default's is written nowhere.
 */
export const densityNames = ["default", "regular", "roomy"] as const;

export type Density = (typeof densityNames)[number];

const regular = stylex.createTheme(scale, { density: "1" });

const roomy = stylex.createTheme(scale, { density: "1.125" });

/** The theme of each density, for a page of cases. */
export const densityThemes = { default: null, regular, roomy } satisfies Record<
  Density,
  typeof regular | null
>;

const s = stylex.create({
  page: { display: "grid", gap: space.x6, paddingBlock: space.x6, paddingInline: space.x6 },
  row: { display: "flex", flexWrap: "wrap", alignItems: "start", gap: space.x4 },
  field: { inlineSize: "14rem" },
});

export const Measures = Html.component({
  name: "Measures",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.main.attrs(stylex.attrs(s.page)).children(
      densityNames.flatMap((density) =>
        sizes.map((size) => {
          const name = `${size} ${density}`;

          return h.section
            .key(name)
            .attrs({
              "data-case": name,
              ...stylex.attrs(densityThemes[density], s.row),
            })
            .children(
              Button(h, { size, icon: "start" })
                .attr("data-part", "start")
                .children(Check(h), "Done"),
              Button(h, { size, icon: "end" })
                .attr("data-part", "end")
                .children("More", Chevron(h)),
              Button(h, { size, icon: "only" })
                .attrs({ "data-part": "only", "aria-label": `Close, ${name}` })
                .children(Cross(h)),
              Button(h, { size }).attr("data-part", "label").children("Label"),
              Field(h, {
                key: name,
                props: { described: true },
                view: (field) =>
                  FieldRoot(h, field, { size, style: s.field }).children(
                    FieldLabel(h, field).attr("data-part", "field-label").children("Label"),
                    FieldInput(h, field, {
                      props: { value: "Text" },
                      leading: Check(h),
                      trailing: Chevron(h),
                    }).attr("data-part", "input"),
                    FieldDescription(h, field).attr("data-part", "caption").children("Caption"),
                  ),
              }),
              Input(h, { size, props: { value: "Bare" }, style: s.field }).attrs({
                "data-part": "bare",
                "aria-label": `Bare, ${name}`,
              }),
              // A field whose caps hold buttons, and a field that frames its input.
              h.div.attrs(stylex.attrs(sizeLooks[size], s.field)).children(
                NumberField(h, {
                  key: name,
                  props: { value: 3 },
                  onEmit: { Updated: () => undefined, Committed: () => undefined },
                  view: (numberField) =>
                    NumberFieldGroup(h, numberField).children(
                      NumberFieldDecrement(h, numberField).attr("data-part", "decrement"),
                      NumberFieldInput(h, numberField).attrs({
                        "data-part": "number",
                        "aria-label": `Number, ${name}`,
                      }),
                      NumberFieldIncrement(h, numberField).attr("data-part", "increment"),
                    ),
                }),
              ),
              h.div.attrs(stylex.attrs(sizeLooks[size], s.field)).children(
                Combobox(h, {
                  key: name,
                  props: { open: false, inputValue: "Text", items: [], value: null },
                  onEmit: {
                    RequestedOpen: () => undefined,
                    RequestedClose: () => undefined,
                    Picked: () => undefined,
                    RequestedInputValue: () => undefined,
                    Highlighted: () => undefined,
                    Settled: () => undefined,
                  },
                  view: (combobox) =>
                    ComboboxInputGroup(h, combobox)
                      .attr("data-part", "combobox")
                      .children(
                        ComboboxInput(h, combobox).attr("aria-label", `Combobox, ${name}`),
                        ComboboxClear(h, combobox),
                        ComboboxTrigger(h, combobox).attr("data-part", "trigger"),
                      ),
                }),
              ),
            );
        }),
      ),
    ),
});
