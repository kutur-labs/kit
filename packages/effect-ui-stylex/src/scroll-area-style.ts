import type { CheckedLayers, PartStyle, StatelessPart } from "./internal/part.ts";
import type { PartReads, Supported, WithOptions } from "./internal/supported.ts";
import type { ScrollArea, ScrollAreaOrientation } from "@effect/ui-kit/ScrollArea";
import type * as Component from "@effect/ui/Component";

import { scrollArea as rules } from "./internal/functional-styles.ts";
import { has, oneOf } from "./internal/state.ts";
import { slot, staticSlot, withClass, type Attributes } from "./internal/styled.ts";

// The values @effect/ui-kit gives `data-orientation`, its default first. `ThumbState` takes its
// type from them, so it promises no value the reader below cannot return, and `Reads` holds them
// against the installed @effect/ui-kit's.
const orientations = ["vertical", "horizontal"] as const;

/**
 * Where the viewport's content overflows it, as @effect/ui-kit measures it in the browser. All
 * six are false until then, as on the server.
 */
export interface OverflowState {
  /** True with `data-has-overflow-x`: the content is wider than the viewport. */
  readonly hasOverflowX: boolean;
  /** True with `data-has-overflow-y`: the content is taller than the viewport. */
  readonly hasOverflowY: boolean;
  /**
   * True with `data-overflow-x-start`: content is scrolled out of view past the inline start
   * edge, by more than the `overflowEdgeThreshold` prop.
   */
  readonly overflowXStart: boolean;
  /** True with `data-overflow-x-end`: content is out of view past the inline end edge. */
  readonly overflowXEnd: boolean;
  /** True with `data-overflow-y-start`: content is scrolled out of view past the top edge. */
  readonly overflowYStart: boolean;
  /** True with `data-overflow-y-end`: content is out of view past the bottom edge. */
  readonly overflowYEnd: boolean;
}

/** The root's, the viewport's and the content's state, read from the data attributes on each. */
export interface State extends OverflowState {
  /** True with `data-scrolling`: the viewport scrolls on either axis, or did in the last 500ms. */
  readonly scrolling: boolean;
}

/** A thumb's state, read from the data attributes @effect/ui-kit writes on it. */
export interface ThumbState {
  /** `data-orientation`: the `orientation` its scrollbar is drawn with, `"vertical"` unless set. */
  readonly orientation: (typeof orientations)[number];
  /**
   * True with `data-scrolling`: the viewport scrolls along this scrollbar's axis, or did in the
   * last 500ms. Scrolling along the other axis leaves it false.
   */
  readonly scrolling: boolean;
}

/** A scrollbar's state, read from the data attributes @effect/ui-kit writes on it. */
export interface ScrollbarState extends ThumbState, OverflowState {
  /** True with `data-hovering`: the pointer is over the root. A touch does not set it. */
  readonly hovering: boolean;
}

/** Styles for each part of a ScrollArea. */
export interface Styles {
  /**
   * The `<div>` around the viewport, the scrollbars and the corner. @effect/ui-kit writes
   * `--scroll-area-corner-width` and `--scroll-area-corner-height` on it in the browser, in
   * pixels: the size of the corner, and `0px` unless both axes overflow.
   */
  readonly root?: PartStyle<State>;
  /**
   * The `<div>` that scrolls. Give it a size, such as `height: 100%` of a sized root. This
   * package hides its scrollbars in WebKit browsers that do not know `scrollbar-width`.
   * @effect/ui-kit writes `--scroll-area-overflow-x-start`, `-x-end`, `-y-start` and `-y-end` on
   * it in the browser, in pixels: how far the content reaches past each edge, for an edge fade
   * with `var()`. They do not inherit except in WebKit; a child reads one with `inherit`.
   */
  readonly viewport?: PartStyle<State>;
  /** The `<div>` inside the viewport, around what scrolls. */
  readonly content?: PartStyle<State>;
  /**
   * Each scrollbar's track: a `<div>` drawn while its axis overflows, or always with
   * `keepMounted`. @effect/ui-kit places it along the root's edge; set its `width` when
   * `state.orientation` is `"vertical"` and its `height` otherwise. It writes
   * `--scroll-area-thumb-height` on a vertical one and `--scroll-area-thumb-width` on a
   * horizontal one in the browser, and reads the track's padding and the thumb's margin to keep
   * the thumb inside.
   */
  readonly scrollbar?: PartStyle<ScrollbarState>;
  /**
   * The `<div>` inside a scrollbar that shows where the viewport is and takes drags: the `thumb`
   * builder of the `scrollbar` part. @effect/ui-kit writes its length along the scrollbar inline,
   * `height` on a vertical one and `width` on a horizontal one, so your value for that one does
   * not apply: set `width` when `state.orientation` is `"vertical"` and `height` otherwise.
   */
  readonly thumb?: PartStyle<ThumbState>;
  /** The `<div>` where the two scrollbars meet, drawn while both axes overflow. */
  readonly corner?: StatelessPart;
}

