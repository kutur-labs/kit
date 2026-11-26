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
// members that share no longhand with `Written` and are in the family through a shorthand they
// share with it, such as `bottom` with an inline `top`, which `inset` sets both of. Some of them
// change what the inline style does, as that `bottom` does, and some would be harmless, such as
// an inline padding beside an inline block padding: a family owns a shorthand's whole group or
// none of it. The others overlap `Written`. test/owned.test.ts checks which members are which.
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
    ]: `@effect/ui-kit sets ${Join<Written, " and ">} inline on this part, and ${K} shares a shorthand with what it sets, so this part cannot set it either. ${Fix}`;
  }
>;

// A family of `Members`, of which a mount of @effect/ui-kit writes `Written` inline in the browser,
// after the view rendered. `Together` is as for `Inline`. A Scene runs no mount, so test/drift does
// not see these writes: a test in test/browser reads them off the element.
type Mounted<
  Members extends string,
  Written extends Members,
  Fix extends string,
  Together extends Exclude<Members, Written> = never,
> = Readonly<
  {
    [K in Written]: `@effect/ui-kit's mount sets ${K} inline on this part in the browser. ${Fix}`;
  } & {
    [
      K in Exclude<Members, Written | Together>
    ]: `@effect/ui-kit's mount sets ${Join<Written, " and ">} inline on this part in the browser, and ${K} overlaps what it sets. ${Fix}`;
  } & {
    [
      K in Together
    ]: `@effect/ui-kit's mount sets ${Join<Written, " and ">} inline on this part in the browser, and ${K} shares a shorthand with what it sets, so this part cannot set it either. ${Fix}`;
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
    ]: `@kutur-kit/effect-ui-stylex sets ${Join<Set, " and ">} on this part so the component works, and ${K} shares a shorthand with what it sets, so this part cannot set it either. ${Fix}`;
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

// Families several components share.

/**
 * A positioner that `Positioning` places: Popover's, PreviewCard's, Tooltip's, Menu's, Combobox's,
 * Autocomplete's and DatePicker's. The view writes `positionerStyle`, and the `TrackPosition`
 * mount then `left` and `top`, which `inset` covers here. A component whose view writes more on
 * its positioner, such as Tooltip's `pointer-events`, intersects this family with one for that.
 * Select's positioner has a family of its own: laid over the trigger, it keeps two margins.
 */
export type Positioner = Inline<
  "position" | Inset | Margin,
  "position" | "inset" | "margin",
  "It places this part next to the anchor and writes left and top once it has measured both. Set the side, align, sideOffset, alignOffset and positionMethod props, and style the popup."
>;

/**
 * The gap between the anchor and the popup, which `TrackPosition` writes as padding on the
 * positioner's side that faces the anchor, so the pointer can cross it without leaving the popup.
 * Only for a component that passes `offsetAsPadding` to `Positioning.trackArgs`: Popover,
 * PreviewCard and Tooltip.
 */
export type PositionerOffset = Mounted<
  Padding,
  "paddingTop" | "paddingRight" | "paddingBottom" | "paddingLeft",
  "It writes the gap the sideOffset prop asks for on the one side that faces the anchor. Set sideOffset, and put padding on the popup."
>;

/**
 * An arrow that `Positioning.arrowStyle` positions: every anchored popup's. Of what it writes,
 * `Leaves` holds `left` and `top`.
 */
export type Arrow = Inline<
  "position",
  "position",
  "It also sets left on the top and bottom sides and top on the others, to point at the anchor. Set the inset across the popup's edge by the side in state, such as bottom on the bottom side."
>;

// A backdrop that @effect/ui-kit draws as a layer of its own with `backdropStyle`, in
// internal/blocker.ts: Menu's, Select's, Combobox's and Autocomplete's. It covers the page, or the popup's
// containing block with `topLayer: false`, and keeps a drag across it from selecting text. `Fix`
// says when it lets presses through, which each component decides.
type LayerBackdrop<Fix extends string> = Inline<
  "position" | Inset | Size | Margin | "userSelect" | "pointerEvents",
  | "position"
  | "inset"
  | "width"
  | "height"
  | "maxWidth"
  | "maxHeight"
  | "margin"
  | "userSelect"
  | "pointerEvents",
  Fix
>;

// Families of one component, by component.

