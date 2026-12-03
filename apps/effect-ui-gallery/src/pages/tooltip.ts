// The Tooltip page: labels for a toolbar of icon buttons, with and without an arrow, on each side.

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import { Icon, type Draws } from "@kutur-kit/effect-ui-stylex/icons";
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

import { pageHeader, row, section, stack } from "../kit.ts";

const Bold = <Msg>(h: Draws<Msg>) =>
  Icon(h, "M4.5 3h4.25a2.5 2.5 0 0 1 0 5H4.5Z", "M4.5 8h5a2.5 2.5 0 0 1 0 5h-5Z");

const Italic = <Msg>(h: Draws<Msg>) => Icon(h, "M7 3h5", "M4 13h5", "M10 3 6 13");

const Underline = <Msg>(h: Draws<Msg>) => Icon(h, "M4.5 3v4.5a3.5 3.5 0 0 0 7 0V3", "M3.5 13.5h9");

const Link = <Msg>(h: Draws<Msg>) =>
  Icon(
    h,
    "M7 9a2.75 2.75 0 0 0 3.9 0l2-2a2.75 2.75 0 0 0-3.9-3.9l-.5.5",
    "M9 7a2.75 2.75 0 0 0-3.9 0l-2 2a2.75 2.75 0 0 0 3.9 3.9l.5-.5",
  );

const tools = [
  { name: "bold", label: "Bold", keys: "⌘B", glyph: Bold },
  { name: "italic", label: "Italic", keys: "⌘I", glyph: Italic },
  { name: "underline", label: "Underline", keys: "⌘U", glyph: Underline },
  { name: "link", label: "Insert link", keys: "⌘K", glyph: Link },
] as const;

const sides = [
  { name: "top", label: "Top" },
  { name: "bottom", label: "Bottom" },
  { name: "inline-start", label: "Start" },
  { name: "inline-end", label: "End" },
] as const;

const Name = Schema.String;

const s = stylex.create({
  // The quieter part of a label.
  keys: { opacity: 0.64, marginInlineStart: space.x2 },
  toolbar: { display: "flex", gap: space.x1 },
});

const TooltipPageMessage = UiSchema.TaggedEnum({
  Opened: { name: Name },
  Closed: { name: Name },
});

type Message = typeof TooltipPageMessage.Type;

const events = (name: string) => ({
  RequestedOpen: (): Message => TooltipPageMessage.Opened({ name }),
  RequestedClose: (): Message => TooltipPageMessage.Closed({ name }),
});

/** Tooltip's page. */
export const TooltipPage = Html.component({
  name: "TooltipPage",
  model: Schema.Struct({ open: Schema.NullOr(Name) }),
  message: TooltipPageMessage,
}).make({
  init: () => ({ open: null }),

  update: {
    Opened: ($, { name }) => $.evolve({ open: name }),
    Closed: ($, { name }) => $.evolve({ open: $.model.open === name ? null : $.model.open }),
  },

  view: (h, model) => {
    const toolbar = (group: string, arrow: boolean) =>
      TooltipProvider(h, {
        key: group,
        props: {},
        view: () =>
          h.div
            .attrs(stylex.attrs(s.toolbar))
            .attr("role", "toolbar")
            .attr("aria-label", "Text")
            .children(
              tools.map(({ name, label, keys, glyph }) => {
                const key = `${group}-${name}`;

                return Tooltip(h, {
                  key,
                  props: { open: model.open === key, sideOffset: 6 },
                  onEmit: events(key),
                  view: (tooltip) =>
                    h.span.children(
                      tooltip
                        .trigger(Button(h, { variant: "ghost", icon: "only" }))
                        .attr("aria-label", label)
                        .children(glyph(h)),
                      TooltipContent(h, tooltip).children(
                        arrow && TooltipArrow(h, tooltip),
                        label,
                        h.span.attrs(stylex.attrs(s.keys)).children(keys),
                      ),
                    ),
                });
              }),
            ),
      });

    return stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui-stylex/tooltip",
        title: "Tooltip",
        lead: "A short label beside what it names: a small control's box, inverted, so it reads as a label of the page and not as a surface to act on. It fades in as it shows and out faster.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "Labels for icon buttons",
          caption:
            "In one TooltipProvider, once a label has shown, the next one shows at once. The keyboard's focus shows it too, and Escape hides it.",
          code: 'tooltip.trigger(Button(h, { icon: "only" })), TooltipContent(h, tooltip).children("Bold")',
        },
        toolbar("plain", false),
      ),

      section(
        h,
        {
          id: "arrow",
          heading: "With an arrow",
          caption: "A diamond on the label's edge points at the button, in the gap between them.",
          code: 'TooltipContent(h, tooltip).children(TooltipArrow(h, tooltip), "Bold")',
        },
        toolbar("arrow", true),
      ),

      section(
        h,
        {
          id: "sides",
          heading: "Sides",
          caption: "The side the label prefers. Where it does not fit, it flips.",
          code: 'Tooltip(h, { props: { open, side: "inline-end", sideOffset: 6 }, … })',
        },
        row(h).children(
          sides.map(({ name, label }) => {
            const key = `side-${name}`;

            return Tooltip(h, {
              key,
              props: { open: model.open === key, side: name, sideOffset: 6 },
              onEmit: events(key),
              view: (tooltip) =>
                h.span.children(
                  tooltip.trigger(Button(h)).children(label),
                  TooltipContent(h, tooltip).children(
                    TooltipArrow(h, tooltip),
                    `On the ${label.toLowerCase()} side`,
                  ),
                ),
            });
          }),
        ),
      ),
    );
  },
});
