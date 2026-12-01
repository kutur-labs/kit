// Parts and drawn elements on one element, in every order an app writes them. One drawn element
// sets the class, and parts stack around it: a part adds tokens to `class`, it never replaces it.
import type { Html } from "@effect/ui/html";

import { Field } from "@effect/ui-kit/Field";
import { Tooltip } from "@effect/ui-kit/Tooltip";
import { Button } from "@kutur-kit/effect-ui/button";
import { DialogTrigger } from "@kutur-kit/effect-ui/dialog";
import { Cross } from "@kutur-kit/effect-ui/icons";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@kutur-kit/effect-ui/select";

/** A detached trigger takes the drawn button as its element. */
export const OpenSettings = <Msg>(h: Html.H<Msg>, open: boolean, onPress: Msg) =>
  DialogTrigger(h, { element: Button(h, { active: open }), props: { open }, onPress }).children(
    "Settings",
  );

/** A part on a drawn button, and a drawn button made from a part's result. */
export const Dismiss = <Msg>(h: Html.H<Msg>, open: boolean, onEmit: () => Msg) =>
  Tooltip(h, {
    props: { open, describesTrigger: true },
    onEmit: { RequestedOpen: onEmit, RequestedClose: onEmit },
    view: (tooltip) =>
      h.span.children(
        tooltip.trigger(Button(h, { variant: "ghost", icon: true })).children(Cross(h)),
        Button(h, { element: tooltip.trigger(h.button), variant: "ghost" }).children("Dismiss"),
        tooltip.positioner(h.div).children(tooltip.popup(h.div).children("Dismiss")),
      ),
  });

/** A select in a field: the field's part goes under the select's, as @effect/ui-kit documents. */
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
          field
            .root(h.div)
            .children(
              field
                .focusWithin(h.div)
                .children(
                  SelectTrigger(h, select, { element: field.member(h.button) }),
                  SelectContent(h, select).children(
                    items.map((item) => SelectItem(h, select, item)),
                  ),
                ),
            ),
      }),
  });
