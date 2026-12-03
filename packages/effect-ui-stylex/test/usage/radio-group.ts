// RadioGroup: one choice of several. The arrow keys move the choice, and each radio is a row with
// its label.

import type { Html } from "effect/ui/html";

import { choice, field } from "@kutur-kit/effect-ui-stylex/looks";
import {
  RadioGroup,
  RadioGroupRadio,
  RadioGroupRoot,
} from "@kutur-kit/effect-ui-stylex/radio-group";
import * as stylex from "@stylexjs/stylex";

const plans = [
  { value: "hobby", label: "Hobby" },
  { value: "pro", label: "Pro" },
] as const;

export const Plan = <Msg>(h: Html.H<Msg>, plan: string | null, picked: (plan: string) => Msg) =>
  RadioGroup(h, {
    props: { value: plan, items: plans, name: "plan" },
    onEmit: { Picked: (event) => picked(event.value) },
    view: (radioGroup) =>
      h.div.children(
        h.div.attrs({ id: "plan", ...stylex.attrs(field.label) }).children("Plan"),
        RadioGroupRoot(h, radioGroup)
          .attr("aria-labelledby", "plan")
          .children(
            plans.map((item) =>
              h.div
                .key(item.value)
                .attrs(stylex.attrs(choice.row))
                .children(
                  RadioGroupRadio(h, radioGroup, item).attr("id", `plan-${item.value}`),
                  h.label
                    .attrs({ for: `plan-${item.value}`, ...stylex.attrs(choice.label) })
                    .children(item.label),
                ),
            ),
          ),
      ),
  });
