// The Popover page: a panel of its own beside its trigger, with an arrow, on each side, and one
// that opens on hover.

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import { Input } from "@kutur-kit/effect-ui-stylex/input";
import { sizes } from "@kutur-kit/effect-ui-stylex/looks";
import {
  Popover,
  PopoverArrow,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
  type PopoverParts,
} from "@kutur-kit/effect-ui-stylex/popover";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { Globe, pageHeader, row, section, stack } from "../kit.ts";

const Name = Schema.Literals(["share", "top", "bottom", "inline-start", "inline-end", "hover"]);

type Name = typeof Name.Type;

const sides = [
  { name: "top", label: "Top" },
  { name: "bottom", label: "Bottom" },
  { name: "inline-start", label: "Start" },
  { name: "inline-end", label: "End" },
] as const;

const s = stylex.create({
  // A link and its button on one line, the button as tall as the field.
  copy: { display: "flex", gap: space.x2, inlineSize: "min(18rem, 100vw - 5rem)" },
  grow: { flexGrow: 1, minInlineSize: 0 },
  end: { display: "flex", justifyContent: "flex-end", gap: space.x2 },
});

const PopoverPageMessage = UiSchema.TaggedEnum({ Opened: { name: Name }, Closed: { name: Name } });

type Message = typeof PopoverPageMessage.Type;

const events = (name: Name) => ({
  RequestedOpen: (): Message => PopoverPageMessage.Opened({ name }),
  RequestedClose: (): Message => PopoverPageMessage.Closed({ name }),
  Settled: () => undefined,
});

/** Popover's page. */
export const PopoverPage = Html.component({
  name: "PopoverPage",
  model: Schema.Struct({ open: Schema.NullOr(Name) }),
  message: PopoverPageMessage,
}).make({
  init: () => ({ open: null }),

  update: {
    Opened: ($, { name }) => $.evolve({ open: name }),
    Closed: ($, { name }) => $.evolve({ open: $.model.open === name ? null : $.model.open }),
  },

  view: (h, model) => {
    // A trigger keeps an id of its own: effect/ui/kit numbers one without, and an open popover
    // then loses track of it.
    const trigger = (popover: PopoverParts, name: Name) =>
      popover.trigger({ element: Button(h, { active: popover.open }).id(`popover-${name}`) });

    return stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui-stylex/popover",
        title: "Popover",
        lead: "A raised panel beside its trigger, for content the user asks for and can act on. It has the surface, the corner and the motion of every popup of the library.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "A panel to act in",
          caption:
            "Focus moves into the popup as it opens. Tab out of it, press outside or press Escape, and it closes; Escape skips the fade.",
          code: "PopoverContent(h, popover)?.children(PopoverArrow(h, popover), PopoverTitle(h, popover), …)",
        },
        Popover(h, {
          key: "share",
          props: { open: model.open === "share", align: "start", sideOffset: 6 },
          onEmit: events("share"),
          view: (popover) =>
            h.div.children(
              trigger(popover, "share").children("Share…"),
              PopoverContent(h, popover)?.children(
                PopoverArrow(h, popover),
                h.div.children(
                  PopoverTitle(h, popover).children("Share the draft"),
                  PopoverDescription(h, popover).children(
                    "Anyone with the link can read it. No one can change it.",
                  ),
                ),
                h.div.attrs(stylex.attrs(sizes.sm, s.copy)).children(
                  h.div.attrs(stylex.attrs(s.grow)).children(
                    Input(h, {
                      props: { value: "kutur.dev/d/spring-notes" },
                      leading: Globe(h),
                    })
                      .attr("aria-label", "Link")
                      .attr("readonly", ""),
                  ),
                  popover.close(Button(h, { variant: "solid" })).children("Copy"),
                ),
              ),
            ),
        }),
      ),

      section(
        h,
        {
          id: "sides",
          heading: "Sides",
          caption:
            "The side the popup prefers. Where it does not fit, it flips to the other, and its arrow turns with it.",
          code: 'Popover(h, { props: { open, side: "inline-end", sideOffset: 6 }, … })',
        },
        row(h).children(
          sides.map(({ name, label }) =>
            Popover(h, {
              key: name,
              props: { open: model.open === name, side: name, sideOffset: 6 },
              onEmit: events(name),
              view: (popover) =>
                h.div.children(
                  trigger(popover, name).children(label),
                  PopoverContent(h, popover)?.children(
                    PopoverArrow(h, popover),
                    PopoverDescription(h, popover).children(`On the ${label.toLowerCase()} side.`),
                  ),
                ),
            }),
          ),
        ),
      ),

      section(
        h,
        {
          id: "hover",
          heading: "On hover",
          caption:
            "A trigger with openOnHover opens the popover once the pointer rests on it, and takes no focus there.",
          code: "popover.trigger({ element: Button(h), openOnHover: true })",
        },
        Popover(h, {
          key: "hover",
          props: { open: model.open === "hover", sideOffset: 6 },
          onEmit: events("hover"),
          view: (popover) =>
            h.div.children(
              popover
                .trigger({
                  element: Button(h, { variant: "ghost", active: popover.open }).id(
                    "popover-hover",
                  ),
                  openOnHover: true,
                })
                .children("Deployment status"),
              PopoverContent(h, popover)?.children(
                PopoverTitle(h, popover).children("Ready"),
                PopoverDescription(h, popover).children(
                  "Built in 42 seconds from main, and serving traffic in three regions.",
                ),
                h.div
                  .attrs(stylex.attrs(s.end))
                  .children(popover.close(Button(h, { size: "sm" })).children("Dismiss")),
              ),
            ),
        }),
      ),
    );
  },
});
