import type { parts } from "./scroll-area.css.ts";
// ScrollArea: the elements of effect/ui/kit's ScrollArea, drawn. Each takes the view's `h` and
// the parts `ScrollArea` hands its view, applies its own part and returns the element: a viewport
// without the browser's scrollbars, and thin round thumbs along its end and bottom edges that show
// under the pointer and while it scrolls.
import type * as Part from "@kutur-kit/strict-css/Part";
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiScrollArea from "effect/ui/kit/ScrollArea";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { content, corner, root, scrollbar, thumb, viewport } from "./scroll-area.css.ts";

export { ScrollArea } from "effect/ui/kit/ScrollArea";

/** What `ScrollArea`'s view gets: its parts, and its state as plain values. */
export type ScrollAreaParts = Component.Headless.Parts<typeof UiScrollArea.ScrollArea>;

/**
 * The `<div>` that holds the viewport and the scrollbars. Give it a height, or a `maxBlockSize`,
 * and an edge if it wants one, such as `surface.card`: the viewport fills it and follows its
 * corner.
 */
export const ScrollAreaRoot = <Msg>(
  h: Html.H<Msg>,
  scrollArea: Pick<ScrollAreaParts, "root">,
  options: Recipe.Options<typeof root> = {},
) => Style.on(h, "div", root, { override: options.style, part: scrollArea.root });

/**
 * The `<div>` that scrolls. The keyboard focuses it while its content overflows, so name it, as
 * `role="region"` with `aria-label`; its ring is drawn inside it, along the root's corner.
 */
export const ScrollAreaViewport = <Msg>(
  h: Html.H<Msg>,
  scrollArea: Pick<ScrollAreaParts, "viewport">,
  options: Recipe.Options<typeof viewport> = {},
) => Style.on(h, "div", viewport, { override: options.style, part: scrollArea.viewport });

/** The `<div>` inside the viewport around the content. As wide as its content at least. */
export const ScrollAreaContent = <Msg>(
  h: Html.H<Msg>,
  scrollArea: Pick<ScrollAreaParts, "content">,
  options: Recipe.Options<typeof content> = {},
) => Style.on(h, "div", content, { override: options.style, part: scrollArea.content });

/**
 * A scrollbar and its thumb, along the end edge or, `horizontal`, the bottom one. It shows while
 * the pointer is over the area or the content scrolls. `undefined` while nothing overflows that
 * way, unless `keepMounted`.
 *
 * effect/ui/kit's scrollbar part takes the two elements at once and places the thumb in the
 * scrollbar, so the thumb is drawn to be lent to it. What is chained on the result is the
 * scrollbar's.
 */
export const ScrollAreaScrollbar = <Msg>(
  h: Html.H<Msg>,
  scrollArea: Pick<
    ScrollAreaParts,
    "scrollbar" | "hovering" | "scrolling" | "hasOverflowX" | "hasOverflowY"
  >,
  options: Recipe.Options<typeof scrollbar, "shown"> & {
    readonly keepMounted?: boolean | undefined;
    /** An override of the thumb. Its length along the scrollbar is effect/ui/kit's. */
    readonly thumbStyle?: Part.OverrideOf<typeof parts.thumb>;
  } = {},
) => {
  const { orientation = "vertical" } = options;

  // effect/ui/kit's own rule, asked here: a thumb is drawn only into a scrollbar that is.
  const overflows = orientation === "vertical" ? scrollArea.hasOverflowY : scrollArea.hasOverflowX;

  return options.keepMounted === true || overflows
    ? Style.on(h, "div", scrollbar, {
        props: { orientation, shown: scrollArea.hovering || scrollArea.scrolling },
        override: options.style,
        part: (element) =>
          scrollArea.scrollbar({
            element,
            thumb: Style.on(h, "div", thumb, {
              props: { orientation },
              override: options.thumbStyle,
              lend: element,
            }),
            orientation,
            // Kept, the part draws the scrollbar in every state: whether one is drawn was
            // decided above.
            keepMounted: true,
          }),
      })
    : undefined;
};

/** Where the two scrollbars meet. effect/ui/kit draws it only while both show. */
export const ScrollAreaCorner = <Msg>(
  h: Html.H<Msg>,
  scrollArea: Pick<ScrollAreaParts, "corner">,
  options: Recipe.Options<typeof corner> = {},
) => Style.on(h, "div", corner, { override: options.style, part: scrollArea.corner });