/** Combobox's and Autocomplete's backdrop, which lets presses through while the popup is closed. */
export type ComboboxBackdrop =
  LayerBackdrop<"The backdrop covers the page, or the popup's containing block with topLayer: false, and lets presses through while the popup is closed. Style its color and opacity.">;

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
 * A swipe area of Drawer: @effect/ui-kit leaves the page its scroll along the area's edge, and
 * lets presses through while the area takes no swipe.
 */
export type DrawerSwipeArea = Inline<
  "touchAction" | "pointerEvents",
  "touchAction" | "pointerEvents",
  "pointerEvents is set only while the area is disabled or the drawer is open, so a class value would apply only in the other states. Place the area along an edge of the screen and give it a size."
>;

/** Menu's backdrop, which lets presses through unless a press outside closes the menu. */
export type MenuBackdrop =
  LayerBackdrop<"The backdrop covers the page, or the menu's containing block with topLayer: false, and lets presses through while the menu is closed or open by hover. Style its color and opacity.">;

/**
 * Menu's positioner, which takes no pointer events until the menu has shown for a frame: painted
 * before the browser has placed it, it would take the hover from the trigger it covers.
 */
export type MenuPositioner = Inline<
  "pointerEvents",
  "pointerEvents",
  "It is set while the menu is closed and for its first frame open, and @effect/ui-kit's mount sets it on a submenu the pointer is crossing to, so a class value would apply only in between. Style the popup."
>;

/**
 * Meter's indicator, which @effect/ui-kit sizes to the value's share of the range in every state.
 * Progress's indicator gets the same declarations only while its value is known, so `Leaves` has
 * them.
 */
export type MeterIndicator = Inline<
  Inset | "width" | "height" | "inlineSize" | "blockSize",
  "insetInlineStart" | "height" | "width",
  "It draws the value's share of the range as this part's width, with the track's height. Style its color and set the height on track; for another shape, draw an element of your own from the percentage the parts object has.",
  "top" | "bottom" | "insetBlock" | "insetBlockStart" | "insetBlockEnd"
>;

/** NumberField's scrub area, which is dragged across to change the value. */
export type NumberFieldScrubArea = Inline<
  "touchAction" | "userSelect",
  "touchAction" | "userSelect",
  "It keeps a drag across the scrub area from scrolling the page and from selecting its text. Style the area's look and its cursor."
>;

/**
 * NumberField's scrub cursor, a popover that stands in for the pointer a drag has locked. The
 * view pins it to the viewport's corner, where no press reaches it, and the `TrackScrub` mount
 * moves it from there with `transform` for as long as it shows.
 */
export type NumberFieldScrubAreaCursor = Inline<
  "position" | Inset | Margin | "pointerEvents",
  "position" | "inset" | "margin" | "pointerEvents",
  "It pins the cursor to the viewport's corner, from where its mount moves it with the pointer. Style its size and what it shows."
> &
  Mounted<
    "transform",
    "transform",
    "It moves the cursor with the pointer for as long as the cursor shows, centred on it. Style its size and what it shows."
  >;

/** NumberField's stepper buttons, on which a press that is held repeats the step. */
export type NumberFieldStepper = Inline<
  "userSelect",
  "userSelect",
  "It keeps a held press from selecting the page's text. Style the button's look."
>;

/**
 * Popover's backdrop, which is a Dialog's: no drag across it selects the page's text, and it lets
 * presses through while the popover closes or is open by hover.
 */
export type PopoverBackdrop = Inline<
  "userSelect" | "pointerEvents",
  "userSelect" | "pointerEvents",
  "pointerEvents is set only while the popover is closed, closing or open by hover, so a class value would apply only in the other states. Style the backdrop's color and opacity."
>;

/** PreviewCard's backdrop, which takes no presses: a press on it is a press outside the card. */
export type PreviewCardBackdrop = Inline<
  "pointerEvents",
  "pointerEvents",
  "A preview card's backdrop never takes a press. Style the backdrop's color and opacity."
>;

/** ScrollArea's content, which stays as wide as what it holds so the viewport scrolls sideways. */
export type ScrollAreaContent = Inline<
  "minWidth" | "minInlineSize",
  "minWidth",
  "It keeps this part as wide as what it holds, so the viewport scrolls sideways. Style its padding and lay out its children."
>;

