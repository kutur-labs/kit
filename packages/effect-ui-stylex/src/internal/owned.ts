import type { Join } from "./join.ts";

// Properties that a part's styles cannot set, because @effect/ui-kit writes them inline (an inline
// style beats any class) or because this package sets them for the component to work. Each family
// lists every property that sets one of the same longhands, shorthands and logical aliases
// included: an inline style beats an app's class for each longhand, and StyleX lets an app's
// longhand beat this package's shorthand. test/owned.test.ts checks that each family is complete,
// and each component's test in test/drift, through test/drift/owns.ts, that @effect/ui-kit's view
// writes inline exactly what a part's family says it writes. `Owns` maps each component's parts to
// these families.
//
// A property @effect/ui-kit writes in some states only is owned in all of them: a class value
// would apply in the others alone. Custom properties are never owned: @effect/ui-kit writes them
// for the app's styles to read with var().

// A family of `Members`, of which @effect/ui-kit writes `Written` inline. `Together` lists the
// members that share no longhand with `Written` but work with it, such as `bottom` with an inline
// `top`, so that an app's value would change what the inline style does. The others overlap
// `Written`. test/owned.test.ts checks which members are which.
type Inline<
  Members extends string,
  Written extends Members,
  Fix extends string,
  Together extends Exclude<Members, Written> = never,
> = Readonly<
  { [K in Written]: `@effect/ui-kit sets ${K} inline on this part. ${Fix}` } & {
    [
      K in Exclude<Members, Written | Together>
    ]: `@effect/ui-kit sets ${Join<Written, " and ">} inline on this part, and ${K} overlaps what it sets. ${Fix}`;
  } & {
    [
      K in Together
    ]: `@effect/ui-kit sets ${Join<Written, " and ">} inline on this part, and ${K} works together with them, so a value of yours would change what they do. ${Fix}`;
  }
>;

/**
 * A family of `Members`, of which this package sets `Set` for the component to work. `Together`
 * is as for `Inline`. Use it for a rule in functional-styles.ts that the app must not replace; a
 * rule applied before the app's styles, which the app may replace, owns nothing: it is for a rule
 * a slot applies `after` them in every state. No part needs it yet, so it is exported to stay
 * compiled.
 */
export type Functional<
  Members extends string,
  Set extends Members,
  Fix extends string,
  Together extends Exclude<Members, Set> = never,
> = Readonly<
  {
    [K in Set]: `@kutur-kit/effect-ui-stylex sets ${K} on this part so the component works. ${Fix}`;
  } & {
    [
      K in Exclude<Members, Set | Together>
    ]: `@kutur-kit/effect-ui-stylex sets ${Join<Set, " and ">} on this part so the component works, and ${K} overlaps what it sets. ${Fix}`;
  } & {
    [
      K in Together
    ]: `@kutur-kit/effect-ui-stylex sets ${Join<Set, " and ">} on this part so the component works, and ${K} works together with them, so a value of yours would change what they do. ${Fix}`;
  }
>;

// Groups of properties that share longhands, for the families below to name. Exported so that
// test/owned.test.ts checks each is complete, whether or not a family uses it yet.

export type Inset =
  | "inset"
  | "insetBlock"
  | "insetBlockStart"
  | "insetBlockEnd"
  | "insetInline"
  | "insetInlineStart"
  | "insetInlineEnd"
  // StyleX's legacy names for insetInlineStart and insetInlineEnd.
  | "start"
  | "end"
  | "top"
  | "right"
  | "bottom"
  | "left";

export type Margin =
  | "margin"
  | "marginBlock"
  | "marginBlockStart"
  | "marginBlockEnd"
  | "marginInline"
  | "marginInlineStart"
  | "marginInlineEnd"
  | "marginTop"
  | "marginRight"
  | "marginBottom"
  | "marginLeft";

export type Padding =
  | "padding"
  | "paddingBlock"
  | "paddingBlockStart"
  | "paddingBlockEnd"
  | "paddingInline"
  | "paddingInlineStart"
  | "paddingInlineEnd"
  | "paddingTop"
  | "paddingRight"
  | "paddingBottom"
  | "paddingLeft";

export type Size =
  | "width"
  | "height"
  | "inlineSize"
  | "blockSize"
  | "maxWidth"
  | "maxHeight"
  | "maxInlineSize"
  | "maxBlockSize";

export type Border =
  | `border${"" | "Block" | "BlockStart" | "BlockEnd" | "Inline" | "InlineStart" | "InlineEnd" | "Top" | "Right" | "Bottom" | "Left"}${"" | "Width" | "Style" | "Color"}`
  // The border shorthand also resets border-image.
  | `borderImage${"" | "Source" | "Slice" | "Width" | "Outset" | "Repeat"}`;

export type Overflow = "overflow" | "overflowX" | "overflowY" | "overflowBlock" | "overflowInline";

export type Gap = "gap" | "rowGap" | "columnGap" | "gridGap" | "gridRowGap" | "gridColumnGap";

export type Background =
  | "background"
  | "backgroundColor"
  | "backgroundImage"
  | "backgroundPosition"
  | "backgroundPositionX"
  | "backgroundPositionY"
  | "backgroundSize"
  | "backgroundRepeat"
  | "backgroundClip"
  | "backgroundOrigin"
  | "backgroundAttachment";

/** For a component with no part that owns a property. */
export type None = Readonly<Record<never, never>>;

/**
 * Dialog's backdrop. @effect/ui-kit keeps a drag across it from selecting the page's text, and
 * lets presses through it while the dialog closes.
 */
export type DialogBackdrop = Inline<
  "userSelect" | "pointerEvents",
  "userSelect" | "pointerEvents",
  "pointerEvents is set only while the dialog is closed or closing, so a class value would apply only while it is open. Style the backdrop's color and opacity."
>;

/** Dialog's viewport, which lets presses through while the dialog closes. */
export type DialogViewport = Inline<
  "pointerEvents",
  "pointerEvents",
  "It is set only while the dialog is closed or closing, so a class value would apply only while it is open. Lay out the popup with the viewport and style the popup."
>;

/**
 * Each component's parts that own a family, under the name its namespace passes to
 * `CheckedLayers`; a part left out owns nothing. Every component has an entry, so `styled` cannot
 * skip the check. test/drift/owns.ts reads each part's family here, so a mapping cannot go missing
 * or stay behind unnoticed, and test/types/parts.ts checks that each part named here is one of
 * the component's `Styles`.
 */
export interface Owns {
  readonly Button: None;
  readonly Dialog: Readonly<{ backdrop: DialogBackdrop; viewport: DialogViewport }>;
  readonly Switch: None;
  readonly Tabs: None;
}
