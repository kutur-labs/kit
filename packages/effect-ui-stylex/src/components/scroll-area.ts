// ScrollArea: the elements of effect/ui/kit's ScrollArea, drawn. Each takes the view's `h` and
// the parts `ScrollArea` hands its view, applies its own part and returns the builder: a viewport
// without the browser's scrollbars, and thin round thumbs along its end and bottom edges that show
// under the pointer and while it scrolls.

import type { Orientation } from "../design/looks.ts";
import type { Not, Placed, Styled } from "../mechanism/style.ts";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as ScrollArea from "effect/ui/kit/ScrollArea";

import * as stylex from "@stylexjs/stylex";

import { focus } from "../design/looks.ts";
import { color, radius, time } from "../design/tokens.stylex.ts";

export { ScrollArea } from "effect/ui/kit/ScrollArea";

/** What `ScrollArea`'s view gets: its parts, and its state as plain values. */
export type ScrollAreaParts = Component.Headless.Parts<typeof ScrollArea.ScrollArea>;

// A scrollbar's thickness: a thumb of 6px in 2px of room on each side, so it stays off the edge
// and a rounded corner of the root.
const room = "0.125rem";

const thumb = "0.375rem";

const s = stylex.create({
  // As a grid or flex item it may be narrower than what it holds, which is what it scrolls: an
  // item is otherwise at least as wide as its content. effect/ui/kit positions it inline.
  root: { minInlineSize: 0 },
  // Fills the root, which the app sizes, and takes its corner, so the focus ring, which the root
  // clips if it clips, is drawn inside along it. Scrolling to its end leaves the page still.
  // effect/ui/kit hides the browser's scrollbars with `scrollbar-width: none`, which WebKit
  // before Safari 18.2 does not know.
  viewport: {
    boxSizing: "border-box",
    blockSize: "100%",
    maxBlockSize: "inherit",
    borderRadius: "inherit",
    overscrollBehavior: "contain",
    "::-webkit-scrollbar": { display: "none" },
  },
  // A block formatting context, so the margins of what it holds stay inside it and count in the
  // height the viewport scrolls. effect/ui/kit makes it as wide as its content at least, inline.
  content: { display: "flow-root" },
  // Hidden until the pointer is over the area or it scrolls, and fading out slowly after: a
  // transition takes the duration of the style it runs to. Hidden, it takes no pointer, so a
  // press on the edge it lies over reaches what is under it: the end of a line, a control.
  // effect/ui/kit keeps the thumb inside its padding and places it inline. A flex container
  // along its orientation, so the thumb, whose length effect/ui/kit sets, is as thick as the
  // room inside the padding.
  scrollbar: {
    boxSizing: "border-box",
    display: "flex",
    paddingBlock: room,
    paddingInline: room,
    opacity: 0,
    pointerEvents: "none",
    transitionDuration: time.slow,
    transitionProperty: "opacity",
    transitionTimingFunction: time.out,
  },
  vertical: { flexDirection: "column", inlineSize: `calc(${thumb} + 2 * ${room})` },
  horizontal: { blockSize: `calc(${thumb} + 2 * ${room})` },
  shown: { opacity: 1, pointerEvents: "auto", transitionDuration: time.instant },
  // A pill in the color of the page's strong lines, darker under the pointer. Forced colors keep
  // it in the text's color.
  thumb: {
    flexShrink: 0,
    borderRadius: radius.full,
    backgroundColor: {
      default: color.borderStrong,
      ":hover": { default: null, "@media (hover: hover)": color.fgMuted },
      "@media (forced-colors: active)": "CanvasText",
    },
    forcedColorAdjust: "none",
    transitionDuration: time.instant,
    transitionProperty: "background-color",
  },
  verticalThumb: { inlineSize: "100%" },
  horizontalThumb: { blockSize: "100%" },
  corner: { backgroundColor: "transparent" },
});

/**
 * The `<div>` that holds the viewport and the scrollbars. Give it a height, or a `maxBlockSize`,
 * and an edge if it wants one, such as `surface.card`: the viewport fills it and follows its
 * corner.
 */
export const ScrollAreaRoot = <Msg>(
  h: Html.H<Msg>,
  scrollArea: Pick<ScrollAreaParts, "root">,
  options: Styled<Not<"position">> = {},
) => scrollArea.root(h.div.attrs(stylex.attrs(s.root, options.style)));

/**
 * The `<div>` that scrolls. The keyboard focuses it while its content overflows, so name it, as
 * `role="region"` with `aria-label`; its ring is drawn inside it, along the root's corner.
 */
export const ScrollAreaViewport = <Msg>(
  h: Html.H<Msg>,
  scrollArea: Pick<ScrollAreaParts, "viewport">,
  options: Styled<Not<"boxShadow" | "overflow" | "overflowX" | "overflowY">> = {},
) =>
  scrollArea.viewport(
    h.div.attrs(stylex.attrs(focus.ring, focus.inside, s.viewport, options.style)),
  );

/** The `<div>` inside the viewport around the content. As wide as its content at least. */
export const ScrollAreaContent = <Msg>(
  h: Html.H<Msg>,
  scrollArea: Pick<ScrollAreaParts, "content">,
  options: Styled<Not<"minWidth" | "minInlineSize">> = {},
) => scrollArea.content(h.div.attrs(stylex.attrs(s.content, options.style)));

/**
 * A scrollbar and its thumb, along the end edge or, `horizontal`, the bottom one. It shows while
 * the pointer is over the area or the content scrolls. `undefined` while nothing overflows that
 * way, unless `keepMounted`.
 */
export const ScrollAreaScrollbar = <Msg>(
  h: Html.H<Msg>,
  scrollArea: Pick<ScrollAreaParts, "scrollbar" | "hovering" | "scrolling">,
  options: Styled<Placed> &
    Readonly<{
      orientation?: Orientation | undefined;
      keepMounted?: boolean | undefined;
      /** Styles of the thumb. */
      thumbStyle?: Styled<Not<"width" | "height" | "inlineSize" | "blockSize">>["style"];
    }> = {},
) => {
  const vertical = (options.orientation ?? "vertical") === "vertical";

  return scrollArea.scrollbar({
    element: h.div.attrs(
      stylex.attrs(
        s.scrollbar,
        vertical ? s.vertical : s.horizontal,
        (scrollArea.hovering || scrollArea.scrolling) && s.shown,
        options.style,
      ),
    ),
    thumb: h.div.attrs(
      stylex.attrs(s.thumb, vertical ? s.verticalThumb : s.horizontalThumb, options.thumbStyle),
    ),
    orientation: options.orientation,
    keepMounted: options.keepMounted,
  });
};

/** Where the two scrollbars meet. effect/ui/kit draws it only while both show. */
export const ScrollAreaCorner = <Msg>(
  h: Html.H<Msg>,
  scrollArea: Pick<ScrollAreaParts, "corner">,
  options: Styled<Placed> = {},
) => scrollArea.corner(h.div.attrs(stylex.attrs(s.corner, options.style)));