/** ScrollArea's corner, placed where the two scrollbars meet and sized to them. */
export type ScrollAreaCorner = Inline<
  "position" | Inset | "width" | "height" | "inlineSize" | "blockSize",
  "position" | "bottom" | "insetInlineEnd" | "width" | "height",
  "It places this part where the two scrollbars meet and sizes it to them. Style its background.",
  "top" | "insetBlockStart"
>;

/** ScrollArea's root, which the scrollbars and the corner are placed against. */
export type ScrollAreaRoot = Inline<
  "position",
  "position",
  "It makes this part what the scrollbars and the corner are placed against. Size the root and style its border and background."
>;

/**
 * ScrollArea's scrollbar, which @effect/ui-kit pins along the root's edge: `top`, `bottom` and
 * `inset-inline-end` for a vertical one, `inset-inline-start`, `inset-inline-end` and `bottom`
 * for a horizontal one.
 */
export type ScrollAreaScrollbar = Inline<
  "position" | Inset | "touchAction" | "userSelect",
  | "position"
  | "top"
  | "bottom"
  | "insetInlineStart"
  | "insetInlineEnd"
  | "touchAction"
  | "userSelect",
  "It pins this part along the root's edge, at the end for a vertical scrollbar and at the bottom for a horizontal one, and takes the drags on it. Set its width or height by the orientation in state, its padding and its look."
>;

/**
 * ScrollArea's thumb, hidden until the viewport is measured. Of what the view writes on it,
 * `Leaves` holds `width` and `height`.
 */
export type ScrollAreaThumb = Inline<
  "visibility",
  "visibility",
  "It hides this part until it has measured the viewport. Fade the scrollbar with opacity."
>;

/** The thumb's place along its scrollbar, which the mount writes as the viewport scrolls. */
export type ScrollAreaThumbOffset = Mounted<
  "transform",
  "transform",
  "It moves this part along the scrollbar as the viewport scrolls. For an effect of your own, use translate, scale or rotate."
>;

/** ScrollArea's viewport, the element that scrolls, with the browser's own scrollbars hidden. */
export type ScrollAreaViewport = Inline<
  Overflow | "scrollbarWidth",
  "overflow" | "scrollbarWidth",
  "It makes this part scroll on both axes and hides the browser's scrollbars; an axis whose content fits does not scroll. Give the viewport a size and draw the scrollbars with the scrollbar part."
>;

/** Select's backdrop, which lets presses through while the select is closed or closing. */
export type SelectBackdrop =
  LayerBackdrop<"It covers the page with them, and pointerEvents is set only while the select is closed or closing, so a class value would apply only while it is open. Style the backdrop's color and opacity.">;

/**
 * Select's positioner, which @effect/ui-kit places next to the trigger or, by default, lays over
 * it. The view writes `position` and `inset`, and a mount then `left`, `top` and `bottom`, which
 * `inset` covers here. Of what the view writes, `Leaves` holds the margins.
 */
export type SelectPositioner = Inline<
  "position" | Inset,
  "position" | "inset",
  "It places this part against the trigger and writes left, top and bottom once it has measured both. Set the side, align, sideOffset, alignOffset and alignItemWithTrigger props, and style the popup."
>;

/**
 * The size Select's mount gives the positioner while the popup is laid over the trigger: the
 * list's height, up to the room in the viewport.
 */
export type SelectPositionerSize = Mounted<
  "height" | "blockSize" | "maxHeight" | "maxBlockSize",
  "height" | "maxHeight",
  "It sizes this part to the list and the room in the viewport while the popup is laid over the trigger. Set minHeight here for the least room the popup accepts, and maxHeight on the popup."
>;

/** A scroll arrow of Select, which @effect/ui-kit takes out of the flow to lie over the list. */
export type SelectScrollArrow = Inline<
  "position",
  "position",
  "A scroll arrow lies over an edge of the list. Set its insets, and make the popup its containing block."
>;

/** Tooltip's positioner, which takes no pointer events with `disableHoverablePopup`. */
export type TooltipPositioner = Inline<
  "pointerEvents",
  "pointerEvents",
  "It is set only with the disableHoverablePopup prop, so a class value would apply only without it. Set the prop, and style the popup."
>;

/**
 * VirtualList's item. An item kept rendered apart from the others, such as the focused one, gets
 * a top margin for the items between. `Leaves` holds what an item gets with `measure: false` and
 * with `layout: "absolute"`.
 */
