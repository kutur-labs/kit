import type { Demo } from "../demo.ts";

import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Separator } from "@kutur-kit/effect-ui-stylex-theme/separator";
import {
  color,
  fontSize,
  fontWeight,
  lineHeight,
  space,
} from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

import { canvas, example, sections } from "../demo.ts";

const styles = stylex.create({
  // The separator sets no margin: the gap around it is this column's.
  card: { display: "grid", gap: space.md, inlineSize: "100%", maxInlineSize: "20rem" },
  title: { margin: 0, fontSize: fontSize.md, fontWeight: fontWeight.strong },
  text: { margin: 0, color: color.muted, fontSize: fontSize.sm, lineHeight: lineHeight.sm },
  // A vertical separator is as tall as the row it stands in.
  row: { display: "flex", alignItems: "center", gap: space.md, fontSize: fontSize.md },
  // The accent, two pixels thick. A layer replaces the theme's fill with its conditions, so this
  // one names the color forced colors draw the line in again.
  strong: {
    blockSize: 2,
    backgroundColor: { default: color.accent, "@media (forced-colors: active)": "GrayText" },
  },
});

const Strong = Separator.restyle({ root: styles.strong });

const SeparatorDemo = Html.component({
  name: "SeparatorDemo",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    sections(h).children(
      canvas(h, "demo").children(
        h.div
          .class(sx(styles.card))
          .children(
            h.div.children(
              h.p.class(sx(styles.title)).children("Spring notes"),
              h.p.class(sx(styles.text)).children("Twelve poems, the newest from last week."),
            ),
            Separator(h),
            h.div
              .class(sx(styles.row))
              .children(
                h.span.children("Poems"),
                Separator(h, { props: { orientation: "vertical" } }),
                h.span.children("Notes"),
                Separator(h, { props: { orientation: "vertical" } }),
                h.span.children("Drafts"),
              ),
          ),
      ),
      example(
        h,
        {
          heading: "Decorative",
          caption:
            "With role none the line is drawn and not announced, for a divider that parts nothing a heading does not already.",
          code: 'Separator(h, { element: h.div.attr("role", "none") })',
        },
        canvas(h, "decorative").children(
          h.div
            .class(sx(styles.card))
            .children(
              h.p.class(sx(styles.title)).children("Drafts"),
              Separator(h, { element: h.div.attr("role", "none") }),
              h.p.class(sx(styles.text)).children("Three drafts, none of them shared yet."),
            ),
        ),
      ),
      example(
        h,
        {
          heading: "Restyled",
          caption: "A layer on the root draws the line two pixels thick, in the accent.",
          code: "Separator.restyle({ root: styles.strong })",
        },
        canvas(h, "strong").children(
          h.div
            .class(sx(styles.card))
            .children(
              h.p.class(sx(styles.title)).children("Archive"),
              Strong(h),
              h.p.class(sx(styles.text)).children("Nothing is archived."),
            ),
        ),
      ),
    ),
});

export const demo: Demo = {
  group: "Layout",
  summary: "A line between two sections of a page, or two items of a row.",
  page: (h) => SeparatorDemo(h, {}),
};
