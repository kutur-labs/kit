// A button on each kind of surface, for the test that holds a focus ring's gap to the fill
// behind it: the page, a card, a raised panel, and a band of the app's own that names its fill.

import { Button } from "@kutur-kit/effect-ui/button";
import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import { Schema } from "effect";
import { Html } from "effect/ui/html";

import { band, card, night, page, raised } from "./surfaces.css.ts";

export const Surfaces = Html.component({
  name: "Surfaces",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Style.on(h, "main", page).children(
      Button(h).children("On the page"),
      Style.on(h, "div", card)
        .attr("data-surface", "card")
        .children(
          Button(h).children("On a card"),
          Style.on(h, "div", band)
            .attr("data-surface", "band")
            .children(Button(h).children("On a band")),
        ),
      Style.on(h, "div", raised)
        .attr("data-surface", "raised")
        .children(Button(h).children("On a raised panel")),
      Style.on(h, "div", night).attr("data-surface", "night").children("In the dark scheme"),
    ),
});
