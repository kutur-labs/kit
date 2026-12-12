// Parts and drawn elements on one element, in every order an app writes them. `Style.on` makes
// the element and seals its class, and a part of effect/ui/kit that writes no style goes on the
// drawn element: it adds attributes and handlers, and the class stays the recipe's.
import type { Html } from "effect/ui/html";

import { Button } from "@kutur-kit/effect-ui/button";
import { DialogTrigger } from "@kutur-kit/effect-ui/dialog";
import { Field, FieldRoot } from "@kutur-kit/effect-ui/field";
import { Cross } from "@kutur-kit/effect-ui/icons";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@kutur-kit/effect-ui/select";
import { Tooltip } from "effect/ui/kit/Tooltip";

/** A detached trigger is a component of effect/ui/kit: the button goes through it as its part. */
export const OpenSettings = <Msg>(h: Html.H<Msg>, open: boolean, onPress: Msg) =>
  Button(h, {
    active: open,
    part: (element) => DialogTrigger(h, { element, props: { open }, onPress }),
  }).children("Settings");

/** A part on a drawn button: an icon alone, and a label. */
export const Dismiss = <Msg>(h: Html.H<Msg>, open: boolean, onEmit: () => Msg) =>
  Tooltip(h, {
    props: { open, describesTrigger: true },
    onEmit: { RequestedOpen: onEmit, RequestedClose: onEmit },
    view: (tooltip) =>
      h.span.children(
        tooltip
          .trigger(Button(h, { variant: "ghost", icon: "only" }))
          .attr("aria-label", "Dismiss")
          .children(Cross(h)),
        tooltip.positioner(h.div).children(tooltip.popup(h.div).children("Dismiss")),
      ),
  });

/** A select in a field: the field's part goes under the select's, as effect/ui/kit documents. */
export const Region = <Msg>(
  h: Html.H<Msg>,
  open: boolean,
  items: ReadonlyArray<{ readonly value: string; readonly label: string }>,
  on: Readonly<{ open: Msg; close: Msg; picked: (value: string) => Msg }>,
) =>
  Field(h, {
    props: { filled: true },
    view: (field) =>
      Select(h, {
        props: { open, items, disabled: field.disabled },
        onEmit: {
          RequestedOpen: () => on.open,
          RequestedClose: () => on.close,
          Picked: ({ value }) => on.picked(String(value)),
          Settled: () => undefined,
        },
        view: (select) =>
          FieldRoot(h, field).children(
            field
              .focusWithin(h.div)
              .children(
                SelectTrigger(h, select, { part: field.member, invalid: field.invalid }),
                SelectContent(h, select).children(items.map((item) => SelectItem(h, select, item))),
              ),
          ),
      }),
  });
