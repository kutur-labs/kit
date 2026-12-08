// RadioGroup: one choice of several. The arrow keys move the choice, and each radio is a row with
// its label.

import type { Html } from "effect/ui/html";

import { choice, field } from "@kutur-kit/effect-ui/looks";
import { RadioGroup, RadioGroupRadio, RadioGroupRoot } from "@kutur-kit/effect-ui/radio-group";
import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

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
        Style.on(h, "div", field.label).id("plan").children("Plan"),
        RadioGroupRoot(h, radioGroup)
          .attr("aria-labelledby", "plan")
          .children(
            plans.map((item) =>
              Style.on(h, "div", choice.row)
                .key(item.value)
                .children(
                  RadioGroupRadio(h, radioGroup, item).attr("id", `plan-${item.value}`),
                  Style.on(h, "label", choice.label)
                    .attr("for", `plan-${item.value}`)
                    .children(item.label),
                ),
            ),
          ),
      ),
  });
