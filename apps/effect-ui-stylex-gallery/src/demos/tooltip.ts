import type { Demo } from "../demo.ts";

import { UiSchema } from "@effect/ui";
import { TooltipProvider } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Button } from "@kutur-kit/effect-ui-stylex-theme/button";
import { space } from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import { Tooltip } from "@kutur-kit/effect-ui-stylex-theme/tooltip";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

import { canvas, example, sections } from "../demo.ts";

const styles = stylex.create({
  row: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: space.sm },
});

const Tip = Schema.Literals(["bold", "italic", "link", "publish"]);

type Tip = typeof Tip.Type;

const tips = {
  bold: { label: "Bold", says: "Make the selection bold" },
  italic: { label: "Italic", says: "Set the selection in italics" },
  link: { label: "Link", says: "Link the selection to a page" },
  publish: { label: "Publish", says: "Readers are told by mail" },
} satisfies Record<Tip, Readonly<{ label: string; says: string }>>;

const TooltipDemoMessage = UiSchema.TaggedEnum({
  RequestedOpen: { tip: Tip },
  RequestedClose: {},
});

type TooltipDemoMessage = typeof TooltipDemoMessage.Type;

const onEmit = (tip: Tip) => ({
  RequestedOpen: () => TooltipDemoMessage.RequestedOpen({ tip }),
  RequestedClose: () => TooltipDemoMessage.RequestedClose(),
});

// A button of the toolbar with what it does over it. The popup is its description, which a
// screen reader reads with the button's name, so it stays in the page while closed.
const described = (h: Html.H<TooltipDemoMessage>, tip: Tip, open: boolean) =>
  Tooltip(h, {
    key: tip,
    // 10px leave the arrow room: its tip stands about 8.5px out of the popup.
    props: { open, sideOffset: 10, describesTrigger: true },
    onEmit: onEmit(tip),
    view: (tooltip) =>
      h.span.children(
        // The trigger has no look of its own: the Button gives the button its.
        Button(h, { element: tooltip.trigger(h.button) }).children(tips[tip].label),
        tooltip
          .positioner(h.div)
          .children(tooltip.popup(h.div).children(tooltip.arrow(h.div), tips[tip].says)),
      ),
  });

const TooltipDemo = Html.component({
  name: "TooltipDemo",
  model: Schema.Struct({ tip: Schema.NullOr(Tip) }),
  message: TooltipDemoMessage,
}).make({
  init: () => ({ tip: null }),
  update: {
    // One field for the tooltip that shows: opening one closes the one before it, and only the
    // one that shows asks to close.
    RequestedOpen: ($, { tip }) => $.evolve({ tip }),
    RequestedClose: ($) => $.evolve({ tip: null }),
  },
  view: (h, model) =>
    sections(h).children(
      canvas(h, "demo").children(
        // The provider draws nothing, so it is @effect/ui-kit's own. Inside it, once one tooltip
        // has shown, the pointer opens the next with no wait.
        TooltipProvider(h, {
          props: {},
          view: () =>
            h.div
              .class(sx(styles.row))
              .children(
                described(h, "bold", model.tip === "bold"),
                described(h, "italic", model.tip === "italic"),
                described(h, "link", model.tip === "link"),
              ),
        }),
      ),
      example(
        h,
        {
          heading: "Another side, and no wait",
          caption:
            "The popup opens after the button, with no arrow, the moment the pointer is on it.",
          code: 'Tooltip(h, { props: { open, side: "inline-end", sideOffset: 4, delay: 0 }, onEmit, view })',
        },
        canvas(h, "side").children(
          Tooltip(h, {
            key: "publish",
            props: {
              open: model.tip === "publish",
              side: "inline-end",
              sideOffset: 4,
              delay: 0,
              describesTrigger: true,
            },
            onEmit: onEmit("publish"),
            view: (tooltip) =>
              h.span.children(
                Button(h, { element: tooltip.trigger(h.button) }).children(tips.publish.label),
                tooltip
                  .positioner(h.div)
                  .children(tooltip.popup(h.div).children(tips.publish.says)),
              ),
          }),
        ),
      ),
    ),
});

export const demo: Demo = {
  group: "Overlays",
  summary: "Describes a control while the pointer rests on it or it has keyboard focus.",
  page: (h) => TooltipDemo(h, {}),
};
