import type { Demo } from "../demo.ts";

import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Popover } from "@kutur-kit/effect-ui-stylex-theme/popover";
import { color, space } from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

import { canvas, example, sections } from "../demo.ts";

// The inverted popup swaps surface and text. The greys mix those two, and the accent and the text
// on it default to them, where the tokens are defined, at :root, so the popup sets them too.
// Danger is a light-dark() pair of its own, so the popup swaps it. Forced colors replace a
// palette, so there the popup keeps the theme's tokens, whose system colors it would otherwise
// replace. Chromium also keeps an author's color in a forced element's computed
// -webkit-text-fill-color, which axe-core measures as the text's.
const unforced = "@media (forced-colors: none)";

const surface = "light-dark(#18181b, #fafafa)";

const text = "light-dark(#fafafa, #18181b)";

const styles = stylex.create({
  // The description stands tabular, so its numbers line up with the next draft's.
  meta: { fontVariantNumeric: "tabular-nums" },
  actions: { display: "flex", justifyContent: "flex-end", marginBlockStart: space.sm },
  // Tokens set on a part reach it in the top layer; the theme's popup and its arrow, which is
  // drawn inside it, read them.
  inverted: {
    [color.surface]: { default: null, [unforced]: surface },
    [color.text]: { default: null, [unforced]: text },
    [color.subtle]: { default: null, [unforced]: `color-mix(in oklab, ${text} 5%, ${surface})` },
    [color.border]: { default: null, [unforced]: `color-mix(in oklab, ${text} 10%, ${surface})` },
    [color.control]: { default: null, [unforced]: `color-mix(in oklab, ${text} 50%, ${surface})` },
    [color.muted]: { default: null, [unforced]: `color-mix(in oklab, ${text} 62%, ${surface})` },
    [color.accent]: { default: null, [unforced]: text },
    [color.onAccent]: { default: null, [unforced]: surface },
    [color.danger]: { default: null, [unforced]: "light-dark(#f87171, #b91c1c)" },
  },
});

const Variant = Schema.Literals(["plain", "inverted"]);

type Variant = typeof Variant.Type;

const PopoverDemoMessage = UiSchema.TaggedEnum({
  RequestedOpen: { variant: Variant },
  RequestedClose: { variant: Variant },
});

type PopoverDemoMessage = typeof PopoverDemoMessage.Type;

// The theme's Popover with a layer over it, made once.
const Inverted = Popover.restyle({ popup: styles.inverted });

// A button and the popup it opens under its start, with an arrow between the two.
const details = (h: Html.H<PopoverDemoMessage>, variant: Variant, open: boolean) =>
  (variant === "plain" ? Popover : Inverted)(h, {
    key: variant,
    // 12px leave the arrow room: its tip stands about 8.5px out of the popup.
    props: { open, align: "start", sideOffset: 12 },
    onEmit: {
      RequestedOpen: () => PopoverDemoMessage.RequestedOpen({ variant }),
      RequestedClose: () => PopoverDemoMessage.RequestedClose({ variant }),
      Settled: () => undefined,
    },
    view: (popover) =>
      h.div.children(
        // An id of its own: @effect/ui-kit numbers a trigger without one, and counts on when the
        // dialog inside the popover renders by itself, so the open popover no longer knew its
        // trigger and left it at aria-expanded="false".
        popover.trigger({ element: h.button.id(`${variant}-details`) }).children("Details"),
        popover
          .portal(h.dialog)
          ?.children(
            popover
              .positioner(h.div)
              .children(
                popover
                  .popup(h.div)
                  .children(
                    popover.arrow(h.div),
                    popover.title(h.h2).children("Spring notes"),
                    popover
                      .description(h.p.class(sx(styles.meta)))
                      .children("1,204 words, edited 12 minutes ago."),
                    h.div
                      .class(sx(styles.actions))
                      .children(popover.close(h.button).children("Done")),
                  ),
              ),
          ),
      ),
  });

const PopoverDemo = Html.component({
  name: "PopoverDemo",
  model: Schema.Struct({ plain: Schema.Boolean, inverted: Schema.Boolean }),
  message: PopoverDemoMessage,
}).make({
  init: () => ({ plain: false, inverted: false }),
  update: {
    RequestedOpen: ($, { variant }) => $.evolve({ [variant]: true }),
    RequestedClose: ($, { variant }) => $.evolve({ [variant]: false }),
  },
  view: (h, model) =>
    sections(h).children(
      canvas(h, "demo").children(details(h, "plain", model.plain)),
      example(
        h,
        {
          heading: "Inverted popup",
          caption:
            "A layer on the popup sets every color token, which the popup and the arrow inside it read in the top layer.",
          code: "Popover.restyle({ popup: styles.inverted })",
        },
        canvas(h, "inverted").children(details(h, "inverted", model.inverted)),
      ),
    ),
});

export const demo: Demo = {
  group: "Overlays",
  summary: "A panel anchored to its button that stays open until dismissed.",
  page: (h) => PopoverDemo(h, {}),
};
