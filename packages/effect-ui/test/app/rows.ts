// A list whose rows share one popup: a Menu, or a Popover whose button has a tooltip. The browser
// tests open it from any row and move it to another while it shows.

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import { Button } from "@kutur-kit/ui/button";
import { Menu, MenuContent, MenuItem } from "@kutur-kit/ui/menu";
import { Popover, PopoverArrow, PopoverContent, PopoverTitle } from "@kutur-kit/ui/popover";
import { Tooltip, TooltipContent } from "@kutur-kit/ui/tooltip";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { s } from "./rows.css.ts";

const rows = ["first", "second"] as const;

const Row = Schema.Literals(rows);

const actions = [
  { value: "rename", label: "Rename" },
  { value: "delete", label: "Delete" },
];

export const Message = UiSchema.TaggedEnum({
  Opened: { row: Schema.NullOr(Row) },
  Closed: {},
  Hinted: { hint: Schema.Boolean },
});

export const Rows = Html.component({
  name: "Rows",
  props: Schema.Struct({
    popup: Schema.Literals(["menu", "popover"]),
    /** `false` draws the popup in the page, inside the box the list is in. */
    topLayer: Schema.optional(Schema.Boolean),
    /** The popup stays at the window's edge while its row is past it. */
    sticky: Schema.optional(Schema.Boolean),
    /** The popup stays open, whatever asks it to close. */
    stays: Schema.optional(Schema.Boolean),
  }),
  model: Schema.Struct({
    row: Schema.NullOr(Row),
    hint: Schema.Boolean,
    /** How many times the popup asked to close. */
    asked: Schema.Int,
  }),
  message: Message,
}).make({
  init: () => ({ row: null, hint: false, asked: 0 }),

  update: {
    Opened: ($, { row }) => $.evolve({ row }),
    Closed: ($) =>
      $.evolve({
        row: $.props.stays === true ? $.model.row : null,
        asked: (asked) => asked + 1,
      }),
    Hinted: ($, { hint }) => $.evolve({ hint }),
  },

  view: (h, { row, hint }) => {
    const props = {
      open: row !== null,
      triggerId: row ?? undefined,
      topLayer: h.props.topLayer,
      sticky: h.props.sticky,
      align: "start",
      sideOffset: 6,
    } as const;

    const events = {
      RequestedOpen: ({ triggerId }: { readonly triggerId: string | null }) =>
        Message.Opened({ row: rows.find((name) => name === triggerId) ?? null }),
      RequestedClose: () => Message.Closed(),
      Settled: () => undefined,
    };

    return Style.on(h, "main", s.page).children(
      h.props.popup === "menu"
        ? Menu(h, {
            props: { ...props, items: actions },
            onEmit: {
              ...events,
              Picked: () => undefined,
              Highlighted: () => undefined,
              RequestedQuery: () => undefined,
            },
            view: (menu) =>
              h.div.children(
                rows.map((name) =>
                  h.p
                    .key(name)
                    .children(menu.trigger({ element: Button(h).id(name) }).children(name)),
                ),
                MenuContent(h, menu).children(
                  actions.map((action) =>
                    MenuItem(h, menu, action).key(action.value).children(action.label),
                  ),
                ),
              ),
          })
        : Popover(h, {
            props,
            onEmit: events,
            view: (popover) =>
              h.div.children(
                rows.map((name) =>
                  h.p
                    .key(name)
                    .children(popover.trigger({ element: Button(h).id(name) }).children(name)),
                ),
                PopoverContent(h, popover)?.children(
                  PopoverArrow(h, popover),
                  PopoverTitle(h, popover).children("Row"),
                  Tooltip(h, {
                    props: { open: hint },
                    onEmit: {
                      RequestedOpen: () => Message.Hinted({ hint: true }),
                      RequestedClose: () => Message.Hinted({ hint: false }),
                    },
                    view: (tooltip) =>
                      h.span.children(
                        tooltip.trigger(Button(h)).children("Rename"),
                        TooltipContent(h, tooltip).children("Renames the row"),
                      ),
                  }),
                ),
              ),
          }),
    );
  },
});
