// CheckboxGroup: checkboxes that share one list of values. Each checkbox names its value, and the
// group holds the ticked ones.

import type { Html } from "effect/ui/html";

import { Checkbox, CheckboxRoot } from "@kutur-kit/effect-ui/checkbox";
import { CheckboxGroup, CheckboxGroupRoot } from "@kutur-kit/effect-ui/checkbox-group";
import { choice, field } from "@kutur-kit/effect-ui/looks";
import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

const topics = [
  { value: "releases", label: "Releases" },
  { value: "security", label: "Security notices" },
] as const;

export const Topics = <Msg>(
  h: Html.H<Msg>,
  value: ReadonlyArray<string>,
  updated: (value: ReadonlyArray<string>) => Msg,
) =>
  CheckboxGroup(h, {
    props: { value },
    onEmit: { Updated: (event) => updated(event.value) },
    view: (group) =>
      h.div.children(
        Style.on(h, "div", field.label).id("topics").children("Email me about"),
        CheckboxGroupRoot(h, group)
          .attr("aria-labelledby", "topics")
          .children(
            topics.map((topic) =>
              Checkbox(h, {
                key: topic.value,
                props: { id: topic.value, value: topic.value },
                view: (checkbox) =>
                  Style.on(h, "div", choice.row).children(
                    CheckboxRoot(h, checkbox),
                    Style.on(h, "label", choice.label)
                      .attr("for", topic.value)
                      .children(topic.label),
                  ),
              }),
            ),
          ),
      ),
  });
