// The Separator page: a hairline between the sections of a card and the items of a row, and one
// drawn for the eye alone.

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import { surface, text } from "@kutur-kit/effect-ui-stylex/looks";
import { Separator } from "@kutur-kit/effect-ui-stylex/separator";
import { color, font, space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { Html } from "effect/ui/html";

import { pageHeader, section, stack } from "../kit.ts";

const s = stylex.create({
  // The separator sets no margin: the gap around it is this column's.
  card: {
    display: "grid",
    gap: space.x4,
    inlineSize: "100%",
    maxInlineSize: "22rem",
    paddingBlock: space.x5,
    paddingInline: space.x5,
  },
  head: { display: "grid", gap: space.x1 },
  title: { margin: 0, fontSize: font.md, fontWeight: font.semibold, lineHeight: font.lineMd },
  // A vertical separator is as tall as the row it stands in.
  row: {
    display: "flex",
    alignItems: "center",
    gap: space.x3,
    color: color.fgMuted,
    fontSize: font.md,
    fontWeight: font.text,
    lineHeight: font.lineMd,
  },
  stat: { display: "grid", gap: space.x1 },
  value: { margin: 0, fontSize: font.xl, fontWeight: font.semibold, lineHeight: font.lineXl },
  // Each stat takes an equal share of the row, so the lines between them sit evenly.
  stats: { display: "flex", alignItems: "stretch", gap: space.x4, inlineSize: "100%" },
  share: { flexBasis: 0, flexGrow: 1 },
  actions: { display: "flex", justifyContent: "flex-end", gap: space.x2 },
});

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
        eyebrow: "@kutur-kit/effect-ui-stylex/separator",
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
        h.div
          .attrs(stylex.attrs(surface.card, s.card))
          .children(
            h.div
              .attrs(stylex.attrs(s.head))
              .children(
                h.p.attrs(stylex.attrs(s.title)).children("spring-notes"),
                h.p
                  .attrs(stylex.attrs(text.muted))
                  .children("Deployed from main three minutes ago."),
              ),
            Separator(h),
            h.div
              .attrs(stylex.attrs(s.row))
              .children(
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
        h.div
          .attrs(stylex.attrs(surface.card, s.card))
          .children(
            h.div
              .attrs(stylex.attrs(s.stats))
              .children(
                stats.flatMap(({ label, value }, index) => [
                  index > 0 && Separator(h, { props: { orientation: "vertical" } }),
                  h.div
                    .attrs(stylex.attrs(s.stat, s.share))
                    .children(
                      h.p.attrs(stylex.attrs(text.muted)).children(label),
                      h.p.attrs(stylex.attrs(s.value)).children(value),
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
          code: 'Separator(h, { element: h.div.attr("role", "none") })',
        },
        h.div
          .attrs(stylex.attrs(surface.card, s.card))
          .children(
            h.div
              .attrs(stylex.attrs(s.head))
              .children(
                h.p.attrs(stylex.attrs(s.title)).children("Delete the project"),
                h.p
                  .attrs(stylex.attrs(text.muted))
                  .children("Its deployments and domains go with it."),
              ),
            Separator(h, { element: h.div.attr("role", "none") }),
            h.div
              .attrs(stylex.attrs(s.actions))
              .children(
                Button(h, { variant: "ghost" }).children("Cancel"),
                Button(h, { variant: "solid", tone: "danger" }).children("Delete"),
              ),
          ),
      ),
    ),
});
