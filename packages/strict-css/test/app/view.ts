import type * as Look from "@kutur-kit/strict-css/Look";

import * as Style from "@kutur-kit/strict-css/Style";
// The fixture's page: one element for each thing page.css.ts exports, named by `data-probe`.
import { Schema } from "effect";
import { Html } from "effect/ui/html";

import {
  bar,
  brand,
  card,
  cell,
  columns,
  dimmed,
  indented,
  meter,
  quoted,
  rowLook,
  stack,
  stepped,
  toggle,
} from "./page.css.ts";
import { progress } from "./tokens.css.ts";

// A type of an authoring module is no import of it: an ordinary module may name one.
const cards: ReadonlyArray<Look.Look<string>> = [card];

export const Page = Html.component({
  name: "Page",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.main.children(
      h.div
        .pipe(Style.on(...cards))
        .attr("data-probe", "card")
        .children("card"),
      h.div.pipe(Style.on(card, indented)).attr("data-probe", "indented").children("indented"),
      h.div
        .attr("data-on", "")
        .pipe(Style.part(toggle, [stepped]))
        .attr("data-probe", "stepped")
        .children("stepped"),
      h.div
        .pipe(Style.part(toggle, [stepped], brand))
        .attr("data-probe", "themed")
        .children("themed"),
      h.div
        .pipe(Style.on(card))
        .attr("data-probe", "track")
        .children(
          h.div.pipe(Style.part(meter, [bar, Style.set(progress, 40)])).attr("data-probe", "bar"),
        ),
      h.div.pipe(Style.on(quoted)).attr("data-probe", "quoted"),
      h.div.pipe(Style.on(dimmed)).attr("data-probe", "dimmed").children("dimmed"),
      h.div
        .pipe(Style.on(rowLook, stack[2]))
        .attr("data-probe", "row")
        .children(
          h.span.pipe(Style.on(cell)).attr("data-probe", "cell").children(`cell of ${columns}`),
        ),
    ),
});