export type VirtualListItem = Inline<
  Margin,
  "marginBlockStart",
  "It is set only on an item rendered apart from the others, in place of the items between, so a class value would apply to every other item. Space the items with gap on the list.",
  | "marginBlockEnd"
  | "marginBottom"
  | "marginInline"
  | "marginInlineStart"
  | "marginInlineEnd"
  | "marginLeft"
  | "marginRight"
>;

/**
 * VirtualList's list. Its block padding stands in for the items that are not rendered; a
 * `<tbody>` list gets spacer rows in its place.
 */
export type VirtualListList = Inline<
  Padding,
  "paddingBlockStart" | "paddingBlockEnd",
  "Its block padding stands in for the items that are not rendered. Pad the viewport or the items.",
  "paddingInline" | "paddingInlineStart" | "paddingInlineEnd" | "paddingLeft" | "paddingRight"
> &
  Inline<
    "overflowAnchor",
    "overflowAnchor",
    "It keeps what the viewport shows in place itself as the items around it change size, which the browser's own scroll anchoring would do a second time. Set where the list holds its place with the followEnd and contentAlignment props."
  >;

/**
 * Each component's parts that own a family, under the name its namespace passes to
 * `CheckedLayers`; a part left out owns nothing. Every component has an entry, so `styled` cannot
 * skip the check. test/drift/owns.ts reads each part's family here, so a mapping cannot go missing
 * or stay behind unnoticed, and test/types/parts.ts checks that each part named here is one of
 * the component's `Styles`.
 */
export interface Owns {
  readonly Accordion: None;
  readonly AlertDialog: Readonly<{ backdrop: DialogBackdrop; viewport: DialogViewport }>;
  readonly Autocomplete: Readonly<{
    backdrop: ComboboxBackdrop;
    positioner: Positioner;
    arrow: Arrow;
  }>;
  readonly Avatar: None;
  readonly Button: None;
  readonly Calendar: None;
  readonly Checkbox: None;
  readonly CheckboxGroup: None;
  readonly Collapsible: None;
  readonly Combobox: Readonly<{
    backdrop: ComboboxBackdrop;
    positioner: Positioner;
    arrow: Arrow;
  }>;
  readonly DateField: None;
  readonly DatePicker: Readonly<{ positioner: Positioner }>;
  readonly Dialog: Readonly<{ backdrop: DialogBackdrop; viewport: DialogViewport }>;
  readonly Drawer: Readonly<{
    backdrop: DialogBackdrop;
    viewport: DialogViewport;
    swipeArea: DrawerSwipeArea;
  }>;
  readonly Field: None;
  readonly Fieldset: None;
  readonly FileDrop: None;
  readonly Form: None;
  readonly Input: None;
  readonly Menu: Readonly<{
    backdrop: MenuBackdrop;
    positioner: Positioner & MenuPositioner;
    arrow: Arrow;
  }>;
  readonly Menubar: None;
  readonly Meter: Readonly<{ indicator: MeterIndicator }>;
  readonly NavigationMenu: None;
  readonly NumberField: Readonly<{
    decrement: NumberFieldStepper;
    increment: NumberFieldStepper;
    scrubArea: NumberFieldScrubArea;
    scrubAreaCursor: NumberFieldScrubAreaCursor;
  }>;
  readonly OTPField: None;
  readonly Popover: Readonly<{
    backdrop: PopoverBackdrop;
    positioner: Positioner & PositionerOffset;
    arrow: Arrow;
  }>;
  readonly PreviewCard: Readonly<{
    backdrop: PreviewCardBackdrop;
    positioner: Positioner & PositionerOffset;
    arrow: Arrow;
  }>;
  readonly Progress: None;
  readonly RadioGroup: None;
  readonly RangeCalendar: None;
  readonly ScrollArea: Readonly<{
    root: ScrollAreaRoot;
    viewport: ScrollAreaViewport;
    content: ScrollAreaContent;
    scrollbar: ScrollAreaScrollbar;
    thumb: ScrollAreaThumb & ScrollAreaThumbOffset;
    corner: ScrollAreaCorner;
  }>;
  readonly Select: Readonly<{
    backdrop: SelectBackdrop;
    positioner: SelectPositioner & SelectPositionerSize;
    arrow: Arrow;
    scrollUpArrow: SelectScrollArrow;
    scrollDownArrow: SelectScrollArrow;
  }>;
  readonly Separator: None;
  readonly Slider: None;
  readonly Switch: None;
  readonly Tabs: None;
  readonly Toast: None;
  readonly Toggle: None;
  readonly ToggleGroup: None;
  readonly Toolbar: None;
  readonly Tooltip: Readonly<{
    positioner: Positioner & PositionerOffset & TooltipPositioner;
    arrow: Arrow;
  }>;
  readonly VirtualList: Readonly<{ list: VirtualListList; item: VirtualListItem }>;
}

