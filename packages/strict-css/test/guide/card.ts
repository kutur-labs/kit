// An ordinary module: it makes no style. It imports looks and gives them to `Style`.
import type * as Part from "@kutur-kit/strict-css/Part";
import type * as Html from "effect/ui/html/Html";

import * as Style from "@kutur-kit/strict-css/Style";

import { bar, card, dense, done, root, title } from "./card.css.ts";

export interface CardOptions {
  readonly selected?: boolean | undefined;
  readonly dense?: boolean | undefined;
  /** How much is done, in percent. */
  readonly done: number;
  /** Looks of the caller's, applied after the card's: any property but `boxShadow`. */
  readonly style?: Part.Override<typeof root> | undefined;
}

/** A card with a title and a bar. It returns the builder, so the caller chains more on it. */
export const Card = <Msg>(h: Html.H<Msg>, heading: string, options: CardOptions) =>
  h.article
    // The card's own looks, then the caller's. A falsy look is left out.
    .pipe(Style.part(root, [card, options.dense === true && dense], options.style))
    .attr("data-selected", options.selected === true ? "" : undefined)
    .children(
      h.h3.pipe(Style.on(title)).children(heading),
      // The one writer of inline style: a number for a dynamic property.
      h.div.pipe(Style.on(bar, Style.set(done, options.done))),
    );
