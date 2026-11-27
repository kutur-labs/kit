import type { Demo } from "../demo.ts";

import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { ScrollArea } from "@kutur-kit/effect-ui-stylex-theme/scroll-area";
import {
  color,
  fontSize,
  fontWeight,
  lineHeight,
  radius,
  space,
} from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

import { canvas, example, sections } from "../demo.ts";

const mono = 'ui-monospace, "SF Mono", Menlo, monospace';

const styles = stylex.create({
  // The root's size and edge are the app's; the viewport fills it, and is cut to its corners.
  panel: {
    inlineSize: "100%",
    maxInlineSize: "24rem",
    blockSize: "12rem",
    overflow: "hidden",
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.border,
    borderRadius: radius.panel,
    color: color.text,
    fontSize: fontSize.md,
    lineHeight: lineHeight.md,
  },
  notes: { display: "grid", gap: space.md, padding: space.md },
  note: { margin: 0 },
  version: { display: "block", fontWeight: fontWeight.strong },
  // Lines that do not wrap, so the content is wider than the viewport.
  log: {
    margin: 0,
    padding: space.md,
    fontFamily: mono,
    fontSize: fontSize.xs,
    lineHeight: lineHeight.md,
    whiteSpace: "pre",
  },
});

const notes = [
  { version: "2.4", text: "Drafts keep their place in the list while they save." },
  { version: "2.3", text: "The reading view remembers how far you read each poem." },
  { version: "2.2", text: "Notes can be pinned to a stanza and follow it through edits." },
  { version: "2.1", text: "Search finds a line by any three of its words, in any order." },
  { version: "2.0", text: "Collections replace folders, and a poem may be in several." },
  { version: "1.9", text: "Exports keep line breaks and indents as they were typed." },
  { version: "1.8", text: "The archive opens from the sidebar and from every poem." },
];

const log = Array.from(
  { length: 14 },
  (_, index) =>
    `2026-11-08 09:${String(index * 4).padStart(2, "0")}:12  GET /collections/spring-notes/poems/${index + 1}?include=notes,comments  200  ${12 + index * 3} ms`,
).join("\n");

const region = (name: string) => ({ role: "region", "aria-label": name });

const ScrollAreaDemo = Html.component({
  name: "ScrollAreaDemo",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    sections(h).children(
      canvas(h, "demo").children(
        ScrollArea(h, {
          key: "notes",
          view: (scrollArea) =>
            scrollArea.root(h.div.class(sx(styles.panel))).children(
              // A named region, since the keyboard focuses the viewport to scroll it.
              scrollArea.viewport(h.div.attrs(region("Release notes"))).children(
                scrollArea.content(h.div.class(sx(styles.notes))).children(
                  notes.map(({ version, text }) =>
                    h.p
                      .key(version)
                      .class(sx(styles.note))
                      .children(
                        h.span.class(sx(styles.version)).children(`Version ${version}`),
                        text,
                      ),
                  ),
                ),
              ),
              scrollArea.scrollbar({ element: h.div, thumb: h.div }),
            ),
        }),
      ),
      example(
        h,
        {
          heading: "Both directions",
          caption:
            "A scrollbar for each direction the content overflows in, and the corner where the two meet.",
          code: 'scrollArea.scrollbar({ element: h.div, thumb: h.div, orientation: "horizontal" })',
        },
        canvas(h, "both").children(
          ScrollArea(h, {
            key: "log",
            view: (scrollArea) =>
              scrollArea.root(h.div.class(sx(styles.panel))).children(
                scrollArea
                  .viewport(h.div.attrs(region("Request log")))
                  .children(
                    scrollArea.content(h.div).children(h.pre.class(sx(styles.log)).children(log)),
                  ),
                scrollArea.scrollbar({ element: h.div, thumb: h.div }),
                scrollArea.scrollbar({
                  element: h.div,
                  thumb: h.div,
                  orientation: "horizontal",
                }),
                scrollArea.corner(h.div),
              ),
          }),
        ),
      ),
    ),
});

export const demo: Demo = {
  group: "Layout",
  summary: "A panel that scrolls its content under thin scrollbars of the theme's own.",
  page: (h) => ScrollAreaDemo(h, {}),
};
