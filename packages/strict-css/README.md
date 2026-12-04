# @kutur-kit/strict-css

Typed styles for [effect/ui](https://github.com/Effect-TS/effect/tree/main/packages/effect/src/ui). A look is a typed value made from an object of CSS properties, each with its whole cascade. One property is one class, a later look replaces an earlier one property by property, and the element that carries looks takes no other class or inline style.

A style module, a file named `*.css.ts`, makes looks. The Vite plugin runs each one at build time and puts in its place a module that holds its exports as text, so a bundle has the runtime and strings: no property table, no value checks and no stylesheet writer. The stylesheet is a file the build writes, and a page rendered on a server draws with no script. Without the plugin the same modules run where they are imported; [Limitations](#limitations) says what that costs.

## Requirements

- Effect 4.2.0 or a later 4.x release: Effect UI ships in it as `effect/ui`. This release is tested with effect 4.2.0. Every export of `effect/ui` is marked unstable. The runtime reads five fields of its element builder, typed by effect, so a release that renames one fails this package's typecheck.
- A browser with cascade layers, CSS nesting, `:where()`, `@property`, `color-mix()` and `light-dark()`, which browsers released since mid-2024 have.
- TypeScript with `strict`. The examples import their own files with the `.ts` extension, which TypeScript takes under `allowImportingTsExtensions`.
- For the plugin, Vite 8.3.6 or a later 8.x release. For the `strict-css` command, `@effect/platform-node` of the same release as `effect`. Both are optional peers.

```sh
pnpm add @kutur-kit/strict-css@alpha 'effect@^4.2.0'
```

## Modules

Import each module as a namespace from its own path. There is no root export.

| Module                          | Imported by             | Holds                                                             |
| ------------------------------- | ----------------------- | ----------------------------------------------------------------- |
| `@kutur-kit/strict-css/Look`    | style modules           | `make`, `each`, `all`, `pseudo`, `keyframes`                      |
| `@kutur-kit/strict-css/Cond`    | style modules           | the conditions a step of a cascade is under                       |
| `@kutur-kit/strict-css/Css`     | style modules           | composed values: `mix`, `lightDark`, `times`, `shadow` and others |
| `@kutur-kit/strict-css/Token`   | style modules           | `vars`, `theme`, `dynamic`                                        |
| `@kutur-kit/strict-css/Part`    | style modules           | `facts`, `plain`, `allow`, `deny`, and the type `Override`        |
| `@kutur-kit/strict-css/Style`   | views                   | `on`, `part`, `set`, `root`, `body`, `StyleViolation`             |
| `@kutur-kit/strict-css/Sheet`   | servers, scripts, tests | `css`, `atoms`                                                    |
| `@kutur-kit/strict-css/Refusal` | code that catches one   | the errors a style module throws and a build refuses with         |
| `@kutur-kit/strict-css/vite`    | the Vite config         | `strictCss`, the plugin, and its options                          |
| `@kutur-kit/strict-css/client`  | an app's type roots     | the type of `virtual:strict-css`                                  |

A style module is a file that makes styles, named `*.css.ts`, one beside each component. A view imports the looks a style module exports and `Style`, and nothing else of this package. The package also has a command, `strict-css`.

## Usage

### Tokens

A token is a custom property with a kind. `Token.vars` makes a group of them with their defaults. The kind of each comes from its default, so `palette.text` is a color and `space.card` a length, and each goes only where its kind is taken.

<!-- demo: packages/strict-css/test/guide/tokens.css.ts -->

```ts
// A style module: the tokens a page reads. A token exists while styles are made, so other style
// modules import this file and views do not.
import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Token from "@kutur-kit/strict-css/Token";

/** The page's colors. Forced colors are answered here, once, for every look that reads one. */
export const palette = Token.vars("palette", {
  surface: [Css.lightDark("#ffffff", "#0a0a0a"), Cond.forcedColors(Css.system("Canvas"))],
  text: [Css.lightDark("#171717", "#ededed"), Cond.forcedColors(Css.system("CanvasText"))],
  accent: [Css.lightDark("#0068d6", "#52a8ff"), Cond.forcedColors(Css.system("Highlight"))],
});

/** 0 where the user asked for less motion, so every duration written with it is. */
export const motion = Token.vars("motion", { scale: [1, Cond.reducedMotion(0)] });

export const space = Token.vars("space", { card: "1rem" });

/** A hairline drawn as a shadow. A value, for other style modules to compose. */
export const edge = Css.shadow({ spread: "1px", color: Css.mix(palette.text, 14, "transparent") });

export const ring = Css.shadow({ spread: "2px", color: palette.accent });
```

- A default may have steps under conditions of the page (`Cond.forcedColors`, `Cond.reducedMotion`, `Cond.minWidth`, `Cond.supports`) and no other: an element's state has no meaning at the root.
- A default that reads no other token is declared once, at `:root`. A default that reads another token is a fallback where it is read, so a theme of the token it reads reaches it. Such a default takes no steps.
- Only the tokens a look reads are in the stylesheet.

### Looks, conditions and contracts

<!-- demo: packages/strict-css/test/guide/card.css.ts -->

```ts
// A style module: a card's looks, the contract of its root, a theme and a dynamic property.
import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Token from "@kutur-kit/strict-css/Token";

import { edge, motion, palette, ring, space } from "./tokens.css.ts";

const selected = Cond.state("selected");

/**
 * The card's root. It marks a selected card with `data-selected`, so a look on it may read that
 * state. A caller may set every property but `boxShadow`, which draws the edge and the ring, and
 * may theme the palette.
 */
export const root = Part.deny(
  Part.facts({ states: { selected: true } }),
  ["boxShadow"],
  ["--palette"],
);

export const card = Look.make({
  display: "grid",
  rowGap: "0.5rem",
  // A group: one key, one class, one declaration.
  paddingBlock: space.card,
  paddingInline: space.card,
  borderRadius: "0.5rem",
  color: palette.text,
  // A cascade: the value at rest, then each condition's. A later step that applies wins.
  backgroundColor: [palette.surface, Cond.hover(Css.mix(palette.text, 4, palette.surface))],
  boxShadow: [edge, selected(Css.shadows(edge, ring))],
  transitionProperty: Css.props("backgroundColor", "boxShadow"),
  transitionDuration: Css.times("120ms", motion.scale),
});

/** A theme: other values for some of a group, on an element and what it holds. */
export const dense = Token.theme(space, { card: "0.5rem" });

export const brand = Token.theme(palette, { accent: Css.lightDark("#7c3aed", "#a78bfa") });

/** How much of a task is done: a number the view sets. */
export const done = Token.dynamic("done", "%", 0);

export const bar = Look.make({
  blockSize: "0.25rem",
  inlineSize: done,
  backgroundColor: palette.accent,
});

export const title = Look.make({ fontSize: "1rem", fontWeight: 600, marginBlock: 0 });
```

- A key is a logical longhand (`paddingInlineStart`, `inlineSize`) or a group (`paddingInline`, `gap`, `borderRadius`, `borderColor`). A shorthand of several groups and a physical name are no keys: `padding` and `left` are type errors whose text says what to write.
- A value is text where its type is exact (`"0.5rem"`, `"120ms"`, `"#0068d6"`, a keyword), a number where the property takes one, a token, or a value composed with `Css`. There is no raw CSS text. A color is a hex, `Css.rgb`, `Css.oklch`, `Css.mix` or a token: a color name is not taken.
- A number or a length written as text is held to what the property reads, because a browser drops the declaration otherwise: no padding, size, radius or gap below 0, a whole number for `zIndex` and `order`, 0 to 1 for `opacity`, 1 to 1000 for `fontWeight`. A text below 0 for such a key is a type error too. A calculation and a token are not checked: no build knows their number.
- A list is the key's whole cascade: the value at rest, then `Cond.hover(value)` and the like. A later step that applies wins. A list of steps alone sets nothing at rest, so the element keeps what it inherits: `visibility: [Cond.forcedColors("hidden")]`.
- `Look.all(...looks)` makes one look of several, for a look that is more than one object of keys: a theme with the declarations that read it, or an element with its pseudo-element. A later look wins per key, as on an element.
- `Cond.state("selected")` reads `data-selected`. A look that reads a state goes only on a part that has the state.
- `Part.facts` says what a part does to its element: the `data-*` states it has, the properties it writes inline (`writes`), and the custom properties it writes (`vars`). `Part.deny` and `Part.allow` make a contract of facts: what a caller's override may set.

The conditions:

|                     | Members                                                                                                                                            |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| The element         | `hover`, `active`, `focusVisible`, `focusWithin`, `disabled`, `checked`, `placeholderShown`, `first`, `last`, `empty`, `hidden`, `rtl`, `starting` |
| The page            | `reducedMotion`, `forcedColors`, `coarse`, `hoverable`, `minWidth(rem)`, `maxWidth(rem)`, `minResolution(dppx)`, `supports(property, value)`       |
| A state of the part | `state(name)`, `state(name, value)`                                                                                                                |
| An attribute        | `aria(name, value?)`: `aria-<name>` is present, or has that value, a keyword such as `true` or `page`                                              |
| Another element     | `has(cond)`, and `mark(name)` with its `look`, `within(cond)`, `after(cond)` and `beside(cond)`                                                    |
| Combining           | `all(a, b, ...)`, and `not(a)` of a condition of the element or of one query of the page                                                           |

The values `Css` composes:

|                    | Constructors                                              |
| ------------------ | --------------------------------------------------------- |
| A color            | `lightDark`, `mix`, `system`, `rgb`, `oklch`              |
| A calculation      | `times`, `over`, `plus`, `minus`, `min`, `max`, `round`   |
| A shadow           | `shadow`, `shadows`                                       |
| A transition       | `props`, `durations`, `cubicBezier`                       |
| Text               | `fontStack`, `str`                                        |
| A grid             | `tracks`, `minmax`                                        |
| A box and an image | `xy`, `inset`, `linearGradient`, `scroll`, `superellipse` |

`Css.props` takes the keys of a look, and `width`, `height`, `top`, `right`, `bottom` and `left` besides: a headless part writes those in an element's inline style, and a transition names a property as it is written.

### On an element

<!-- demo: packages/strict-css/test/guide/card.ts -->

```ts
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
```

- `Style.on(...looks)` puts looks on an element of your own. `Style.part(contract, own, over?)` puts the component's own looks and then a caller's, which is held to the contract. A list among the looks is its looks, in their place.
- Both seal the element. Its builder's type has no `class`, no `style` and no `forward`, and takes no class or style through `attr`, `attrs`, `prop` or `props`, in any case of the name: effect/ui writes `Style` as `style`. When the element is built, a class or a style that its looks did not write throws `StyleViolation`.
- An element takes its looks once, and before anything else is written on it. Looks on an element that has a class, a style or a `forward` hook throw `NotBare`; a second `Style.on` on a sealed element is a type error.
- `Style.set(dynamic, number)` is the one writer of inline style. It is an item of a component's own looks, never of a caller's override.
- `Style.root(...looks)` and `Style.body(...looks)` are entries of the document's head, for `<html>` and `<body>`.
- A component's `style` option has the type `Part.Override<typeof contract>`: a look, a hole, or lists of them.

### On a headless part

A part of effect/ui/kit owns its element: it writes attributes, an inline style and hooks of its own. `Style.part` takes the part as a function and runs it between the check of the bare element and the seal, so what the part writes is kept and what anyone writes after it is refused.

<!-- demo: packages/strict-css/test/guide/button.css.ts -->

```ts
// A style module: a button's looks and the contract of its root.
import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";

import { edge, palette, ring } from "./tokens.css.ts";

/**
 * What effect/ui/kit's Button does to its element: it marks a disabled one with
 * `data-disabled`. A caller may set every property but `boxShadow`, which draws the focus ring.
 */
export const root = Part.deny(Part.facts({ states: { disabled: true } }), ["boxShadow"]);

export const base = Look.make({
  display: "inline-flex",
  paddingBlock: "0.5rem",
  paddingInline: "0.75rem",
  borderRadius: "0.375rem",
  color: palette.text,
  backgroundColor: palette.surface,
  boxShadow: [edge, Cond.focusVisible(Css.shadows(edge, ring))],
  // Every condition at once: under a pointer that hovers, and not while disabled.
  opacity: [
    1,
    Cond.all(Cond.hover, Cond.hoverable, Cond.not(Cond.state("disabled")))(0.9),
    Cond.state("disabled")(0.5),
  ],
});
```

<!-- demo: packages/strict-css/test/guide/button.ts -->

```ts
// A component on a headless part of effect/ui/kit. The part owns the element: it writes the
// element's type, its `disabled` and its `data-disabled`.
import type * as Part from "@kutur-kit/strict-css/Part";
import type * as Html from "effect/ui/html/Html";

import * as Style from "@kutur-kit/strict-css/Style";
import * as UiButton from "effect/ui/kit/Button";

import { base, root } from "./button.css.ts";

export interface ButtonOptions {
  readonly disabled?: boolean | undefined;
  /** Looks of the caller's, applied after the button's: any property but `boxShadow`. */
  readonly style?: Part.Override<typeof root> | undefined;
}

export const Button = <Msg>(h: Html.H<Msg>, options: ButtonOptions = {}) =>
  // The element first, then the contract, the button's looks, the caller's and the part. The
  // part's function runs between the check of the bare element and the seal: what it writes is
  // kept, and what is written after it is refused.
  Style.part(h.button, root, [base], options.style, (element) =>
    UiButton.Button(h, { props: { disabled: options.disabled === true }, element }),
  );
```

- `Style.part` has two forms. With the element first, `Style.part(element, contract, own, over?, part?)`, the part's function reads its parameter's type from the element. In a pipe, `element.pipe(Style.part(contract, own, over, part))` takes a part that is a function already, such as `popover.popup`.
- Where the part returns `undefined`, as a closed panel's does, so does `Style.part`.
- A wrap around the element, such as a portal and a positioner around a popup, is the part's too: `(panel) => popover.popup(panel).forward((drawn) => portal.children(drawn))`. A sealed element takes no `forward`.
- A part that writes `aria-*` and `data-*` alone, such as a trigger, stacks on a sealed element: `popover.trigger({ element: Button(h) })`.

### A caller, and a server render

A look a caller passes is made in a style module as any other.

<!-- demo: packages/strict-css/test/guide/page.css.ts -->

```ts
// A style module of the page's own: the looks a caller passes to a component are made here too.
import * as Look from "@kutur-kit/strict-css/Look";

export const list = Look.make({ display: "grid", rowGap: "1rem", paddingBlock: "2rem" });

export const wide = Look.make({ maxInlineSize: "30rem" });
```

<!-- demo: packages/strict-css/test/guide/page.ts -->

```ts
// A page that draws two cards, and its server render with no build.
import * as Sheet from "@kutur-kit/strict-css/Sheet";
import * as Style from "@kutur-kit/strict-css/Style";
import { Effect, Schema } from "effect";
import { Html, HtmlServer } from "effect/ui/html";

import { brand } from "./card.css.ts";
import { Card } from "./card.ts";
import { list, wide } from "./page.css.ts";

export const Tasks = Html.component({
  name: "Tasks",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.main.pipe(Style.on(list)).children(
      Card(h, "Write the report", { done: 40, selected: true, style: wide }),
      // A theme on a region reaches every look inside it that reads the palette.
      h.section.pipe(Style.on(brand)).children(Card(h, "Review it", { done: 0, dense: true })),
    ),
});

/**
 * The page as a server sends it: the stylesheet of every look made so far, then the HTML. The
 * classes are in the HTML because a look is a string; nothing of the library runs in the browser
 * to draw it.
 */
export const document = Effect.map(
  HtmlServer.renderToHtml(Tasks, {}),
  ({ html }) => `<!doctype html><style>${Sheet.css()}</style>${html}`,
);
```

`Sheet.css()` is the stylesheet of every look made in the process so far: write it into a `<style>` or a file. `Sheet.css(look, ...)` is the stylesheet of those looks alone, with the tokens they read, which is what a test of one component compares. The same looks give the same text in any order, and a class is named by the hash of what it declares, so a page rendered by one process draws with a stylesheet written by another that ran the same style modules.

Where a document exists, the same text is kept in one `<style data-strict-css>` as style modules load, so a browser test draws with no setup.

## The build

<!-- demo: packages/strict-css/test/guide/vite.config.ts -->

```ts
// The app's Vite config, and its Vitest config: the plugin compiles style modules in both.
import { strictCss } from "@kutur-kit/strict-css/vite";
import { defineConfig } from "vite";

export default defineConfig({ plugins: [strictCss()] });
```

The plugin runs a style module whole, as the JavaScript it is, in a Vite server of its own made from the app's config file. Loops, helpers, `import.meta.env` and imports of other modules are ordinary code. It then reads the module's exports:

| Export                                                                   | In the compiled module                     |
| ------------------------------------------------------------------------ | ------------------------------------------ |
| a look, a theme, a mark's look                                           | its classes as text                        |
| a part                                                                   | two expressions as text                    |
| a dynamic property                                                       | its custom property and unit as text       |
| text, a finite number, a boolean, `null`, and objects and lists of these | itself; a hole in a list stays a hole      |
| a token, a value, keyframes, a condition, facts, a function              | left out: it exists while styles are built |

- **`vite build`** walks the imports from every environment's entries before it bundles anything, runs the style modules it reaches, and names every class, key and custom property with short names by how often each is written. It writes one stylesheet, named by the hash of its bytes, links it from `index.html`, and gives its address to code as `href` of `virtual:strict-css`. A client and a server build of one app (`vite build --app`) share the names. The stylesheet does not go through Vite's CSS pipeline.
- **`vite build --watch`** compiles the style modules again after an edit of one, or of a file one imports.
- **`vite dev` and Vitest** compile a style module when it is first loaded, with hashed names. Each compiled module brings its own rules to the page in a `<style>`. An edit of a file a style module imports runs that module again: if its exports are what they were, as after an edit of a token's default, only its rules change; otherwise its importers update as Vite updates any module. A test file may make a look of its own, and `Sheet.css()` in a test has the rules of the compiled modules the test loaded. Vitest keeps transformed modules on disk between runs; the plugin tells it to keep no style module and no module that imports one, since each is made from more than its own text.
- **A short name means nothing outside its build.** The stylesheet's address is from the same build as every class in the bundle, so HTML and stylesheet of two builds do not meet unless they are put together by hand. A server build run apart from its client build takes the client's names with `names: { from: "dist/client/.vite/strict-css.json" }`. An app that links a stylesheet under a fixed name, or inserts HTML of another deploy, sets `names: "hash"`.

| Option      | Default                           | Does                                                                                    |
| ----------- | --------------------------------- | --------------------------------------------------------------------------------------- |
| `names`     | short in a build                  | `"hash"` for hashed names in every build, or `{ prefix, avoid, from }`                  |
| `include`   | `*.css.ts`, `.mts`, `.js`, `.mjs` | which files are style modules                                                           |
| `always`    | none                              | style modules to compile besides those the walk reaches                                 |
| `libraries` | dependencies with a manifest      | packages whose style modules the build compiles with the app's                          |
| `authoring` | `*.test.*`, `*.spec.*`            | modules that may import `Look`, `Token`, `Css`, `Cond` and `Part` besides style modules |

### The command

```sh
strict-css build dist                # a library: compile dist/**/*.css.js in place
strict-css extract src --out app.css # the stylesheet of some style modules, hashed names
strict-css check src                 # run style modules and report what is refused
```

`strict-css build` is for a library, after its own build. It runs each `dist/**/*.css.js` in Node and leaves two files for it: `button.css.js`, the compiled exports as text with hashed names, and `button.css.src.js`, the module as it was authored. It writes `dist/strict.css`, and `dist/strict-css.json`, a manifest that names the compiled modules. A package states another place for its manifest with `"strictCss"` in its `package.json`.

- An app with no plugin imports the compiled modules and links `dist/strict.css`.
- An app with the plugin runs the authored modules in its own build, with its own copy of this package. The library's classes get the app's names and are checked as the app's are, only the modules the app imports add rules, and the app's style modules can read the library's tokens, theme them with `Token.theme` and call its helpers. Nothing of a library is taken from data: the manifest holds no class and no contract.
- A dependency of the app's `package.json` that has a manifest is found without being listed. Any other is named in `libraries`, as is a library published as it was written, with no `strict-css build`. A compiled library the build was not told of is refused (`LibraryNotListed`): its classes would have that library's names and no rule in the app's stylesheet.

`strict-css extract` writes a static stylesheet with no bundler. A page rendered in Node by the same modules has the same class names, since a hashed name is a function of content.

## What is refused

The types refuse a program where they can:

<!-- demo: packages/strict-css/test/guide/rejected.ts -->

```ts
// What the types refuse. Each line under a `@ts-expect-error` is an error: remove the comment to
// read it.
import type * as Html from "effect/ui/html/Html";

import * as Look from "@kutur-kit/strict-css/Look";
import * as Style from "@kutur-kit/strict-css/Style";

import { card } from "./card.css.ts";
import { Card } from "./card.ts";

declare const h: Html.H<never>;

const flat = Look.make({ boxShadow: "none" });

// @ts-expect-error a color is a hex, a token or a composed value
Look.make({ color: "red" });

// @ts-expect-error a length has a unit
Look.make({ rowGap: 8 });

// @ts-expect-error a shorthand: the error is the sentence that says what to write
Look.make({ padding: "1rem" });

// @ts-expect-error a look is no class string
h.div.class(card);

// @ts-expect-error `card` reads the state `selected`, which a plain element does not have
h.div.pipe(Style.on(card));

// @ts-expect-error the card's contract denies `boxShadow`
Card(h, "Write the report", { done: 40, style: flat });

// @ts-expect-error a sealed element takes no class by hand
Card(h, "Write the report", { done: 40 }).class("mt-4");

// @ts-expect-error nor an inline style
Card(h, "Write the report", { done: 40 }).attr("style", "box-shadow:none");
```

A style module refuses the rest when it runs, with a tagged error. This is what a value behind a cast meets, and text a template literal type cannot bound, such as `"1e3rem"`:

| `_tag`          | Refused                                                                                                          |
| --------------- | ---------------------------------------------------------------------------------------------------------------- |
| `InvalidValue`  | a value its key or its constructor does not take; a key that is no property; a condition where it has no meaning |
| `Unreachable`   | a longhand set before its group in one look; one condition twice in a cascade                                    |
| `SelfReference` | a theme that sets a token to a value that reads the token                                                        |
| `Clash`         | a token group or a dynamic property made twice under one name with other content; two contents whose hashes meet |

The classes are exported by `@kutur-kit/strict-css/Refusal`, for `instanceof` and for a `_tag` to match.

A build refuses these besides, each with a code, the file and, where one line is at fault, the line. Vite prints them as build errors, the command prints one line and exits 1, and under Vitest the test file that loads the module fails:

| Code and `_tag`           | Refused                                                                                                   |
| ------------------------- | --------------------------------------------------------------------------------------------------------- |
| `SC001` to `SC004`        | the four above                                                                                            |
| `SC101 ModuleThrew`       | a style module, or a module it imports, throws when it runs: it reads `document`, for one                 |
| `SC102 MixedExport`       | one export that holds a look and a token, or any compiled value and a build-time one                      |
| `SC103 BuildOnlyImport`   | an ordinary module imports a token, a value or a function of a style module, or imports it as a namespace |
| `SC104 AuthoringInBundle` | an ordinary module imports `Look`, `Token`, `Css`, `Cond` or `Part` as a value, with `import()` too       |
| `SC105 NotScanned`        | a style module the walk did not reach, met by the bundler after classes were named                        |
| `SC106 NamesMissing`      | a server build with short names and no names of the build that wrote the stylesheet                       |
| `SC107 NameTaken`         | a short class that another stylesheet of the build, or a `<style>` of its page, has a rule for            |
| `SC108 ManifestInvalid`   | a library's manifest of another version, or one that names a module whose authored file is gone           |
| `SC109 LibraryNotListed`  | a module of a package `strict-css build` compiled, in a build that was not told of the package            |
| `SC110 LookAsText`        | an export that is text holding a look's class and is no look, as looks joined in a template are           |

`SC107` is about short names alone. A short class such as `a0` is assigned by the build, and a rule for `.a0` in the app's own CSS would draw on every element the build gave that class. `names.avoid` lists classes the build may not assign, and `names.prefix` puts a string before every short name.

`Style` refuses what is left when a view runs, in every build. It throws `StyleViolation`, a `Data.TaggedError`. Match it by `_tag`: `instanceof` is false across two copies of the package.

| `reason`    | Thrown for                                                                                                                   |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `NotAToken` | something in a list of looks that is no look, such as a class string; a `Style.set` result in a caller's override            |
| `Denied`    | a caller's look the contract refuses; a look that sets a property the part writes inline, or reads a state the element lacks |
| `NotBare`   | looks put on an element that has a class, a style or a `forward` hook, as a sealed element and a headless part's have        |
| `Sealed`    | a class or a style written on a sealed element, by any method of its builder, under any case of the name, or by a part       |
| `NotFinite` | `Style.set` with a value that is no finite number                                                                            |

## The stylesheet

- Every rule is in the layer `sc`. What beats it is CSS's to say and not this package's to stop: an unlayered rule, a rule in a layer declared after `sc` (a stylesheet loaded later, or an `@layer` statement that orders `sc` first), and `!important` in any layer. A rule the app writes into `sc` or a layer under it is in the cascade with the looks'. Keep the app's own CSS to element resets, and state the order of layers once if it has any.
- A value at rest is one rule for every class of its property that declares the same, before any class's steps.
- A property and its whole cascade are one class: a rule at rest and one for each step, in order. Each condition is inside `:where()`, so the rules of a class have one specificity and their order decides.
- A group's rule is in a layer nested in `sc`. A rule directly in a layer beats every rule of a layer nested in it, so a longhand beats its group wherever the two rules stand. A group set by a later look removes the longhand an earlier look set.
- The last steps of a cascade that are under a query share one block per query.
- A hashed class is its property's key and six characters of the hash of what it declares: `co1x8f3a`. Custom properties and keyframes are named by hash too. A short class is one or two letters and a number: `a0`.

## Size and cost

Measured on one machine, Node 26.13.1.

- The runtime is `Style`, with its imports from `effect` left out: 1,888 bytes minified and 1,067 gzipped. It holds the merge, the contract's check and the seal, and nothing of the modules that make looks. This package's tests fail above 2,000 and 1,100.
- A compiled look is its classes as text, and a contract two expressions as text. With short names a class is two to four characters.
- An element with looks is built in about 130 ns more than a plain one with the same class: `Style` gives it a `forward` hook, which copies the builder, and checks its attributes twice. The merge of a list of looks is remembered by the looks themselves, so a list seen before costs a few map lookups; a list not seen before is merged once, in a few microseconds for fifty classes. The memory holds every list seen, which in an app is the combinations its views pass.

## Limitations

- **Without the plugin**, style modules run where they are imported. A browser bundle that imports one holds the modules that make looks, the property table and the stylesheet's writer, and the page's rules are written by script.
- **The plugin is for Vite.** There is no plugin for another bundler. A library is compiled with the command.
- **A style module runs in Node, at build time.** One that reads a browser global fails the build. A look cannot be made from a value the page computes: that is a dynamic property, or a look chosen in the view.
- **The runner's server loads the app's config file.** Plugins given to a programmatic `build()` with no config file are not in it, so a style module reached only through a module such a plugin writes is `NotScanned` until it is listed in `always`.
- **The walk resolves as a server does.** An app whose client and server resolve an import to different modules lists what the walk misses in `always`.
- **A style module takes the build's values, not the page's.** `import.meta.env.SSR` is true and `window` is undefined in one, whichever environment imports its looks. State kept on `globalThis` by a style module lasts as long as the process.
- **`import(name)` with a computed name, and `export *` of a style module** from an ordinary one, are not checked. A build-only name taken through such a barrel fails in the bundler with its own message.
- **A test cannot make a look from a token of a compiled style module.** The token exists while styles are built. Make the look in a style module the test imports.
- **Short names can meet a class of a stylesheet the build does not emit.** `NameTaken` sees the CSS files and the page of the same build only. Set `names.prefix` or `names.avoid`.
- **A page and a stylesheet of two builds, or a missing stylesheet.** The page links its stylesheet by the hash of its bytes, so the two are of one build unless a deploy puts them together by hand. Nothing in the page checks that the file arrived: a missing stylesheet is an unstyled page and a failed request.
- **`strict-css build` compiles a directory once.** It refuses a directory that has a manifest: build the library again first.
- **`strict-css check` runs style modules.** It does not read the imports of ordinary modules, so `BuildOnlyImport` and `AuthoringInBundle` are the plugin's alone. It enters no `node_modules` and no linked directory.
- **A library's style modules run in the app's build.** They are code the app already runs in a page. In dev, a dependency that is no library and makes tokens is loaded once by Node: an edit inside `node_modules` needs a restart.
- **A stylesheet's source map** points each rule to the export that first holds its class, not to the call that made it.
- **Hashed names** are eight or nine characters a class, and fourteen for a class of a theme.
- **Closed sets.** A property, a condition or a value this package lacks has no form: there is no raw CSS text and no selector. The table has 135 longhands and 15 groups. It has no `transform` (write `translate`, `scale` and `rotate`), no grid area, no container query and no color name. Element resets that need a selector stay in a CSS file of the app's.
- **Logical names alone.** A look has no `top`, `left` or `width`. A headless part that measures physical edges, as effect/ui/kit does for a popup's arrow and a tab's indicator, is matched with a step under `Cond.rtl`, or holds on a left-to-right page.
- **A style module is imported by name.** `import * as s from "./Tabs.css.ts"` is `BuildOnlyImport`, whatever the module exports.
- **A class shaped like a look's.** The runtime knows the form of a look's class, not the set a program made. Through a cast, `"mt4"` passes on an element whose contract lists no allowed keys, and so does a look's class in other letter case, which no rule matches; `"mt-4"`, `"flex"` and `"prose"` never do. A `Style.set` result forged through a cast can name any custom property.
- **A look is text at runtime.** TypeScript lets any value into a template literal, so ``h.div.class(`${card} mine`)`` on an element with no looks compiles, and writes the look's classes, tombstones and markers as they are, with no merge. Turn on a lint rule that restricts template expressions.
- **`forward` on a sealed element is a type error and no more.** A hook set after the seal runs before it and can return another element or change the built one; behind a cast, or through a function generic in its element, nothing at runtime sees it.
- **A state is an attribute.** A caller who writes `data-selected` on a sealed card draws the selected card: one of the component's own drawings, chosen by the caller. Parts stacked on an element write states the same way, so the seal does not hold them.
- **Custom properties inherit.** A theme the contract does not list cannot go on the part, and reaches it all the same from an element around it. A dynamic property set on a wrapper reaches the elements inside. A contract bounds what is put on its element, not what the element inherits.
- **`innerHTML` and the like.** A property that writes markup can write a `<style>`, on a sealed element as on any other.
- **`aria` and `mark` conditions are not held to the element.** A look may read an attribute nothing writes. The step then never applies.
- **Code with the DOM node**, such as `onMount`, is outside every check.
- **A headless part stacked on a sealed element** throws `Sealed` if it writes a class or a style. Give such a part to `Style.part` as its function. A part that writes `aria-*` and `data-*` alone, such as a trigger, stacks.
- **An element a part has drawn takes no looks.** `Button(h, {}).pipe(Style.on(look))` compiles and throws `NotBare`: the part gave its element a hook, and the types cannot tell. Looks go on first, with the part as `Style.part`'s function.
- **The facts of effect/ui/kit's parts are not in this package.** A components package writes them with `Part.facts`, and checks them against the release of effect it pins.
- **One registry a realm.** Every copy of the package in a process adds to one stylesheet, and nothing is forgotten: a look made once is drawn for as long as the process lives. A test reads the stylesheet of its own looks with `Sheet.css(look)`.
- **A dynamic property takes a number** with the unit `""`, `%`, `px`, `rem`, `ms` or `deg`. There are no dynamic strings: a value chosen among known ones is a look chosen in the view.
