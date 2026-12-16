// ScrollArea: a viewport with a thin scrollbar that shows under the pointer. The root takes its
// size and its edge from the app: an override made for the root's contract.

import type { root } from "@kutur-kit/effect-ui/scroll-area.css";
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type { Html } from "effect/ui/html";
import type * as View from "effect/ui/View";

import {
  ScrollArea,
  ScrollAreaContent,
  ScrollAreaRoot,
  ScrollAreaScrollbar,
  ScrollAreaViewport,
} from "@kutur-kit/effect-ui/scroll-area";

export const Notes = <Msg, R>(
  h: Html.H<Msg>,
  notes: View.Content<Msg, R>,
  // As `Part.override(Recipe.part(root), Look.merge(surface.card, Look.make({ blockSize: "14rem" })))`.
  panel: Recipe.Override<typeof root>,
) =>
  ScrollArea(h, {
    view: (scrollArea) =>
      ScrollAreaRoot(h, scrollArea, { style: panel }).children(
        // The keyboard focuses the viewport to scroll it, so it has a name.
        ScrollAreaViewport(h, scrollArea)
          .attrs({ role: "region", "aria-label": "Release notes" })
          .children(ScrollAreaContent(h, scrollArea).children(notes)),
        ScrollAreaScrollbar(h, scrollArea),
      ),
  });
