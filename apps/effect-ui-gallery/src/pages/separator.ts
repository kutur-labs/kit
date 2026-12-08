// The Separator page: a hairline between the sections of a card and the items of a row, and one
// drawn for the eye alone.

import { Button } from "@kutur-kit/effect-ui/button";
import { text } from "@kutur-kit/effect-ui/looks";
import { Separator } from "@kutur-kit/effect-ui/separator";
import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import { Schema } from "effect";
import { Html } from "effect/ui/html";

import { pageHeader, section, stack } from "../kit.ts";
import { separators as look } from "./rest.css.ts";

const stats = [
  { label: "Deployments", value: "128" },
  { label: "Domains", value: "4" },
  { label: "Members", value: "12" },
];

/** Separator's page. */
export const SeparatorPage = Html.component({
  name: "SeparatorPage",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui/separator",
        title: "Separator",
        lead: "effect/ui/kit's Separator, drawn: a hairline in the color of the page's quiet lines. It sets no margin, so the room around it is its container's, and a vertical one is as tall as its row.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "Between sections, and in a row",
          caption:
            "A horizontal separator parts the card's header from its body. Vertical ones stand between the links of a row, as tall as it.",
          code: 'Separator(h, { props: { orientation: "vertical" } })',
        },
        Style.on(h, "div", look.card).children(
          Style.on(h, "div", look.head).children(
            Style.on(h, "p", look.title).children("spring-notes"),
            Style.on(h, "p", text.muted).children("Deployed from main three minutes ago."),
          ),
          Separator(h),
          Style.on(h, "div", look.row).children(
            h.span.children("Production"),
            Separator(h, { props: { orientation: "vertical" } }),
            h.span.children("Preview"),
            Separator(h, { props: { orientation: "vertical" } }),
            h.span.children("Logs"),
          ),
        ),
      ),

      section(
        h,
        {
          id: "stats",
          heading: "Between figures",
          caption:
            "Vertical separators stretch to the height of the figures they part, whatever the row aligns its items to.",
          code: 'h.div.children(stat, Separator(h, { props: { orientation: "vertical" } }), stat)',
        },
        Style.on(h, "div", look.card).children(
          Style.on(h, "div", look.stats).children(
            stats.flatMap(({ label, value }, index) => [
              index > 0 && Separator(h, { props: { orientation: "vertical" } }),
              Style.on(h, "div", look.stat).children(
                Style.on(h, "p", text.muted).children(label),
                Style.on(h, "p", look.value).children(value),
              ),
            ]),
          ),
        ),
      ),

      section(
        h,
        {
          id: "decorative",
          heading: "Decorative",
          caption:
            "With role none the line is drawn and not announced, for a divider that parts nothing a heading does not already.",
          code: 'Separator(h).attr("role", "none")',
        },
        Style.on(h, "div", look.card).children(
          Style.on(h, "div", look.head).children(
            Style.on(h, "p", look.title).children("Delete the project"),
            Style.on(h, "p", text.muted).children("Its deployments and domains go with it."),
          ),
          Separator(h).attr("role", "none"),
          Style.on(h, "div", look.actions).children(
            Button(h, { variant: "ghost" }).children("Cancel"),
            Button(h, { variant: "solid", tone: "danger" }).children("Delete"),
          ),
        ),
      ),
    ),
});
