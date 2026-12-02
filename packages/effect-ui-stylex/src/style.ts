// The library's only types of its own: what a drawn element's `style` option takes. There is no
// runtime here. An element is drawn with Effect UI's builder and one `stylex.attrs` call.
import type * as stylex from "@stylexjs/stylex";

/** Properties a `style` cannot set, as the argument of `stylex.StyleXStylesWithout`. */
export type Not<Property extends string> = Readonly<Record<Property, null>>;

/**
 * StyleX's lowest rank, `shorthandsOfShorthands` in its compiler: every other property is applied
 * over these whatever the order of the styles, so one passed as an override could lose to the
 * look's `paddingInline` or `borderColor` without a word. A caller writes the next level down
 * (`paddingInline`, `paddingBlock`, `insetBlock`), which the looks use too, so the last one wins.
 * StyleX 0.19 compiles five of them (`border`, `borderBlock`, `borderInline`, `background`,
 * `animation`) to no rule at all. test/stylex-pin.test.ts holds the list to the installed
 * compiler's.
 */
export type Lowest = Not<
  | "padding"
  | "margin"
  | "inset"
  | "border"
  | "borderBlock"
  | "borderInline"
  | "font"
  | "background"
  | "animation"
  | "grid"
  | "gridTemplate"
  | "gridArea"
  | "scrollMargin"
  | "scrollPadding"
>;

// A `stylex.createTheme` result, which StyleX's style-prop types leave out: on an element it sets
// one group of knobs for that element and what it holds.
type Theme = Readonly<{ theme: stylex.StyleXClassNameFor<unknown, unknown> }>;

/**
 * Styles of the caller's for one drawn element: `stylex.create` entries, dynamic styles, markers,
 * themes, falsy conditions, and lists of them. The element applies them after its own in the
 * same `stylex.attrs` call, so they win property by property. `Without` names the properties
 * this element cannot take.
 */
export type Style<Without extends object = Not<never>> = stylex.StyleXArray<
  stylex.StyleXStylesWithout<Lowest & Without> | Theme
>;

/** The option every drawn element takes. */
export type Styled<Without extends object = Not<never>> = Readonly<{
  style?: Style<Without> | undefined;
}>;

/**
 * An element @effect/ui-kit hides with a rule of the user agent's that any author `display`
 * beats: a popover while it is closed.
 */
export type Hideable = Not<"display">;

/**
 * An element @effect/ui-kit places: it writes `position`, `inset` and `margin` inline, and its
 * mount writes `left` and `top`. A class cannot change an inline declaration.
 */
export type Placed = Hideable &
  Not<
    | "position"
    | "insetBlock"
    | "insetBlockStart"
    | "insetBlockEnd"
    | "insetInline"
    | "insetInlineStart"
    | "insetInlineEnd"
    | "top"
    | "right"
    | "bottom"
    | "left"
    | "marginBlock"
    | "marginBlockStart"
    | "marginBlockEnd"
    | "marginInline"
    | "marginInlineStart"
    | "marginInlineEnd"
    | "marginTop"
    | "marginRight"
    | "marginBottom"
    | "marginLeft"
  >;
