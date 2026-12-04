// A page that draws two cards, and its server render with no build.
import * as Sheet from "@kutur-kit/strict-css/Sheet";
import * as Style from "@kutur-kit/strict-css/Style";
import { Effect, Schema } from "effect";
import { Html, HtmlServer } from "effect/ui/html";

import { brand } from "./card.css.ts";
import { Card } from "./card.ts";
import { list, wide } from "./page.css.ts";

export const Tasks = Html.component({
  name: "Tasks",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.main.pipe(Style.on(list)).children(
      Card(h, "Write the report", { done: 40, selected: true, style: wide }),
      // A theme on a region reaches every look inside it that reads the palette.
      h.section.pipe(Style.on(brand)).children(Card(h, "Review it", { done: 0, dense: true })),
    ),
});

/**
 * The page as a server sends it: the stylesheet of every look made so far, then the HTML. The
 * classes are in the HTML because a look is a string; nothing of the library runs in the browser
 * to draw it.
 */
export const document = Effect.map(
  HtmlServer.renderToHtml(Tasks, {}),
  ({ html }) => `<!doctype html><style>${Sheet.css()}</style>${html}`,
);
