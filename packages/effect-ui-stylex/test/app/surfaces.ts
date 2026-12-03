// A button on each kind of surface, for the test that holds a focus ring's gap to the fill
// behind it: the page, a card, a raised panel, and a band of the app's own that names its fill.

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import { surface } from "@kutur-kit/effect-ui-stylex/looks";
import { color, layers, space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { Html } from "effect/ui/html";

const s = stylex.create({
  page: { display: "grid", gap: space.x6, paddingBlock: space.x6, paddingInline: space.x6 },
  panel: { display: "grid", gap: space.x4, paddingBlock: space.x4, paddingInline: space.x4 },
  // A surface of the app's own: it names the fill it paints.
  band: {
    [layers.surface]: color.bgHover,
    paddingBlock: space.x3,
    paddingInline: space.x3,
    backgroundColor: color.bgHover,
  },
});

export const Surfaces = Html.component({
  name: "Surfaces",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.main
      .attrs(stylex.attrs(s.page))
      .children(
        Button(h).children("On the page"),
        h.div
          .attrs({ "data-surface": "card", ...stylex.attrs(surface.card, s.panel) })
          .children(
            Button(h).children("On a card"),
            h.div
              .attrs({ "data-surface": "band", ...stylex.attrs(s.band) })
              .children(Button(h).children("On a band")),
          ),
        h.div
          .attrs({ "data-surface": "raised", ...stylex.attrs(surface.raised, s.panel) })
          .children(Button(h).children("On a raised panel")),
      ),
});
