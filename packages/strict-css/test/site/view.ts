import type * as Look from "@kutur-kit/strict-css/Look";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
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
      ...cards.map((look) => Style.on(h, "div", look).attr("data-probe", "card").children("card")),
      Style.on(h, "div", switcher, {
        props: { size: undefined, quiet: undefined },
        part: (element) => element.attr("data-on", ""),
      })
        .attr("data-probe", "switcher")
        .children("switcher"),
      Style.on(h, "div", switcher, { props: { size: "lg", quiet: true }, override: brand })
        .attr("data-probe", "large")
        .children("large"),
      Style.on(h, "div", card)
        .attr("data-probe", "track")
        .children(Style.on(h, "div", meter, { props: { value: 40 } }).attr("data-probe", "bar")),
      Style.on(h, "div", quoted).attr("data-probe", "quoted"),
      Style.on(h, "div", dimmed).attr("data-probe", "dimmed").children("dimmed"),
      Style.on(h, "div", rowLook)
        .attr("data-probe", "row")
        .children(
          Style.on(h, "span", cell).attr("data-probe", "cell").children(`cell ${columns} ${wide}`),
        ),
    ),
});
