# @kutur-kit/strict-css

Typed styles for [effect/ui](https://github.com/Effect-TS/effect/tree/main/packages/effect/src/ui). A look is a record of CSS properties whose type is its fields. A value by condition is written in the property, keyed by condition values. One element is drawn by one recipe, and the element it draws takes no other class or inline style.

Nothing is decided by position. Of two branches of a property the one that says more is drawn, and of two rules of a recipe the one that names more variants. A pair where neither does is a type error.

A style module, a file named `*.css.ts`, makes looks and recipes. What it exports is what a view's bundle holds: a look is its classes, and a recipe is tables of classes that the runtime reads with one property read a variant. The Vite plugin runs style modules at build time, puts those values in the bundle as literals and writes the stylesheet as a file. Without the plugin the same modules run where they are imported and draw the same.

## Requirements

- Effect 4.2.0 or a later 4.x release: Effect UI ships in it as `effect/ui`. This release is tested with effect 4.2.0. Every export of `effect/ui` is marked unstable. The runtime reads five fields of its element builder, typed by effect, so a release that renames one fails this package's typecheck.
- A browser with cascade layers, `:where()`, `:has()`, `@property`, `color-mix()` and `light-dark()`, which browsers released since mid-2024 have. `Cond.minInlineSize` needs container queries and `Cond.starting` needs `@starting-style`.
- TypeScript with `strict`. The examples import their own files with the `.ts` extension, which TypeScript takes under `allowImportingTsExtensions`.
- For the plugin, Vite 8.3.6 or a later 8.x release. For the `strict-css` command, `@effect/platform-node` and Node 22.15 or later. Both are optional peers: the other modules need neither.

```sh
pnpm add @kutur-kit/strict-css@alpha 'effect@^4.2.0'
```

## Modules

Import each module as a namespace from its own path. There is no root export.

| Module                          | Imported by             | Holds                                                                             |
| ------------------------------- | ----------------------- | --------------------------------------------------------------------------------- |
| `@kutur-kit/strict-css/Look`    | style modules           | `make`, `empty`, `merge`, `mergeAll`, `replace`, `keyframes`, `isLook`            |
| `@kutur-kit/strict-css/Cond`    | style modules           | the conditions, `and`, `not`, and marks                                           |
| `@kutur-kit/strict-css/Css`     | style modules           | composed values: `mix`, `lightDark`, `times`, `shadow` and others                 |
| `@kutur-kit/strict-css/Token`   | style modules           | `vars`, `theme`, `dynamic`                                                        |
| `@kutur-kit/strict-css/Part`    | style modules           | `facts`, `noFacts`, `make`, `override`, `narrow`, `isPart`                        |
| `@kutur-kit/strict-css/Recipe`  | style modules           | `make`, `flag`, `optional`, `withDefault`, `literals`, `like`, `part`, `isRecipe` |
| `@kutur-kit/strict-css/Style`   | views                   | `on`, `compose`, `htmlClass`, `bodyClass`, `StyleError`, `isStyleError`           |
| `@kutur-kit/strict-css/Sheet`   | servers, scripts, tests | `css`, `classes`                                                                  |
| `@kutur-kit/strict-css/Refusal` | code that catches one   | the errors a style module throws and a build refuses with                         |
| `@kutur-kit/strict-css/vite`    | the Vite config         | `strictCss`, `refusalOf`                                                          |
| `@kutur-kit/strict-css/client`  | an app's type roots     | the types of `virtual:strict-css`                                                 |

A view imports the recipes and looks a style module exports, and `Style`. `Recipe` also has the types a view reads: `Recipe.Props`, `Recipe.Options`, `Recipe.Override` and `Recipe.Drawn`.

## Usage

### Tokens

A token is a custom property with a kind. `Token.vars` makes a group of them with their defaults. The kind of each comes from its default, and the type of a token holds its group and its name. A default takes branches under conditions of the page.

<!-- demo: packages/strict-css/test/guide/tokens.css.ts -->

```ts
// A style module: the tokens a page reads. A token exists while styles are made, so other style
// modules import this file and views do not.
import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Token from "@kutur-kit/strict-css/Token";

/** The page's colors. Forced colors are answered here, once, for every look that reads one. */
export const palette = Token.vars("palette", {
  surface: { rest: Css.lightDark("#ffffff", "#0a0a0a"), [Cond.forcedColors]: Css.system("Canvas") },
  text: {
    rest: Css.lightDark("#171717", "#ededed"),
    [Cond.forcedColors]: Css.system("CanvasText"),
  },
  accent: {
    rest: Css.lightDark("#0068d6", "#52a8ff"),
    [Cond.forcedColors]: Css.system("Highlight"),
  },
});

/** What a button is filled with and written in: a theme sets both for a tone. */
export const tone = Token.vars("tone", { base: palette.text, on: palette.surface });

/** The space around a button's label, wider from 48rem. */
export const space = Token.vars("space", {
  pad: { rest: "0.75rem", [Cond.minWidth("48rem")]: "1rem" },
});
```

### Looks, conditions and a recipe

A field of a look is a value, or `{ rest, [condition]: value }`. A branch nested in another is under both conditions. A field with no `rest` sets nothing where no branch holds. A condition is made by `Cond` and used as a computed key; a text typed by hand is refused.

| Condition                                                                                            | Holds while                                                                |
| ---------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `hover`, `active`, `focusVisible`, `focusWithin`, `disabled`, `checked`, `placeholderShown`, `empty` | the element is in the state of that name                                   |
| `first`, `last`, `rtl`, `hidden`                                                                     | it is a first or last child, is in right-to-left text, or has `hidden`     |
| `aria(name, value)`                                                                                  | it has the `aria-*` attribute with that value                              |
| `facts.states.name`                                                                                  | its part marked it: a state of `Part.facts`                                |
| `hoverable`, `coarse`, `reducedMotion`, `forcedColors`, `dark`                                       | the user's device or setting is so                                         |
| `minWidth(width)`, `minResolution(density)`, `supports(key, value)`                                  | the viewport is at least that wide, the screen that dense, the value drawn |
| `starting`                                                                                           | the element is first drawn: `@starting-style`                              |
| `within(mark, when)`, `beside(mark, when)`, `has(mark, when)`, `minInlineSize(mark, width)`          | an element named by `Cond.mark` is around it, in `when`, or that wide      |

`Cond.and(a, b)` is both at once, also as `pipe(a, Cond.and(b))`, and `Cond.not(a)` negates one condition. A look names itself for others with the field `mark`.

Two branches that can both hold must say which is drawn: one is nested in the other, one excludes the other with `Cond.not`, or a third branch is exactly both. Widths made by `Cond.minWidth` are ordered, so breakpoints are written flat in any key order and the widest that holds is drawn.

`Part.facts` says what a headless part does to its element: the states it marks with `data-*` attributes, the longhands it writes inline and the custom properties it sets. `Part.make` makes a contract of it: what a caller's override may set.

A key is a longhand in camelCase, the logical one where CSS has two: `inlineSize`, `paddingInlineStart`, `insetBlockEnd`. `paddingInline`, `paddingBlock`, `marginInline`, `marginBlock`, `insetInline`, `insetBlock`, `gap`, `overflow`, `overscrollBehavior`, `placeItems`, `borderRadius`, `cornerShape` and `borderColor`, `borderStyle` and `borderWidth` set their longhands to one value. A shorthand of several properties (`padding`, `margin`, `border`, `outline`, `transition`, `transform`) is no key, and its error names the keys to write.

A value is a keyword of the key, a number or a length written as text (`"0.5rem"`, `0`), a token, or a value `Css` makes. Where a key takes a value with no text form, `Css` has its constructor:

| Key                                                         | Written with                                                                                 |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| a color                                                     | `"#0068d6"`, `Css.lightDark`, `Css.mix`, `Css.rgb`, `Css.oklch`, `Css.system`                |
| a length, a number, a time, an angle                        | text, or `Css.plus`, `Css.minus`, `Css.times`, `Css.over`, `Css.min`, `Css.max`, `Css.round` |
| `boxShadow`                                                 | `Css.shadow`, `Css.shadows`                                                                  |
| `transitionProperty`                                        | `Css.props("opacity", "scale")`                                                              |
| `transitionDuration`, `transitionDelay`                     | a time, or `Css.durations` for one a property                                                |
| `transitionTimingFunction`, `animationTimingFunction`       | a keyword, or `Css.cubicBezier`                                                              |
| `translate`, `maskPosition`, `maskSize`, `transformOrigin`  | a length or a keyword, or `Css.xy` for two                                                   |
| `fontFamily`                                                | `Css.fontStack`                                                                              |
| `content`                                                   | `Css.str`                                                                                    |
| `gridTemplateColumns`, `gridTemplateRows`                   | `Css.tracks`, `Css.minmax`                                                                   |
| `clipPath`, `maskImage`, `animationTimeline`, `cornerShape` | `Css.inset`, `Css.linearGradient`, `Css.scroll`, `Css.superellipse`                          |
| `animationName`                                             | `Look.keyframes`                                                                             |

`Recipe.make` puts an element's looks together. `Recipe.withDefault`, `Recipe.optional` and `Recipe.flag` say what a variant is when its prop is left out. A compound is drawn for more than one variant at once.

A key is set by `base`, and over it by one variant, and over both by compounds: the rule that names more variants replaces the key whole, with its value at rest and every branch, so a case that sets a key of `base` drops the branches `base` wrote for it. Two variants that set one key are a type error. What the two draw together is a compound that names both. A compound is `{ when, look }`, or `{ when, by, looks }` with a look for every case of one more variant.

<!-- demo: packages/strict-css/test/guide/button.css.ts -->

```ts
// A style module: everything a button can be drawn with, as one recipe.
import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Token from "@kutur-kit/strict-css/Token";

import { palette, space, tone } from "./tokens.css.ts";

// Conditions are values. A conjunction is one too.
const hover = Cond.and(Cond.hover, Cond.hoverable);

const focused = Cond.focusVisible;

const forced = Cond.forcedColors;

/**
 * What effect/ui/kit's Button does to its element: it marks a disabled one with
 * `data-disabled`. A caller may set every property but `boxShadow`, and may theme `tone`.
 */
const facts = Part.facts({ states: { disabled: true } });

export const root = Part.make(facts, { deny: ["boxShadow"], tokens: [tone] });

const control = Look.make({
  display: "inline-flex",
  alignItems: "center",
  paddingInline: space.pad,
  paddingBlock: "0.5rem",
  borderRadius: "0.375rem",
  // The branch for both is nested: under forced colors, and there under focus.
  outlineStyle: { rest: "none", [focused]: "solid", [forced]: "solid" },
  outlineWidth: { rest: "2px", [forced]: { rest: "1px", [focused]: "2px" } },
  outlineColor: palette.accent,
  opacity: { rest: 1, [facts.states.disabled]: 0.5 },
});

const solid = Look.make({
  color: tone.on,
  backgroundColor: { rest: tone.base, [hover]: Css.mix(tone.base, 85, tone.on) },
});

const ghost = Look.make({
  color: tone.base,
  backgroundColor: { rest: "transparent", [hover]: Css.mix(tone.base, 10, "transparent") },
});

export const button = Recipe.make(root, {
  base: control,
  variants: {
    variant: Recipe.withDefault({ solid, ghost }, "solid"),
    tone: Recipe.optional({
      accent: Token.theme(tone, { base: palette.accent, on: palette.surface }),
    }),
    wide: Recipe.flag(Look.make({ inlineSize: "100%", justifyContent: "center" })),
  },
  compound: {
    // A wide ghost button has an edge. The rule names two variants, so it wins over each one's.
    wideGhost: {
      when: { variant: "ghost", wide: true },
      look: Look.make({ boxShadow: Css.shadow({ inset: true, spread: "1px", color: tone.base }) }),
    },
  },
});
```

The types know what the recipe draws:

- `Recipe.Props<typeof button>` is `{ variant?: "solid" | "ghost"; tone?: "accent"; wide?: boolean }`.
- `Recipe.Drawn<typeof button, { variant: "ghost" }>["color"]` is `Token.Var<"color", "tone", "base">`.

`Look.merge(a, b)` puts two looks together where they share no key. `Look.replace(a, b)` replaces keys of `a`; a group replaced in part is kept as its other longhands. Both take the looks as arguments and have no piped form: a constructor with two signatures loses the types of a look written inside `Recipe.make` or `Look.mergeAll`.

Every value the types read is known where it is written. A look, a variant, a default or a target that is one of several (`flag ? a : b`, a spread of one) is refused: the choice is a variant of a recipe. The lists of `Part.make` and `Part.facts` are written in place or declared `as const`.

### On an element

`Style.on` draws an element with a recipe or a look and seals it. It has three forms:

- `Style.on(element, recipe, { props, override, part, wrap })`
- `element.pipe(Style.on(recipe, { props, override }))`
- `element.pipe(Style.on(look))`, for a look or a recipe with no prop

`props` names every prop of the recipe, with `undefined` for one left to its default. `part` is what a headless part of effect/ui/kit does to the element; it runs between the check of the bare element and the seal. `wrap` places the drawn element in another, such as a portal. Both are typed by the element, so they are given with it: in a pipe each is a type error that says so.

<!-- demo: packages/strict-css/test/guide/button.ts -->

```ts
// A view: it draws effect/ui/kit's Button with the recipe. It makes no style.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Html from "effect/ui/html/Html";

import * as Style from "@kutur-kit/strict-css/Style";
import * as UiButton from "effect/ui/kit/Button";

import { button } from "./button.css.ts";

type Kit<Msg> = NonNullable<Parameters<typeof UiButton.Button<Msg>>[1]>;

/** The kit's options, the recipe's props, and `style` for a caller's override. */
export type ButtonOptions<Msg> = Kit<Msg> & Recipe.Options<typeof button>;

export const Button = <Msg>(h: Pick<Html.H<Msg>, "button">, options: ButtonOptions<Msg> = {}) => {
  const { variant, tone, wide, style, ...kit } = options;

  return Style.on(kit.element ?? h.button, button, {
    // Every prop of the recipe is named, so a variant added to it is an error here.
    props: { variant, tone, wide },
    override: style,
    // The kit's part runs between the check of the bare element and the seal.
    part: (element) => UiButton.Button(h, { ...kit, element }),
  });
};
```

### A caller, and the stylesheet

A caller's override is made with `Part.override` for the element's contract and checked where it is written. Its classes are in a cascade layer declared after the recipes', so it replaces a key in every branch and the runtime merges nothing. `Recipe.part(button)` gives the contract to a caller that has the recipe alone.

A component that wraps another and sets keys of its own takes `Part.narrow(contract, own)` as its contract and gives `Style.compose(own, style)` to the component it wraps.

<!-- demo: packages/strict-css/test/guide/page.css.ts -->

```ts
// A caller's style module: a look of its own, and an override for the button's contract.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";

import { root } from "./button.css.ts";

export const toolbar = Look.make({ display: "flex", gap: "0.5rem" });

/** An override is held to the button's contract where it is written. */
export const corner = Part.override(
  root,
  Look.make({ position: "absolute", insetInlineEnd: "1rem" }),
);
```

<!-- demo: packages/strict-css/test/guide/page.ts -->

```ts
// A caller's view: it draws buttons, one with an override. It makes no style.
import type * as Html from "effect/ui/html/Html";

import * as Style from "@kutur-kit/strict-css/Style";

import { Button } from "./button.ts";
import { corner, toolbar } from "./page.css.ts";

export const view = <Msg>(h: Html.H<Msg>) =>
  h.div
    .pipe(Style.on(toolbar))
    .children(
      Button(h, {}).children("Save"),
      Button(h, { variant: "ghost", tone: "accent", style: corner }).children("Help"),
    );
```

For a server render or a test with no plugin, `Sheet.css()` is the stylesheet of everything made so far, and `Sheet.css(button, toolbar)` of some of it. In a browser with no plugin the same text is kept in one `<style data-strict-css>`. A build writes the stylesheet as a file, and an app built with the plugin does not import `Sheet`.

A number the page computes is a dynamic property: `Token.dynamic("progress", { unit: "%", initial: 0 })` is a value a look reads, a recipe lists it under `dynamic`, and the view gives the number as a prop. `Style.htmlClass` and `Style.bodyClass` give a recipe's classes to the document's head.

## The build

<!-- demo: packages/strict-css/test/guide/vite.config.ts -->

```ts
// The app's Vite config. In a Vitest config the plugin is optional: with it, tests import the
// compiled style modules.
import { strictCss } from "@kutur-kit/strict-css/vite";
import { defineConfig } from "vite";

export default defineConfig({ plugins: [strictCss()] });
```

The plugin runs a style module whole, as the JavaScript it is, in a Vite server of its own made from the app's config file, which it loads as the app's own command does: `defineConfig(({ command }) => …)` and a plugin with `apply: "build"` give a style module what they give the build. Helpers, `import.meta.env` and imports of other modules are ordinary code. `Look.make` and `Recipe.make` give the values a view reads, so the plugin computes nothing: it reads the module's exports and writes each as a literal.

| Export                                                                                | In the compiled module                                      |
| ------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| a look that reads no fact of a part                                                   | `["a0 b1"]`: its classes                                    |
| a recipe                                                                              | `[base, allowed, defaults, tables, dynamic, states]`        |
| an override                                                                           | `"Oa0 Ob1"`: its classes, in the layer above every recipe's |
| a condition, text, a finite number, a boolean, `null`, and objects and lists of these | itself: a hole, `undefined`, `-0` and a key `__proto__` too |
| a look that reads a fact, a contract, a token, a value, facts, a variant, a function  | `undefined`: it exists while styles are built               |

A recipe's tables are computed when the style module runs. Each longhand is decided by the variants that any rule setting it names; longhands decided by the same variants share a table, and a table has a row for every combination of its variants' cases. A table holds 256 rows and a recipe 1,024: past that the build refuses the recipe with `SC006 TooManyRows`, naming the variants and the keys. `allowed` is the contract as one regular expression over a caller's whole override, and `states` names the `data-*` attributes the part writes.

The stylesheet has a rule for each class an export holds. A look that only a recipe or another look was made of, and a look nothing exports, add nothing. Rules under one query share its block. One object exported under two names is one object in the bundle; an object that two exports hold inside them is written in each.

The stylesheet's rules are in two cascade layers, `sc` and `so`. The first stylesheet of a page to name a layer orders it, so a stylesheet of the build that names one of the two is refused (`SC107`).

- **`vite build`** walks the imports from every environment's entries before it bundles anything, runs the style modules it reaches, and names every class, key and custom property with short names by how often each is written. It writes one stylesheet, named by the hash of its bytes, links it from `index.html`, and gives its address to code as `href` of `virtual:strict-css`. A client and a server build of one app (`vite build --app`) share the names. The stylesheet does not go through Vite's CSS pipeline.
- **`vite build --watch`** compiles the style modules again after an edit of one, or of a file one imports.
- **`vite dev`** compiles a style module when it is first loaded, with hashed names. Each compiled module brings its own rules to the page in a `<style>`. An edit of a file a style module imports runs that module again: if its exports are what they were, as after an edit of a token's default, only its rules change; otherwise its importers update as Vite updates any module.
- **Vitest** needs no plugin: style modules run as they are and a view draws the same. With the plugin in the Vitest config a test imports the compiled modules, and what a build refuses fails the test file that loads the module. A test file may make a look of its own either way. Vitest keeps transformed modules on disk between runs; the plugin tells it to keep no style module and no module that imports one, since each is made from more than its own text.
- **A short name means nothing outside its build.** The stylesheet's address is from the same build as every class in the bundle, so HTML and stylesheet of two builds do not meet unless they are put together by hand. A server build run apart from its client build takes the client's names with `names: { from: "dist/client/.vite/strict-css.json" }`, and is refused without them (`SC106`). The file holds a hash of every token's default, so a server build made after a default changed is refused too. An app that links a stylesheet under a fixed name, or inserts HTML of another deploy, sets `names: "hash"`.
- **Short names follow use.** The class written most takes the shortest name, so one edit can rename classes it did not touch and change the hash of every chunk that holds one. `names: "hash"` keeps a class's name for as long as its rules are the same, at eight or nine characters a class.

| Option      | Default                           | Does                                                                                              |
| ----------- | --------------------------------- | ------------------------------------------------------------------------------------------------- |
| `names`     | short in a build                  | `"hash"` for hashed names in every build, or `{ prefix, avoid, from }`                            |
| `include`   | `*.css.ts`, `.mts`, `.js`, `.mjs` | which files are style modules                                                                     |
| `always`    | none                              | style modules to compile besides those the walk reaches                                           |
| `libraries` | dependencies with a manifest      | packages whose style modules the build compiles with the app's                                    |
| `authoring` | `*.test.*`, `*.spec.*`            | modules that may import `Look`, `Recipe`, `Token`, `Css`, `Cond` and `Part` besides style modules |

### The command

```sh
strict-css build dist                # a library: compile dist/**/*.css.js in place
strict-css extract src --out app.css # the stylesheet of some style modules, hashed names
strict-css check src                 # run style modules and report what is refused
```

`strict-css build` is for a library, after its own build. It runs each `dist/**/*.css.js` in Node and leaves two files for it: `button.css.js`, the compiled exports as literals with hashed names, and `button.css.src.js`, the module as it was authored. It writes `dist/strict.css`, and `dist/strict-css.json`, a manifest that names the compiled modules. A package states another place for its manifest with `"strictCss"` in its `package.json`.

- An app with no plugin imports the compiled modules and links `dist/strict.css`.
- An app with the plugin runs the authored modules in its own build, with its own copy of this package. The library's classes get the app's names and are checked as the app's are, only the exports the app imports add rules, and the app's style modules can read the library's tokens, theme them with `Token.theme`, call its helpers and make an override for a contract it exports. Nothing of a library is taken from data: the manifest holds no class and no contract.
- The command does the same for a style module it runs: an import of a compiled `*.css.js` is answered with the `*.css.src.js` beside it. So `strict-css extract` and `check` take an app's override for a compiled library's contract.
- A dependency of the app's `package.json` that has a manifest is found without being listed. Any other is named in `libraries`, as is a library published as it was written, with no `strict-css build`. A compiled library the build was not told of is refused (`LibraryNotListed`): its classes would have that library's names and no rule in the app's stylesheet.

`strict-css extract` writes a static stylesheet with no bundler. A page rendered in Node by the same modules has the same class names, since a hashed name is a function of content.

## What is refused

In the types, with a sentence that names the property, the condition or the variant:

<!-- demo: packages/strict-css/test/guide/rejected.ts -->

```ts
// What the types refuse. Each line under a `@ts-expect-error` is an error, and the sentence
// after it is what the compiler says.
import type * as Html from "effect/ui/html/Html";

import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Style from "@kutur-kit/strict-css/Style";

import { button, root } from "./button.css.ts";
import { Button } from "./button.ts";

declare const h: Html.H<never>;

declare const wide: boolean;

const forced = Cond.forcedColors;

const focused = Cond.focusVisible;

// @ts-expect-error -- "outlineWidth": "@forced-colors" and ":focus-visible" can both hold and neither says more: nest one in the other
Look.make({ outlineWidth: { rest: "2px", [forced]: "1px", [focused]: "3px" } });

// @ts-expect-error -- "color": ":hovre" is no condition of Cond
Look.make({ color: { rest: "#000", ":hovre": "#111" } });

// @ts-expect-error -- "inlineSize": "1.rem" is not a number as JavaScript prints it: write 1rem, 0.5rem
Look.make({ inlineSize: "1.rem" });

// @ts-expect-error -- these fields are one of several records: a look is one record. A choice a view makes is a variant of a recipe
Look.make(wide ? { color: "#000" } : { opacity: 1 });

// @ts-expect-error -- both looks set these keys: Look.replace says which one is drawn
Look.merge(Look.make({ color: "#000" }), Look.make({ color: "#111" }));

// @ts-expect-error -- this contract refuses these keys
Part.override(root, Look.make({ boxShadow: "none" }));

// @ts-expect-error -- these props of the recipe are not given: name each, `undefined` for its default
h.button.pipe(Style.on(button, { props: { variant: "ghost" } }));

// @ts-expect-error -- a contract is not drawn: draw the recipe made with it
h.button.pipe(Style.on(root));

// @ts-expect-error -- this element's class and style are its recipe's
Button(h).class("mine");

// @ts-expect-error -- this attribute is a state of the element's part
Button(h).attr("data-disabled", "");

// @ts-expect-error -- a sealed element takes no forward hook
Button(h).forward((node) => node);
```

When a style module runs, the same programs are refused again for a cast or JavaScript, with the errors of `@kutur-kit/strict-css/Refusal`. A build places each at the line of the style module that made the value. Vite prints it as a build error, the command prints one line and exits 1, and under Vitest with the plugin the test file that loads the module fails.

| Code and `_tag`       | Refused                                                                                                     |
| --------------------- | ----------------------------------------------------------------------------------------------------------- |
| `SC001 InvalidValue`  | a value its key or its constructor does not take; a number not written as JavaScript prints it (`"1.rem"`)  |
| `SC002 Unreachable`   | a branch no element can be in: a condition with its negation, two values of one state                       |
| `SC003 SelfReference` | a theme that sets a token to a value that reads the token                                                   |
| `SC004 Clash`         | a token group or a dynamic property made twice under one name with other content; two hashes that meet      |
| `SC005 Ambiguous`     | two branches of a property that overlap, or two rules of a recipe that set one key, where neither says more |
| `SC006 TooManyRows`   | variants that decide one key in more than 256 combinations, or a recipe of more than 1,024 rows             |

A build refuses these besides, each with the file and, where one line is at fault, the line:

| Code and `_tag`           | Refused                                                                                                                                                                                                                                       |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SC101 ModuleThrew`       | a style module, or a module it imports, throws when it runs: it reads `document`, for one                                                                                                                                                     |
| `SC102 MixedExport`       | one export that holds a look and a token, or any compiled value and a build-time one                                                                                                                                                          |
| `SC103 BuildOnlyImport`   | an ordinary module imports or hands on a contract, a token, a look that reads a fact, a value or a function of a style module, imports the module as a namespace, or takes one that exports such a value whole, with `export *` or `import()` |
| `SC104 AuthoringInBundle` | an ordinary module imports `Look`, `Recipe`, `Token`, `Css`, `Cond` or `Part` as a value, with `import()` too                                                                                                                                 |
| `SC105 NotScanned`        | a style module the walk did not reach, met by the bundler after classes were named                                                                                                                                                            |
| `SC106 NamesMissing`      | a server build with short names and no names of the build that wrote the stylesheet, names that lack a class, or a token with another default than that build's                                                                               |
| `SC107 NameTaken`         | a short class that another stylesheet of the build, or a `<style>` of its page, has a rule for; the layer `sc` or `so` named in one                                                                                                           |
| `SC108 ManifestInvalid`   | a library's manifest of another version, or one that names a module whose authored file is gone                                                                                                                                               |
| `SC109 LibraryNotListed`  | a module of a package `strict-css build` compiled, in a build that was not told of the package                                                                                                                                                |
| `SC110 LookAsText`        | an export that is text holding a look's class and is no look: looks joined in a template, a selector written with a class                                                                                                                     |

`SC103` is what would be `Uncompiled` in a page, met at build time. An index file that hands on contracts and tokens is itself a style module (`index.css.ts`): a style module hands on anything, and an ordinary module hands on what a compiled module keeps. `SC107` is about short names alone: a rule for `.a0` in the app's own CSS would draw on every element the build gave that class. `names.avoid` lists classes the build may not assign, and `names.prefix` puts lowercase letters before every short name.

When an element is drawn, `Style.on` throws `Style.StyleError` with one of these reasons, in every build:

| Reason        | Holds               | What was wrong                                                                                              |
| ------------- | ------------------- | ----------------------------------------------------------------------------------------------------------- |
| `NotBare`     | `tag`               | The element came with a class, a style, a `forward` hook or a state attribute of the part, or is no element |
| `Resealed`    | `tag`               | A class, a style or a state attribute of the part was written to a drawn element                            |
| `Uncompiled`  | `given`             | What was drawn is no look or recipe: a class string, or a look that reads a fact of a part                  |
| `UnknownCase` | `variants`, `props` | A prop is no case of its variant: the variants of the table that had no row, and the props given            |
| `Denied`      | `override`          | The override sets a key the recipe's contract refuses, or one key twice                                     |
| `NotFinite`   | `prop`              | A dynamic prop is no finite number                                                                          |

The error's message is the reason's name and what it holds, as `UnknownCase {"variants":["size"],"props":{"size":"xl"}}`. The sentences are in this table and not in the bytes of every page.

Each of these is a program the types refuse, so it is met through a cast, from JavaScript or from a builder whose type was widened. What a build can know of them it refuses first: an export a compiled module does not have (`SC103`) and a look's classes as text (`SC110`) never reach a page.

effect/ui keeps a view that threw out of the page and goes on: the render does not fail, and a root view that threw leaves the page empty. The error is logged with its message, and a server render lists it in `failures`. A server that must not send a page with a view missing checks that list, and an app that mounts with effect/ui's `fallback` option draws that in place of the view.

## Size and cost

`Style` is the whole runtime, and all of this package a bundle built with the plugin holds. Built as a library with effect external and minified, it is 1,751 bytes and 997 gzipped; this package's tests fail above 1,760 and 1,002. StyleX 0.19.2's `props` and `attrs`, measured the same way, are 1,752 bytes and 945 gzipped from its ES module, and 1,885 and 1,002 from the CommonJS file `require` resolves: this runtime is the size of StyleX's and 52 bytes larger gzipped.

Measured on one machine with Node 26.13.1, effect/ui's builder included: an element with a class and no look is built in about 21 ns. An element drawn with a look takes about 110 ns, against 87 ns for `stylex.attrs` on the same builder: the difference is the `forward` hook the seal runs in, which effect/ui copies the builder for. A button drawn with a recipe of six tables and an override takes about 250 ns, against 280 ns. An override is matched against its contract on each draw, and read once for a longhand set twice. A table is one property read a variant; the rest is the seal's checks and effect/ui copying the builder for the class and for the hook.

A compiled look is its classes, two to four characters each with short names. A recipe is its tables: a row is its classes and the name of its case. A table has a row for every combination of the variants that decide its keys, so a compound that names eight flags makes 256 rows of which one differs; past that the recipe is refused (`SC006`).

The types are exact, and the compiler pays for it: a slice of seven components and its shared looks is about 50 million type instantiations and 1.5 s to check, where the same slice written with StyleX is about 1 million and 0.2 s. The cost is paid once for a program, on the first look checked.

## Limitations

- **Without the plugin**, style modules run where they are imported. A browser bundle that imports one holds the modules that make looks, the property table and the stylesheet's writer, the page's rules are written by script, and the stylesheet has a rule for every look made, also one that only a recipe reads.
- **The plugin is for Vite.** There is no plugin for another bundler. A library is compiled with the command.
- **A style module runs in Node, at build time.** One that reads a browser global fails the build. A look cannot be made from a value the page computes: that is a dynamic property, or a variant of a recipe.
- **A style module takes the build's values, not the page's.** `import.meta.env.SSR` is true and `window` is undefined in one, whichever environment imports its looks. State kept on `globalThis` by a style module lasts as long as the process.
- **The runner's server loads the app's config file.** Plugins given to a programmatic `build()` with no config file are not in it, so a style module reached only through a module such a plugin writes is `NotScanned` until it is listed in `always`. The walk resolves as a server does: an app whose client and server resolve an import to different modules lists what the walk misses in `always`.
- **`import()` with a computed name is not read.** A style module taken that way is compiled if the walk reached it, and what the code reads of it is not checked: a build-time export is `undefined` there.
- **An ordinary module that a style module and a view both import runs twice**, once in the build and once in the page: what a style module adds to a list of it is not in the page's.
- **A style module is imported by name.** `import * as s from "./tabs.css.ts"` is `BuildOnlyImport`, whatever the module exports.
- **With the plugin in Vitest or in `vite dev`, `Sheet.css(look)` gives the rules of the whole module** that made the look: a compiled module holds its rules as text.
- **Short names can meet a class of a stylesheet the build does not emit.** `NameTaken` sees the CSS files and the page of the same build only. Set `names.prefix` or `names.avoid`.
- **A page and a stylesheet of two builds, or a missing stylesheet.** The page links its stylesheet by the hash of its bytes, so the two are of one build unless a deploy puts them together by hand. Nothing in the page checks that the file arrived: a missing stylesheet is an unstyled page and a failed request.
- **`strict-css build` compiles a directory once.** It refuses a directory that has a manifest: build the library again first.
- **`strict-css check` runs style modules, as Node does.** It does not read the imports of ordinary modules, so `BuildOnlyImport` and `AuthoringInBundle` are the plugin's alone. A module that needs the bundler (an alias, `import.meta.env`, an import with no extension, an `enum`) is refused with `SC101`: such an app is checked by `vite build`. It enters no `node_modules` and no linked directory.
- **A compiled library in an app with no plugin gives the app its recipes, looks and overrides alone.** Its tokens, helpers and contracts are `undefined` in the compiled modules, so an app's own style module that reads one throws when it runs. Such an app draws the library and makes no override for it.
- **A library's style modules run in the app's build.** They are code the app already runs in a page. In dev, a dependency that is no library and makes tokens is loaded once by Node: an edit inside `node_modules` needs a restart.
- **A stylesheet's source map** points each rule to the export that first holds its class, not to the call that made it.
- **The seal holds a builder, not a built element.** `View.build` returns plain data of effect/ui's, and a copy of it with other attributes is an element no hook runs on. So `{ ...View.build(Button(h), []), attrs }` given as a child, and a `forward` hook that returns such a copy, draw an element with any class or style. A sealed element's type refuses `forward`; a builder widened to `Html.Element` does not.
- **A stylesheet from elsewhere is not held.** A `<style>` element, markup set as `innerHTML` and a linked file can each hold a rule that matches a sealed element, and a rule outside the layers of this package wins over every rule inside them. CSS gives a class no way to refuse another rule. A stylesheet the build does not see can also name the layers `sc` and `so` before this package's does, and order them.
- **A kit part is given as `part`.** `Button(h).pipe(Style.on(recipe))` type-checks and throws `NotBare` where it is drawn: effect/ui types a builder a part wrote to as the bare builder, and the part's hook is one a caller's could be. A builder that already holds a class has the bare builder's type too.
- **A hook the `part` sets is not checked.** effect/ui/kit's parts write their inline style in hooks that run after the seal, so the seal cannot be the last to run. `part` is the component author's code.
- **A value typed `any` is not refused** by the types. The style module refuses it when it runs.
- **A number is held to its range in the types where it is written in place.** `Css.mix(a, 120, b)` and `Css.cubicBezier(2, 0, 1, 1)` are type errors; a computed share has the type `number` and is refused when the style module runs. A dynamic prop is any finite number: a negative size is written as given.
- **An override made for another contract is refused with both grants** (`Override<"boxShadow", never>` is not assignable to `Fitting<Grant<…>, …>`) and no sentence: `style` is an option of a component, typed by the contract alone.
- **`Cond.dark` follows the user's setting**, not an element's `colorScheme`, so it can disagree with `Css.lightDark`.
- **A look that reads a state or a custom property of a part is drawn by a recipe only**, on a part with that fact. Given to `Style.on` by itself it is a type error and `Uncompiled`.
