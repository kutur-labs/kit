// A page with two icon buttons, each described by a Tooltip that `TooltipContent` draws, in one
// `TooltipProvider`: once one has shown, the other shows at once. The tests mount it.

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import { Icon } from "@kutur-kit/effect-ui-stylex/icons";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import {
  Tooltip,
  TooltipArrow,
  TooltipContent,
  TooltipProvider,
} from "@kutur-kit/effect-ui-stylex/tooltip";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

const s = stylex.create({
  // The buttons in the middle of the page, so a label centres over its button whatever font
  // draws it: near the page's edge, effect/ui/kit shifts a label inside it.
  page: {
    display: "flex",
    justifyContent: "center",
    gap: space.x1,
    paddingBlock: "8rem",
    paddingInline: space.x6,
  },
});

const Name = Schema.Literals(["bold", "italic"]);

type Name = typeof Name.Type;

const tips = [
  {
    name: "bold",
    label: "Bold",
    tip: "Bold ⌘B",
    glyph: "M5 3h4a2.5 2.5 0 0 1 0 5H5zM5 8h4.5a2.5 2.5 0 0 1 0 5H5z",
  },
  { name: "italic", label: "Italic", tip: "Italic ⌘I", glyph: "M7 3h5M4 13h5M10 3 6 13" },
] as const satisfies ReadonlyArray<
  Readonly<{ name: Name; label: string; tip: string; glyph: string }>
>;

const Message = UiSchema.TaggedEnum({ Opened: { name: Name }, Closed: { name: Name } });

export const Tips = Html.component({
  name: "Tips",
  props: Schema.Struct({
    /** The tooltip that shows as the page starts. */
    open: Schema.NullOr(Name),
    /** Draw an arrow on each tooltip. */
    arrow: Schema.optional(Schema.Boolean),
  }),
  model: Schema.Struct({ open: Schema.NullOr(Name) }),
  message: Message,
}).make({
  init: ($) => ({ open: $.props.open }),

  update: {
    Opened: ($, { name }) => $.evolve({ open: name }),
    // Another tooltip may have shown since: the one that asks to close closes only itself.
    Closed: ($, { name }) => $.evolve({ open: $.model.open === name ? null : $.model.open }),
  },

  view: (h, model) =>
    TooltipProvider(h, {
      props: {},
      view: () =>
        h.main.attrs(stylex.attrs(s.page)).children(
          tips.map(({ name, label, tip, glyph }) =>
            Tooltip(h, {
              key: name,
              props: { open: model.open === name, describesTrigger: true, sideOffset: 6 },
              onEmit: {
                RequestedOpen: () => Message.Opened({ name }),
                RequestedClose: () => Message.Closed({ name }),
              },
              view: (tooltip) =>
                h.span.children(
                  tooltip
                    .trigger(Button(h, { variant: "ghost", icon: "only" }))
                    .attr("aria-label", label)
                    .children(Icon(h, glyph)),
                  TooltipContent(h, tooltip).children(
                    h.props.arrow === true && TooltipArrow(h, tooltip),
                    tip,
                  ),
                ),
            }),
          ),
        ),
    }),
});
