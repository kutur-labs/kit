# @kutur-kit/effect-ui-stylex

StyleX for [@effect/ui-kit](https://github.com/Effect-TS/ui) components. Wrap a component once with typed styles for each of its parts, written as functions of the part's state, and use the result as you would the component. The package reads each part's state from the data attributes @effect/ui-kit writes, adds the styles as one class that the app's own `.class(...)` cannot replace, and adds the CSS a component needs to work, such as a dialog backdrop that covers the page. It ships no colors, spacing or fonts.

This release has a namespace for every component @effect/ui-kit exports. [Components](#components) lists them with their parts and state.

Effect UI is not on npm. It publishes a snapshot of each commit, and every snapshot is version 0.0.0, so the peer ranges cannot name one. This release is tested with commit `87a704bef41b40de8fa7bced97cae5d69c4233a0` of both packages:

```sh
pnpm add @kutur-kit/effect-ui-stylex@alpha '@stylexjs/stylex@~0.19.1' effect \
  https://pkg.pr.new/Effect-TS/ui/@effect/ui@87a704bef41b40de8fa7bced97cae5d69c4233a0 \
  https://pkg.pr.new/Effect-TS/ui/@effect/ui-kit@87a704bef41b40de8fa7bced97cae5d69c4233a0
pnpm add -D '@stylexjs/unplugin@~0.19.1' 'unplugin@^2.3.11'
```

The StyleX ranges are the peer ranges: pnpm otherwise installs the latest release, which strict peers reject once it falls outside them. `unplugin` is a peer of `@stylexjs/unplugin`; installs with strict peers fail without it. Install `@effect/ui` and `@effect/ui-kit` from the same commit: pnpm accepts a mismatched pair without complaint.

## Setup

Put `effectUiStylex()` in `vite.config.ts`, in place of any other CSS or StyleX plugin. It takes StyleX's plugin options except `styleResolution`:

```ts
import { effectUiStylex } from "@kutur-kit/effect-ui-stylex/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [effectUiStylex()],
});
```

Vitest needs the same plugin in `vitest.config.ts`:

```ts
import { effectUiStylex } from "@kutur-kit/effect-ui-stylex/vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [effectUiStylex()],
});
```

StyleX appends its rules, this package's included, to a stylesheet the page already links. Import one from the client entry (`import "./styles.css"`) or link it from `index.html`, and link the built file from the document a server renders. In dev, `effectUiStylex()` adds the stylesheet links to each document that passes through Vite's `transformIndexHtml`: an `index.html`, or a server-rendered document that your dev server hands to `server.transformIndexHtml`.

| If you skip                                                       | What happens                                                |
| ----------------------------------------------------------------- | ----------------------------------------------------------- |
| `effectUiStylex()` in `vitest.config.ts`                          | Every test file fails with a message that names the config. |
| `effectUiStylex()` in `vite.config.ts`, using StyleX's own plugin | The browser console shows the same message.                 |
| The stylesheet                                                    | `vite build` fails with a message that asks for one.        |

## Style a component

Call `XStyle.styled` once, at module scope, with @effect/ui-kit's component and your styles, and use the result where you used the component. Each key of the styles object is a part; its value is StyleX styles or a function of the part's state:

<!-- demo: packages/effect-ui-stylex/test/app/dialog.ts -->

```ts
import { UiSchema } from "@effect/ui";
import { Dialog } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { DialogStyle, sx } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

export const styles = stylex.create({
  page: { padding: 16 },
  button: {
    minBlockSize: 44,
    paddingInline: 16,
    borderWidth: 2,
    borderStyle: "solid",
    borderColor: "currentColor",
    backgroundColor: "transparent",
    color: "inherit",
    font: "inherit",
  },
  pressed: { backgroundColor: "Highlight", color: "HighlightText" },
  backdrop: {
    backgroundColor: "rgb(0 0 0 / 0.5)",
    transitionProperty: "opacity",
    transitionDuration: "150ms",
  },
  viewport: { display: "grid", placeItems: "center", padding: 16 },
  popup: {
    boxSizing: "border-box",
    inlineSize: "100%",
    maxInlineSize: 288,
    padding: 24,
    borderWidth: 2,
    borderStyle: "solid",
    borderColor: "CanvasText",
    backgroundColor: "Canvas",
    color: "CanvasText",
    transitionProperty: "opacity, scale",
    transitionDuration: "150ms",
  },
  entering: { opacity: 0, scale: "0.95" },
  leaving: { opacity: 0 },
  title: { margin: 0, fontSize: 20 },
});

const Confirm = DialogStyle.styled(Dialog, {
  trigger: (state) => [styles.button, state.popupOpen && styles.pressed],
  backdrop: (state) => [styles.backdrop, state.transitionStatus !== null && styles.leaving],
  viewport: styles.viewport,
  popup: (state) => [
    styles.popup,
    state.transitionStatus === "starting" && styles.entering,
    state.transitionStatus === "ending" && styles.leaving,
  ],
  title: styles.title,
  close: styles.button,
});

const ProjectMessage = UiSchema.TaggedEnum({ RequestedOpen: {}, RequestedClose: {} });

export const Project = Html.component({
  name: "Project",
  model: Schema.Struct({ confirming: Schema.Boolean }),
  message: ProjectMessage,
}).make({
  init: () => ({ confirming: false }),
  update: {
    RequestedOpen: ($) => $.evolve({ confirming: true }),
    RequestedClose: ($) => $.evolve({ confirming: false }),
  },
  view: (h, model) =>
    Confirm(h, {
      props: { open: model.confirming },
      onEmit: {
        RequestedOpen: () => ProjectMessage.RequestedOpen(),
        RequestedClose: () => ProjectMessage.RequestedClose(),
        Settled: () => undefined,
      },
      view: (dialog) =>
        h.main
          .class(sx(styles.page))
          .children(
            dialog.trigger(h.button).children("Delete project"),
            dialog
              .portal(h.dialog)
              ?.children(
                dialog.backdrop(h.div),
                dialog
                  .viewport(h.div)
                  .children(
                    dialog
                      .popup(h.div)
                      .children(
                        dialog.title(h.h2).children("Delete the project?"),
                        dialog.description(h.p).children("This cannot be undone."),
                        dialog.close(h.button).children("Cancel"),
                      ),
                  ),
              ),
          ),
    }),
});
```

The view stays as @effect/ui-kit documents it: you build each element with `h` and pass it to its part. A part adds its class when the element is built, after everything chained on it, so a `.class("mine")` before or after the part keeps both.

One element can get StyleX styles from several places: its part's styles object, an `sx(...)` of your own on its builder, and a second styled part applied to it, as when a styled Button is a Dialog's trigger. They are resolved as one list, so each property keeps one class:

- Your `sx(...)` on the element wins over a part's styles.
- Of two parts, the one applied last wins: the trigger in `dialog.trigger(Save(h))`, the button in `Save(h, { element: dialog.trigger(h.button) })`.

`styled` returns a function with the component's call signature, not the component. Keep the component itself where its identity matters, such as `Story.parts(Dialog, ...)`, a Scene's `givenChild(Dialog, model)` or `$.send(Owner, message)`. `styled` takes @effect/ui-kit's own component, not a styled one: pass every styles object to one call.

@effect/ui-kit has three kinds of component, and each keeps its own shape:

```ts
// A view function that returns its element: chain on the result.
const Save = ButtonStyle.styled(Button, {
  root: (state) => [styles.button, state.disabled && styles.dimmed],
});

Save(h, { props: { disabled: model.saving }, onPress: Message.PressedSave() }).children("Save");

// A view function with parts.
const Notify = SwitchStyle.styled(Switch, {
  root: (state) => [styles.track, state.checked && styles.on],
  thumb: (state) => [styles.thumb, state.checked && styles.slid],
});

Notify(h, {
  props: { checked: model.notify },
  onToggle: ({ checked }) => Message.ToggledNotify({ checked }),
  view: (parts) => parts.root(h.button).children(parts.thumb(h.span)),
});

// A headless component. Some parts take an options object, and each item has its own state.
const Sections = TabsStyle.styled(Tabs, {
  tab: (state) => [styles.tab, state.active && styles.active],
  panel: (state) => [styles.panel, state.transitionStatus !== null && styles.faded],
});

Sections(h, {
  props: { value: model.tab, tabs: [{ value: "overview" }, { value: "account" }] },
  onEmit: { Selected: ({ value }) => Message.SelectedTab({ value }) },
  view: (tabs) =>
    tabs
      .root(h.div)
      .children(
        tabs
          .list(h.div)
          .children(
            tabs.tab({ element: h.button, value: "overview" }).children("Overview"),
            tabs.tab({ element: h.button, value: "account" }).children("Account"),
          ),
        tabs.panel({ element: h.div, value: "overview" })?.children("Workspace stats"),
        tabs.panel({ element: h.div, value: "account" })?.children("Profile"),
      ),
});
```

More styles objects after the first layer on top of it, property by property: `DialogStyle.styled(Dialog, look, { popup: styles.wide })`. StyleX applies a longhand over its shorthand whatever the order, so a later `padding` over an earlier `paddingInline` fails to compile and names the longhand to set, except inside `::before` and other pseudo-elements (see [Limitations](#limitations)).

A module that puts its own styles first and lets callers add more keeps these checks on the callers' styles with `XStyle.Layers<List, Before>`: it checks each styles object in `List` against those in `Before` and those before it in `List`:

```ts
const look = {
  popup: (state) => [styles.popup, state.transitionStatus !== null && styles.faded],
} satisfies DialogStyle.Styles;

export const restyle = <const List extends ReadonlyArray<DialogStyle.Styles>>(
  ...layers: DialogStyle.Layers<List, [typeof look]>
) => DialogStyle.styled(Dialog, look, ...layers);
```

For a view function, such as `Button` or `Switch`, `styled` returns the function's type with a mark that keeps a second `styled` from taking it. A module that publishes declarations names that result with `Styled` from this package, as `Styled<typeof Button>`.

## State

A part's state is typed: autocomplete lists every field and a misspelt one does not compile. Each field is read from an attribute @effect/ui-kit writes on that part's own element, and is named after its data attribute: `data-popup-open` is `popupOpen`, `data-open` and `data-closed` are `open`, and an enumerated attribute such as `data-orientation` holds its value.

- `transitionStatus` is `"starting"` with `data-starting-style`, for the first frame after a part opens, and `"ending"` with `data-ending-style`, while it closes. Put `transition*` on the base style and the hidden look on both. @effect/ui-kit waits for the transitions of the element it tracks, such as a dialog's popup, so another part's must not outlast them.
- `open` follows the `open` prop, so it is already false while a part plays its exit.
- `disabled` means disabled whether @effect/ui-kit uses the native `disabled` attribute or `aria-disabled`, so do not style `:disabled`.

Later entries win: in `[styles.box, state.checked && styles.checked, state.disabled && styles.dimmed]` the dimmed style wins over the checked one. Put `:hover` under `@media (hover: hover)`, because touch browsers keep `:hover` after a tap, and style focus with `":focus-visible"`.

A part's state holds what @effect/ui-kit's view writes. Two things reach an element another way, so no state has them:

- Attributes a mount writes in the browser after the view rendered, which are rare. Style those with an attribute condition key, written `":is([data-name])"`.
- Custom properties, such as the `--nested-dialogs` of a dialog's popup or the `--active-tab-left` of a tabs indicator. Read them with `var()` in a static style. Each part's documentation lists the ones it gets.

## Your own elements

`sx(...styles)` returns the class names of StyleX styles for an element's `.class(...)`. Pass every style of the element to one call, conditions included, because a second `.class(...)` replaces the first:

```ts
h.div.class(sx(styles.row, active && styles.active)).children(children);
```

`sx` and the parts take static styles only. For a runtime value, set a custom property with ``.style({ "--progress": `${value}%` })`` and read it with `var(--progress)` in a static style. That works on a part's builder too: @effect/ui-kit adds its own inline declarations after yours.

## What the package sets

| Component                            | Before your styles                                                                                                                                                                    | After your styles, only in their state                                                   |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Any                                  |                                                                                                                                                                                       | `display: none !important` on a part while @effect/ui-kit gives it `hidden`              |
| AlertDialog, Dialog, Drawer          | `position: fixed; inset: 0` on `backdrop` and `viewport`, which @effect/ui-kit leaves in an empty `<dialog>`                                                                          |                                                                                          |
| Autocomplete, Combobox, Menu, Select | `border-style: none; padding: 0; overflow: visible; background-color: transparent; color: inherit` on `backdrop` and `positioner`, popovers, which the browser gives a box of its own | `display: none !important` on `backdrop` and `positioner` while each is a closed popover |
| DatePicker, Tooltip                  | The same reset on `positioner`, a popover                                                                                                                                             | The same on `positioner`                                                                 |
| NumberField                          | The same reset on `scrubAreaCursor`, a popover                                                                                                                                        | The same on `scrubAreaCursor`                                                            |
| Popover, PreviewCard                 | `position: fixed; inset: 0` on `backdrop`, which @effect/ui-kit leaves in an empty `<dialog>`, or for a preview card in an empty popover                                              |                                                                                          |
| ScrollArea                           | `::-webkit-scrollbar { display: none }` on `viewport`, for WebKit browsers that do not know the `scrollbar-width` @effect/ui-kit hides the browser's scrollbars with                  |                                                                                          |
| Slider                               | `touch-action: none` on `control`, without which a browser takes a touch drag for a scroll, and `position: relative` on `thumb`, which the hidden `<input>` fills                     |                                                                                          |
| Tabs                                 | `position: relative` on `list`, which the indicator's custom properties are measured against                                                                                          |                                                                                          |
| Toast                                | The same reset on `viewport`, a popover, which the browser centres over the page                                                                                                      | The same on `viewport`                                                                   |
| VirtualList                          | `overflow: auto` on `viewport`, without which it grows to the list's whole height and never scrolls                                                                                   |                                                                                          |

Your value wins for the properties set before your styles: a dialog drawn in place, with `topLayer: false`, sets `position: "absolute"` on both layers. The rules after your styles keep a part hidden, such as a tab panel that is kept mounted or a popover part while it is closed, whatever `display` its styles or your own classes set, under a media query or an attribute condition included.

A part cannot set the properties @effect/ui-kit writes inline, such as `pointerEvents` on a dialog's viewport or the `position`, insets, margins and padding of a popover's positioner, nor a property that overlaps one of them or shares a shorthand with it: the types reject them with a message that says where to style instead. They read a style's own properties, so one under a condition key is not checked: see [Limitations](#limitations).

Some parts get a property inline in some states and need it from your styles in the others. The part's documentation says which; the types cannot:

- An arrow has `left` inline on the top and bottom sides and `top` on the others, so set `top`, `bottom`, `left` or `right` by `state.side`.
- The panel of a collapsible and of an accordion item has `animation-name: none` inline while it is open on the first render or not measured yet, and zero durations once find-in-page opened it. Your animation and transition apply in every other state.
- A progress bar's indicator has `width`, `height` and `inset-inline-start` inline while its value is known, and takes its size from your styles while `state.indeterminate`.
- A scroll area's thumb has its length along the scrollbar inline, `height` on a vertical one and `width` on a horizontal one, and takes the other from your styles by `state.orientation`.
- A virtual list writes `position` on its list and `position`, `inset-inline`, `top` and `transform` on its items only with `layout: "absolute"`, and an item's `block-size` and `box-sizing` only with `measure: false`.
- A menu's item has `display: none` inline while a filter leaves it out, and your `display` applies to the items that show.
- While a select's popup is laid over its trigger, which is its default, @effect/ui-kit writes the scrolling of the popup, or of the list when there is one, and the positioner's side margins inline. `SelectStyle.Styles` says which of your values apply in which placement.

## Errors you may see

Each message is the last line of the error. The rows are in this order: a property @effect/ui-kit writes inline, by component; a part that takes no styles, or takes them elsewhere; then mistakes any component can meet.

| Mistake                                                                                                                                                                                                                                                               | Last line                                                                                                                                                                                                                                                                                                                   |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pointerEvents` on Combobox or Autocomplete `backdrop`; `position`, an inset, a size, a margin or `userSelect` there names the same fix                                                                                                                               | `"@effect/ui-kit sets pointerEvents inline on this part. The backdrop covers the page, or the popup's containing block with topLayer: false, and lets presses through while the popup is closed. Style its color and opacity."`                                                                                             |
| `{ viewport: s.clickable }` on Dialog, in a list of any depth, a state function, a later styles object or a style that also sets a token                                                                                                                              | `"@effect/ui-kit sets pointerEvents inline on this part. It is set only while the dialog is closed or closing, so a class value would apply only while it is open. Lay out the popup with the viewport and style the popup."`                                                                                               |
| `userSelect` on Dialog `backdrop`                                                                                                                                                                                                                                     | `"@effect/ui-kit sets userSelect inline on this part. pointerEvents is set only while the dialog is closed or closing, so a class value would apply only while it is open. Style the backdrop's color and opacity."`                                                                                                        |
| `pointerEvents` on Drawer `swipeArea`, or `touchAction` there                                                                                                                                                                                                         | `"@effect/ui-kit sets pointerEvents inline on this part. pointerEvents is set only while the area is disabled or the drawer is open, so a class value would apply only in the other states. Place the area along an edge of the screen and give it a size."`                                                                |
| `position` on Menu `backdrop`; an inset, a size, a margin, `userSelect` or `pointerEvents` there names the same fix                                                                                                                                                   | `"@effect/ui-kit sets position inline on this part. The backdrop covers the page, or the menu's containing block with topLayer: false, and lets presses through while the menu is closed or open by hover. Style its color and opacity."`                                                                                   |
| `pointerEvents` on Menu `positioner`                                                                                                                                                                                                                                  | `"@effect/ui-kit sets pointerEvents inline on this part. It is set while the menu is closed and for its first frame open, and @effect/ui-kit's mount sets it on a submenu the pointer is crossing to, so a class value would apply only in between. Style the popup."`                                                      |
| `width` on Meter `indicator`; `height` and an inset there name the same fix                                                                                                                                                                                           | `"@effect/ui-kit sets width inline on this part. It draws the value's share of the range as this part's width, with the track's height. Style its color and set the height on track; for another shape, draw an element of your own from the percentage the parts object has."`                                             |
| `userSelect` on NumberField `decrement` or `increment`                                                                                                                                                                                                                | `"@effect/ui-kit sets userSelect inline on this part. It keeps a held press from selecting the page's text. Style the button's look."`                                                                                                                                                                                      |
| `touchAction` on NumberField `scrubArea`; `userSelect` there names the same fix                                                                                                                                                                                       | `"@effect/ui-kit sets touchAction inline on this part. It keeps a drag across the scrub area from scrolling the page and from selecting its text. Style the area's look and its cursor."`                                                                                                                                   |
| `position` on NumberField `scrubAreaCursor`; an inset, a margin or `pointerEvents` there names the same fix                                                                                                                                                           | `"@effect/ui-kit sets position inline on this part. It pins the cursor to the viewport's corner, from where its mount moves it with the pointer. Style its size and what it shows."`                                                                                                                                        |
| `transform` on NumberField `scrubAreaCursor`, where a mount writes in the browser                                                                                                                                                                                     | `"@effect/ui-kit's mount sets transform inline on this part in the browser. It moves the cursor with the pointer for as long as the cursor shows, centred on it. Style its size and what it shows."`                                                                                                                        |
| `pointerEvents` on Popover `backdrop`; `userSelect` there names the same fix                                                                                                                                                                                          | `"@effect/ui-kit sets pointerEvents inline on this part. pointerEvents is set only while the popover is closed, closing or open by hover, so a class value would apply only in the other states. Style the backdrop's color and opacity."`                                                                                  |
| `position` on Popover `positioner`, which @effect/ui-kit places; an inset or a margin there names the same fix                                                                                                                                                        | `"@effect/ui-kit sets position inline on this part. It places this part next to the anchor and writes left and top once it has measured both. Set the side, align, sideOffset, alignOffset and positionMethod props, and style the popup."`                                                                                 |
| `padding` on Popover `positioner`, where a mount writes in the browser                                                                                                                                                                                                | `"@effect/ui-kit's mount sets paddingBottom, paddingLeft, paddingRight and paddingTop inline on this part in the browser, and padding overlaps what it sets. It writes the gap the sideOffset prop asks for on the one side that faces the anchor. Set sideOffset, and put padding on the popup."`                          |
| `position` on Popover `arrow`                                                                                                                                                                                                                                         | `"@effect/ui-kit sets position inline on this part. It also sets left on the top and bottom sides and top on the others, to point at the anchor. Set the inset across the popup's edge by the side in state, such as bottom on the bottom side."`                                                                           |
| `pointerEvents` on PreviewCard `backdrop`                                                                                                                                                                                                                             | `"@effect/ui-kit sets pointerEvents inline on this part. A preview card's backdrop never takes a press. Style the backdrop's color and opacity."`                                                                                                                                                                           |
| `position` on ScrollArea `root`                                                                                                                                                                                                                                       | `"@effect/ui-kit sets position inline on this part. It makes this part what the scrollbars and the corner are placed against. Size the root and style its border and background."`                                                                                                                                          |
| `overflowY` on ScrollArea `viewport`, or another overflow property or `scrollbarWidth`                                                                                                                                                                                | `"@effect/ui-kit sets overflow and scrollbarWidth inline on this part, and overflowY overlaps what it sets. It makes this part scroll on both axes and hides the browser's scrollbars; an axis whose content fits does not scroll. Give the viewport a size and draw the scrollbars with the scrollbar part."`              |
| `minWidth` on ScrollArea `content`                                                                                                                                                                                                                                    | `"@effect/ui-kit sets minWidth inline on this part. It keeps this part as wide as what it holds, so the viewport scrolls sideways. Style its padding and lay out its children."`                                                                                                                                            |
| `top` on ScrollArea `scrollbar`; `position`, another inset, `touchAction` and `userSelect` there name the same fix                                                                                                                                                    | `"@effect/ui-kit sets top inline on this part. It pins this part along the root's edge, at the end for a vertical scrollbar and at the bottom for a horizontal one, and takes the drags on it. Set its width or height by the orientation in state, its padding and its look."`                                             |
| `visibility` on ScrollArea `thumb`                                                                                                                                                                                                                                    | `"@effect/ui-kit sets visibility inline on this part. It hides this part until it has measured the viewport. Fade the scrollbar with opacity."`                                                                                                                                                                             |
| `transform` on ScrollArea `thumb`, where a mount writes in the browser                                                                                                                                                                                                | `"@effect/ui-kit's mount sets transform inline on this part in the browser. It moves this part along the scrollbar as the viewport scrolls. For an effect of your own, use translate, scale or rotate."`                                                                                                                    |
| `width` on ScrollArea `corner`; `height`, `position` and an inset there name the same fix                                                                                                                                                                             | `"@effect/ui-kit sets width inline on this part. It places this part where the two scrollbars meet and sizes it to them. Style its background."`                                                                                                                                                                            |
| `position` on Select `backdrop`, or an inset, a size, a margin, `userSelect` or `pointerEvents` there                                                                                                                                                                 | `"@effect/ui-kit sets position inline on this part. It covers the page with them, and pointerEvents is set only while the select is closed or closing, so a class value would apply only while it is open. Style the backdrop's color and opacity."`                                                                        |
| `position` on Select `positioner`, or an inset there; its margins are yours                                                                                                                                                                                           | `"@effect/ui-kit sets position inline on this part. It places this part against the trigger and writes left, top and bottom once it has measured both. Set the side, align, sideOffset, alignOffset and alignItemWithTrigger props, and style the popup."`                                                                  |
| `maxBlockSize` on Select `positioner`, or a height there, where a mount writes in the browser                                                                                                                                                                         | `"@effect/ui-kit's mount sets height and maxHeight inline on this part in the browser, and maxBlockSize overlaps what it sets. It sizes this part to the list and the room in the viewport while the popup is laid over the trigger. Set minHeight here for the least room the popup accepts, and maxHeight on the popup."` |
| `position` on a Select scroll arrow                                                                                                                                                                                                                                   | `"@effect/ui-kit sets position inline on this part. A scroll arrow lies over an edge of the list. Set its insets, and make the popup its containing block."`                                                                                                                                                                |
| `pointerEvents` on Tooltip `positioner`                                                                                                                                                                                                                               | `"@effect/ui-kit sets pointerEvents inline on this part. It is set only with the disableHoverablePopup prop, so a class value would apply only without it. Set the prop, and style the popup."`                                                                                                                             |
| `padding` on VirtualList `list`                                                                                                                                                                                                                                       | `"@effect/ui-kit sets paddingBlockEnd and paddingBlockStart inline on this part, and padding overlaps what it sets. Its block padding stands in for the items that are not rendered. Pad the viewport or the items."`                                                                                                       |
| `paddingInline` on VirtualList `list`, which @effect/ui-kit does not write: a part cannot set one side of a shorthand whose other side is written inline                                                                                                              | `"@effect/ui-kit sets paddingBlockEnd and paddingBlockStart inline on this part, and paddingInline shares a shorthand with what it sets, so this part cannot set it either. Its block padding stands in for the items that are not rendered. Pad the viewport or the items."`                                               |
| `overflowAnchor` on VirtualList `list`                                                                                                                                                                                                                                | `"@effect/ui-kit sets overflowAnchor inline on this part. It keeps what the viewport shows in place itself as the items around it change size, which the browser's own scroll anchoring would do a second time. Set where the list holds its place with the followEnd and contentAlignment props."`                         |
| `marginBlockStart` on VirtualList `item`; another margin there names the same fix                                                                                                                                                                                     | `"@effect/ui-kit sets marginBlockStart inline on this part. It is set only on an item rendered apart from the others, in place of the items between, so a class value would apply to every other item. Space the items with gap on the list."`                                                                              |
| `{ portal: ... }` on Dialog                                                                                                                                                                                                                                           | `"@effect/ui-kit resets the portal's <dialog> inline to an empty box and hides it while closed, so it takes no styles. Style backdrop, viewport and popup."`                                                                                                                                                                |
| `{ portal: ... }` on Popover                                                                                                                                                                                                                                          | `"@effect/ui-kit resets the portal's <dialog> inline to an empty box and hides it while closed, so it takes no styles. Style backdrop and popup."`                                                                                                                                                                          |
| `{ portal: ... }` on PreviewCard                                                                                                                                                                                                                                      | `"@effect/ui-kit resets the portal's <div> inline to an empty box and hides it while closed, so it takes no styles. Style backdrop and popup."`                                                                                                                                                                             |
| `{ input: ... }` on Slider                                                                                                                                                                                                                                            | `"@effect/ui-kit hides the thumb's <input> inline and stretches it over the thumb, so it takes no styles. Style thumb, and its focus with ':has(:focus-visible)'."`                                                                                                                                                         |
| `{ day: ... }` on DatePicker, or another part of its calendar beside the picker's own                                                                                                                                                                                 | `"DatePicker styles its calendar under calendar: put these styles under calendar.day."`                                                                                                                                                                                                                                     |
| `padding` in a styles object after one that sets `paddingInline`                                                                                                                                                                                                      | `"An earlier styles object sets paddingInline on this part, which StyleX applies over padding whatever the order. Set paddingInline in this styles object too."`                                                                                                                                                            |
| `const look: DialogStyle.Styles`, or a parameter of that type, passed to `styled`                                                                                                                                                                                     | `"These styles have a type annotation, which hides the properties they set from this component's checks. Write satisfies instead of the annotation, and pass the styles to styled where they are written."`                                                                                                                 |
| A dynamic style on a part                                                                                                                                                                                                                                             | `"Pass a static style: a part's styles become classes only. For a runtime value, set a custom property with .style({ '--x': value }) on the builder you pass to the part and read it with var(--x) in the part's styles; @effect/ui-kit adds its own declarations after yours."`                                            |
| A dynamic style in `sx`                                                                                                                                                                                                                                               | `"Pass static styles only. For a runtime value, set a custom property with .style({ '--x': value }) on the element and read it with var(--x) in a static style."`                                                                                                                                                           |
| `{ popupp: ... }`                                                                                                                                                                                                                                                     | `Did you mean to write 'popup'?`                                                                                                                                                                                                                                                                                            |
| `{ popup: ..., panel: ... }` or `{ ...look, panel: ... }`                                                                                                                                                                                                             | `"panel names no part, so its styles would reach no element. Write backdrop, close, description, popup, title, trigger or viewport."`                                                                                                                                                                                       |
| `{ popup: [s.base, s.opn] }`, with a style `stylex.create` did not define                                                                                                                                                                                             | `Property 'opn' does not exist on type`                                                                                                                                                                                                                                                                                     |
| `state.isOpen` on a Dialog popup                                                                                                                                                                                                                                      | `Property 'isOpen' does not exist on type 'PopupState'.`                                                                                                                                                                                                                                                                    |
| `title: (state) => ...` on Dialog, or a function on another part without state                                                                                                                                                                                        | `"This part has one class in every state, so pass its styles, not a function of state."`                                                                                                                                                                                                                                    |
| `DialogStyle.styled(Tabs)`                                                                                                                                                                                                                                            | `is missing the following properties from type '{ readonly value: string`                                                                                                                                                                                                                                                   |
| `DialogStyle.styled({ popup: ... })`, without the component                                                                                                                                                                                                           | `Object literal may only specify known properties, and 'popup' does not exist in type 'Headless<`                                                                                                                                                                                                                           |
| An installed @effect/ui-kit whose Dialog lost a part this release styles                                                                                                                                                                                              | `"This @kutur-kit/effect-ui-stylex release does not support the installed @effect/ui-kit: Dialog changed Parts.backdrop. Install the @effect/ui and @effect/ui-kit snapshot this release's README names, or update @kutur-kit/effect-ui-stylex once a release supports yours."`                                             |
| The same for a part that now takes an options object                                                                                                                                                                                                                  | `"This @kutur-kit/effect-ui-stylex release does not support the installed @effect/ui-kit: Tabs changed Parts.list. Install the @effect/ui and @effect/ui-kit snapshot this release's README names, or update @kutur-kit/effect-ui-stylex once a release supports yours."`                                                   |
| The same for a part that no longer takes one, names its builder another way, or no longer takes a second builder this release styles                                                                                                                                  | `"This @kutur-kit/effect-ui-stylex release does not support the installed @effect/ui-kit: Tabs changed Parts.tab. Install the @effect/ui and @effect/ui-kit snapshot this release's README names, or update @kutur-kit/effect-ui-stylex once a release supports yours."`                                                    |
| The same for a part of a view function, such as Switch's thumb                                                                                                                                                                                                        | `"This @kutur-kit/effect-ui-stylex release does not support the installed @effect/ui-kit: Switch changed Parts.thumb. Install the @effect/ui and @effect/ui-kit snapshot this release's README names, or update @kutur-kit/effect-ui-stylex once a release supports yours."`                                                |
| The same for the indicator of Tabs                                                                                                                                                                                                                                    | `"This @kutur-kit/effect-ui-stylex release does not support the installed @effect/ui-kit: Tabs changed Parts.indicator. Install the @effect/ui and @effect/ui-kit snapshot this release's README names, or update @kutur-kit/effect-ui-stylex once a release supports yours."`                                              |
| The same for a headless component that became a view function                                                                                                                                                                                                         | `"This @kutur-kit/effect-ui-stylex release does not support the installed @effect/ui-kit: Dialog changed Parts. Install the @effect/ui and @effect/ui-kit snapshot this release's README names, or update @kutur-kit/effect-ui-stylex once a release supports yours."`                                                      |
| The same for a view function that draws another element by default                                                                                                                                                                                                    | `"This @kutur-kit/effect-ui-stylex release does not support the installed @effect/ui-kit: Button changed Helper.button. Install the @effect/ui and @effect/ui-kit snapshot this release's README names, or update @kutur-kit/effect-ui-stylex once a release supports yours."`                                              |
| The same for an enumerated attribute with a value this release does not read                                                                                                                                                                                          | `"This @kutur-kit/effect-ui-stylex release does not support the installed @effect/ui-kit: Tabs changed Values.orientation. Install the @effect/ui and @effect/ui-kit snapshot this release's README names, or update @kutur-kit/effect-ui-stylex once a release supports yours."`                                           |
| `ButtonStyle.styled(ButtonStyle.styled(Button, a), b)`, the same for Switch, or `AlertDialogStyle.styled` with a styled Dialog                                                                                                                                        | `"styled takes @effect/ui-kit's own component, and this one is already styled. Pass every styles object to one styled call: later ones win, and each is checked against the ones before."`                                                                                                                                  |
| A value typed `stylex.StyleXStyles` on a part, or a state function annotated to return it: the type admits a dynamic style. The error is long, and its last line names `DynamicStyle` among the types the part takes. Pass the styles as `stylex.create` returns them | `DynamicStyle`                                                                                                                                                                                                                                                                                                              |
| `effectUiStylex({ styleResolution: ... })`                                                                                                                                                                                                                            | `Object literal may only specify known properties, and 'styleResolution' does not exist in type`                                                                                                                                                                                                                            |

## Components

Each namespace exports `styled`, `Styles`, `Layers` and the state types its parts take. `ToastStyle.styled` takes `ToastProvider`; every other `styled` takes the component its namespace is named after.

Seven exports of @effect/ui-kit are styled by a second function of a namespace. It takes the styles objects `styled` takes, so one object styles both:

| @effect/ui-kit's export | Styled by                        | Reads from the styles                                                                               |
| ----------------------- | -------------------------------- | --------------------------------------------------------------------------------------------------- |
| `AccordionItem`         | `AccordionStyle.styledItem`      | `item`, which is the item's own `root` part, `header`, `trigger`, `panel`                           |
| `ContextMenu`           | `MenuStyle.styledContext`        | `contextTrigger` for the context menu's `trigger`, and the key of its own name for every other part |
| `DialogTrigger`         | `DialogStyle.styledTrigger`      | `trigger`                                                                                           |
| `DrawerProvider`        | `DrawerStyle.styledProvider`     | `indent`, `indentBackground`                                                                        |
| `MenuTrigger`           | `MenuStyle.styledTrigger`        | `trigger`                                                                                           |
| `PopoverTrigger`        | `PopoverStyle.styledTrigger`     | `trigger`                                                                                           |
| `PreviewCardTrigger`    | `PreviewCardStyle.styledTrigger` | `trigger`                                                                                           |

A detached trigger is the button, or for a preview card the link, that opens a popup drawn somewhere else:

```ts
const Inbox = PopoverStyle.styled(Popover, look);
const Bell = PopoverStyle.styledTrigger(PopoverTrigger, look);

Bell(h, { props: { open: model.open, popupId: "inbox" } }).children("Notifications");
```

`AlertDialogStyle.Styles` is `DialogStyle.Styles`, so one styles object styles a Dialog, an AlertDialog and, through `DialogStyle.styledTrigger`, the `DialogTrigger` that opens either. A submenu is a second `Menu`, drawn with the same styled function. Its `submenuTrigger` goes on the builder the parent's `item` takes, and that element gets both parts' styles, with the item's winning.

`DirectionProvider` and `TooltipProvider` draw nothing, and `ListNavigation`, `Positioning`, `Typeahead` and `VirtualKeyboard` are helpers without an element of their own, so they have no namespace: use @effect/ui-kit's own.

| Component      | Parts                                                                                                                                                                                                                                                                                      | State                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Accordion      | `root`, and for an `AccordionItem` `item`, `header`, `trigger`, `panel`                                                                                                                                                                                                                    | `root`: `orientation`, `disabled`. Every part of an item: `orientation`, `index`, `disabled`. `item` and `panel`: `open`, `transitionStatus`. `header`: `open`. `trigger`: `panelOpen`, `transitionStatus`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| AlertDialog    | `trigger`, `backdrop`, `viewport`, `popup`, `title`, `description`, `close`                                                                                                                                                                                                                | Dialog's: `AlertDialogStyle.Styles` is `DialogStyle.Styles`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Autocomplete   | `inputGroup`, `input`, `trigger`, `icon`, `clear`, `label`, `value`, `backdrop`, `positioner`, `popup`, `arrow`, `list`, `row`, `item`, `group`, `groupLabel`, `separator`, `empty`, `status`                                                                                              | As Combobox, without `placeholder`, and an `item` has no `selected`. `value` has none.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Avatar         | `root`, `image`, `fallback`                                                                                                                                                                                                                                                                | None                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Button         | `root`                                                                                                                                                                                                                                                                                     | `disabled`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Calendar       | `root`, `heading`, `previous`, `next`, `grid`, `weekday`, `cell`, `day`                                                                                                                                                                                                                    | `root`, `heading` and `grid`: `disabled`, `readOnly`. `previous` and `next`: `disabled`. `day`: `selected`, `today`, `outsideMonth`, `unavailable`, `disabled`, `focused`. `weekday` and `cell` have none.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Checkbox       | `root`, `indicator`                                                                                                                                                                                                                                                                        | `checked`, `indeterminate`, `disabled`, `readOnly`, `required`. `root`: also `parent`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| CheckboxGroup  | `root`                                                                                                                                                                                                                                                                                     | `disabled`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Collapsible    | `root`, `trigger`, `panel`                                                                                                                                                                                                                                                                 | `root` and `panel`: `open`, `disabled`, `transitionStatus`. `trigger`: `panelOpen`, `disabled`, `transitionStatus`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Combobox       | `inputGroup`, `input`, `trigger`, `icon`, `clear`, `chips`, `chip`, `chipRemove`, `label`, `value`, `backdrop`, `positioner`, `popup`, `arrow`, `list`, `row`, `item`, `itemIndicator`, `group`, `groupLabel`, `separator`, `empty`, `status`                                              | `inputGroup`, `input` and `trigger`: `popupOpen`, `pressed`, `popupSide`, `listEmpty`, `disabled`, `readOnly`. `input` and `trigger`: also `required`. `inputGroup` and `trigger`: also `placeholder`. `icon`: `popupOpen`. `clear`: `popupOpen`, `disabled`, `visible`. `value`: `placeholder`. `chip` and `chipRemove`: `disabled`. `backdrop`: `open`, `transitionStatus`. `positioner` and `popup`: those and `side`, `align`, `anchorHidden`, `empty`. `arrow`: the backdrop's and `side`, `align`, `uncentered`. `list`: `empty`. `item`: `highlighted`, `disabled`, `selected`. The others have none.                                                                                                  |
| DateField      | `input`                                                                                                                                                                                                                                                                                    | `disabled`, `readOnly`, `required`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| DatePicker     | `input`, `trigger`, `positioner`, `popup`, and under `calendar` the parts of Calendar                                                                                                                                                                                                      | `input`: `disabled`, `readOnly`, `required`. `trigger`: `popupOpen`, `disabled`, `readOnly`. `positioner` and `popup`: `open`, `side`, `align`. The parts under `calendar`: as Calendar.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Dialog         | `trigger`, `backdrop`, `viewport`, `popup`, `title`, `description`, `close`                                                                                                                                                                                                                | `trigger`: `popupOpen`. `backdrop`: `open`, `transitionStatus`. `viewport` and `popup`: those and `nested`, `nestedDialogOpen`. The others have none.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Drawer         | `trigger`, `backdrop`, `viewport`, `popup`, `content`, `title`, `description`, `close`, `swipeArea`, `snapTrigger`, `snapStatus`, and a DrawerProvider's `indent`, `indentBackground`                                                                                                      | `trigger`: `popupOpen`. `backdrop`: `open`, `transitionStatus`, `swiping`, `swipeDismiss`. `viewport`: `open`, `transitionStatus`, `nested`, `nestedDialogOpen`. `popup`: the viewport's and `swiping`, `swipeDirection`, `swipeDismiss`, `expanded`, `nestedDrawerOpen`, `nestedDrawerSwiping`. `swipeArea`: `open`, `disabled`, `swipeDirection`, `swiping`. `snapTrigger`: `disabled`. `indent` and `indentBackground`: `active`. The others have none.                                                                                                                                                                                                                                                    |
| Field          | `root`, `label`, `control`, `legend`, `group`, `focusWithin`, `member`, `description`, `error`                                                                                                                                                                                             | Every part: `disabled`, `invalid`, `valid`, `touched`, `focused`, `dirty`, `filled`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Fieldset       | `root`, `legend`                                                                                                                                                                                                                                                                           | `disabled`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| FileDrop       | `root`, `trigger`                                                                                                                                                                                                                                                                          | `root`: `dragOver`, `disabled`. `trigger`: `disabled`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Form           | `root`                                                                                                                                                                                                                                                                                     | None                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Input          | `root`                                                                                                                                                                                                                                                                                     | `disabled`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Menu           | `trigger`, `contextTrigger`, `submenuTrigger`, `backdrop`, `positioner`, `popup`, `list`, `arrow`, `viewport`, `item`, `linkItem`, `checkboxItem`, `checkboxItemIndicator`, `radioGroup`, `radioItem`, `radioItemIndicator`, `group`, `groupLabel`, `separator`, `input`, `clear`, `empty` | `trigger`: `popupOpen`, `pressed`, `disabled`. `contextTrigger`: `popupOpen`, `pressed`. `submenuTrigger`: `popupOpen`, `disabled`. `backdrop`: `open`, `transitionStatus`. `positioner`: those and `side`, `align`, `anchorHidden`, `instant`. `popup`: the backdrop's and `side`, `align`, `instant`, `nested`. `arrow`: the backdrop's and `side`, `align`, `uncentered`. `viewport`: `transitioning`, `activationDirection`, `instant`. `item` and `linkItem`: `highlighted`, `disabled`. `checkboxItem` and `radioItem`: those and `checked`. The two indicators: `checked`, `disabled`. `radioGroup` and `clear`: `disabled`. `separator`: `orientation`. `input`: `highlighted`. The others have none. |
| Menubar        | `root`                                                                                                                                                                                                                                                                                     | `orientation`, `modal`, `hasSubmenuOpen`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Meter          | `root`, `label`, `value`, `track`, `indicator`                                                                                                                                                                                                                                             | None.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| NavigationMenu | `root`, `list`, `item`, `link`                                                                                                                                                                                                                                                             | `link`: `active`. The others have none.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| NumberField    | `root`, `group`, `input`, `decrement`, `increment`, `scrubArea`, `scrubAreaCursor`                                                                                                                                                                                                         | Every part: `disabled`, `readOnly`, `required`, `scrubbing`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| OTPField       | `root`, `input`                                                                                                                                                                                                                                                                            | `disabled`, `readOnly`, `required`, `complete`, `filled`, `focused`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Popover        | `trigger`, `backdrop`, `positioner`, `popup`, `arrow`, `viewport`, `title`, `description`, `close`                                                                                                                                                                                         | `trigger`: `popupOpen`, `pressed`, `disabled`. `backdrop`: `open`, `transitionStatus`. `positioner`: `open`, `side`, `align`, `anchorHidden`, `instant`. `popup`: `open`, `transitionStatus`, `side`, `align`, `instant`, `nestedDialogOpen`. `arrow`: `open`, `side`, `align`, `uncentered`. `viewport`: `transitioning`, `activationDirection`, `instant`. The others have none.                                                                                                                                                                                                                                                                                                                            |
| PreviewCard    | `trigger`, `backdrop`, `positioner`, `popup`, `arrow`, `viewport`                                                                                                                                                                                                                          | `trigger`: `popupOpen`. `backdrop`: `open`, `transitionStatus`. `positioner`: `open`, `side`, `align`, `anchorHidden`, `instant`. `popup`: `open`, `transitionStatus`, `side`, `align`, `instant`. `arrow`: `open`, `side`, `align`, `uncentered`. `viewport`: `transitioning`, `activationDirection`, `instant`.                                                                                                                                                                                                                                                                                                                                                                                             |
| Progress       | `root`, `label`, `value`, `track`, `indicator`                                                                                                                                                                                                                                             | Every part: `progressing`, `complete`, `indeterminate`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| RadioGroup     | `root`, `radio`, `indicator`                                                                                                                                                                                                                                                               | `root`: `disabled`, `readOnly`, `required`. `radio`: those and `checked`. `indicator`: the radio's and `transitionStatus`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| RangeCalendar  | `root`, `heading`, `previous`, `next`, `grid`, `weekday`, `cell`, `day`                                                                                                                                                                                                                    | As Calendar. `day`: also `rangeStart`, `rangeEnd`, `inRange`, and `selected` is a day of the committed range.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ScrollArea     | `root`, `viewport`, `content`, `scrollbar`, `thumb`, `corner`                                                                                                                                                                                                                              | `root`, `viewport` and `content`: `hasOverflowX`, `hasOverflowY`, `overflowXStart`, `overflowXEnd`, `overflowYStart`, `overflowYEnd`, `scrolling`. `scrollbar`: those six overflow flags and `orientation`, `scrolling`, `hovering`. `thumb`: `orientation`, `scrolling`. `corner` has none.                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Select         | `label`, `trigger`, `value`, `icon`, `backdrop`, `positioner`, `popup`, `list`, `arrow`, `item`, `itemText`, `itemIndicator`, `group`, `groupLabel`, `separator`, `scrollUpArrow`, `scrollDownArrow`                                                                                       | `trigger`: `popupOpen`, `pressed`, `disabled`, `popupSide`, `readOnly`, `required`, `placeholder`. `value`: `placeholder`. `icon`: `popupOpen`. `backdrop`: `open`, `transitionStatus`. `positioner`: those and `side`, `align`, `anchorHidden`. `popup`: `open`, `transitionStatus`, `side`, `align`. `arrow`: those and `uncentered`. `item`: `selected`, `highlighted`, `disabled`. The scroll arrows: `direction`, `side`, `visible`. The others have none.                                                                                                                                                                                                                                               |
| Separator      | `root`                                                                                                                                                                                                                                                                                     | `orientation`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Slider         | `root`, `value`, `control`, `track`, `indicator`, `thumb`                                                                                                                                                                                                                                  | Every part: `orientation`, `dragging`, `disabled`. `thumb`: `index`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Switch         | `root`, `thumb`                                                                                                                                                                                                                                                                            | `checked`, `disabled`, `readOnly`, `required`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Tabs           | `root`, `list`, `tab`, `panel`, `indicator`                                                                                                                                                                                                                                                | Every part: `orientation`, `activationDirection`. `tab`: `active`, `disabled`. `panel`: `index`, `hidden`, `transitionStatus`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Toast          | `viewport`, `root`, `content`, `title`, `description`, `action`, `close`                                                                                                                                                                                                                   | `viewport`: `expanded`. `root`: `expanded`, `limited`, `type`, `transitionStatus`. `content`: `expanded`, `behind`. The others: `type`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Toggle         | `root`                                                                                                                                                                                                                                                                                     | `pressed`, `disabled`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ToggleGroup    | `root`, `item`                                                                                                                                                                                                                                                                             | `root`: `orientation`, `disabled`, `multiple`. `item`: `pressed`, `disabled`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Toolbar        | `root`, `group`, `button`, `link`, `input`, `separator`                                                                                                                                                                                                                                    | Every part: `orientation`, the separator its own. `root` and `group`: `disabled`. `button` and `input`: `disabled`, `focusable`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Tooltip        | `trigger`, `positioner`, `popup`, `arrow`                                                                                                                                                                                                                                                  | `trigger`: `popupOpen`, `triggerDisabled`. `positioner`: `open`, `side`, `align`, `anchorHidden`. `popup`: `open`, `side`, `align`, `instant`. `arrow`: those and `uncentered`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| VirtualList    | `viewport`, `table`, `list`, `item`                                                                                                                                                                                                                                                        | `item`: `index`. The others have none.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

`DatePickerStyle` takes the styles of the calendar inside its popup under `calendar`, with the parts and state of `CalendarStyle`. Pass both the same object to give a calendar on the page and the one in the picker one look:

```ts
const month = {
  day: (state) => [styles.day, state.selected && styles.selected],
} satisfies CalendarStyle.Styles;

const Month = CalendarStyle.styled(Calendar, month);
const Departure = DatePickerStyle.styled(DatePicker, { popup: styles.popup, calendar: month });
```

A field's `control` and `member` are usually another component's part too, as in `checkbox.root(field.control(h.button))`. The element gets both parts' styles, and the part applied last wins a property both set: there the checkbox's. For the field's look to win, such as an invalid border, apply the field's part last, `field.control(checkbox.root(h.button))`, or set that property in the field's styles only. Each part reads its own state from the element, with two exceptions. A disabled field disables its control when the element is built, which a part applied after the field's does not see: pass that component `disabled: field.disabled`, as @effect/ui-kit says. An OTPField writes `data-filled` and `data-focused` on the elements a field's `group` and `member` write them on, so both parts read what the one applied last wrote.

A toolbar's `button` and `input` are usually another component's part too: a Menu's trigger or a ToggleGroup's item inside them, as in `toolbar.button({ element: toggleGroup.item({ element: h.button, value }), value })`, and a Button or an Input outside them, as in `Save(h, { element: toolbar.button({ element: h.button, value }) })`. The toolbar writes its item's disabled state when the element is built, after a Button or an Input outside it wrote its own. That component's `disabled` then follows its own prop alone: pass it `disabled: toolbar.isDisabled(value)`, or style the disabled look in the toolbar's styles.

Some parts pass through unstyled:

- The `portal` of AlertDialog, Dialog, Drawer, Popover and PreviewCard, which @effect/ui-kit resets inline to an empty box.
- The `initialFocus` and `finalFocus` of AlertDialog, Dialog, Drawer and Popover, and the `finalFocus` of Combobox, Menu and Select. They mark an element that another part or your own code styles.
- The `<input>` inside a slider's thumb, which @effect/ui-kit hides inline.

The `viewport` of a popover, a preview card and a menu draws its children in a `<div data-current>` of @effect/ui-kit's own, and keeps the last content in a `<div data-previous>` while the popup moves to another trigger. Neither is a part, so this package cannot give them a class.

## Testing

Assert state through the attributes @effect/ui-kit sets, never through generated class names, which change with every style edit:

```ts
Scene.start(Settings, {})
  .click(HtmlLocator.role("switch"))
  .expect(HtmlLocator.role("switch"))
  .toHaveAttribute("data-checked");
```

### Check accessibility in a browser

happy-dom computes no styles or layout, so these checks run in Chromium. `@kutur-kit/effect-ui-stylex/testing` exports `audit`, which checks the page as it is, and `recordMotion`, which logs what moves for it. axe-core checks the rest: text contrast, names, roles and ARIA.

| Rule         | Checks                                                                                                                                                                 | Cannot see                                                                                                                                                             |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `edge`       | A control's most contrasting border, fill or shown mark, and an icon button's mark, reach 3:1 (WCAG 1.4.11); a `hairline` field shows a fill                           | Image and gradient backdrops, reported as `unmeasured`; positioned siblings behind                                                                                     |
| `focus`      | Keyboard focus shows, uncovered, as an outline or box-shadow ring of 3:1, at `kit` a 2px outline (2.4.7, 1.4.11, 2.4.11)                                               | The same backdrops                                                                                                                                                     |
| `target`     | 24px targets, or at `AA` smaller ones whose 24px circles meet no other target; at `kit` 44px under a coarse pointer (2.5.8, 2.5.5); links in a line of text are exempt | A control clipped to a pixel that takes no focus, which is there for screen readers alone                                                                              |
| `reflow`     | No sideways scrolling, and no fixed box or its content past the viewport's edge (1.4.10)                                                                               | Content that an `overflow: hidden` ancestor cuts at the edge; text past the edge in a fixed box that holds it directly, such as a `nowrap` banner                      |
| `clipped`    | No cut-off text, with or without 1.4.12's spacing                                                                                                                      |                                                                                                                                                                        |
| `motion`     | No CSS transition or animation longer than a frame moves anything under reduced motion (2.3.3)                                                                         | `element.animate()` and smooth scrolling                                                                                                                               |
| `state`      | States stay visible under forced colors (1.4.1)                                                                                                                        | A label that vanishes under forced colors once the browser replaces its fill, such as `color.onAccent` on `color.accent` in a part without `forcedColorAdjust: "none"` |
| `unmeasured` | An edge, mark or focus ring over an image or gradient backdrop, which `audit` cannot measure: check its 3:1 by eye                                                     |                                                                                                                                                                        |

No rule checks an input that is clipped to a pixel, out of the tab order and hidden from screen readers: it holds a form's value and nothing else, as the one @effect/ui-kit adds to a NumberField or an OTPField.

`variations` holds one browser context per axis: light, dark, reduced motion, forced colors in each scheme, 320px wide and touch, a 320px phone whose coarse pointer raises the `target` rule to 44px. With `@vitest/browser-playwright`, make each a browser instance:

```ts
instances: variations.map(({ name, viewport, ...contextOptions }) => ({
  browser: "chromium",
  name,
  viewport,
  provider: playwright({ contextOptions }),
})),
```

Call `recordMotion` before the app renders. Under Vitest, `effectUiStylex()` makes the compiled modules insert their CSS, so `audit` measures the app's look. The dialog above passes at WCAG 2.2 AA; `root` keeps `audit` to the dialog, because a modal dialog covers the page behind it:

<!-- demo: packages/effect-ui-stylex/test/app/dialog-audit.ts -->

```ts
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { audit, recordMotion } from "@kutur-kit/effect-ui-stylex/testing";
import { Effect } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Project, styles } from "./dialog.ts";

recordMotion();

const container = Effect.acquireRelease(
  Effect.sync(() => document.body.appendChild(document.createElement("div"))),
  (element) => Effect.sync(() => element.remove()),
);

// Every class the popup had while it was in the page, in order and without repeats.
const popupClasses = Effect.acquireRelease(
  Effect.sync(() => {
    const seen: Array<string> = [];

    const observer = new MutationObserver(() => {
      const popup = document.querySelector("dialog h2")?.parentElement;

      if (popup != null && seen.at(-1) !== popup.className) seen.push(popup.className);
    });

    observer.observe(document.body, { subtree: true, childList: true, attributeFilter: ["class"] });

    return { seen, observer };
  }),
  ({ observer }) => Effect.sync(() => observer.disconnect()),
);

it.live("the delete dialog", () =>
  Effect.gen(function* () {
    const { seen } = yield* popupClasses;
    yield* BrowserHost.mountEffect(Project, {}, yield* container);

    // The <dialog> itself is an empty box: @effect/ui-kit draws the popup over it.
    const title = page.getByRole("heading", { name: "Delete the project?" });
    // Found before the dialog opens, which hides the page behind it from role queries.
    const trigger = page.getByRole("button", { name: "Delete project" }).element();

    yield* Effect.promise(() => page.elementLocator(trigger).click());
    yield* Effect.promise(() => expect.element(title).toBeVisible());

    // The look the app ships has loaded, so audit measures it rather than bare markup, and it
    // waits for the dialog's transition to end.
    expect(yield* Effect.promise(() => audit({ root: "dialog", level: "AA" }))).toEqual([]);
    expect(trigger.getAttribute("class")).toBe(sx(styles.button, styles.pressed));

    yield* Effect.promise(() => page.getByRole("button", { name: "Cancel" }).click());
    yield* Effect.promise(() => expect.element(title).not.toBeInTheDocument());

    // The popup entered from its starting style, rested, and left through its ending style.
    expect(seen).toEqual([
      sx(styles.popup, styles.entering),
      sx(styles.popup),
      sx(styles.popup, styles.leaving),
    ]);
    expect(trigger.getAttribute("class")).toBe(sx(styles.button));
  }),
);
```

In Playwright Test, `projects: variations.map(({ name, ...use }) => ({ name, use }))`, then add `recordMotion` as an init script, which runs again on every navigation. `page.setContent` drops it: call `page.evaluate(recordMotion)` after it.

```ts
test.beforeEach(({ page }) => page.addInitScript(recordMotion));

test("checkout", async ({ page }) => {
  await page.goto("/checkout");
  expect(await page.evaluate(audit, { exclude: "#payment-frame" })).toEqual([]);
});
```

`audit` waits for animations and @effect/ui-kit's transitions to end, so call it before axe. A closed panel that is hidden until found counts as at rest. It hides the focus events it causes from the app and restores focus and scroll. Options:

- `root`: what to check, plus the panels it names in `aria-controls` or `aria-owns`. Default `body`.
- `exclude`: subtrees to skip. They still cover what lies under them.
- `level`: `"kit"` (default) adds 2px outlines, `motion`, a focus change other than an outline or box-shadow ring, which `audit` cannot measure, and 24px targets without 2.5.8's spacing exception, 44px under a finger (2.5.5); `"AA"` checks WCAG 2.2 AA.
- `hairline`: a selector of text fields that rest at a faint edge on a fill of their own and turn the edge to 3:1 on hover, with a focus outline on focus, as many design systems draw text fields; it may also name read-only wells, which take no input and so no hover edge, marked by their fill alone. Below 3:1, `edge` then asks them only for a fill of at least 1.05:1 against what is behind it, since the fill is what marks them at rest. Under forced colors the fill turns to the background, so there they need a 3:1 edge again. `audit` cannot hover, so check the hover edge's color where you set it. Pass it only for such fields: it is a design exception, not a fix.

A finding holds its `rule`, the element it is `at` and a `message` saying what to change; filter by `rule` to drop one. Filtering by `edge` or `focus` keeps the `unmeasured` findings, which name what `audit` could not check: check those by eye before you drop them.

## Requirements

- `@effect/ui` and `@effect/ui-kit` from the commit named at the top.
- StyleX 0.19.1 or a later 0.19 release, Vite 8.3.6 or later below 9 and Effect 4.1.4 or a later 4.x release, which @effect/ui requires.
- `effectUiStylex()` in every Vite and Vitest config that loads the package.
- StyleX's default `styleResolution`. The layer checks follow its precedence, so `effectUiStylex()` does not take the option.

## Limitations

- State comes from the attributes @effect/ui-kit's view writes. What a mount writes in the browser, and custom properties, need a condition key or `var()` in a static style.
- A part resolves its styles with the classes `sx` made. A class from `stylex.props` or another StyleX call on the same element stays beside the part's, and the stylesheet's order decides between the two for a property both set.
- A Tooltip's and a PreviewCard's trigger read `popupOpen` from `data-popup-open`, the one attribute that follows their popup, and another popup's trigger part on the same element writes it too. Apply the tooltip's or the card's part last, as in `tooltip.trigger(dialog.trigger(h.button))`: applied first, its `popupOpen` follows the other popup. A Combobox's and an Autocomplete's `clear` button reads `popupOpen` from the same attribute, so with a Tooltip's trigger on it both parts follow the one applied last: style the button by one of the two.
- Nothing checks a part's styles against the properties @effect/ui-kit writes inline in some states only, which [What the package sets](#what-the-package-sets) lists: a value of yours for one compiles and loses to the inline style in those states.
- The checks read the properties a style sets itself, conditions inside a value included: `pointerEvents: { default: null, ":hover": "auto" }` on a dialog's viewport is rejected. They do not read a property under a condition key, such as `":hover": { pointerEvents: "auto" }` or the same under a media query: it compiles, and loses to the inline style wherever @effect/ui-kit writes that property.
- Of two parts on one element, the one applied last wins a property both set, and nothing ranks the other above it. A part also reads its state before the parts applied before it build the element, so it misses what one of them writes only then, as a disabled field's `control` and a toolbar's `button` do: [Components](#components) says what to pass instead.
- Vitest started with a mode other than `test` loads StyleX's Vite plugin, whose dev server keeps Vitest from exiting.
- A `transform`, `filter` or `container-type` on an ancestor of a dialog drawn in place confines its fixed backdrop to that ancestor; set `position: "absolute"` on the layers there.
- The checks read styles passed to `styled` as separate arguments. Styles spread from an untyped array, as in `DialogStyle.styled(Dialog, ...looks)`, are checked part by part but not against each other or earlier layers. An array typed with an `XStyle.Styles` type is not checked at all. A value typed `any` is not checked.
- In one list of styles, such as a part's `[base, styles.pad]`, the arguments of `sx`, or what an element gets from two parts or from a part and your `sx`, and inside a pseudo-element such as `::before`, StyleX still applies an earlier longhand over a later shorthand, with no error: set the longhand.
- A property set to `null` in `sx(...)` unsets it among that call's styles. It does not unset what a part sets on the same element.
- `light-dark()` colors stay as written for browsers without it, which then show no color for them. A `:dir()` condition stays as written too, so that it follows `dir` and not the language: a browser without the selector never applies it.
