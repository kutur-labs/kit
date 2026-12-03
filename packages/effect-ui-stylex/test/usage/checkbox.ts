// Checkbox: a box in the start cap of a row, with its label a gap after it. The row is a look,
// `choice.row`, and the label is the app's.

import type { Html } from "effect/ui/html";

import { Checkbox, CheckboxRoot } from "@kutur-kit/effect-ui-stylex/checkbox";
import { choice } from "@kutur-kit/effect-ui-stylex/looks";
import * as stylex from "@stylexjs/stylex";

export const Terms = <Msg>(
  h: Html.H<Msg>,
  accepted: boolean,
  toggled: (accepted: boolean) => Msg,
) =>
  Checkbox(h, {
    props: { id: "terms", checked: accepted },
    onEmit: { Toggled: (event) => toggled(event.checked) },
    view: (checkbox) =>
      h.div
        .attrs(stylex.attrs(choice.row))
        .children(
          CheckboxRoot(h, checkbox),
          h.label
            .attrs({ for: "terms", ...stylex.attrs(choice.label) })
            .children("I accept the terms"),
        ),
  });
