// The ScrollArea page: release notes in a card that scrolls, a request log that scrolls both ways,
// and a row of tags that scrolls across.

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import { surface, text } from "@kutur-kit/effect-ui-stylex/looks";
import {
  ScrollArea,
  ScrollAreaContent,
  ScrollAreaCorner,
  ScrollAreaRoot,
  ScrollAreaScrollbar,
  ScrollAreaViewport,
} from "@kutur-kit/effect-ui-stylex/scroll-area";
import { Separator } from "@kutur-kit/effect-ui-stylex/separator";
import { color, font, space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { Html } from "effect/ui/html";

import { pageHeader, section, stack } from "../kit.ts";

const notes = [
  { version: "2.4", text: "Builds reuse the cache of the branch they came from." },
  { version: "2.3", text: "Preview links stay up for thirty days after a merge." },
  { version: "2.2", text: "Logs can be searched by any three words, in any order." },
  { version: "2.1", text: "Domains renew their certificates a week before they lapse." },
  { version: "2.0", text: "Teams replace organisations, and a project may move between them." },
  { version: "1.9", text: "Environment variables can be scoped to one branch." },
  { version: "1.8", text: "Rollbacks promote an earlier deployment with no rebuild." },
];

const log = Array.from(
  { length: 14 },
  (_, index) =>
    `09:${String(index * 4).padStart(2, "0")}:12  GET /projects/spring/deployments/${index + 1}?include=logs,domains  200  ${12 + index * 3} ms`,
).join("\n");

const tags = [
  "next.js",
  "edge",
  "serverless",
  "postgres",
  "redis",
  "analytics",
  "cron",
  "images",
  "middleware",
  "webhooks",
];

const s = stylex.create({
  // The root's size and edge are the app's; the viewport fills it and follows its corner.
  panel: { inlineSize: "100%", maxInlineSize: "24rem", blockSize: "14rem" },
  notes: { display: "grid", gap: space.x3, paddingBlock: space.x4, paddingInline: space.x4 },
  heading: { margin: 0, fontSize: font.md, fontWeight: font.semibold, lineHeight: font.lineMd },
  note: { display: "grid", gap: space.x1 },
  version: {
    margin: 0,
    color: color.fgMuted,
    fontFamily: font.mono,
    fontSize: font.xs,
    lineHeight: font.lineXs,
  },
  // Lines that do not wrap, so the content is wider than the viewport.
  log: {
    margin: 0,
    paddingBlock: space.x4,
    paddingInline: space.x4,
    fontFamily: font.mono,
    fontSize: font.xs,
    lineHeight: font.lineMd,
    whiteSpace: "pre",
  },
  strip: { inlineSize: "100%", maxInlineSize: "24rem" },
  // The tags in one row, with room around them for their focus rings and under them for the
  // scrollbar, which the viewport would clip.
  tags: {
    display: "flex",
    gap: space.x2,
    paddingBlock: `${space.x1} ${space.x3}`,
    paddingInline: space.x1,
  },
});

const region = (name: string) => ({ role: "region", "aria-label": name }) as const;

/** ScrollArea's page. */
export const ScrollAreaPage = Html.component({
  name: "ScrollAreaPage",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui-stylex/scroll-area",
        title: "ScrollArea",
        lead: "The elements of effect/ui/kit's ScrollArea, drawn: a viewport without the browser's scrollbars, and thin round thumbs that show under the pointer and while it scrolls. The keyboard focuses the viewport, its ring inside it.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "Release notes",
          caption:
            "A card of the app's own that scrolls its notes, under a scrollbar that shows on hover.",
          code: "ScrollAreaRoot(h, scrollArea, { style: surface.card })",
        },
        ScrollArea(h, {
          key: "notes",
          view: (scrollArea) =>
            ScrollAreaRoot(h, scrollArea, { style: [surface.card, s.panel] }).children(
              // A named region, since the keyboard focuses the viewport to scroll it.
              ScrollAreaViewport(h, scrollArea)
                .attrs(region("Release notes"))
                .children(
                  ScrollAreaContent(h, scrollArea, { style: s.notes }).children(
                    h.h3.attrs(stylex.attrs(s.heading)).children("Changelog"),
                    notes.flatMap(({ version, text: note }, index) => [
                      index > 0 &&
                        Separator(h, {
                          element: h.div.key(`${version}-rule`).attr("role", "none"),
                        }),
                      h.div
                        .key(version)
                        .attrs(stylex.attrs(s.note))
                        .children(
                          h.p.attrs(stylex.attrs(s.version)).children(`v${version}`),
                          h.p.attrs(stylex.attrs(text.muted)).children(note),
                        ),
                    ]),
                  ),
                ),
              ScrollAreaScrollbar(h, scrollArea),
            ),
        }),
      ),

      section(
        h,
        {
          id: "both",
          heading: "Both directions",
          caption:
            "A scrollbar for each direction the content overflows in, and the corner where the two meet.",
          code: 'ScrollAreaScrollbar(h, scrollArea, { orientation: "horizontal" })',
        },
        ScrollArea(h, {
          key: "log",
          view: (scrollArea) =>
            ScrollAreaRoot(h, scrollArea, { style: [surface.card, s.panel] }).children(
              ScrollAreaViewport(h, scrollArea)
                .attrs(region("Request log"))
                .children(
                  ScrollAreaContent(h, scrollArea).children(
                    h.pre.attrs(stylex.attrs(s.log)).children(log),
                  ),
                ),
              ScrollAreaScrollbar(h, scrollArea),
              ScrollAreaScrollbar(h, scrollArea, { orientation: "horizontal" }),
              ScrollAreaCorner(h, scrollArea),
            ),
        }),
      ),

      section(
        h,
        {
          id: "across",
          heading: "Across",
          caption:
            "A row of buttons wider than its room scrolls across, with no card around it. Each button stays a tab stop.",
          code: 'ScrollAreaScrollbar(h, scrollArea, { orientation: "horizontal" })',
        },
        ScrollArea(h, {
          key: "tags",
          view: (scrollArea) =>
            ScrollAreaRoot(h, scrollArea, { style: s.strip }).children(
              ScrollAreaViewport(h, scrollArea)
                .attrs(region("Tags"))
                .children(
                  ScrollAreaContent(h, scrollArea, { style: s.tags }).children(
                    tags.map((tag) => Button(h, { size: "sm" }).key(tag).children(tag)),
                  ),
                ),
              ScrollAreaScrollbar(h, scrollArea, { orientation: "horizontal" }),
            ),
        }),
      ),
    ),
});