// What `Positioning.arrowStyle` writes inline on an arrow besides its `position`: `left` on the
// top and bottom sides and `top` on the others. Not exported: it is no family, and
// test/owned.test.ts reads every exported alias as one.
type ArrowOffset = "left" | "top";

// What Collapsible writes inline on its panel, and so on an AccordionItem's, to skip a transition:
// `animation-name: none` on a panel that is open on the first render or not measured yet, and both
// durations as `0s` on one that find-in-page opened. In every other state they are the app's, which
// animates the panel with them.
type PanelSkip = "animationName" | "animationDuration" | "transitionDuration";

// What Progress writes inline on its indicator while its value is known, as Meter does in every
// state. While the value is unknown it writes nothing, and the app sizes and animates the bar.
type IndicatorSize = "insetInlineStart" | "height" | "width";

// What ScrollArea writes inline on a thumb as its length along the scrollbar: `height` on a
// vertical one and `width` on a horizontal one. The other of the two is the thumb's thickness,
// which the app sets.
type ThumbLength = "width" | "height";

// What VirtualList writes inline with `layout: "absolute"`: `position: relative` on the list, and
// on each item its place. With `measure: false` each item also gets its size. With the default
// props it writes none of them, and they are the app's.
type AbsoluteList = "position";

type PlacedItem = "position" | "insetInline" | "top" | "transform" | "boxSizing" | "blockSize";

// What Menu writes inline on an item a filter leaves out, beside `hidden`: `display: none`. On an
// item that shows, `display` is the app's.
type FilteredOut = "display";

// What Select writes inline on its positioner besides `position` and `inset`: `margin` next to the
// trigger, and `margin-left` and `margin-right` over it, where `marginTop` and `marginBottom` are
// the app's: the gaps the popup keeps to the top and bottom of the viewport.
type SelectMargins = "margin" | "marginLeft" | "marginRight";

// What Select writes inline on its popup, or on its list when it has one, to make it the scroller
// while the popup is laid over the trigger. Next to the trigger, the app makes the popup scroll.
type SelectScroller = "position" | "maxHeight" | "overflowX" | "overflowY" | "scrollbarWidth";

/**
 * The properties @effect/ui-kit writes inline on a part in some states and leaves to the part's
 * styles in the others, by component and part. No family can own them: a family rejects a
 * property in every state, and an arrow's styles must set `top` exactly where @effect/ui-kit
 * writes `left`. Nothing checks a part's styles against them, so the part's TSDoc says in which
 * state each is the app's. test/drift/owns.ts adds them to what the part's family says
 * @effect/ui-kit writes, and test/types/parts.ts checks that each part named here is one of the
 * component's `Styles`.
 */
export interface Leaves {
  readonly Accordion: Readonly<{ panel: PanelSkip }>;
  readonly Autocomplete: Readonly<{ arrow: ArrowOffset }>;
  readonly Collapsible: Readonly<{ panel: PanelSkip }>;
  readonly Combobox: Readonly<{ arrow: ArrowOffset }>;
  readonly Menu: Readonly<{
    arrow: ArrowOffset;
    item: FilteredOut;
    linkItem: FilteredOut;
    checkboxItem: FilteredOut;
    radioItem: FilteredOut;
  }>;
  readonly Popover: Readonly<{ arrow: ArrowOffset }>;
  readonly PreviewCard: Readonly<{ arrow: ArrowOffset }>;
  readonly Progress: Readonly<{ indicator: IndicatorSize }>;
  readonly ScrollArea: Readonly<{ thumb: ThumbLength }>;
  readonly Select: Readonly<{
    positioner: SelectMargins;
    popup: SelectScroller;
    list: SelectScroller;
    arrow: ArrowOffset;
  }>;
  readonly Tooltip: Readonly<{ arrow: ArrowOffset }>;
  readonly VirtualList: Readonly<{ list: AbsoluteList; item: PlacedItem }>;
}
