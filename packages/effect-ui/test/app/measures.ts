import type { Size } from "@kutur-kit/effect-ui/looks";

// Every size of control at every density, each with an icon in a cap, for the tests that hold
// the geometry to its rules: an icon's box is the line, a cap is half of what the height leaves
// around it, and a label and a caption start where the icon does.
import { Html } from "@effect/ui/html";
import { Button } from "@kutur-kit/effect-ui/button";
import {
  Field,
  FieldDescription,
  FieldInput,
  FieldLabel,
  FieldRoot,
} from "@kutur-kit/effect-ui/field";
import { Check, Chevron, Cross } from "@kutur-kit/effect-ui/icons";
import { Input } from "@kutur-kit/effect-ui/input";
import { scale, space } from "@kutur-kit/effect-ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

export const sizes = ["sm", "md", "lg"] as const satisfies ReadonlyArray<Size>;

/** The densities the page draws, by name: the scale's own, a tighter one and a looser one. */
export const densities = { compact: 0.875, default: 1, roomy: 1.125 } as const;

export type Density = keyof typeof densities;

/** The densities' names, in the order the page draws them. */
export const densityNames = [
  "compact",
  "default",
  "roomy",
] as const satisfies ReadonlyArray<Density>;

const compact = stylex.createTheme(scale, { density: "0.875" });

const roomy = stylex.createTheme(scale, { density: "1.125" });

const themes = { compact, default: null, roomy } satisfies Record<Density, typeof compact | null>;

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
              ...stylex.attrs(themes[density], s.row),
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
            );
        }),
      ),
    ),
});
