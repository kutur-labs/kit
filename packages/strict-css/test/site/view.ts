import type * as Look from "@kutur-kit/strict-css/Look";

import * as Style from "@kutur-kit/strict-css/Style";
// The fixture's page: one element for each thing page.css.ts exports, named by `data-probe`.
import { Schema } from "effect";
import { Html } from "effect/ui/html";

import {
  brand,
  card,
  cell,
  columns,
  dimmed,
  meter,
  quoted,
  rowLook,
  switcher,
  wide,
} from "./page.css.ts";

// A type of an authoring module is no import of it: an ordinary module may name one.
const cards: ReadonlyArray<Look.Free> = [card];

export const Page = Html.component({
  name: "Page",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.main.children(
      ...cards.map((look) =>
        h.div.attr("data-probe", "card").pipe(Style.on(look)).children("card"),
      ),
      Style.on(h.div.attr("data-probe", "switcher"), switcher, {
        props: { size: undefined, quiet: undefined },
        part: (element) => element.attr("data-on", ""),
      }).children("switcher"),
      h.div
        .attr("data-probe", "large")
        .pipe(Style.on(switcher, { props: { size: "lg", quiet: true }, override: brand }))
        .children("large"),
      h.div
        .attr("data-probe", "track")
        .pipe(Style.on(card))
        .children(h.div.attr("data-probe", "bar").pipe(Style.on(meter, { props: { value: 40 } }))),
      h.div.attr("data-probe", "quoted").pipe(Style.on(quoted)),
      h.div.attr("data-probe", "dimmed").pipe(Style.on(dimmed)).children("dimmed"),
      h.div
        .attr("data-probe", "row")
        .pipe(Style.on(rowLook))
        .children(
          h.span
            .attr("data-probe", "cell")
            .pipe(Style.on(cell))
            .children(`cell ${columns} ${wide}`),
        ),
    ),
});
