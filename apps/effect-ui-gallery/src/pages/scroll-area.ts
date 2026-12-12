// The ScrollArea page: release notes in a card that scrolls, a request log that scrolls both ways,
// and a row of tags that scrolls across.

import { Button } from "@kutur-kit/effect-ui/button";
import { text } from "@kutur-kit/effect-ui/looks";
import {
  ScrollArea,
  ScrollAreaContent,
  ScrollAreaCorner,
  ScrollAreaRoot,
  ScrollAreaScrollbar,
  ScrollAreaViewport,
} from "@kutur-kit/effect-ui/scroll-area";
import { Separator } from "@kutur-kit/effect-ui/separator";
import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import { Schema } from "effect";
import { Html } from "effect/ui/html";

import { pageHeader, section, stack } from "../kit.ts";
import { scrollAreas as look } from "./rest.css.ts";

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
        eyebrow: "@kutur-kit/effect-ui/scroll-area",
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
          code: "ScrollAreaRoot(h, scrollArea, { style: look.panel })",
        },
        ScrollArea(h, {
          key: "notes",
          view: (scrollArea) =>
            ScrollAreaRoot(h, scrollArea, { style: look.panel }).children(
              // A named region, since the keyboard focuses the viewport to scroll it.
              ScrollAreaViewport(h, scrollArea)
                .attrs(region("Release notes"))
                .children(
                  ScrollAreaContent(h, scrollArea, { style: look.notes }).children(
                    Style.on(h, "h3", look.heading).children("Changelog"),
                    notes.flatMap(({ version, text: note }, index) => [
                      index > 0 && Separator(h).key(`${version}-rule`).attr("role", "none"),
                      Style.on(h, "div", look.note)
                        .key(version)
                        .children(
                          Style.on(h, "p", look.version).children(`v${version}`),
                          Style.on(h, "p", text.muted).children(note),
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
            ScrollAreaRoot(h, scrollArea, { style: look.panel }).children(
              ScrollAreaViewport(h, scrollArea)
                .attrs(region("Request log"))
                .children(
                  ScrollAreaContent(h, scrollArea).children(
                    Style.on(h, "pre", look.log).children(log),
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
            ScrollAreaRoot(h, scrollArea, { style: look.strip }).children(
              ScrollAreaViewport(h, scrollArea)
                .attrs(region("Tags"))
                .children(
                  ScrollAreaContent(h, scrollArea, { style: look.tags }).children(
                    tags.map((tag) => Button(h, { size: "sm" }).key(tag).children(tag)),
                  ),
                ),
              ScrollAreaScrollbar(h, scrollArea, { orientation: "horizontal" }),
            ),
        }),
      ),
    ),
});
