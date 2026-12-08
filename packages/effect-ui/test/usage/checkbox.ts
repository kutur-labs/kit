// Checkbox: a box in the start cap of a row, with its label a gap after it. The row and the
// label are looks, `choice.row` and `choice.label`, which the app draws.

import type { Html } from "effect/ui/html";

import { Checkbox, CheckboxRoot } from "@kutur-kit/effect-ui/checkbox";
import { choice } from "@kutur-kit/effect-ui/looks";
import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

export const Terms = <Msg>(
  h: Html.H<Msg>,
  accepted: boolean,
  toggled: (accepted: boolean) => Msg,
) =>
  Checkbox(h, {
    props: { id: "terms", checked: accepted },
    onEmit: { Toggled: (event) => toggled(event.checked) },
    view: (checkbox) =>
      Style.on(h, "div", choice.row).children(
        CheckboxRoot(h, checkbox),
        Style.on(h, "label", choice.label).attr("for", "terms").children("I accept the terms"),
      ),
  });
