# @kutur-kit/ui

Kutur UI provides 43 components for Effect UI, including buttons, dialogs and virtual lists. [effect/ui/kit](https://github.com/Effect-TS/effect/tree/main/packages/effect/src/ui/kit) manages state, keyboard interaction and focus. Kutur UI styles each element with a typed recipe. Use tokens to theme the app or override one part of a component.

For typed styles in another HTML renderer, use [Strict CSS](https://kit.kuturlabs.com/docs/packages/strict-css) directly.

See [the component list](#a-component) for imports and [the gallery](https://github.com/kutur-labs/kit/tree/main/apps/effect-ui-gallery) for examples.

## Requirements

- Use Effect 4.2.2 or a later 4.x release. Effect UI ships as `effect/ui`. Its APIs are experimental and may change in a patch release. This release is tested with effect 4.2.2.
- Install `@kutur-kit/strict-css`, a peer. A release of Kutur UI takes one minor version of it, so update the two together. Target browsers that support cascade layers, `:where()`, `:has()`, `@property`, `color-mix()` and `light-dark()`.
- Vite 8.3.6 or a later 8.x release for the Vite preset. It is an optional peer.
- Run browser audits in Vitest browser mode or Playwright 1.65 or newer.

```sh
pnpm add @kutur-kit/ui @kutur-kit/strict-css 'effect@^4.2.2'
```

## Usage

### The build

Add `effectUi()` to your Vite and Vitest configs. It accepts the same options as `strictCss()` and replaces that plugin. Using one preset lets the compiler assign consistent class names across your app and Kutur UI.

In development the preset links the compiled styles in the document, so server-rendered pages appear styled on first paint (see [Development styles](#development-styles)). It also tells Vite which Effect UI modules to prebundle, including when you link Kutur UI locally.

<!-- demo: packages/effect-ui/test/guide/vite.config.ts -->

```ts
// The preset in `vite.config.ts`, and the same in `vitest.config.ts`, in place of `strictCss()`:
// it compiles the app's style modules and the package's as one.

import { effectUi } from "@kutur-kit/ui/vite";
import { defineConfig } from "vite";

export default defineConfig({ plugins: [effectUi()] });
```

### Development styles

`vite dev` serves a style module as a script that adds its rules, and adds the stylesheets a script imports once the script runs. For the first paint the preset adds these links to every document that passes through Vite's `transformIndexHtml`, which includes `index.html` and the pages Effect's `HtmlServerVite` renders:

- One to the compiled style modules, as a build has. It holds each module that the dev server has loaded: those your client entries import and those your server imports to render the page. It is the last link in the head, as in a build. In a document that writes neither `</head>` nor `<body>`, the links come first in the head. The preset takes out the document's own `<link>` elements to that stylesheet, wherever they are and whatever their `media` or `type`.
- One to each plain stylesheet that a `<script type="module" src="…">` of the document reaches through static imports. The `src` is a path on the dev server, from the root or relative to the document.

A script the preset adds to the document then keeps the first link up to date, also where the client imports no style module. The rules of a module leave the link when the module runs in the browser. Editing or deleting a module that has not run updates the link in the open page.

Limits:

- HTML the server has already rendered keeps its classes. After an edit of a module that has not run in the browser, elements keep the rules of the classes they have until the module runs or you reload the page. When you delete such a module its rules go at once.
- Updates need Vite's HMR connection, so they stop with `server.hmr: false` or `server.ws: false`.
- `HtmlServerVite` transforms `index.html` as the document of `/` and keeps the result until `index.html` changes. Write a client entry from the root, as `/src/entry.client.ts`, if you serve pages in subdirectories. Restart the server or save `index.html` to link a plain stylesheet you import later.
- Stylesheets imported by an inline script, behind `import()` or a virtual module, or by a module Vite cannot transform appear once the script runs.
- The preset recognizes the document's own link to the compiled styles by its path. It leaves a link with an origin, one inside `<noscript>` and a CSS `@import`, which then apply the same rules a second time. It reads URLs as they are written, without character references such as `&#64;` and without a `<base>` element.
- A server that writes its own document without `transformIndexHtml` gets none of these links. Link the `href` that `virtual:strict-css` exports. That link is kept up to date once a style module runs in the page. For a page of another origin, Vite's `server.cors` must allow that origin.
- With Vite's `experimental.bundledDev` a document gets none of these links.

### The page

Apply `page.root` to `<html>` and `page.body` to `<body>` through the root component’s `head`. Import the reset stylesheet once. Add `vite/client` to your tsconfig’s `types` array for CSS imports. The page follows the system color scheme by default. To support only one scheme, pass `schemes: ["light"]` or `schemes: ["dark"]` to the preset. The compiler checks contrast in the enabled schemes.

<!-- demo: packages/effect-ui/test/guide/page.ts -->

```ts
// The page's look, for the root component's `head`. The server renders both classes, so the first
// paint has them, and what the top layer holds inherits them.

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import { page } from "@kutur-kit/ui/looks";

// The two rules a look cannot express: an element with `hidden` and a closed popover stay
// hidden whatever class sets their `display`. Import it once, here or in the app's own CSS.
import "@kutur-kit/ui/reset.css";

/** `<html>` takes the page's colors and typeface, `<body>` its text size. */
export const head = [Style.htmlClass(page.root), Style.bodyClass(page.body)];
```

A style is made in a style module, a file named `*.css.ts`, and a view draws it with `Style.on(h, tag, look)`, which makes the element. A token is read where styles are made: a view imports the looks a style module exports and no token.

<!-- demo: packages/effect-ui/test/guide/welcome.css.ts -->

```ts
// A style module of the app: the looks of its first page. Tokens are read here, where styles
// are made, and a view imports the looks.

import * as Look from "@kutur-kit/strict-css/Look";
import { space } from "@kutur-kit/ui/tokens";

export const page = Look.make({
  display: "grid",
  gap: space.x4,
  maxInlineSize: "20rem",
  paddingBlock: space.x8,
  paddingInline: space.x6,
});
```

<!-- demo: packages/effect-ui/test/guide/welcome.ts -->

```ts
// A whole page: its head puts the page's look on `<html>` and `<body>`, and its view draws a
// field and a button.

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import { Button } from "@kutur-kit/ui/button";
import { Field, FieldInput, FieldLabel, FieldRoot } from "@kutur-kit/ui/field";
import { Schema } from "effect";
import { Head, UiSchema } from "effect/ui";
import { Html, HtmlHead } from "effect/ui/html";

import { head } from "./page.ts";
import { page } from "./welcome.css.ts";

const Message = UiSchema.TaggedEnum({ Typed: { name: Schema.String }, Saved: {} });

export const Welcome = Html.component({
  name: "Welcome",
  model: Schema.Struct({ name: Schema.String, saved: Schema.NullOr(Schema.String) }),
  message: Message,
}).make({
  init: () => ({ name: "", saved: null }),

  update: {
    Typed: ($, { name }) => $.evolve({ name }),
    Saved: ($) => $.evolve({ saved: $.model.name }),
  },

  head: () => [Head.title("Welcome"), HtmlHead.lang("en"), ...head],

  view: (h, model) =>
    // `Style.on` makes the element for a look of the app's own.
    Style.on(h, "main", page).children(
      Field(h, {
        props: {},
        view: (field) =>
          FieldRoot(h, field).children(
            FieldLabel(h, field).children("Name"),
            FieldInput(h, field, {
              props: { value: model.name },
              onUpdate: ({ value }) => Message.Typed({ name: value }),
            }).attrs({ name: "name", autocomplete: "name" }),
          ),
      }),
      Button(h, { variant: "solid", tone: "accent", onPress: Message.Saved() }).children("Save"),
      h.output.children(model.saved === null ? "Not saved yet." : `Saved as ${model.saved}.`),
    ),
});
```

The browser's entry mounts the root component in a scope, with `Render.layer`, which reports a view that threw a `StyleError`: `BrowserHost.mountEffect(Welcome, {}, document.body).pipe(Effect.andThen(Effect.never), Effect.scoped, Effect.provide(Render.layer()), Effect.runFork)`, with `Render` from `@kutur-kit/strict-css/effect-ui/Render`.

### A component

Import each component from its own module. For composite components, the Effect UI component supplies behavior and passes its parts to your view. For example, call `Dialog(h, { props, onEmit, view })` and use the styled functions below to render its parts.

<!-- demo: packages/effect-ui/test/usage/dialog.ts -->

```ts
// Dialog: a modal panel over a scrim. `DialogContent` draws the portal, the backdrop and a close
// button around the popup, and is `undefined` while the dialog is closed.

import type { Html } from "effect/ui/html";

import { Button } from "@kutur-kit/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@kutur-kit/ui/dialog";

export const Rename = <Msg>(
  h: Html.H<Msg>,
  open: boolean,
  on: Readonly<{ opened: Msg; closed: Msg; saved: Msg }>,
) =>
  Dialog(h, {
    props: { open },
    onEmit: {
      RequestedOpen: () => on.opened,
      RequestedClose: () => on.closed,
      Settled: () => undefined,
    },
    view: (dialog) =>
      h.div.children(
        dialog.trigger(Button(h, { active: dialog.open })).children("Rename…"),
        DialogContent(h, dialog, { width: "sm" })?.children(
          DialogHeader(h).children(
            DialogTitle(h, dialog).children("Rename the project"),
            DialogDescription(h, dialog).children("Its address changes with its name."),
          ),
          DialogFooter(h).children(
            dialog.close(Button(h)).children("Cancel"),
            Button(h, { variant: "solid", onPress: on.saved }).children("Rename"),
          ),
        ),
      ),
  });
```

A function that draws an element takes, in this order:

1. `h`, the view's.
2. The parts object its component hands `view`, where the element is a part of the component: `DialogTitle(h, dialog)`. A function types it with `Pick`, so it takes the parts of its own component and reads no other. An element that is no part, as `DialogHeader(h)`, takes none.
3. What says which one it draws, where a component has several of a kind: a tab's or a menu item's entry (`{ value }`), a panel's value, a toast.
4. Options: the recipe's props a caller chooses (`size`, `variant`, `tone`, `width`, `icon`), each a closed union, and `style`, a caller's override. A function over a component of effect/ui/kit, as `Button`, `Input` and `Toggle`, takes that component's options too: `props`, `onPress`, `onUpdate`.

Chain attributes and children on the returned element. Functions ending in `Content`, such as `DialogContent` and `MenuContent`, render a standard group of elements. Use individual part functions for a custom structure. When a component can be absent, use optional chaining. For example, `DialogContent` returns `undefined` for a closed dialog and `FieldError` returns `undefined` for a valid field.

Use the recipe for classes and styles. Chain ordinary attributes such as keys and IDs on the returned element. The binding protects classes, inline styles and state attributes from later writes.

- For a menu trigger, pass a styled element to the part, as in `menu.trigger({ element: Button(h, { icon: "end" }) })`.
- For a detached `DialogTrigger`, `MenuTrigger` or `PopoverTrigger`, pass the trigger as the button’s `part`. For example, use `Button(h, { active: open, part: (element) => DialogTrigger(h, { element, props: { open }, onPress }) })`. Passing an already styled button to a detached trigger causes the error `Type 'Drawn' is not assignable to type 'never'`. For a trigger that is disabled while it waits, see [A button that waits](#a-button-that-waits).
- To attach field behavior before checkbox behavior, use `CheckboxRoot(h, checkbox, { part: field.control })`.
- If a component needs an ID during setup, supply it through `part`. For example, `NumberFieldInput(h, parts, { part: (element) => element.id("seats") })` lets the stepper buttons find the input.

A mark a component draws after its caller's children comes with the element: a Collapsible's and an Accordion item's trigger end in their chevron, and a menu's checkbox, radio and submenu items in their tick, dot and chevron. The caller chains the label alone.

| Module             | Draws                                                                                                             |
| ------------------ | ----------------------------------------------------------------------------------------------------------------- |
| `/accordion`       | `AccordionRoot`, `AccordionItemRoot`, `AccordionItemHeader`, `AccordionItemIcon`, `AccordionItemTrigger`, …       |
| `/alert-dialog`    | `AlertDialogBackdrop`, `AlertDialogViewport`, `AlertDialogPopup`, `AlertDialogHeader`, `AlertDialogTitle`, …      |
| `/autocomplete`    | `AutocompleteLabel`, `AutocompleteInputGroup`, `AutocompleteInput`, `AutocompleteClear`, `AutocompleteTrigger`, … |
| `/avatar`          | `AvatarRoot`, `AvatarImage`, `AvatarFallback`, `AvatarContent`, `AvatarGroup`                                     |
| `/button`          | `Button`                                                                                                          |
| `/calendar`        | `CalendarRoot`, `CalendarHeading`, `CalendarPrevious`, `CalendarNext`, `CalendarGrid`, …                          |
| `/checkbox-group`  | `CheckboxGroupRoot`                                                                                               |
| `/checkbox`        | `CheckboxIndicator`, `CheckboxRoot`                                                                               |
| `/collapsible`     | `CollapsibleRoot`, `CollapsibleIcon`, `CollapsibleTrigger`, `CollapsiblePanel`                                    |
| `/combobox`        | `ComboboxLabel`, `ComboboxInputGroup`, `ComboboxInput`, `ComboboxClear`, `ComboboxTrigger`, …                     |
| `/date-field`      | `PatternInput`, `DateFieldInput`                                                                                  |
| `/date-picker`     | `DatePickerInput`, `DatePickerTrigger`, `DatePickerPositioner`, `DatePickerPopup`, `DatePickerContent`            |
| `/dialog`          | `DialogBackdrop`, `DialogViewport`, `DialogPopup`, `DialogHeader`, `DialogTitle`, …                               |
| `/drawer-provider` | `DrawerProviderIndent`, `DrawerProviderIndentBackground`                                                          |
| `/drawer`          | `DrawerBackdrop`, `DrawerViewport`, `DrawerPopup`, `DrawerHandle`, `DrawerContent`, …                             |
| `/field`           | `FieldRoot`, `FieldLabel`, `FieldDescription`, `FieldError`, `FieldInput`                                         |
| `/fieldset`        | `FieldsetRoot`, `FieldsetLegend`                                                                                  |
| `/file-drop`       | `FileDropRoot`                                                                                                    |
| `/form`            | `FormRoot`, `FormActions`                                                                                         |
| `/input`           | `InputFrame`, `Input`, `InputClear`                                                                               |
| `/menu`            | `MenuBackdrop`, `MenuPositioner`, `MenuPopup`, `MenuContent`, `MenuChevron`, …                                    |
| `/menubar`         | `MenubarRoot`                                                                                                     |
| `/meter`           | `MeterRoot`, `MeterLabel`, `MeterValue`, `MeterTrack`, `MeterIndicator`, …                                        |
| `/navigation-menu` | `NavigationMenuRoot`, `NavigationMenuList`, `NavigationMenuItem`, `NavigationMenuLink`                            |
| `/number-field`    | `NumberFieldRoot`, `NumberFieldGroup`, `NumberFieldInput`, `NumberFieldDecrement`, `NumberFieldIncrement`, …      |
| `/otp-field`       | `OTPFieldRoot`, `OTPFieldInput`                                                                                   |
| `/popover`         | `PopoverBackdrop`, `PopoverPositioner`, `PopoverPopup`, `PopoverArrow`, `PopoverTitle`, …                         |
| `/preview-card`    | `PreviewCardLink`, `PreviewCardPositioner`, `PreviewCardPopup`, `PreviewCardArrow`, `PreviewCardContent`          |
| `/progress`        | `ProgressRoot`, `ProgressLabel`, `ProgressValue`, `ProgressTrack`, `ProgressIndicator`, …                         |
| `/radio-group`     | `RadioGroupRoot`, `RadioGroupIndicator`, `RadioGroupRadio`                                                        |
| `/range-calendar`  | `RangeCalendarDay`, `RangeCalendarContent`                                                                        |
| `/scroll-area`     | `ScrollAreaRoot`, `ScrollAreaViewport`, `ScrollAreaContent`, `ScrollAreaScrollbar`, `ScrollAreaCorner`            |
| `/select`          | `SelectLabel`, `SelectTrigger`, `SelectPositioner`, `SelectPopup`, `SelectContent`, …                             |
| `/separator`       | `Separator`                                                                                                       |
| `/slider`          | `SliderRoot`, `SliderLabel`, `SliderValue`, `SliderControl`, `SliderTrack`, …                                     |
| `/switch`          | `SwitchThumb`, `SwitchRoot`                                                                                       |
| `/tabs`            | `TabsElements`                                                                                                    |
| `/time-field`      | `TimeFieldInput`                                                                                                  |
| `/toast`           | `ToastViewport`, `ToastRoot`, `ToastContent`, `ToastTitle`, `ToastDescription`, …                                 |
| `/toggle-group`    | `ToggleGroupRoot`, `ToggleGroupItem`                                                                              |
| `/toggle`          | `Toggle`                                                                                                          |
| `/toolbar`         | `ToolbarRoot`, `ToolbarGroup`, `ToolbarButton`, `ToolbarLink`, `ToolbarInput`, …                                  |
| `/tooltip`         | `TooltipPositioner`, `TooltipPopup`, `TooltipArrow`, `TooltipContent`                                             |
| `/virtual-list`    | `VirtualListViewport`, `VirtualListTable`, `VirtualListList`, `VirtualListTableBody`, `VirtualListItem`, …        |
| `/icons`           | `Icon` and the glyphs                                                                                             |
| `/tokens`          | the token groups and the formulas over them                                                                       |
| `/looks`           | the shared looks and cases, and the token groups a contract lists (`themes`, `layered`)                           |
| `/conds`           | the conditions the looks are keyed with                                                                           |
| `/facts`           | what effect/ui/kit writes on each part                                                                            |
| `/vite`            | `effectUi`                                                                                                        |
| `/audit`           | `preset`, `hairline`: the options of `@kutur-kit/strict-css/Audit` for the package's pages                        |
| `/reset.css`       | the two rules a look cannot express                                                                               |
| `/strict.css`      | the compiled stylesheet, for an app with no plugin                                                                |

Each component has a second entry, its style module, with `.css` after its name: `/button.css` exports the recipe `Button` draws.

`/icons` draws the glyphs the components use, and `Icon`, which draws an app's own the same way: in a box as tall as the line of the text beside it.

### A field and a form

A Field is effect/ui/kit's `Field` around its drawn parts. `FieldInput` is an `Input` as the field's control: call it as you would `Input`, with `props: { value }` and `onUpdate`, which is given the event and not the text.

<!-- demo: packages/effect-ui/test/usage/field.ts -->

```ts
// Field: a label, an input, a description and an error as one stack. The error shows while the
// field is invalid.

import type { Html } from "effect/ui/html";

import {
  Field,
  FieldDescription,
  FieldError,
  FieldInput,
  FieldLabel,
  FieldRoot,
} from "@kutur-kit/ui/field";

export const Email = <Msg>(
  h: Html.H<Msg>,
  model: Readonly<{ email: string; invalid: boolean }>,
  typed: (email: string) => Msg,
) =>
  Field(h, {
    props: { invalid: model.invalid, described: true },
    view: (field) =>
      FieldRoot(h, field).children(
        FieldLabel(h, field).children("Email"),
        FieldInput(h, field, {
          props: { value: model.email },
          onUpdate: (event) => typed(event.value),
        }).attrs({ type: "email", name: "email", autocomplete: "email" }),
        FieldDescription(h, field).children("We only use it to sign you in."),
        FieldError(h, field)?.children("Enter an email address."),
      ),
  });
```

**Set `described: true` when you render `FieldDescription`.** Effect UI uses this flag to generate `aria-describedby`. Without it, the field fails to render with `Field: the description was drawn without the described prop`. TypeScript cannot catch this because both configurations expose the same parts.

A Form is effect/ui/kit's `Form` around `FormRoot`, which takes the form's parts as every root does. `FormActions` is the row of its buttons. A submit reports the values of the form's named controls, so each control whose value you read there has a `name`.

<!-- demo: packages/effect-ui/test/usage/form.ts -->

```ts
// Form: a column of fields over a row of actions. A submit reports the values of its named
// controls. Two components of one kind side by side each take a `key` in their options.

import type { Html } from "effect/ui/html";

import { Button } from "@kutur-kit/ui/button";
import { Field, FieldInput, FieldLabel, FieldRoot } from "@kutur-kit/ui/field";
import { Form, FormActions, FormRoot } from "@kutur-kit/ui/form";

export const Invite = <Msg>(
  h: Html.H<Msg>,
  model: Readonly<{ name: string; email: string }>,
  on: Readonly<{ typed: (name: "name" | "email", value: string) => Msg; submitted: Msg }>,
) =>
  Form(h, {
    onEmit: () => on.submitted,
    view: (form) =>
      FormRoot(h, form).children(
        Field(h, {
          key: "name",
          props: {},
          view: (field) =>
            FieldRoot(h, field).children(
              FieldLabel(h, field).children("Name"),
              FieldInput(h, field, {
                props: { value: model.name },
                onUpdate: (event) => on.typed("name", event.value),
              }).attrs({ name: "name", autocomplete: "name" }),
            ),
        }),
        Field(h, {
          key: "email",
          props: {},
          view: (field) =>
            FieldRoot(h, field).children(
              FieldLabel(h, field).children("Email"),
              FieldInput(h, field, {
                props: { value: model.email },
                onUpdate: (event) => on.typed("email", event.value),
              }).attrs({ type: "email", name: "email", autocomplete: "email" }),
            ),
        }),
        FormActions(h).children(
          Button(h, { variant: "solid", props: { type: "submit" } }).children("Send invite"),
        ),
      ),
  });
```

**Until its component is live, a form stays on the page.** `FormRoot` has `method="dialog"`: while the page has no script yet, if the script failed and while the instance waits for its Layer, the browser sends nothing and keeps what was typed. A press then does nothing and is not repeated later, so a page that loads slowly has to say that it is still loading.

To let the browser send the form until then, name the method in the chain, or as the `formmethod` of one submit button, which overrides the form's. A search form takes `.attrs({ method: "get", action: "/search" })`, also in an instance that waits for its Layer. This puts the values that the form sends into the address. For `.attrs({ method: "post", action: "/subscribe" })` the server needs a route at that address that handles the POST. It can answer with a page or with a 303 to the next one. Once the component is live, `Form` reports each submit and the browser sends none, so the app goes on from `onEmit`. A script that calls `form.submit()` on the element is the exception: it fires no `submit` event, so `Form` reports nothing and the method decides.

`dialog` closes a `<dialog>` element around the form. The Dialog, AlertDialog, Drawer and Popover of this package are not such elements. A `<dialog>` of your own that is open before the component is live closes when its form is sent.

`Form` reports in one message the values that the form would send, except files. Leave the `name` off a password: this keeps the value out of that message, and the browser does not send it either. An `onUpdate` that reports the value still puts it into your own messages, and a message log that the app provides records them. Carry the value as `Schema.Redacted` in your messages and your model.

Components of one kind side by side, as two `Field`s in one form, each take a `key` in their options. Without one, effect/ui logs `renders two children at Field[]` and leaves the whole form out of the page; the types do not say so. A `key` chained on what a draw function returns keys that element, not a component.

### A button that waits

A browser takes the focus from a button that turns `disabled`, and Enter and Space no longer reach it. Pass `focusableWhenDisabled: true` beside `disabled` for such a button. It then has `aria-disabled` in place of `disabled`, keeps the focus and cancels its presses.

<!-- demo: packages/effect-ui/test/guide/saving.ts -->

```ts
// A form whose button its own press disables, while the save runs. The button keeps the focus, so
// Enter sends the form again once the save is done. The field is read-only meanwhile.

import { Button } from "@kutur-kit/ui/button";
import { Field, FieldInput, FieldLabel, FieldRoot } from "@kutur-kit/ui/field";
import { Form, FormActions, FormRoot } from "@kutur-kit/ui/form";
import { Schema } from "effect";
import { Command, UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

const Message = UiSchema.TaggedEnum({
  Typed: { name: Schema.String },
  Submitted: {},
  Saved: { name: Schema.String },
});

/** The save, which the app provides with `SaveName.toLayer`. */
export class SaveName extends Command.Service<SaveName>()("profile/SaveName", {
  args: { name: Schema.String },
  success: Message,
}) {}

export const Profile = Html.component({
  name: "Profile",
  model: Schema.Struct({
    name: Schema.String,
    saving: Schema.Boolean,
    saved: Schema.NullOr(Schema.String),
  }),
  message: Message,
  // Leaving the page cancels the save, so the form that Back brings back waits for none.
  restore: (model) => ({ ...model, saving: false }),
}).make({
  init: () => ({ name: "", saving: false, saved: null }),

  update: {
    Typed: ($, { name }) => $.evolve({ name }),
    // A script's `requestSubmit()` does not go through the button.
    Submitted: ($) =>
      $.model.saving
        ? $.model
        : $.evolve({ saving: true }).run(SaveName.make({ name: $.model.name })),
    Saved: ($, { name }) => $.evolve({ saving: false, saved: name }),
  },

  view: (h, model) =>
    Form(h, {
      onEmit: () => Message.Submitted(),
      view: (form) =>
        FormRoot(h, form).children(
          Field(h, {
            props: {},
            view: (field) =>
              FieldRoot(h, field).children(
                FieldLabel(h, field).children("Name"),
                FieldInput(h, field, {
                  props: { value: model.name },
                  onUpdate: ({ value }) => Message.Typed({ name: value }),
                })
                  .attrs({ name: "name", autocomplete: "name" })
                  .attr("readonly", model.saving ? "" : undefined),
              ),
          }),
          FormActions(h).children(
            Button(h, {
              variant: "solid",
              props: { type: "submit", disabled: model.saving, focusableWhenDisabled: true },
            }).children(model.saving ? "Saving…" : "Save"),
            h.output.children(model.saved === null ? "" : `Saved as ${model.saved}.`),
          ),
        ),
    }),
});
```

Pass the pair to every button that its own press can disable: one that waits, and one such as "Remove" at the last row. Leave other disabled buttons native. They stay out of the tab order. With `focusableWhenDisabled: true`, a click handler chained on the button throws at render. Send the message from `onPress` or from the form's submit.

Under a router, a model that waits for a Command of its `update` needs a `restore` such as the example's: leaving the page cancels the save, and Back brings the saved model back without starting the save again, so a restored `saving: true` would never end.

**In a form:**

- Ignore a second submit in `update`. A script's `requestSubmit()` and another submit button do not go through this one.
- Do not disable the `Fieldset` around the button while it waits: that disables the button natively, and the focus is lost. Make the text inputs read-only instead, as the example does with `.attr("readonly", model.saving ? "" : undefined)`. `undefined` removes the attribute.
- Leave a submit button native if the server renders it disabled: before the page's script runs, `aria-disabled` stops no submit, and the method decides whether the browser sends the form. A `FormRoot` has `dialog` by default, which sends nothing, and a `<form>` of your own has `get`. [A field and a form](#a-field-and-a-form) says how to set another, also for one button.

**As a trigger:** turn the component's trigger off too. The button cancels only its own press, and a trigger that is on can still ask for its popup or open the file picker. With `button` as the `Button` that has the pair:

- `Menu` and `FileDrop` take `disabled` in their `props`.
- `popover.trigger` takes it beside `element`: `popover.trigger({ element: button, disabled: loading })`.
- `Dialog`, `AlertDialog` and `Drawer` have no such prop. Their trigger reads `disabled` from the element it is given, so chain it on the `Button`: `dialog.trigger(button.disabled(loading))`. The button is still drawn with `aria-disabled`.

**As a detached trigger**, the button's `part`:

- Give a `DialogTrigger` no `onPress` while the button waits: `DialogTrigger(h, { element, props: { open }, onPress: loading ? undefined : onPress })`. With one, the view throws when the button starts to wait, and effect/ui leaves the component out of the page.
- Do not make a waiting button a `MenuTrigger` or a `PopoverTrigger`. Both take `aria-disabled` off the button, and their own `disabled` is the native one, which loses the focus. A `MenuTrigger` with an `onPress` also throws. Draw the button with `menu.trigger` or `popover.trigger` instead.

**In a popup:** do not give the button to the `close` part of a `Dialog`, `AlertDialog`, `Drawer` or `Popover`. That part cannot be turned off: each press sends `RequestedClose`, also with `.disabled(true)` chained. Send a message of your own from the button's `onPress`. If the popup has to stay open while the button waits, ignore `RequestedClose` in `update` too: Escape still sends it.

### A select and a menu

A Select and a Menu are controlled: `open` is a prop, and the app holds it. effect/ui/kit asks for a change with `RequestedOpen` and `RequestedClose`, and draws nothing open until the app passes `open: true` back. The value of a Select is a prop too, which the app sets when the select emits `Picked`.

Each component emits its own events, and `onEmit` names every one: one the app has no use for returns `undefined`.

| Component | Emits                                                                                             |
| --------- | ------------------------------------------------------------------------------------------------- |
| `Select`  | `RequestedOpen`, `RequestedClose`, `Picked` (`value`), `Settled`                                  |
| `Menu`    | `RequestedOpen`, `RequestedClose`, `Picked` (`value`), `Highlighted`, `Settled`, `RequestedQuery` |
| `Tabs`    | `Selected` (`value`)                                                                              |

Give the component an `items` array with a `value` and `label` per item. Effect UI uses these for keyboard navigation, typeahead and the select trigger. Chain the rendered items onto `SelectContent` or `MenuContent`. `SelectItem` takes the whole item and displays its label. `MenuItem` takes the value. Add the label and any shortcut as children.

A key that opens a Menu, a Select or a Popover from its trigger first brings the trigger into view. Someone who tabs to a button, scrolls on and presses Enter gets the popup beside the button, with the focus in it. For a ContextMenu, the trigger is the area. For a Combobox and an Autocomplete, it is the input or the arrow button, whichever has the focus. With `multiple`, chips on the lines above the input may stay out of sight. A click that no pointer made, as an assistive technology's, counts as a key. So does a `contextmenu` event on the area whose `pointerType` is the empty string. Nothing scrolls to the arrow button where such a click on it leaves the focus elsewhere.

The page and each scrolling box around the trigger scroll at once and no further than needed, with the browser's own `scrollIntoView`. Nothing scrolls to a trigger whose middle shows. For a trigger larger than the window, that is the middle of the part in the window. Set `scroll-padding` where a sticky header covers a part of the page. There the page may move for a trigger that shows but has `pointer-events: none`.

This package scrolls for nothing else. A pointer is on the trigger already. An app that opens a popup by its state scrolls to it first where that is wanted. The page may still move: effect/ui/kit scrolls to an option or focuses a day as some popups open. See [Popups out of sight](#popups-out-of-sight).

<!-- demo: packages/effect-ui/test/usage/select.ts -->

```ts
// Select: a field that is pressed, and a raised list of options. `SelectContent` draws the popup
// in its positioner, and returns the popup for the items.

import type { Html } from "effect/ui/html";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectLabel,
  SelectTrigger,
} from "@kutur-kit/ui/select";

const regions = [
  { value: "fra1", label: "Frankfurt" },
  { value: "iad1", label: "Washington, D.C." },
  { value: "hnd1", label: "Tokyo", disabled: true },
] as const;

export const Region = <Msg>(
  h: Html.H<Msg>,
  model: Readonly<{ open: boolean; region: string | null }>,
  on: Readonly<{ opened: Msg; closed: Msg; picked: (region: string) => Msg }>,
) =>
  Select(h, {
    props: {
      open: model.open,
      value: model.region,
      items: regions,
      placeholder: "Pick a region",
      sideOffset: 6,
    },
    onEmit: {
      RequestedOpen: () => on.opened,
      RequestedClose: () => on.closed,
      Picked: (event) => on.picked(String(event.value)),
      Settled: () => undefined,
    },
    view: (select) =>
      h.div.children(
        SelectLabel(h, select).children("Region"),
        SelectTrigger(h, select),
        SelectContent(h, select).children(regions.map((item) => SelectItem(h, select, item))),
      ),
  });
```

<!-- demo: packages/effect-ui/test/usage/menu.ts -->

```ts
// Menu: a raised list of actions beside its trigger, which takes a `Button` with a chevron in its
// end cap. The menu is told its items, and each drawn item names its own.

import type { Html } from "effect/ui/html";

import { Button } from "@kutur-kit/ui/button";
import {
  Menu,
  MenuChevron,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuShortcut,
} from "@kutur-kit/ui/menu";

const actions = [
  { value: "rename", label: "Rename" },
  { value: "duplicate", label: "Duplicate" },
  { value: "delete", label: "Delete" },
] as const;

export const Actions = <Msg>(
  h: Html.H<Msg>,
  open: boolean,
  on: Readonly<{ opened: Msg; closed: Msg; picked: (action: string) => Msg }>,
) =>
  Menu(h, {
    props: { open, items: actions, align: "start", sideOffset: 6 },
    onEmit: {
      RequestedOpen: () => on.opened,
      RequestedClose: () => on.closed,
      Picked: (event) => on.picked(event.value),
      Highlighted: () => undefined,
      Settled: () => undefined,
      RequestedQuery: () => undefined,
    },
    view: (menu) =>
      h.div.children(
        menu
          .trigger({ element: Button(h, { icon: "end", active: menu.open }).id("actions") })
          .children("Actions", MenuChevron(h, menu)),
        MenuContent(h, menu).children(
          MenuItem(h, menu, { value: "rename" }).children("Rename", MenuShortcut(h).children("F2")),
          MenuItem(h, menu, { value: "duplicate" }).children("Duplicate"),
          MenuSeparator(h, menu),
          MenuItem(h, menu, { value: "delete" }, { danger: true }).children("Delete"),
        ),
      ),
  });
```

### Elements that share a variant

Pass `variant` and `size` to `TabsElements` once for the list, tabs and indicator. Choose `"segment"` for a raised selection or `"line"` for an underline.

Keyboard focus scrolls a partially hidden tab clear of the faded edges. Wheel and touch scrolling remain independent of selection. The tab uses its single Effect UI `onMount` slot for focus handling. Attach any additional mount to a wrapper.

<!-- demo: packages/effect-ui/test/usage/tabs.ts -->

```ts
// Tabs: panels behind a list of tabs. `TabsElements` takes the `variant` the list, each tab and
// the indicator share, once: `segment`, the default, or `line`.

import type { Html } from "effect/ui/html";

import { Tabs, TabsElements } from "@kutur-kit/ui/tabs";

const sections = [
  { value: "overview", label: "Overview", text: "Two deployments today." },
  { value: "logs", label: "Logs", text: "No errors in the last hour." },
] as const;

export const Sections = <Msg>(
  h: Html.H<Msg>,
  value: string | null,
  selected: (value: string) => Msg,
) =>
  Tabs(h, {
    props: { value, tabs: sections.map((section) => ({ value: section.value })) },
    onEmit: { Selected: (event) => selected(event.value) },
    view: (tabs) => {
      const ui = TabsElements(h, tabs, { variant: "line" });

      return ui.root().children(
        ui
          .list()
          .attr("aria-label", "Project")
          .children(
            sections.map((section) => ui.tab(section).children(section.label)),
            ui.indicator(),
          ),
        sections.map((section) => ui.panel(section.value)?.children(h.p.children(section.text))),
      );
    },
  });
```

A group that changes how what it holds is drawn says so by itself: `AvatarGroup(h, { stacked: true })` overlaps the avatars in it, and an `AvatarRoot` takes no option for it. A size is set once on a root, as `FieldRoot`, `ToolbarRoot` and `NumberFieldRoot` take it, and the controls inside follow.

### A setting and a disclosure

A switch is a setting that takes effect as it is pressed. Its label is a `<label>` whose `for` names the id given to `SwitchRoot`, so a screen reader reads the label as the switch's name.

<!-- demo: packages/effect-ui/test/usage/switch.ts -->

```ts
// Switch: a setting that is on or off the moment it is pressed, with its label beside it.

import type { Html } from "effect/ui/html";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import { choice } from "@kutur-kit/ui/looks";
import { Switch, SwitchRoot } from "@kutur-kit/ui/switch";

export const Notifications = <Msg>(h: Html.H<Msg>, on: boolean, toggled: (on: boolean) => Msg) =>
  Switch(h, {
    props: { checked: on },
    onToggle: (event) => toggled(event.checked),
    view: (parts) =>
      Style.on(h, "div", choice.row).children(
        SwitchRoot(h, parts).attr("id", "notify"),
        Style.on(h, "label", choice.label).attr("for", "notify").children("Notifications"),
      ),
  });
```

A collapsible opens and closes the panel under its trigger. `CollapsiblePanel` returns `undefined` once the panel has closed, so its children are chained with `?.`.

<!-- demo: packages/effect-ui/test/usage/collapsible.ts -->

```ts
// Collapsible: one row that opens and closes the panel under it. The panel is `undefined` once
// it has closed.

import type { Html } from "effect/ui/html";

import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleRoot,
  CollapsibleTrigger,
} from "@kutur-kit/ui/collapsible";

export const Details = <Msg>(h: Html.H<Msg>, open: boolean, toggled: (open: boolean) => Msg) =>
  Collapsible(h, {
    props: { open },
    onEmit: { Toggled: (event) => toggled(event.open), Settled: () => undefined },
    view: (collapsible) =>
      CollapsibleRoot(h, collapsible).children(
        CollapsibleTrigger(h, collapsible).children("Build details"),
        CollapsiblePanel(h, collapsible)?.children(
          h.p.children("Built in 41 seconds from the main branch."),
        ),
      ),
  });
```

### A caller's override

Create a `Part.override` in a `*.css.ts` file and pass it as `style`. Import `parts` from the component’s style module. Each contract identifies one element, so TypeScript rejects a button override on a switch. The compiler checks every variant combination, even if your current view uses just one.

| Target                                            | Option       | Contract                                           |
| ------------------------------------------------- | ------------ | -------------------------------------------------- |
| Button                                            | `style`      | `parts.button` from `@kutur-kit/ui/button.css`     |
| Select trigger                                    | `style`      | `parts.trigger` from `@kutur-kit/ui/select.css`    |
| Input wrapper                                     | `style`      | `parts.frame` from `@kutur-kit/ui/input.css`       |
| Input or FieldInput control                       | `inputStyle` | `parts.input` from `@kutur-kit/ui/input.css`       |
| DateFieldInput, TimeFieldInput or DatePickerInput | `inputStyle` | `dateInput` from `@kutur-kit/ui/date-field.css`    |
| Scrollbar thumb                                   | `thumbStyle` | `parts.thumb` from `@kutur-kit/ui/scroll-area.css` |

A popup arrow can face either axis. Its override must satisfy both `parts.arrowBlock` and `parts.arrowInline`. For text color overrides, declare the matching fill with `Surface.own` so contrast can be checked on solid variants. Use the longhands named in the error message when a shorthand fails, such as `paddingInline` and `paddingBlock` for `padding`.

<!-- demo: packages/effect-ui/test/guide/restyle.css.ts -->

```ts
// A style module of the app: overrides of a Button, each made for its contract, and a variant of
// the app's own over it.

import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Surface from "@kutur-kit/strict-css/Surface";
import * as Token from "@kutur-kit/strict-css/Token";
import { hover } from "@kutur-kit/ui/conds";
import { color, tone } from "@kutur-kit/ui/tokens";

import { parts } from "@kutur-kit/ui/button.css";

/**
 * What a caller of `Button` may set: the button's contract. An override made for it is a
 * `Button`'s alone: another component's `style` refuses it.
 */
const contract = parts.button;

/** A one-off: it replaces a key of the element it is given to, in every state. */
export const wide = Part.override(contract, Look.make({ inlineSize: "100%" }));

/** A tone of the app's own: two tokens, and every variant draws with them, hover included. */
export const violet = Part.override(
  contract,
  Token.theme(tone, {
    base: Css.lightDark("#7c3aed", "#a78bfa"),
    on: Css.lightDark("#ffffff", "#0a0a0a"),
  }),
);

/** Over the ghost variant: the label alone, in the accent, underlined under the pointer. */
export const link = Part.override(
  contract,
  Look.merge(
    Surface.own({ label: "link", fill: "transparent", ink: color.ring }),
    Look.make({
      minInlineSize: 0,
      minBlockSize: 0,
      paddingInline: 0,
      textDecorationLine: { rest: "none", [hover]: "underline" },
    }),
  ),
);

/** What a caller of the app's link button may still set: the contract, less what `link` set. */
export const linkPart = Part.narrow(contract, link);
```

<!-- demo: packages/effect-ui/test/guide/restyle.ts -->

```ts
// Restyling: a one-off, a tone of the app's own, a variant of the app's own, and a button's look
// on a link.

import type * as Part from "@kutur-kit/strict-css/Part";
import type { Html } from "effect/ui/html";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import * as Override from "@kutur-kit/strict-css/Override";
import { Button, type ButtonOptions } from "@kutur-kit/ui/button";

import { link, type linkPart, violet, wide } from "./restyle.css.ts";

import { button } from "@kutur-kit/ui/button.css";

/** What the app's link button takes: a `Button`'s options, with an override for what is left. */
export type LinkButtonOptions<Msg, R = never> = Omit<ButtonOptions<Msg, R>, "variant" | "style"> & {
  readonly style?: Part.OverrideOf<typeof linkPart>;
};

/** The app's own button: the library's, with one more look. A function, as the library's is. */
export const LinkButton = <Msg, R = never>(
  h: Html.H<Msg>,
  options: LinkButtonOptions<Msg, R> = {},
) =>
  // The two overrides as one. They share no key: the caller's was made for the narrowed contract.
  Button(h, { ...options, variant: "ghost", style: Override.compose(link, options.style) });

export const Footer = <Msg>(
  h: Html.H<Msg>,
  on: Readonly<{ saved: Msg; upgraded: Msg; signedOut: Msg }>,
) =>
  h.div.children(
    Button(h, { variant: "solid", style: wide, onPress: on.saved }).children("Save changes"),
    Button(h, { variant: "soft", style: violet, onPress: on.upgraded }).children("Upgrade"),
    LinkButton(h, { onPress: on.signedOut }).children("Sign out"),
    // A recipe draws another element too, with every prop named: a link that reads as a button.
    Style.on(h, "a", button, {
      props: {
        variant: "ghost",
        tone: undefined,
        size: "sm",
        icon: undefined,
        active: undefined,
        disabled: undefined,
      },
    })
      .attr("href", "/docs")
      .children("Docs"),
  );
```

Controls reserve `boxShadow` for their edges. Change `layers.edge` for the resting shadow and `focusColor.ring` for the focus outline. Toasts use text-colored rings with a halo matching their fill so focus remains visible over page content. Contracts also reserve properties the component sets inline, such as a popup’s position. For numbers computed at runtime, define a dynamic prop in your own recipe.

### An element of your own

An element of the app's own is drawn as the package draws its own: a recipe in a style module, made of the shared looks, and a view function that takes `h` and an override.

<!-- demo: packages/effect-ui/test/guide/card.css.ts -->

```ts
// A style module of the app: an element of its own, drawn as the library draws its own. One
// recipe an element, made of a shared look, with a contract for a caller's override.

import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import { surface, themes } from "@kutur-kit/ui/looks";
import { space } from "@kutur-kit/ui/tokens";

/**
 * The card's contract, named by its key: an element no part owns, where a caller sets any key and
 * themes the package's groups. An override made for it is the card's alone.
 */
export const cardPart = Part.make("app/Card", Part.noFacts, { tokens: themes });

/** A card on the page. */
export const card = Recipe.make(cardPart, {
  base: Look.merge(
    surface.card,
    Look.make({ display: "grid", gap: space.x2, paddingBlock: space.x5, paddingInline: space.x5 }),
  ),
});
```

<!-- demo: packages/effect-ui/test/guide/card.ts -->

```ts
// An element of the app's own: a view function that takes `h` and an override, and returns the
// element for its caller to chain on, as the library's do.

import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type { Html } from "effect/ui/html";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import { text } from "@kutur-kit/ui/looks";

import { card } from "./card.css.ts";

/** A card on the page. Chain its children on it. */
export const Card = <Msg>(h: Html.H<Msg>, options: Recipe.Options<typeof card> = {}) =>
  Style.on(h, "section", card, { override: options.style });

export const Plan = <Msg>(h: Html.H<Msg>) =>
  Card(h).children(
    Style.on(h, "h2", text.title).children("Pro"),
    Style.on(h, "p", text.muted).children("Unlimited projects, and a team of ten."),
  );
```

### Tokens and themes

Import token groups from `@kutur-kit/ui/tokens`, reusable looks from `@kutur-kit/ui/looks` and conditions from `@kutur-kit/ui/conds` in your style modules. Use the exported `hover` condition to avoid sticky hover styles on touch devices.

Each group is labelled by its export (`palette`, `tone`). A label is no id: `@kutur-kit/strict-css` gives each group an id from its definition as written, so an app's own `palette` is another group, which its themes and contracts reach alone, and a sentence names a token by its label (`palette.fg`). The types tell an app's `palette` from this package's by their tokens and the types of their defaults, so `Token.theme(palette, { accent: brand.accent })` of an app's own `brand` labelled `palette` is taken. A contract and an override still know a group by its label in the types: `Part.override(parts.button, Token.theme(tone, ...))` with an app's own `tone` passes the types and is refused by the build, whose sentence names the `tone` the contract lists and the one themed, each by the file it was made in. A merge of a theme of each of two groups of one label is a type error that says to give one of them another label.

| Group        | Made by          | Holds                                                                                                    |
| ------------ | ---------------- | -------------------------------------------------------------------------------------------------------- |
| `palette`    | `Token.vars`     | the page's colors, each a `light-dark()` pair; forced colors draw the user's in their place              |
| `corners`    | `Token.vars`     | `radius`, the corner of a control: every other corner is derived from it                                 |
| `scale`      | `Token.vars`     | `density` for control heights and `motion` for durations                                                 |
| `type`       | `Token.vars`     | the two typefaces and the two weights quiet text takes                                                   |
| `tone`       | `Token.vars`     | the two colors a toned control draws with, which a control sets on itself                                |
| `box`        | `Token.vars`     | the measures of one size of control, which `sizes` sets on what holds controls                           |
| `ground`     | `Surface.ground` | the page's surface: the fill an element lies on, which a focus ring's gap reads, and the page's ink      |
| `layers`     | `Token.local`    | the edge of a control's shadow, which a hover strengthens                                                |
| `focusColor` | `Token.vars`     | `ring`, the focus ring's color: a wrong field themes it with the danger color, a surface near it another |
| `device`     | `Token.consts`   | what the pointer and the screen ask of every control                                                     |

`textSize` of `/tokens` is the type scale the package draws text at (`TypeScale.make` of `@kutur-kit/strict-css`): `xs` to `xl`, and `control`, a large control's. A text size of an app's own look is a size of a scale, `textSize.md` or one of the app's own `TypeScale.make`, or `box.font`, whose default and every theme are sizes of the scale. `font` holds the lines and weights of running text. What can hide or move an element that takes focus is the package's `Focus.shown` (`control.disabled`'s opacity, a control's press): an app's own look on a button, a link or an item writes those keys with `Focus.shown` too.

`surfaces` of `/looks` are the surfaces the package draws, made of `ground` with `Surface` of `@kutur-kit/strict-css`: the regions `raised` (a card, a popup, a dialog), `subtle` (a well) and `hovered` (a well under the pointer), which every element that names no `on` is read over, and `field`, a field's own fill (`Surface.own`), which what lies in a field names in `on`. Every fill the package paints is a surface: a control's fill and label are `Surface.own` (the `fills`, `held` and `toggled` cases, a mark's box, a segment, a highlighted item), a scrim, a track, a separator, a thumb and an arrow are `Surface.decor`, which holds no text, and a popover the engine would fill is `Surface.clear`. `disabled` of `/looks` is a recipe's flag, never a look drawn alone: `Contrast.inactive` at rest would exempt an element that is never disabled. A surface of the app's own is made the same way, `Surface.make(ground, { fill, ink })`, never with a theme of `ground`, and the scheme an app chooses for `<html>` is a case of `Surface.page(ground, { scheme })`. A region of one scheme is written as a surface that holds it, in an app of both schemes or of the other alone: the build reads it and what lies on it in that scheme alone. Under forced colors the browser draws a surface of `ground` in the user's `Canvas` and `CanvasText`; a surface whose element is selected or highlighted draws `HighlightText` on `Highlight` there with `forced: Forced.pair("highlight")` of `@kutur-kit/strict-css/Forced`, as the package's own `fills.solid`, `list.highlighted`, `segments.on` and toggled cases do. A surface whose fill is clear at rest and painted in a state gives the pair by that state, `forced: { rest: Forced.pair("canvas"), [highlighted]: Forced.pair("highlight") }`: a pair at rest would draw every state in it, and is refused. A surface's id is the build's, from its definition, so an app's own `band` is its own whatever the package labels its surfaces; a surface the app writes as one of the package's, exported or written inline in a recipe, is the app's own and is not refused, as a region or as an own surface: a copy is refused only within one package (`SC123`). Where the package exports the surface, import it. What lies in such a surface names it in `on`, and sets no color of its own there but `Forced.as(color, "currentColor")`.

<!-- demo: packages/effect-ui/test/guide/band.css.ts -->

```ts
// A style module of the app: a region of the dark scheme, as a surface of the package's ground.
// Under forced colors the browser draws it in the user's Canvas and CanvasText.

import * as Surface from "@kutur-kit/strict-css/Surface";
import { ground } from "@kutur-kit/ui/tokens";

export const band = Surface.make(ground, {
  label: "band",
  fill: "#14101f",
  ink: "#f4f2ff",
  scheme: "dark",
});
```

Every element that may lie on the region, the package's controls among them, is then read in that scheme's half of each token and of the app's themes. In an app of the light scheme alone a brand of single colors is refused on a dark band (the solid button's `onAccent` on `accent`, a held toggle, a highlighted item): give each color its dark half with `Css.lightDark`, or theme the brand on the surface with `Surface.make`'s `theme`. A refusal read there names the band. `<html>` draws the ground: `Surface.page(ground, { scheme })` holds the page's scheme there, and a surface is never a case of it. A look writes no `colorScheme` of its own: a scheme is a region's, `Surface.make(ground, { fill, ink, scheme })`, so what lies on it is read over its fill in that scheme. A build checks the contrast of every look and recipe, the package's and the app's, over the fill each lies on, in the schemes the app draws (the plugin's option `schemes`) and under every theme the app makes: a brand whose colors fall below WCAG 2.2's ratio is refused at its line. The package states what its fills draw with `contrast` (a separator or a track is a `Surface.decor`, which holds no text; `Contrast.inactive` on `control.disabled`; `Contrast.nothing({ because })` on a checkbox's, a radio's and a switch's box while it is off, listed with its reason in the build's report), and the box draws a mark while it is on.

A theme is a look that sets tokens of a group, for the element it is drawn on and what that holds. An app draws it on `<html>`, on a region, or gives it as an override.

<!-- demo: packages/effect-ui/test/app/theme.css.ts -->

```ts
// A style module: an app's whole theme. A brand, two themes for regions, and the recipe of
// `<html>`.
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Surface from "@kutur-kit/strict-css/Surface";
import * as Token from "@kutur-kit/strict-css/Token";
import { page, themes } from "@kutur-kit/ui/looks";
import { corners, ground, palette, scale } from "@kutur-kit/ui/tokens";

/**
 * A green accent and a warmer page, in both schemes. Every formula over them follows. Under
 * forced colors the browser draws the user's palette in their place.
 */
export const brand = Token.theme(palette, {
  accent: Css.lightDark("#0b6b3a", "#3ddc84"),
  onAccent: Css.lightDark("#ffffff", "#04210f"),
  bg: Css.lightDark("#fcfcfa", "#0c0d0c"),
});

/** Rounder corners for one region, such as a marketing section. The brand around it stays. */
export const soft = Token.theme(corners, { radius: "1rem" });

/** Larger controls for a region with room to spare, such as a sign-up form. */
export const roomy = Token.theme(scale, { density: 1.125 });

/**
 * `<html>`: the page's colors and the brand, in the scheme an app stores. The build states both
 * schemes on the root, which the page follows where the app stores the system's; one the user
 * chose is a case of `Surface.page(ground, { scheme })`, which sets `colorScheme` over it. The server renders its class, so the first paint has it, and
 * the top layer inherits it.
 */
export const html = Recipe.make(Part.make("test-app/html", Part.noFacts, { tokens: themes }), {
  base: Look.merge(page.root, brand),
  variants: {
    scheme: Recipe.withDefault(
      {
        system: Look.empty,
        light: Surface.page(ground, { scheme: "light" }),
        dark: Surface.page(ground, { scheme: "dark" }),
      },
      "system",
    ),
  },
});

/** `<body>`: the size of the page's text. */
export const body = page.body;
```

<!-- demo: packages/effect-ui/test/app/theme.ts -->

```ts
// An app's theme in its head: the class of `<html>` and of `<body>`.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { body, html } from "./theme.css.ts";

/** The scheme an app stores: the system's, or one the user chose. */
export type Scheme = NonNullable<Recipe.Props<typeof html>["scheme"]>;

/**
 * Entries for the document's head: the page's colors, the scheme and the brand. A root component
 * whose model stores the scheme reads it from `$`: `head: ($) => [...head($.model.scheme)]`.
 */
export const head = (scheme: Scheme) => [Style.htmlClass(html, { scheme }), Style.bodyClass(body)];
```

A theme on a region reaches the controls in it and what they open: a popup is drawn where the view wrote it, so it inherits from there in the top layer too.

<!-- demo: packages/effect-ui/test/guide/region.css.ts -->

```ts
// A style module of the app: a region with two themes. A theme is a look, so it merges with the
// region's own.

import * as Look from "@kutur-kit/strict-css/Look";
import { space } from "@kutur-kit/ui/tokens";

import { roomy, soft } from "../app/theme.css.ts";

export const region = Look.merge(
  soft,
  roomy,
  Look.make({ display: "flex", flexWrap: "wrap", alignItems: "center", gap: space.x2 }),
);
```

<!-- demo: packages/effect-ui/test/guide/region.ts -->

```ts
// A theme on a region: the controls in it are rounder and larger, and so is what they open,
// since a popup is drawn where the view wrote it. The brand on `<html>` still reaches the region.

import type { Html } from "effect/ui/html";
import type * as View from "effect/ui/View";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { region } from "./region.css.ts";

export const Filters = <Msg, R>(h: Html.H<Msg>, controls: View.Content<Msg, R>) =>
  Style.on(h, "section", region).children(controls);
```

### Testing

Run the [Strict CSS browser audit](https://kit.kuturlabs.com/docs/packages/strict-css#the-audit) to check focus, control edges, target size, reflow, clipping, motion and forced colors. It also detects inline overrides and checks the rendered backgrounds against declared surfaces. Use `preset` from `@kutur-kit/ui/audit` for component-specific defaults, including the `hairline` setting. Run axe-core separately for text contrast, accessible names, roles and ARIA.

| `preset`           | Names                                                                                                                                                             |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hairline`         | The package's text fields, which rest at a faint edge on a fill of their own: outside forced colors the `Edge` rule asks them for a fill, not a 3:1 edge          |
| `settling`         | `data-starting-style` and `data-ending-style`, which effect/ui/kit puts on a popup or a panel while it enters or leaves: a run waits until neither is on the page |
| `states`           | `data-active`, `data-focused` and `data-today`, effect/ui/kit's states beside ARIA's, which forced colors must show                                               |
| `disabled`         | `[data-disabled]` marks an inactive part. Focus still checks reachable ARIA-disabled controls.                                                                    |
| `inline.sometimes` | What effect/ui/kit writes inline in some states only: the size of a list over its trigger, a tooltip positioner's padding and a filtered menu item's `display`    |

Create one host per page. Pass shared defaults in order, as in `Audit.layerVitest(page, { defaults: [EffectUiAudit.preset, own] })` or `Audit.layerPlaywright(page, { defaults: [EffectUiAudit.preset, own] })`. Shared selectors may match nothing. Selectors in a page-specific call such as `Audit.check({ root })` must match. Combining two host layers raises `SecondHost`. Providing `Audit.Defaults` directly replaces the preset.

With `@vitest/browser-playwright`, make each of `Audit.variations` a browser instance: light, dark, reduced motion, forced colors in each scheme, 320px wide and touch, a 320px phone whose coarse pointer asks for 44px targets.

<!-- demo: packages/effect-ui/test/guide/vitest.browser.config.ts -->

```ts
// Vitest's browser mode with `@vitest/browser-playwright`: each variation of the audit is a
// browser instance, so every test runs once in each.

import * as Audit from "@kutur-kit/strict-css/Audit";
import { effectUi } from "@kutur-kit/ui/vite";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [effectUi()],
  // Bundled before the first test, so Vite does not find the audit's page program, loaded when a
  // host layer is built, while a test runs and reload the page under it. effectUi() names what
  // the package's components and a compiled style module import.
  optimizeDeps: { include: ["@kutur-kit/strict-css/Audit"] },
  test: {
    include: ["test/browser/**/*.test.ts"],
    browser: {
      enabled: true,
      headless: true,
      instances: Audit.variations.map(({ name, context: { viewport, ...contextOptions } }) => ({
        browser: "chromium",
        name,
        viewport,
        provider: playwright({ contextOptions }),
      })),
    },
  },
});
```

A test builds the audit's host before it draws, so the host's recorder sees what moves, and `Audit.check` fails with the findings, each a class of its rule with what was measured. `Audit.run` gives them as data. The run also holds the page to what the package's looks state, as the plugin serves them (`Audit.layerStatementsServer()`); from Node it reads the build's `.vite/strict-css-statements.json` (`Audit.layerStatementsFile`).

<!-- demo: packages/effect-ui/test/browser/welcome.test.ts -->

```ts
// A page's own check in Chromium, as the documentation shows it: the page answers, and its look
// passes the audit in each variation the config runs.

import { layer } from "@effect/vitest";
import * as Audit from "@kutur-kit/strict-css/Audit";
import * as EffectUiAudit from "@kutur-kit/ui/audit";
import { Effect, Layer } from "effect";
import { BrowserHost } from "effect/ui/html";
import { expect } from "vitest";
import { page } from "vitest/browser";

import "@kutur-kit/ui/reset.css";

import { Welcome } from "../guide/welcome.ts";

const container = Effect.acquireRelease(
  Effect.sync(() => document.body.appendChild(document.createElement("div"))),
  (element) => Effect.sync(() => element.remove()),
);

// The audit in the test's page, from the package's preset: its fields, the attributes
// effect/ui/kit marks an entry or a state with, and what it writes inline in some states only.
// The page is held to what its looks state, as the plugin serves it.
const audited = Layer.mergeAll(
  Audit.layerVitest(page, { defaults: [EffectUiAudit.preset] }),
  Audit.layerStatementsServer(),
);

// Each test builds the layer, and with it a recorder of motion, before it draws.
layer(audited, { buildPerTest: true })("the welcome page", (it) => {
  it.effect("saves a name, and passes the audit", () =>
    Effect.gen(function* () {
      yield* BrowserHost.mountEffect(Welcome, {}, yield* container);

      yield* Effect.promise(() => page.getByRole("textbox", { name: "Name" }).fill("Ada"));
      yield* Effect.promise(() => page.getByRole("button", { name: "Save" }).click());
      yield* Effect.promise(() =>
        expect.element(page.getByRole("status")).toHaveTextContent("Saved as Ada."),
      );

      yield* Audit.check();
    }),
  );
});
```

From Playwright, `Audit.layerPlaywright(page)` puts the audit in every document the page opens. Build it before the first navigation. In Playwright Test, each variation is a project: `projects: Audit.variations.map(({ name, context }) => ({ name, use: context }))`; WebKit emulates no forced colors, so the forced-colors variations belong to Chromium or Firefox. `AuditFailed` names the page and the variation's media on its first line, and the example fails with `PageNotServed` where the server answers an error.

<!-- demo: packages/effect-ui/test/guide/playwright.ts -->

```ts
// The audit from Node, with the package's preset: Chromium opens the page at `url` once per
// variation, and the run fails with the findings of the first variation that has any, or with
// why the page did not open. The statements are the build's
// `.vite/strict-css-statements.json`, which the page is held to. `defaults` are the app's own
// options for every page, after the preset; a selector of them may match nothing.

import * as NodeServices from "@effect/platform-node/NodeServices";
import * as Audit from "@kutur-kit/strict-css/Audit";
import * as EffectUiAudit from "@kutur-kit/ui/audit";
import { Data, Effect, Layer } from "effect";
import { chromium, type Page } from "playwright";

/** The browser did not launch, open a page or navigate. */
export class BrowserFailed extends Data.TaggedError("BrowserFailed")<{
  readonly cause: unknown;
}> {
  override get message(): string {
    return `The browser failed: ${this.cause instanceof Error ? this.cause.message : String(this.cause)}`;
  }
}

/** The server answered the page with no document, or with an error status. */
export class PageNotServed extends Data.TaggedError("PageNotServed")<{
  readonly url: string;
  readonly status: number | null;
}> {
  override get message(): string {
    return `${this.url} answered ${this.status ?? "no document"}, so there is no page to audit.`;
  }
}

const failed = (cause: unknown) => new BrowserFailed({ cause });

// Built before the first navigation: the motion recorder is an init script, which runs in every
// document the page opens.
const auditing = (page: Page, statements: string, defaults: ReadonlyArray<Audit.Options>) =>
  Layer.mergeAll(
    Audit.layerPlaywright(page, { defaults: [EffectUiAudit.preset, ...defaults] }),
    Audit.layerStatementsFile(statements),
  );

export const audited = (
  url: string,
  statements: string,
  defaults: ReadonlyArray<Audit.Options> = [],
) =>
  Effect.gen(function* () {
    const browser = yield* Effect.acquireRelease(
      Effect.tryPromise({ try: () => chromium.launch(), catch: failed }),
      (launched) => Effect.promise(() => launched.close()),
    );

    for (const { context } of Audit.variations) {
      const page = yield* Effect.acquireRelease(
        Effect.tryPromise({ try: () => browser.newPage(context), catch: failed }),
        (opened) => Effect.promise(() => opened.close()),
      );

      yield* Effect.gen(function* () {
        yield* Effect.tryPromise({ try: () => page.goto(url), catch: failed }).pipe(
          Effect.filterOrFail(
            (response) => response?.ok() === true,
            (response) => new PageNotServed({ url, status: response?.status() ?? null }),
          ),
        );

        yield* Audit.check();
      }).pipe(Effect.provide(auditing(page, statements, defaults)));
    }
  }).pipe(Effect.scoped, Effect.provide(NodeServices.layer));
```

For a single ToggleGroup, import `toggleGroup` from `@kutur-kit/ui/audit` and run `yield* Audit.checkGroup(toggleGroup)` with a Playwright host. Use `segmentedTabs` for a segmented tab list. Both check corners, gaps and painted overlap at rest and during hover, focus and press. Scroll the controls into view first. Run the audit on an isolated page because it changes focus and selection.

Both presets check the tab stop, arrow keys, selection, text collisions and movement during interactions. They click each member after the keyboard checks. Use `pointer: "touch"` with a touch-enabled context for taps. Call `Audit.auditGroup` to see which inputs ran, including any skipped disabled targets. Set `states: "rest"` and omit `sequence` for a static check.

- Segmented tabs support Enter and Space and allow arrow keys to reach disabled tabs. The list can scroll horizontally to reveal the focused tab. The selected tab must control a visible panel labelled by that tab. Supply `panelText` in tab order to verify its content.
- ToggleGroup uses Space and allows zero or one pressed button. For independent toggles, use `Audit.checkGroup({ ...toggleGroup, selection: "multiple" })`.
- Use `root: "#alignment"` to select one group, `count: 3` to require three members, `axis: "column"` for vertical controls and `preserve: ["#title"]` to catch a nearby heading moving. A sequence such as `[{ click: "#centre" }, { hover: "#left" }]` checks a particular path before the keyboard and click checks.

Audit each state a page has: open a dialog or a list, then run the audit with `root` set to it. A modal surface covers the page behind it, so the audit keeps to the root.

### Lint

The `/effect-ui` preset of `@kutur-kit/oxc` reports what the types cannot see in an app that draws this package: a part applied to a bare element where the package has a drawn function (`dialog.popup(h.div)`), a `trigger` or a `close` on a bare element in place of a `Button`, a hover condition that holds on a device with no pointer to hover with, and an import of effect/ui's internals. Extend it beside `/strict-css`.

## Limitations

- **The build takes the package's statements about the page as written.** A field's icon, its clear button and a chip's remove button say with `on` that they lie on the field's or the chip's own fill; a dialog's and a drawer's viewport, a popover's backdrop and a drawer's swipe area, each fixed with no fill, that they lie on the page; a list's mark that it lies on a raised surface or a highlighted item; a decor that no text lies on it; `Contrast.nothing({ because })` and `Contrast.inactive` what a control's colors draw; a popup's and a dialog's raised surface, with `on: Surface.unknown`, that it lies over the page as a layer, so its far shadow covers what is beside it as the page stacks it; a frame's input with `Focus.delegated` and `focus: { within }` that the frame around it draws its ring. strict-css's build does not read the page yet, so a false statement passes it. The audit of `@kutur-kit/strict-css/Audit` holds the drawn page to them, with the statements the plugin serves or the build writes; `Focus.delegated`'s `focus: { within }` it does not hold yet. The components' audit and the gallery's run it in every variation.
- **A popup that holds the focus only until it moves to its first control keeps the browser's ring.** The package's popups write no outline, so a popup focused by a script after a key press shows the browser's own ring for a moment, where it showed none before.
- **Under forced colors a selected or highlighted item is `HighlightText` on `Highlight`, a danger fill among them.** A solid fill of the danger tone draws the selection's colors there, as every solid fill does: the tone is a variant the pair does not read. Its ring inside it is `HighlightText`.
- **A link takes the text's color.** `PreviewCardLink` is drawn in `color.fg`: the build reads the link's color where the engine would draw LinkText, and a color inherited from the text around it is no color it can read.

- **An app with no plugin draws the package and makes no override for it.** It imports the compiled modules and links `@kutur-kit/ui/strict.css`. The tokens and the contracts exist while styles are built, so an app's own style module that reads one needs the plugin.
- **`described: true` is checked when the field is drawn.** See [A field and a form](#a-field-and-a-form).
- **What effect/ui/kit writes on a part is declared by hand.** `/facts` lists the states, the inline properties and the custom properties of the parts the components draw. The package's tests hold each state and each custom property to the JavaScript of the effect that is installed, and its browser tests fail where a look sets a property a part writes inline. An element is built with no inline declaration its part's facts leave out: a property a release of effect starts to write inline is a `StyleError` (`Resealed`, with the style the element held) in the state that writes it, and that view is left out of the page.
- **An inline style effect/ui/kit writes in some states only is in a part's facts as `sometimes`.** A Select's popup over its trigger, a Collapsible's panel while a change is instant, a Tooltip's positioner, a ScrollArea's thumb and a VirtualList's rows get such styles. The part's contract refuses those keys to a caller, and the inline style wins over the recipe's value where both are set. The audit's `Inline` rule reports such a property where a look sets it too, unless `inline.sometimes` names it: `preset` names those the package's looks set.
- **A part that writes an inline style is given where the element is drawn, with a recipe whose contract lists what it writes.** A context menu's area is an app's own element: `Style.on(h, "div", area, { part: menu.trigger })`, with `area` a recipe of a contract made of `contextArea` of `/facts`. Applied to a drawn element, or drawn with a look, it is refused as `Resealed`. An app's own facts for a part of effect/ui/kit are held the same way for what the part writes inline. A state they name that the part never writes is refused by nothing.
- **An override is for every width.** strict-css has no condition for a viewport below a width, so an override that holds on a narrow screen alone states the wide screen's value under `Cond.minWidth`.
- **Only lint keeps a view to a drawn function where one exists.** `dialog.popup(h.div)` draws a bare `<div>`, with none of the component's look. The rule reads the direct form: a part kept in a variable or taken from a parts object given to a helper is not seen.
- **Toasts lie stacked behind the front one** until the pointer or the keyboard is on the stack, or a finger taps it. The audit's `Focus` rule reports the ones behind as covered: audit a page with its toasts spread.
- **A calendar's month arrow loses the focus at `min` and `max`.** effect/ui/kit sets the native `disabled` on the previous and next arrows of `Calendar`, `RangeCalendar` and `DatePicker` there, so the press that shows the last month leaves the keyboard without a focused control in Chromium, Firefox and WebKit. Effect fixed this after 4.2.2 ([Effect-TS/effect#12434](https://github.com/Effect-TS/effect/pull/12434)), so the limit ends with the release that has the fix. Until then, PageUp and PageDown on a day turn the months and keep the focus. A view that draws the calendar's elements itself can put a `Button` in an arrow's place, with the props of [A button that waits](#a-button-that-waits) and a message that sets `month`.
- **WebKit before Safari 18.2 shows its own scrollbars in a ScrollArea**, beside the drawn ones: effect/ui/kit hides them with `scrollbar-width: none`, which those versions do not read.
- **Only a popup in this package's positioner brings its trigger into view.** Draw it with a function such as `SelectContent` or `SelectPositioner`. The positioner holds an empty `<span hidden>` for this before its other children. The span finds the trigger by the `aria-controls` and `aria-expanded` that effect/ui/kit sets on it, and the area of a ContextMenu by the `data-menu-context` and `data-menu-active` it sets there, so leave these as they are. A view that builds the object a positioner reads puts `openMethod` in it, and `transitionStatus` for a Menu, a ContextMenu and a Select. Without `openMethod`, this package does not scroll to the trigger. effect/ui/kit can still scroll to an option.
- **A popup that the app opens soon after a key may count as the key's.** effect/ui/kit reports the key as what opens a Menu, a ContextMenu, a Select or a Popover until the one the key opened has finished closing and emits `Settled`. Where the app turned the key's `RequestedOpen` down, it does so until the trigger loses the focus. The page scrolls to the trigger of a popup that the app opens by its state before that. For a Combobox and an Autocomplete, effect/ui/kit reports what it read the last request to open one as, also a request that the app turned down, until the next request from the field. It reads a key as the keyboard's, and text that is typed, pasted or dropped into the input. The page scrolls to the input or the arrow button of one that the app opens while the focus is on it.
- **A box that snaps may rest past the trigger.** With `scroll-snap-type`, the browser goes from the place that shows the trigger to the nearest place the box rests at. Give the trigger a `scroll-snap-align` of its own to have it rest there.
- **A frame that is out of sight stays there** while the trigger is in view in the frame's own document.

### Popups out of sight

This package does not change what effect/ui/kit 4.2.2 does with a popup in these cases:

- **The app opens it by its state.** It opens beside its trigger, wherever that is, also over a modal dialog. This package does not scroll to the trigger, except for a popup that counts as a key's, as [Limitations](#limitations) says of one that opens soon after a key. effect/ui/kit still moves the page for some. It focuses a day in a DatePicker, and the browser scrolls there. It can scroll to the option that is highlighted as the list of a Combobox or an Autocomplete first shows, as the first one is with `autoHighlight: "always"`, unless the list is `virtualized`. Where an option of a Select had the focus as the Select last closed, as after a key opened it, effect/ui/kit brings that option into view as the app opens the Select again, until the trigger loses the focus once the Select has closed.
- **A key opens a DatePicker.** Its parts do not say whether its trigger or the app opened it. The browser scrolls to the day that takes the focus, which may leave the field itself out of sight.
- **A click that no pointer made on the arrow button opens a Combobox, and the focus stays elsewhere.** This package does not scroll to the button. Where a selected value is among the options shown and the list is not `virtualized`, effect/ui/kit can scroll to its option, which may leave the field itself out of sight.
- **A `contextmenu` event on an area out of sight has a `pointerType` that is not the empty string, or none.** effect/ui/kit reads it as a pointer's: a plain `MouseEvent` counts as made by the last pointer that was pressed, or by a mouse. This package does not scroll to the area, and the menu may open hidden, without the focus. The Pointer Events specification asks for the empty string where no pointing device made the event, but Chromium 161 sends `mouse` for Shift+F10 and the context menu key. Those two keys bring the area into view all the same, as effect/ui/kit reads them when they are pressed. Which event an assistive technology sends in each browser is not known.
- **Escape is pressed on the arrow button of a Combobox or an Autocomplete, or on a chip of a Combobox with `multiple`.** On the page, it leaves the list open. Inside a Dialog, it closes the whole Dialog, and the list with it. In the input, Escape closes only the list.
- **A pointer opens a Menu or a Select whose trigger was out of sight when it last showed.** It shows, but the focus does not move into it, so the keys do not reach it. A key that opens it moves the focus.
- **A Select beside its trigger is in a sticky header.** effect/ui/kit brings the active option into view as the list opens. Under `scroll-padding`, that may move the page.
- **The trigger of a closing Menu or Select is scrolled away just before a key reopens it, in the same frame.** In WebKit, the popup may show without the focus.
- **The app scrolls that trigger away just after the key, in the same frame.** The popup may stay visible beside the hidden trigger until the trigger has been in view again.
- **The trigger is scrolled out of sight while the popup is open.** The popup stays open and asks for no close. A Combobox, an Autocomplete and a DatePicker go with their trigger and keep the focus. effect/ui/kit marks a Menu, a Select and a Popover with `data-anchor-hidden`, and this package hides what is marked, as it does a Tooltip and a PreviewCard. The browser then takes the focus from what was focused in it. Scrolled back, the popup shows again without the focus. Escape closes a Menu and a Popover from there, but not a Select. A modal Menu or Select locks the page, so this takes `modal: false` or a scroll of the app's.
- **No scroll brings the trigger into view.** A box with `overflow: clip` hides it, or it is in a panel that is still off the screen, such as a Drawer that starts to slide in. A Menu, a ContextMenu, a Select and a Popover open hidden, show once the trigger does and may lack the focus. A closing Menu or Select that a key reopens may show there if its trigger has `pointer-events: none`.
- **A box cuts the popup off.** With `topLayer: false`, the box that clips the trigger clips the popup too, and the focus may be on a part of it that nobody sees.
- **The popup is in a shadow root.** The focus stays on the trigger of a Menu and a ContextMenu, whose items take a pointer alone, and Escape does not close a DatePicker. effect/ui/kit looks their parts up through `document`. A Select, a Combobox, an Autocomplete and a Popover work there.
- **A box around it has CSS `zoom`.** The popup lies off its trigger: effect/ui/kit writes the window's pixels as the popup's own, which `zoom` multiplies. A `scale` has no such effect.
- **A Select lies over its trigger in a right-to-left page.** It lies some way to the right of it.