// Everything this module reads from @effect/ui-kit's ScrollArea, which `Supported` checks the
// installed one still has: the parts it wraps and how each is applied, the scrollbar's second
// builder, which is `thumb` in `Styles` and no part of its own, and the values of the orientation
// its states hold.
type Reads = Readonly<{
  Parts: PartReads<
    Omit<Styles, "thumb">,
    Readonly<{ scrollbar: WithOptions<"orientation" | "keepMounted", "thumb"> }>
  >;
  Values: Readonly<Pick<ThumbState, "orientation">>;
}>;

type Has = Readonly<{
  Parts: Component.Headless.Parts<typeof ScrollArea>;
  Values: Readonly<{ orientation: ScrollAreaOrientation }>;
}>;

const overflowState = (attributes: Attributes): OverflowState => ({
  hasOverflowX: has(attributes, "data-has-overflow-x"),
  hasOverflowY: has(attributes, "data-has-overflow-y"),
  overflowXStart: has(attributes, "data-overflow-x-start"),
  overflowXEnd: has(attributes, "data-overflow-x-end"),
  overflowYStart: has(attributes, "data-overflow-y-start"),
  overflowYEnd: has(attributes, "data-overflow-y-end"),
});

const stateOf = (attributes: Attributes): State => ({
  ...overflowState(attributes),
  scrolling: has(attributes, "data-scrolling"),
});

const thumbState = (attributes: Attributes): ThumbState => ({
  orientation: oneOf(attributes, "data-orientation", orientations),
  scrolling: has(attributes, "data-scrolling"),
});

const scrollbarState = (attributes: Attributes): ScrollbarState => ({
  ...overflowState(attributes),
  ...thumbState(attributes),
  hovering: has(attributes, "data-hovering"),
});

/**
 * Styles objects applied in order after the ones in `Before`, each checked against `Styles`, the
 * properties its parts cannot set and every styles object before it.
 */
export type Layers<
  List extends ReadonlyArray<Styles>,
  Before extends ReadonlyArray<Styles> = [],
> = CheckedLayers<List, Styles, "ScrollArea", Before>;

/**
 * `ScrollArea` whose parts add the styles for their state as one class on the builder they get,
 * the `thumb` builder of a scrollbar included. Call it once at module scope and use the result as
 * you would `ScrollArea` in a view. Keep `ScrollArea` itself for what names the component, such
 * as `Story.parts`. Pass several styles objects to layer them: later ones win property by
 * property.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  scrollArea: Supported<"ScrollArea", Has, Reads, typeof ScrollArea>,
  ...layers: Layers<List>
) => {
  const root = slot(layers, stateOf, (styles: Styles) => styles.root);

  const viewport = slot(layers, stateOf, (styles: Styles) => styles.viewport, {
    before: rules.viewport,
  });

  const content = slot(layers, stateOf, (styles: Styles) => styles.content);
  const scrollbar = slot(layers, scrollbarState, (styles: Styles) => styles.scrollbar);
  const thumb = slot(layers, thumbState, (styles: Styles) => styles.thumb);
  const corner = staticSlot(layers, (styles: Styles) => styles.corner);

  return <Msg, RV = never, RF = never>(
    h: Parameters<typeof ScrollArea<Msg, RV, RF>>[0],
    options: Parameters<typeof ScrollArea<Msg, RV, RF>>[1],
  ): ReturnType<typeof ScrollArea<Msg, RV, RF>> =>
    scrollArea(h, {
      ...options,
      view: (parts) =>
        options.view({
          ...parts,
          root: (element) => parts.root(withClass(element, root)),
          viewport: (element) => parts.viewport(withClass(element, viewport)),
          content: (element) => parts.content(withClass(element, content)),
          scrollbar: (part) =>
            parts.scrollbar({
              ...part,
              element: withClass(part.element, scrollbar),
              thumb: withClass(part.thumb, thumb),
            }),
          corner: (element) => parts.corner(withClass(element, corner)),
        }),
    });
};
