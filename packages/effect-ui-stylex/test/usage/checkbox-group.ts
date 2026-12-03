// CheckboxGroup: checkboxes that share one list of values. Each checkbox names its value, and the
// group holds the ticked ones.

import type { Html } from "effect/ui/html";

import { Checkbox, CheckboxRoot } from "@kutur-kit/effect-ui-stylex/checkbox";
import { CheckboxGroup, CheckboxGroupRoot } from "@kutur-kit/effect-ui-stylex/checkbox-group";
import { choice, field } from "@kutur-kit/effect-ui-stylex/looks";
import * as stylex from "@stylexjs/stylex";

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
        h.div.attrs({ id: "topics", ...stylex.attrs(field.label) }).children("Email me about"),
        CheckboxGroupRoot(h, group)
          .attr("aria-labelledby", "topics")
          .children(
            topics.map((topic) =>
              Checkbox(h, {
                key: topic.value,
                props: { id: topic.value, value: topic.value },
                view: (checkbox) =>
                  h.div
                    .attrs(stylex.attrs(choice.row))
                    .children(
                      CheckboxRoot(h, checkbox),
                      h.label
                        .attrs({ for: topic.value, ...stylex.attrs(choice.label) })
                        .children(topic.label),
                    ),
              }),
            ),
          ),
      ),
  });
