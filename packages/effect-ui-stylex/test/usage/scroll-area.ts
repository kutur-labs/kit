// ScrollArea: a viewport with a thin scrollbar that shows under the pointer. The root takes its
// size and its edge from the app, here a card's.

import type { Html } from "effect/ui/html";
import type * as View from "effect/ui/View";

import { surface } from "@kutur-kit/effect-ui-stylex/looks";
import {
  ScrollArea,
  ScrollAreaContent,
  ScrollAreaRoot,
  ScrollAreaScrollbar,
  ScrollAreaViewport,
} from "@kutur-kit/effect-ui-stylex/scroll-area";
import * as stylex from "@stylexjs/stylex";

const s = stylex.create({ panel: { blockSize: "14rem" } });

export const Notes = <Msg, R>(h: Html.H<Msg>, notes: View.Content<Msg, R>) =>
  ScrollArea(h, {
    view: (scrollArea) =>
      ScrollAreaRoot(h, scrollArea, { style: [surface.card, s.panel] }).children(
        // The keyboard focuses the viewport to scroll it, so it has a name.
        ScrollAreaViewport(h, scrollArea)
          .attrs({ role: "region", "aria-label": "Release notes" })
          .children(ScrollAreaContent(h, scrollArea).children(notes)),
        ScrollAreaScrollbar(h, scrollArea),
      ),
  });
