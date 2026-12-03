// Every size of choice control at every density, for the tests that hold their geometry to the
// rules: a mark's box is the line, it lies in the cap of a row a control tall, and a toggle, a
// well of segments and a slider's control are as tall as a button beside them.

import type { Size } from "@kutur-kit/effect-ui-stylex/looks";

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import { Checkbox, CheckboxRoot } from "@kutur-kit/effect-ui-stylex/checkbox";
import { choice, sizes as sized } from "@kutur-kit/effect-ui-stylex/looks";
import { Slider, SliderContent, SliderRoot } from "@kutur-kit/effect-ui-stylex/slider";
import { Switch, SwitchRoot } from "@kutur-kit/effect-ui-stylex/switch";
import { Toggle } from "@kutur-kit/effect-ui-stylex/toggle";
import {
  ToggleGroup,
  ToggleGroupItem,
  ToggleGroupRoot,
} from "@kutur-kit/effect-ui-stylex/toggle-group";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { Html } from "effect/ui/html";

import { densityNames, densityThemes, sizes } from "./measures.ts";

const s = stylex.create({
  page: { display: "grid", gap: space.x6, paddingBlock: space.x6, paddingInline: space.x6 },
  row: { display: "flex", flexWrap: "wrap", alignItems: "start", gap: space.x4 },
  slider: { inlineSize: "12rem" },
});

const label = (h: Html.H<never>, id: string, text: string) =>
  h.label.attrs({ for: id, ...stylex.attrs(choice.label) }).children(text);

export const ChoiceMeasures = Html.component({
  name: "ChoiceMeasures",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.main.attrs(stylex.attrs(s.page)).children(
      densityNames.flatMap((density) =>
        sizes.map((size: Size) => {
          const name = `${size} ${density}`;
          const id = (part: string) => `${part}-${size}-${density}`;

          return h.section
            .key(name)
            .attrs({
              "data-case": name,
              ...stylex.attrs(densityThemes[density], sized[size], s.row),
            })
            .children(
              Button(h).attr("data-part", "button").children("Label"),
              h.div.attrs({ "data-part": "checkbox-row", ...stylex.attrs(choice.row) }).children(
                Checkbox(h, {
                  key: id("checkbox"),
                  props: { id: id("checkbox"), checked: true },
                  view: (checkbox) => CheckboxRoot(h, checkbox).attr("data-part", "checkbox"),
                }),
                label(h, id("checkbox"), "Checkbox"),
              ),
              h.div.attrs(stylex.attrs(choice.row)).children(
                Switch(h, {
                  props: { checked: false },
                  view: (parts) =>
                    SwitchRoot(h, parts).attrs({ id: id("switch"), "data-part": "switch" }),
                }),
                label(h, id("switch"), "Switch"),
              ),
              Toggle(h, { props: { pressed: true } })
                .attr("data-part", "toggle")
                .children("Bold"),
              ToggleGroup(h, {
                key: id("group"),
                props: { value: ["a"], items: [{ value: "a" }, { value: "b" }] },
                view: (toggleGroup) =>
                  ToggleGroupRoot(h, toggleGroup)
                    .attrs({ "data-part": "well", "aria-label": `View, ${name}` })
                    .children(
                      ToggleGroupItem(h, toggleGroup, { value: "a" })
                        .attr("data-part", "segment")
                        .children("List"),
                      ToggleGroupItem(h, toggleGroup, { value: "b" }).children("Grid"),
                    ),
              }),
              Slider(h, {
                key: id("slider"),
                props: { value: 0 },
                view: (slider) =>
                  SliderRoot(h, slider, { style: s.slider })
                    .attrs({ "data-part": "slider", "aria-label": `Level, ${name}` })
                    .children(
                      SliderContent(h, slider, [h.input.attr("aria-label", `Level, ${name}`)]),
                    ),
              }),
            );
        }),
      ),
    ),
});
