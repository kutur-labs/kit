# @kutur-kit/effect-ui

[@effect/ui-kit](https://github.com/Effect-TS/ui)'s components, drawn with [StyleX](https://stylexjs.com). A styled component is an ordinary Effect UI view function: it creates the element, applies @effect/ui-kit's part to it and sets its class with one `stylex.attrs` call. Every pressable control takes the same `variant`, `tone` and `size`, and a `style` of yours that is applied last. The tokens are StyleX variables that an app themes with `stylex.createTheme`, for the page or for one region. Colors follow `color-scheme`. Controls are 32px tall with a 24px pointer target under a mouse, and 44px for both under a finger.

This release draws Button, Dialog and Select. The other components of @effect/ui-kit follow.

The package is drawn with `@kutur-kit/effect-ui-stylex`, a peer you install beside it: it holds the Vite preset, the reset stylesheet, the types of the `style` option and the browser audit.

Effect UI is not on npm. This release is tested with commit `87a704bef41b40de8fa7bced97cae5d69c4233a0` of `@effect/ui` and `@effect/ui-kit`. A part of @effect/ui-kit that another commit renames or reshapes fails the typecheck where this package uses it, so install both from that commit:

```sh
pnpm add @kutur-kit/effect-ui@alpha @kutur-kit/effect-ui-stylex@alpha '@stylexjs/stylex@~0.19.1' effect \
  https://pkg.pr.new/Effect-TS/ui/@effect/ui@87a704bef41b40de8fa7bced97cae5d69c4233a0 \
  https://pkg.pr.new/Effect-TS/ui/@effect/ui-kit@87a704bef41b40de8fa7bced97cae5d69c4233a0
pnpm add -D '@stylexjs/unplugin@~0.19.1' 'unplugin@^2.3.11' vite
```

## Setup

Use `effectUiStylex()` in place of `@stylexjs/unplugin/vite`, in `vite.config.ts` and in `vitest.config.ts`. It compiles your styles and this package's, and takes StyleX's options except `styleResolution`:

```ts
import { effectUiStylex } from "@kutur-kit/effect-ui-stylex/vite";
import { defineConfig } from "vite";

export default defineConfig({ plugins: [effectUiStylex()] });
```

Import the reset stylesheet from the CSS file your client entry imports. StyleX appends its rules to that file, and a build without one fails with a message that says so:

```css
@import "@kutur-kit/effect-ui-stylex/reset.css";
```

`reset.css` holds the two rules StyleX cannot express: it keeps an element with `hidden` and a closed popover hidden whatever `display` a class sets.

Put the page's look on `<html>` and `<body>` from your root component's `head`, so the server renders it and the top layer inherits it:

<!-- demo: packages/effect-ui/test/app/theme.ts -->

```ts
import { page } from "@kutur-kit/effect-ui/looks";
import { palette, scale, corners } from "@kutur-kit/effect-ui/tokens.stylex";
// An app's whole theme: a brand, two themes for regions, and the class of <html>.
import * as stylex from "@stylexjs/stylex";

/**
 * A green accent and a warmer page, in both schemes. Every formula over them follows. A theme's
 * value replaces the token's under every condition, so each restates the system color the
 * palette takes under forced colors.
 */
export const brand = stylex.createTheme(palette, {
  accent: {
    default: "light-dark(#0b6b3a, #3ddc84)",
    "@media (forced-colors: active)": "Highlight",
  },
  onAccent: {
    default: "light-dark(#ffffff, #04210f)",
    "@media (forced-colors: active)": "HighlightText",
  },
  bg: { default: "light-dark(#fcfcfa, #0c0d0c)", "@media (forced-colors: active)": "Canvas" },
});

/** Rounder corners for one region, such as a marketing section. The brand around it stays. */
export const soft = stylex.createTheme(corners, { radius: "1rem" });

/** Smaller controls for a dense region, such as a table's toolbar. */
export const compact = stylex.createTheme(scale, { density: "0.875" });

/** The scheme an app stores: the system's, or one the user chose. */
export type Scheme = "system" | "light" | "dark";

/**
 * The class of `<html>`, for `HtmlHead.htmlClass`: the page colors, the scheme and the brand. The
 * server renders it, so the first paint has it, and the top layer inherits it.
 */
export const htmlClass = (scheme: Scheme): string =>
  stylex.attrs(page.root, page[scheme], brand).class ?? "";

/** The class of `<body>`, for `HtmlHead.bodyClass`: the size of the page's text. */
export const bodyClass = stylex.attrs(page.body).class ?? "";
```

`page.root` sets no font size: one on `<html>` changes what a rem is, and every token with it. `page.body` sets the text's size on `<body>`.

## Use a component

Each component has a module. `Dialog` and `Select` are @effect/ui-kit's own, exported unchanged, and each element of theirs has a function that draws it: it takes the view's `h` and the parts the component hands its view, and returns the builder, so you chain the children.

<!-- demo: packages/effect-ui/test/app/project.ts -->

```ts
// A page with a Dialog as `DialogContent` draws it, which the render and browser tests mount.
import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { Button } from "@kutur-kit/effect-ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  type DialogWidth,
} from "@kutur-kit/effect-ui/dialog";
import { space } from "@kutur-kit/effect-ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const s = stylex.create({
  // Room around the control: @effect/ui-kit keeps a popup off the viewport's edges, and lays a
  // list over its trigger only where the trigger is clear of them.
  page: {
    display: "grid",
    justifyItems: "start",
    gap: space.x2,
    paddingBlock: "8rem",
    paddingInline: space.x6,
  },
});

const Message = UiSchema.TaggedEnum({ Asked: {}, Dismissed: {}, Confirmed: {} });

const widths = ["sm", "md", "lg"] as const satisfies ReadonlyArray<DialogWidth>;

export const Project = Html.component({
  name: "Project",
  props: Schema.Struct({
    /** Whether the dialog is open as the page starts. */
    open: Schema.Boolean,
    width: Schema.optional(Schema.Literals(widths)),
    /** The name of the corner button, or `null` for none. */
    closeLabel: Schema.optional(Schema.NullOr(Schema.String)),
  }),
  model: Schema.Struct({ open: Schema.Boolean, deleted: Schema.Boolean }),
  message: Message,
}).make({
  init: ($) => ({ open: $.props.open, deleted: false }),

  update: {
    Asked: ($) => $.evolve({ open: true }),
    Dismissed: ($) => $.evolve({ open: false }),
    Confirmed: ($) => $.evolve({ open: false, deleted: true }),
  },

  view: (h, model) =>
    Dialog(h, {
      props: { open: model.open },
      onEmit: {
        RequestedOpen: () => Message.Asked(),
        RequestedClose: () => Message.Dismissed(),
        Settled: () => undefined,
      },
      view: (dialog) =>
        h.main.attrs(stylex.attrs(s.page)).children(
          // The trigger is behaviour only: it takes any drawn button, which keeps its hover look
          // while the dialog is open.
          dialog
            .trigger(Button(h, { variant: "outline", tone: "danger", active: dialog.open }))
            .children("Delete project…"),
          h.output.children(model.deleted ? "Deleted." : "Nothing deleted."),
          DialogContent(h, dialog, {
            width: h.props.width,
            closeLabel: h.props.closeLabel,
          })?.children(
            DialogHeader(h).children(
              DialogTitle(h, dialog).children("Delete the project?"),
              DialogDescription(h, dialog).children("Its deployments and domains go with it."),
            ),
            DialogFooter(h).children(
              dialog.close(Button(h)).children("Cancel"),
              Button(h, {
                variant: "solid",
                tone: "danger",
                onPress: Message.Confirmed(),
              }).children("Delete"),
            ),
          ),
        ),
    }),
});
```

- A part that is only behaviour, such as `dialog.trigger` and `dialog.close`, has no function of its own. It takes any drawn `Button`.
- State is a value. `active: dialog.open` keeps the trigger's hover look while the dialog is open, from the boolean @effect/ui-kit hands the view.
- `DialogContent` and `SelectContent` draw the elements around the popup and return the popup, so the children you chain go inside it. `DialogContent` is `undefined` while the dialog is closed. For another anatomy, compose `DialogBackdrop`, `DialogViewport` and `DialogPopup` yourself.
- A component's own props, events, `Story.parts` and Scenes are @effect/ui-kit's, as its documentation describes them.

| Module                               | Draws                                                                                                                                                  |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `@kutur-kit/effect-ui/button`        | `Button`, and `buttonStyles` for its look on another element                                                                                           |
| `@kutur-kit/effect-ui/dialog`        | `DialogContent`, `DialogBackdrop`, `DialogViewport`, `DialogPopup`, `DialogHeader`, `DialogTitle`, `DialogDescription`, `DialogFooter`, `DialogClose`  |
| `@kutur-kit/effect-ui/select`        | `SelectLabel`, `SelectTrigger`, `SelectContent`, `SelectPositioner`, `SelectPopup`, `SelectItem`, `SelectGroup`, `SelectGroupLabel`, `SelectSeparator` |
| `@kutur-kit/effect-ui/looks`         | The styles the components share, such as `focus.ring` and `page`, for your own elements                                                                |
| `@kutur-kit/effect-ui/icons`         | The glyphs the components draw                                                                                                                         |
| `@kutur-kit/effect-ui/tokens.stylex` | The tokens: the variables an app themes, and the formulas over them                                                                                    |

The types of the `style` option, for a drawn function of your own, are in `@kutur-kit/effect-ui-stylex/style`.

## Variant, tone and size

| Option    | Values                                 | Default   |
| --------- | -------------------------------------- | --------- |
| `variant` | `solid`, `outline`, `soft`, `ghost`    | `outline` |
| `tone`    | `neutral`, `accent`, `danger`          | `neutral` |
| `size`    | `sm`, `md`, `lg`: 28, 32 and 40px tall | `md`      |

A tone is two custom properties the control sets on itself, `tone.base` and `tone.on`, and a variant draws with them. So a tone of your own is a style with two declarations, and every variant follows, hover included:

```ts
const styles = stylex.create({
  violet: { [tone.base]: "light-dark(#7c3aed, #a78bfa)", [tone.on]: "light-dark(#fff, #0a0a0a)" },
});

Button(h, { variant: "soft", style: styles.violet });
```

## Restyle an element

Every function takes `style`: `stylex.create` entries, dynamic styles, themes, falsy conditions and lists of them. It is applied after the look in the same `stylex.attrs` call, so it wins property by property.

| Need                        | Write                                                                      |
| --------------------------- | -------------------------------------------------------------------------- |
| A one-off                   | `SelectTrigger(h, select, { style: styles.wide })`                         |
| A value known at runtime    | `Button(h, { style: styles.width(120) })`, a StyleX dynamic style          |
| A variant of your own       | A function that calls the library's with one more style                    |
| The look on another element | `h.a.attrs({ href, ...stylex.attrs(buttonStyles({ variant: "ghost" })) })` |
| A theme for one element     | `Button(h, { style: round })`, a `stylex.createTheme` result               |

The types reject what would not apply:

- A shorthand of shorthands, such as `padding`, `margin`, `inset`, `border` and `background`. StyleX applies every other property over them whatever the order, and compiles some of them to nothing. Write the level below: `paddingInline`, `paddingBlock`, `borderColor`.
- A property @effect/ui-kit writes inline on that element, such as `top` on `SelectPositioner` and `overflow` on a popup that scrolls. A class cannot change an inline declaration.

A style replaces a property with all its conditions: a plain `backgroundColor` on a solid button removes its hover. Set a tone to change a control's colors.

Do not chain `.class(...)` on a drawn element: it replaces the look. `kit/effect-ui-class` reports it.

## Theme

The knobs are four groups of variables in `@kutur-kit/effect-ui/tokens.stylex`: `palette` (the page's two colors, the accent, the danger color and a shadow), `corners.radius`, `scale.density` and `scale.motion`, and `type` (the two typefaces). Every other token is a formula over them that StyleX inlines where a style uses it, so a theme on any element reaches everything below it, in the top layer too. Light and dark are not themes: each color is a `light-dark()` pair, and `color-scheme` picks.

A theme replaces a token under every condition. The palette takes the system's colors under forced colors, so a theme that sets one of its colors restates that value, as `brand` above does.

A theme sets one group, so themes of different groups combine on one element. Do not put a theme of `tone` on a control: the control sets that group itself.

## Test in a browser

`@kutur-kit/effect-ui-stylex/testing` exports the checks this package's own browser tests run, for Vitest browser mode or for Playwright's `page.evaluate`: `audit()` for control edges, keyboard focus, pointer targets, reflow, clipped text, motion and forced-color states, and `inlineOverrides()` for a class that an inline style of @effect/ui-kit's shadows. Its README shows both in a test.

## Lint

The `/effect-ui-stylex` preset of `@kutur-kit/oxc` reports what the types cannot see: a class chained on a drawn element, a part on a bare element where a drawn function exists, and a StyleX key on an attribute @effect/ui-kit does not write.

## Limitations

- Three components. A part of another component used raw, such as `tooltip.popup(h.div)`, is unstyled.
- Only lint keeps a view to a drawn function where one exists: `dialog.popup(h.div)` draws a bare `<div>`.
- A forbidden property in `style` fails with StyleX's own type error, `not assignable to type 'never'`. The alias in its first line, such as `Style<Placed>`, names the group.
- Select draws no scroll arrows: a list taller than its room scrolls.
- A dialog the server renders open stays at its first frame, invisible, until the page's script runs. That is @effect/ui-kit's design.
