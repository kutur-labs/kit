# Strict CSS reference

| Task                                        | Start here                                                                                   |
| ------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Define reusable styles                      | [Tokens](#tokens) and [looks, conditions and recipes](#looks-conditions-and-a-recipe)        |
| Use styles in HTML, JSX or another renderer | [Drawing.make and renderer bindings](#a-binding-for-another-renderer)                        |
| Apply a look in Effect UI                   | [Style.on](#on-an-element)                                                                   |
| Compile and serve CSS                       | [Vite](#the-build), [server rendering](#a-server-with-no-plugin) or [the CLI](#the-command)  |
| Investigate a failure                       | [Diagnostics](#what-is-refused), [browser audit](#the-audit) and [limitations](#limitations) |

Keep style definitions in `*.css.ts` files. Import looks, recipes and overrides into application code by name. Tokens and part contracts are build inputs. If a view imports one as a runtime value, the compiler reports `SC103`.

## Modules

Import each module as a namespace from its own path. There is no root export.

| Module                                   | Imported by              | Holds                                                                                                                                                                                                                     |
| ---------------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@kutur-kit/strict-css/Look`             | style modules            | `make`, `empty`, `merge`, `replace`, `omit`, `isLook`, `enforce`                                                                                                                                                          |
| `@kutur-kit/strict-css/Cond`             | style modules            | the conditions, `and`, `not`, and marks                                                                                                                                                                                   |
| `@kutur-kit/strict-css/Css`              | style modules            | composed values: `mix`, `lightDark`, `times`, `shadow`, `filter` and others                                                                                                                                               |
| `@kutur-kit/strict-css/Token`            | style modules            | `vars`, `registered`, `local`, `consts`, `theme`, `dynamic`                                                                                                                                                               |
| `@kutur-kit/strict-css/Part`             | style modules            | `facts`, `noFacts`, `make`, `also`, `override`, `narrow`, `isPart`, `takesFocus`                                                                                                                                          |
| `@kutur-kit/strict-css/Recipe`           | style modules            | `make`, `flag`, `optional`, `withDefault`, `literals`, `like`, `part`, `isRecipe`                                                                                                                                         |
| `@kutur-kit/strict-css/Surface`          | style modules            | `ground`, `page`, `make`, `own`, `decor`, `scrollFade`, `mask`, `clear`, `textFill`, `unknown`, `isSurface`                                                                                                               |
| `@kutur-kit/strict-css/Contrast`         | style modules            | `text`, `mark`, `decorative`, `nothing`, `inactive`, `large`: what an element's colors draw                                                                                                                               |
| `@kutur-kit/strict-css/Geometry`         | style modules and tests  | `group` derives a corner radius and audit settings. `contract` shares layout settings with a preset.                                                                                                                      |
| `@kutur-kit/strict-css/Focus`            | style modules            | `ring`, `inside`, `within`, `delegated`, `waived`: every outline that shows focus, `shown`                                                                                                                                |
| `@kutur-kit/strict-css/Forced`           | style modules            | `as`, `pair`, `edge`, `edgeColors`, `keep`: what forced colors draw                                                                                                                                                       |
| `@kutur-kit/strict-css/Motion`           | style modules            | `keyframes`, `animations`, `animate`, `transitions`, `fade`, `move`, `calmed`, `smoothScroll`, `noFlash`                                                                                                                  |
| `@kutur-kit/strict-css/TypeScale`        | style modules            | `make`                                                                                                                                                                                                                    |
| `@kutur-kit/strict-css/Reveal`           | style modules            | `onHover`: an element hidden until the pointer or the focus is on it                                                                                                                                                      |
| `@kutur-kit/strict-css/FontFace`         | style modules            | `make`, `source`, `local`, `family`: the faces of a font family                                                                                                                                                           |
| `@kutur-kit/strict-css/FontPalette`      | style modules            | `make`: a palette of a family's color font                                                                                                                                                                                |
| `@kutur-kit/strict-css/FontFeatures`     | style modules            | `make`, `alternates`: a family's alternates by name, and the value turning them on                                                                                                                                        |
| `@kutur-kit/strict-css/CustomFunction`   | style modules            | `make`, `call`: a custom function of typed parameters, and a call of it                                                                                                                                                   |
| `@kutur-kit/strict-css/CounterStyle`     | style modules            | `make`: a counter style                                                                                                                                                                                                   |
| `@kutur-kit/strict-css/PositionTry`      | style modules            | `make`: a fallback of an anchored element's position                                                                                                                                                                      |
| `@kutur-kit/strict-css/Page`             | style modules            | `make`: a printed page, its margins and its margin boxes                                                                                                                                                                  |
| `@kutur-kit/strict-css/ViewTransition`   | style modules            | `make`: a view transition's name and its pseudo-elements; `pseudoElement`                                                                                                                                                 |
| `@kutur-kit/strict-css/Highlight`        | style modules            | `make`, `pseudoElement`: a custom highlight's name and the key that draws it                                                                                                                                              |
| `@kutur-kit/strict-css/ShadowPart`       | style modules            | `make`, `pseudoElement`: a part of a shadow tree and the key that draws it                                                                                                                                                |
| `@kutur-kit/strict-css/effect-ui/Style`  | effect/ui views          | `on`, `htmlClass`, `bodyClass`                                                                                                                                                                                            |
| `@kutur-kit/strict-css/effect-ui/Render` | servers, an app's entry  | `strict`, `styleErrors`, `log`, `layer`                                                                                                                                                                                   |
| `@kutur-kit/strict-css/Override`         | views                    | `compose`                                                                                                                                                                                                                 |
| `@kutur-kit/strict-css/StyleError`       | code that catches one    | `StyleError`, `isStyleError`, `fail`                                                                                                                                                                                      |
| `@kutur-kit/strict-css/Drawing`          | a binding for a renderer | `make`, `matches`, and the types a binding's signature is made of                                                                                                                                                         |
| `@kutur-kit/strict-css/Sheet`            | servers, scripts, tests  | `css`, `classes`                                                                                                                                                                                                          |
| `@kutur-kit/strict-css/Audit`            | tests                    | `run`, `check`, `layout`, `snapshot`, `diff`, `checkDiff`, `compare`, `checkAgainst`, `recorded`, the layers of hosts, statements, kept snapshots and screenshots, `Defaults`, `variations`, the findings, the formatters |
| `@kutur-kit/strict-css/Refusal`          | code that catches one    | the errors a style module throws and a build refuses with                                                                                                                                                                 |
| `@kutur-kit/strict-css/vite`             | the Vite config          | `strictCss`, `refusalOf`                                                                                                                                                                                                  |
| `@kutur-kit/strict-css/client`           | an app's type roots      | the types of `virtual:strict-css`                                                                                                                                                                                         |

Only the two `effect-ui/` modules depend on Effect UI. For other renderers, use `Drawing.make` to get class names and inline declarations. Import recipe types with `import type` when you only need `Recipe.Props`, `Recipe.Options`, `Recipe.Override` or `Recipe.Drawn`.

## Usage

### Tokens

A token is a typed CSS custom property. `Token.vars` infers each token's type from its default. For example, a color token accepts a color when you theme it. A default can depend on a page condition or another token. The type tracks the groups needed to resolve those dependencies.

<!-- demo: packages/strict-css/test/guide/tokens.css.ts -->

```ts
// A style module: the tokens a page reads. A token exists while styles are made, so other style
// modules import this file and views do not.
import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Surface from "@kutur-kit/strict-css/Surface";
import * as Token from "@kutur-kit/strict-css/Token";

/** The page's colors. Under forced colors the browser draws the user's in their place. */
export const palette = Token.vars("palette", {
  surface: Css.lightDark("#ffffff", "#0a0a0a"),
  text: Css.lightDark("#171717", "#ededed"),
  accent: Css.lightDark("#0068d6", "#52a8ff"),
});

/**
 * The page's surface: text with no fill of its own lies on it, and the build checks that text
 * against its fill, in both schemes.
 */
export const ground = Surface.ground("ground", { fill: palette.surface, ink: palette.text });

/** What a button is filled with and written in: a theme sets both for a tone. */
export const tone = Token.vars("tone", { base: palette.text, on: palette.surface });

/**
 * The space around a button's label, wider from 48rem. It is the page's own: no theme sets a
 * group made by `Token.consts`, so any recipe reads it and no contract lists it.
 */
export const space = Token.consts("space", {
  pad: { rest: "0.75rem", [Cond.minWidth("48rem")]: "1rem" },
});
```

Use `Token.theme(group, values)` to override a group's defaults. Choose the group constructor based on how the values should propagate.

- **`Token.vars`** creates inherited custom properties. A theme applies to the element and its descendants.
- **`Token.registered`** registers inherited properties with `@property`. It supports colors, lengths with percentages, percentages, numbers, angles, times and resolutions. The browser rejects values of the wrong type and can interpolate transitions. Descendants inherit the computed value. For example, `Css.lightDark` resolves where you set the token. If a child can use a different scheme, set the token again there. Otherwise the build reports `SC114`, including when the scheme dependency comes through another token.
- **`Token.local`** registers properties with `inherits: false`. Use it for values a recipe sets and reads on the same element. A local token has a single default, evaluated where you read it.
- **`Token.consts`** defines values that a theme cannot change. Defaults can still depend on page conditions. Any recipe can read them without listing the group in its contract.

Names of groups, tokens, dynamic properties and marks start with a lowercase letter and contain only letters and digits. Use literal names.

The build identifies a group by its label, constructor and defaults. Two modules can each define a `palette` with different defaults. A theme or contract affects only the group it receives. Two identical definitions with the same label in one package raise `SC124 DuplicateGroup`. Import the shared definition or give the groups distinct labels. Constants such as spacing and radius can share values under different labels. Two grounds with identical colors always describe the same page.

The types distinguish literal defaults, references to other tokens, `Css.lightDark`, color mixes and individual color channels. Some constructors, including calculations, still omit arguments from their types. Give groups distinct labels if the types cannot tell their defaults apart. Merging themes that write the same labeled key also requires distinct labels. The build checks the full definitions, including reads through composed values.

A dynamic property with conflicting units or a mark declared in two places raises `SC004`. Give library marks a unique prefix.

A registered token's `@property` has the initial value of its syntax (`transparent`, `0px`, `0`), and its default is set at the root: an initial value is one value with no condition and reads no token, where a default may have both.

### Looks, conditions and a recipe

Give a property one value or a set of conditional values. In `{ rest, [condition]: value }`, `rest` is the fallback. Omit it to leave the property unset when no condition matches. Nested conditions must both match.

Use computed keys from `Cond`. For example, `Cond.hover` produces `:hover`. TypeScript catches misspellings such as `:hovre`. The style module also checks references to marks, states and values created by `Cond.supports`.

| Condition                                                                                                                                                 | Holds while                                                                                                                   |
| --------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `hover`, `active`, `focus`, `focusVisible`, `focusWithin`, `focusVisibleWithin`, `disabled`, `checked`, `invalid`, `visited`, `placeholderShown`, `empty` | the element is in the state of that name                                                                                      |
| `first`, `last`, `odd`, `even`, `rtl`, `hidden`                                                                                                           | it is a first or last child, an odd or even one, is in right-to-left text, or has `hidden`                                    |
| `aria(name, value)`                                                                                                                                       | it has the `aria-*` attribute with that value                                                                                 |
| `facts.states.name`                                                                                                                                       | its part marked it: a state of `Part.facts`, which a look on the part reads in place of a built-in condition of the same name |
| `hoverable`, `coarse`, `reducedMotion`, `forcedColors`, `dark`, `print`                                                                                   | the user's device or setting is so, or the page is printed                                                                    |
| `minWidth(width)`, `minResolution(density)`, `supports(key, value)`                                                                                       | the viewport is at least that wide, the screen that dense, the value drawn                                                    |
| `starting`                                                                                                                                                | the element is first drawn: `@starting-style`                                                                                 |
| `within(mark, when)`, `beside(mark, when)`, `has(mark, when)`, `minInlineSize(mark, width)`                                                               | an element named by `Cond.mark` is around it, in `when`, or that wide                                                         |
| `scope(root, limit)`, `token(mark, token, value)`                                                                                                         | it is inside the root and outside each limit in it; the marked element's token is the value                                   |

Use `Cond.disabled` for a native disabled control. For a component that declares a disabled state, use `[facts.states.disabled]`. A focusable control with `aria-disabled` can have `data-disabled` without matching `:disabled`. The type checker rejects the native condition and its opposite on a part that declares the equivalent state. The table maps each state to the conditions it replaces.

| A part's state          | shadows                          |
| ----------------------- | -------------------------------- |
| `disabled`, `enabled`   | `Cond.disabled`, `Cond.enabled`  |
| `checked`               | `Cond.checked`                   |
| `indeterminate`         | `Cond.indeterminate`             |
| `required`, `optional`  | `Cond.required`, `Cond.optional` |
| `read-only`, `readonly` | `Cond.readOnly` (`:read-only`)   |
| `invalid`, `valid`      | `Cond.invalid`, `Cond.valid`     |
| `open`, `closed`        | `Cond.open`                      |
| `hidden`                | `Cond.hidden` (`[hidden]`)       |

`readonly` and `closed` are the spellings headless kits write (effect/ui/kit's `data-readonly` and `data-closed`). A state of interaction shadows nothing: a kit's `active` is the selected tab or the current page, where `Cond.active` is the pointer held down, and its `hover`, `focus-visible` or `focus-within` follow the pointer and the keyboard as the pseudo-classes do, so `Focus.ring`, `Focus.within` and `Reveal.onHover` draw on such a part. A state a pseudo-element has of its own is the pseudo-element's (`:disabled` under `::scroll-button(…)`), and is not refused. The conditions given to `Motion.animations`, `Motion.animate`'s options and `Motion.transitions` are read as a look's own branches. A marked element is held the same way: `Cond.within(row, Cond.disabled)` of a mark made with facts that have `disabled` is a type error that names the state, as is `Cond.beside` or `Cond.has` of it, and `Cond.within(row, facts.states.disabled)` reads the state. A mark drawn on a part with such a state promises it: `Look.make({ mark: row })` in a recipe of that part is a type error unless the mark was made with the part's facts, `Cond.mark("row", facts)`, so no reader of the mark can read the condition the state shadows. Of these states a mark may promise more than a part writes: one mark drawn on a text field (`disabled`, `readonly`) and on a select (`disabled`, `open`) is made with the states of both, `Cond.mark("control", Part.facts({ states: { disabled: true, readonly: true, open: true } }))`, and its readers are refused `Cond.disabled`, `Cond.readOnly` and `Cond.open`. Its other facts are each part's: a mark that promises a state that shadows nothing, or a custom property, that a part does not write is refused on that part, with a sentence that names the mark.

Combine conditions with `Cond.and(a, b, c)` or negate one with `Cond.not(a)`. You can also write `pipe(a, Cond.and(b))` or nest calls. Repeated and impossible conditions are type errors. For example, a viewport cannot be at least `600px` high and also below `400px`. The same check catches incompatible sibling positions such as `Cond.nth(4, 1)` and `Cond.nth(6, 2)`.

Use `mark` to identify an element that other styles depend on. Test its state with `within`, `beside` or `has`. Combine that test with a page condition using `Cond.and`.

If two conditions can match and set different values, resolve the overlap. For example, when `hover` and `active` both set a color, add a branch for `Cond.and(Cond.hover, Cond.active)`, nest one condition inside the other or exclude one with `Cond.not`. Equal values need no extra branch. Do not define the same condition twice, leave an empty branch or nest a branch containing only `rest`.

Some conditions already have a clear order. The widest matching `minWidth` wins regardless of key order. `focusVisible` takes precedence over `focus`, which takes precedence over `focusWithin`. `focusVisibleWithin` uses `:has(:focus-visible)` and takes precedence over `focusWithin`. You cannot use it through a mark because CSS forbids nested `:has()`. Mutually exclusive conditions such as `odd` and `even` never conflict.

The conditions of an element are the pseudo-classes CSS has for one: beside the ones above, `Cond.target`, `Cond.valid`, `Cond.userInvalid`, `Cond.userValid`, `Cond.required`, `Cond.optional`, `Cond.readOnly`, `Cond.enabled`, `Cond.indeterminate`, `Cond.defaultOption`, `Cond.inRange`, `Cond.outOfRange`, `Cond.link` (`:any-link`), `Cond.unvisited` (`:link`), `Cond.popoverOpen`, `Cond.open`, `Cond.modal`, `Cond.fullscreen`, `Cond.autofill`, `Cond.onlyChild`, `Cond.firstOfType`, `Cond.lastOfType`, `Cond.onlyOfType`, `Cond.defined`, and a video's or a sound's `Cond.playing`, `Cond.paused`, `Cond.seeking`, `Cond.buffering`, `Cond.stalled`, `Cond.muted`, `Cond.volumeLocked` and `Cond.pictureInPicture`. `Cond.future` and `Cond.past` are a caption read aloud after and before the one being read (Chromium and WebKit), and `Cond.current` the one being read (Chromium). `Cond.playing` and `Cond.paused` never hold at once, nor do two of `Cond.future`, `Cond.current` and `Cond.past`, nor `Cond.unvisited` and `Cond.visited`. `Cond.heading` is a heading, `<h1>` to `<h6>`, and `Cond.headingLevel(1, 3)` one of those levels, given from 1 to 6, each once and in order, so one set of levels has one spelling (Firefox and WebKit). Two headings with no level in common never hold at once, and a heading of some levels says more than one of more levels: `Cond.headingLevel(1)` wins over `Cond.headingLevel(1, 2)`, which wins over `Cond.heading`, and two sets of levels that share some and neither holds the other are a type error, as two states that can both hold are. `Cond.interestSource` and `Cond.interestTarget` are a link or a button with `interestfor` showing interest and the element it shows interest in, `Cond.navigationSource` the element that started a navigation in progress, and `Cond.xrOverlay` the element an immersive session shows over its scene (Chromium). `:read-write` is not written: each engine matches it exactly where it matches no `:read-only`, which `Cond.not(Cond.readOnly)` writes. `Cond.ltr` and `Cond.rtl` are the direction of the element's text, and `Cond.lang("en")` its language, which holds of `en-GB` too; a tag is letters, digits, `-` and `_`, a letter first, as every engine reads `x`, `i-klingon` and `en_US`. `Cond.nth(3, 1)` is `:nth-child(3n+1)`, a step and an offset that are whole numbers in the types too, and `Cond.nthLast`, `Cond.nthOfType` and `Cond.nthLastOfType` count from the end and by tag. `Cond.nth(2, 1, row)` counts among the children a mark names, `:nth-child(2n+1 of .row)`: two places of one mark are compared as two places among all children are, and a place among marked children is never compared with another count. Two languages of which neither is a dialect of the other never hold at once: `Cond.lang("en")` and `Cond.lang("fr")` are two branches of one field with no nesting, and `Cond.and` of them is a type error. A language is the tag's first subtag in any case, read up to a `-` or a `_`; `en` and `en-GB` can both hold, and so can `de-DE` and `de-Latn`, which Firefox and WebKit both match for `de-Latn-DE`. `Cond.state("busy")` is a custom element's state, `:state(busy)`, which its script sets with `internals.states.add("busy")`. `Cond.targetCurrent`, `Cond.targetBefore` and `Cond.targetAfter` are a scroll marker's place among the markers (Chromium). `Cond.activeViewTransition` and `Cond.activeViewTransitionType("slide")` hold while the page is in a view transition, of that type for the second, of the root and of every element in it. The conditions of the page are media features: `Cond.portrait`, `Cond.fine`, `Cond.anyCoarse`, `Cond.anyFine`, `Cond.anyHoverable`, `Cond.moreContrast`, `Cond.lessContrast`, `Cond.customContrast`, `Cond.reducedTransparency`, `Cond.invertedColors`, `Cond.displayMode("standalone")` and the other display modes, `Cond.devicePosture("folded")` (Chromium and WebKit), `Cond.srgbGamut`, `Cond.wideGamut`, `Cond.rec2020Gamut`, `Cond.highDynamicRange`, `Cond.scripted`, `Cond.scriptedOnLoad`, `Cond.screen` and `Cond.minHeight("40rem")`. The other value of a feature is `Cond.not`: landscape is `Cond.not(Cond.portrait)`, and a value that is none of several is `Cond.and` of their negations: no pointer at all is `Cond.and(Cond.not(Cond.anyCoarse), Cond.not(Cond.anyFine))`. A wider gamut says more than a narrower one, so a screen that shows Rec. 2020 and no sRGB is a type error.

A query of the page is written in the range syntax every engine reads: `Cond.minWidth("48rem")` is `@media (width>=48rem)`. Beside the widths, the page has `Cond.minAspectRatio(16, 9)`, `Cond.minColor(8)`, `Cond.minColorIndex(256)`, `Cond.minMonochrome(1)`, `Cond.grid`, `Cond.overflowBlock("paged")`, `Cond.overflowInline("scroll")`, `Cond.scan("interlace")`, `Cond.update("slow")`, `Cond.videoDynamicRange("high")` (Firefox) and `Cond.viewportSegments("horizontal", 2)` (Chromium). A count is a whole number above 0 in the types and when the style module runs, two values of one feature never hold at once, a larger least count of bits or colors and a larger least density say more than a smaller one (`Cond.and(Cond.minColor(8), Cond.not(Cond.minColor(4)))` never holds, and is a type error), and the larger minimum aspect ratio takes precedence. Equivalent fractions describe the same condition. The browser is asked by `Cond.supportsSelector(Cond.targetCurrent)`, `@supports selector(:target-current)`, of a pseudo-class of the element with no mark; a rule of a pseudo-class an engine does not read is dropped there already, so this is for the branch of the browsers without it, `Cond.not(Cond.supportsSelector(…))`. `Cond.supportsFontTech("color-COLRv1")` and `Cond.supportsFontFormat("woff2")` take the technologies and formats an engine reads (`scripts/engines.json`), for a look that differs with the face a browser can draw; `FontFace.source(url, { format, tech })` chooses the face. `Cond.supports(key, value)` stays: the build's `engines` holds a key to the engines that read it, and `@supports` is the branch of a browser that does not.

A mark is a container for the queries of an element inside it: `Cond.minInlineSize(mark, "30rem")`, `Cond.minBlockSize(mark, "20rem")`, `Cond.minContainerAspectRatio(mark, 16, 9)` and `Cond.containerPortrait(mark)` of a size container (`containerType: "size"`, or `"inline-size"` for the first alone), and `Cond.stuck(mark, "block-start")`, `Cond.snapped(mark, "inline")`, `Cond.scrollable(mark, "block-end")` and `Cond.scrolled(mark)` of a scroll state (`containerType: "scroll-state"`, Chromium). The sizes are the flow's: a container's `width` and `height` are not written, as a look's physical keys are not. A scroll state at an edge says more than the state along its axis, which says more than the state with no value. `Cond.token(card, palette.accent, "#0068d6")` is `@container card style(--accent: #0068d6)`: the marked element's token is the value, written as text of the token's kind as a theme writes it, and two values of one token never hold at once. The stylesheet names a mark's element as a container where a query reads it.

`Cond.scope(root, limit)` is `@scope (.root) to (.limit)`: an element inside the root and outside each limit inside it, the root and the limits left out; a root inside a limit starts a scope of its own. Inside a root with no limit is `Cond.within(root)`, which a scope says more than. A scope has no negation, and a branch is in one scope. Two scoped rules of one specificity are decided by the nearer root before their order; the package never leaves that to proximity, since two branches of two scopes that can both hold are refused as any two branches are, and a branch that says more than a scope is in the same scope.

A table's even rows are `Surface.own({ label: "tableRow", fill: { rest: "#ffffff", [Cond.nth(2, 0)]: "#f4f4f5" }, ink: "#171717" })`, a fill of their own that holds text, whose ink the build reads over each branch, and a field its user left with a wrong value is `borderColor: { rest: color.border, [Cond.userInvalid]: color.danger }`.

`visited` is a branch of `color`, and of no other key. A browser draws a few colors on a visited link and hides every other property of the rule, so that no page learns where its reader has been; a fill or an edge there is drawn over what the check of contrast read of the link at rest. `Cond.not(Cond.visited)` is every other element and takes any key.

A pseudo-element is a key of the look with fields of its own: `"::before"`, `"::after"`, `"::placeholder"`, `"::backdrop"`, `"::selection"`, `"::marker"`, `"::first-line"`, `"::first-letter"`, `"::file-selector-button"`, `"::details-content"`, `"::target-text"`, `"::spelling-error"`, `"::grammar-error"`, `"::cue"`, `"::checkmark"`, `"::picker-icon"` and `"::picker(select)"` (Chromium and WebKit, on a select with `appearance: "base-select"`), and `"::scroll-marker"`, `"::scroll-marker-group"`, `"::scroll-button(inline-start)"` and its three fellows of the other sides, `"::column"`, `"::search-text"` and `"::interest-button"`, the button drawn after a link that shows interest (Chromium), and `"::field-content"`, the text of a field (WebKit). Under `"::cue"`, `Cond.past` and `Cond.future` are states of the part of the caption and are written as the argument, `.video::cue(:past)`: `::cue:past` is no selector, and no video is read aloud. Chromium and WebKit read the argument and Firefox `::cue` alone, so the build's `engines` holds such a branch to two. `Motion.keyframes` makes keyframes, and `Motion.animations(Motion.animate(keyframes, { duration, delay, ... }))` runs them: a stop is `from`, `to` or a percentage from 0% to 100%, each written once, and a frame holds values and no branches. `Look.empty` is the look that sets nothing. The meter's style module below has a pseudo-element and an animation. A pseudo-element takes the keys a browser engine applies to it: `scripts/engines.ts` sets each key on each pseudo-element in Chromium, Firefox and WebKit and reads the style the engine computes for it against one without the declaration, and a key is taken where one engine's changes. `"::selection"` and the other highlights take their colors, the lines of their text and its shadow; `"::marker"` its font, its color, its content and what Chromium applies besides (`lineHeight`, `letterSpacing`, `textTransform`, `cursor`). Any other key there is a type error, since every engine would drop it. WebKit computes nearly every key for `"::first-line"`, `"::first-letter"` and `"::placeholder"`, so those take nearly every key. Each key is tried with every keyword it takes and with numbers and lengths besides the one it starts at, and read back under every name the stylesheet writes for it. A key whose kinds and keywords change no style of a plain element is also tried with a value an engine reads that is not its initial one (`animation-name: vx`, `scrollbar-color: red blue`, `-webkit-box-reflect: below 2px`), so it is refused where it changes nothing. `overlay` changes the style of an element in the top layer alone, cannot be measured so, and is taken. An engine that reads a pseudo-element and computes no style of its own for it is not asked: Chromium and WebKit compute the element's style for `::cue` and for their slider's parts, so those take the keys Firefox applies.

A form control's parts are written under each engine's own name, as a rule for each: `"::slider-thumb"` is `::-webkit-slider-thumb` and `::-moz-range-thumb`, `"::slider-track"` is `::-webkit-slider-runnable-track` and `::-moz-range-track`, and `"::slider-fill"` is `::-moz-range-progress`, which Firefox alone has. `"::scrollbar"`, `"::scrollbar-thumb"`, `"::scrollbar-track"`, `"::scrollbar-track-piece"`, `"::scrollbar-button"`, `"::scrollbar-corner"` and `"::resizer"` are the `::-webkit-` ones Chromium and WebKit read; Chromium draws none of them on an element that sets `scrollbarColor` or `scrollbarWidth`. A rule is never a list of two names: an engine drops a list with one pseudo-element it does not read, and Chromium and WebKit read no `::-moz-` one. The engines' own names are refused with the key to write, as `"::scroll-button(left)"` (a physical side) and `"::scroll-button(*)"` (every button, so one button would have a key twice) are.

Under `"::scroll-marker"`, `Cond.targetCurrent`, `Cond.targetBefore` and `Cond.targetAfter` are states of the marker and are written after it, `.item::scroll-marker:target-current`; under a scroll button, `Cond.disabled` and `Cond.enabled` are the button's. No element a marker is drawn from is a marker, and no scroller is a control that can be disabled. Every other condition under a pseudo-element reads the element it is drawn from.

Three kinds of pseudo-element take an argument, and their keys are made by a constructor:

- `Highlight.make("search-hit")` is a highlight's name, the text a script registers ranges under with `CSS.highlights.set(hit, new Highlight(range))`, and `[Highlight.pseudoElement(hit)]` the key that draws them, `::highlight(search-hit)`. A compiled style module keeps the name, so a module of the page imports it. A highlight takes the keys `"::selection"` takes.
- `ShadowPart.make("label")` is a part of a custom element's shadow tree, the text of its `part` attribute, and `[ShadowPart.pseudoElement(label)]` the key that draws it on the host, `::part(label)`. A part takes every key. `:host`, `::slotted()` and `:host-context()` match only from a shadow tree's own stylesheet, and the package writes the document's: no look writes them.
- `[ViewTransition.pseudoElement(hero, "old")]` is `::view-transition-old(hero)` under the transition's name in the stylesheet, and of a class `::view-transition-old(*.slow)`; `group`, `groupChildren` (Chromium), `imagePair` and `new` are the others, and `"::view-transition"` is the root of them. They are the document's: a look with one is drawn on `<html>` with `Style.htmlClass`, and a branch under it reads the root, as `Cond.activeViewTransitionType("slide")` does. A transition read by a key is named in letters, digits, `-` and `_`.

A name of a highlight or a part is letters, digits, `-` and `_`, no digit first and no keyword of CSS, written as given. A key typed by hand is held to the same, and a key of a transition nobody made is refused when the style module runs. A contract leaves no pseudo-element with an argument to a caller.

The build's `engines` holds pseudo-elements as it holds keys: with `engines: 2`, `"::scroll-marker"` is refused, and with `engines: 3` so is `"::scrollbar"`. A key under a pseudo-element is held to the engines that apply it there, beside those that read it: Chromium alone applies `paddingBlockStart` to `"::placeholder"`, so `engines: 2` refuses it there. An engine that reads a pseudo-element, computes no style of its own for it and is not asked by drawing (Chromium's and WebKit's `::cue`) is not counted out.

A computed style is no proof on some pseudo-elements, so the engine step draws each key there as well (`scripts/engine-drawn.ts`), against the same page without the key, on a page built again for every picture. On `"::first-line"` and `"::first-letter"` an engine may compute a value it does not draw: WebKit computes a first line's `textTransform`, and Chromium its `opacity`. Each key an engine computes there is drawn on a paragraph of several lines in a proportional font, with a border, an outline, a stroke, an emphasis and a line under its text. A key the engine does not draw there, and draws on the paragraph itself, is not applied by that engine (`undrawn` in `scripts/engines.json`): `paddingInlineStart`, `outlineStyle`, `inlineSize`, `float` and `position` on a first line are refused, and `opacity` there is Firefox's alone and `textTransform` Chromium's and Firefox's. A key that changes no picture of the paragraph either (a hyphen's character with no word to break, `fill` with no SVG text) keeps what the engines compute. Chromium and WebKit draw `initialLetter` on a first letter, which `engines: 2` takes, and Firefox alone its `paddingInlineEnd`. A slider's thumb and track and a scrollbar's parts are drawn in Chromium and WebKit, which compute no style of their own for the first two and not what they draw for the others: what an engine draws there is what it applies (`uncomputed` holds what it draws and computes no style of). `display`, `position` and `float` on a slider's thumb are Chromium's and WebKit's; `rotate`, `scale` and `position` on a scrollbar's thumb are no engine's, and its `opacity` is WebKit's alone.

`Part.facts` says what a headless part does to its element: the states it marks with `data-*` attributes, the longhands it writes inline and the custom properties it sets. `Part.make(key, facts, options)` makes a contract of it: what is set from outside the recipe. `key` names the element of a component the contract is made for, as a string literal (`"app/Button"`, `"app/Select.trigger"`), as an Effect service is keyed: it is in the contract's type (`Part.Key<P>`), an override is made for it, and only a recipe made with a contract of that key takes the override. A key widened to `string`, a union of keys, a template with a hole (`` `app/${string}` ``), an empty key, or a key typed `any` (as `JSON.parse` gives one) is a type error, since each names more than one element or none, and the run refuses one that is no string of 1 to 256 characters. A helper that makes a contract for its caller's key takes the key as `Part.Keyed<K>` and hands it on, so the caller's literal is asked where the caller writes it: `const card = <const K extends string>(key: Part.Keyed<K>) => Part.make(key, Part.noFacts)`. One key is given to `Part.make` at one place of a package: two features that each name their card `"app/Card"` would be one component, and the build refuses the second place (`SC125 DuplicateKey`), in a build, a dev server, Vitest with the plugin and `strict-css check` alike; a module run again is the same place. An element drawn with two sets of facts, as an arrow placed on either axis, is one component with two contracts: `Part.also(contract, facts, options)` makes the second of the key of the first, and takes one override that each contract holds to its grant. A library starts its keys with its package's name. `deny` or `allow` name the keys a caller's override sets, `tokens` the groups a theme reaches the element with, by an override or from an element around it, and `pseudos` the pseudo-elements a caller draws, of those with no argument. `Part.make(key, Part.noFacts)` is the contract of an element no part owns, whose caller sets any key; options left out are `{}`. No contract leaves a caller `animationName`: an animation is drawn over every declaration, so it is always the recipe's.

A key the contract refuses a caller is drawn the same whatever is around the element. So a recipe that draws such a key with a token of a `Token.vars` group its contract does not list is a type error on the look that reads it, with the groups. A value's type holds the groups it reads: a token of `Token.vars` reads its own group and what its default reads, a token of `Token.local` or `Token.consts` what its default reads, and a value `Css` composes what its parts read. The style module refuses the same when it runs (`SC007 Exposed`), with the key, the token, the tokens read on the way to it, and every other such group the recipe reads. It reads two things a type does not hold: the declarations of keyframes, and what the recipe's own `Token.theme` sets a token to. List the group, make it with `Token.local`, or make it with `Token.consts` where no theme sets it.

A key is a longhand of CSS in camelCase: `inlineSize`, `columnCount`, `writingMode`, `scrollSnapType`. A look has every longhand a browser engine reads, 424 of them, in one spelling each: the flow-relative one where CSS has a physical one beside it (`paddingInlineStart`, `insetBlockEnd`, `borderStartStartRadius`, `overflowInline`). `overflowInline` is `overflow-x` in a horizontal writing mode and `overflow-y` in a vertical one, as every engine computes it, so `overflowX` is refused as `width` is. A keyword of a physical side or axis is refused where the key takes the flow-relative one and every engine that reads the first reads it, and its error names the one to write: `scrollSnapType: "x mandatory"` is `"inline mandatory"`, `textAlign: "left"` is `"start"`, `float: "left"` is `"inline-start"`, `resize: "vertical"` is `"block"`, `boxOrient: "vertical"` is `"block-axis"`, `positionArea: "top"` is `"block-start"` and `positionTryFallbacks: "flip-x"` is `"flip-inline"`, and so for `clear`, `textAlignLast`, the three `justify` keys and the timelines' axes (`physicalWords` of scripts/by-hand.ts). A keyword with no flow-relative one that the engines read stays: `breakAfter: "left"` (Firefox reads no `verso`), `justifyItems: "legacy left"`, a background's `left` and `touchAction: "pan-x"`. `captionSide: "top"` is flow-relative already. A side of `Css.anchor` is `start`, `end`, `self-start`, `self-end`, `center`, `inside` or `outside`, read on the inset's own axis, and a size of `Css.anchorSize` is `inline`, `block`, `self-inline` or `self-block`: `"top"` and `"width"` are refused. The other spelling is refused, and its error names the key to write, as does a shorthand of several properties (`padding`, `border`, `transition`, `font`, `grid`) and a legacy name (`wordWrap`). Two spellings would be two keys for one property, and which one a browser draws is their order in the stylesheet. For the same reason a property the engines read as a shorthand of other keys is refused, whatever a specification calls it: `textBox` sets `textBoxTrim` and `textBoxEdge`, which are the keys, and `backgroundPositionX` is set by `backgroundPosition`. One property is a key beside the keys it sets: Firefox expands `vertical-align` into `alignment-baseline`, `baseline-shift` and `baseline-source`, and Chromium and WebKit read it as a property of its own beside them. All four are keys, and `verticalAlign` takes what every engine reads under it (`baseline`, `top`, `middle`, `bottom`, `text-top`, `text-bottom`, `sub`, `super` and a length), so it means one thing in each; `baselineSource: "first"` is written by its own key.

The table of the longhands is generated: [`src/internal/properties.ts`](src/internal/properties.ts) has each key with the keywords and the kinds of value it takes, written by `scripts/properties.ts` from the W3C's data of CSS ([`@webref/css`](https://github.com/w3c/webref)) and from what the browser engines read of it. The data has what a specification gives a property, drafts among it; `scripts/engines.ts` asks Chromium, Firefox and WebKit, as the pinned Playwright installs them, for every property, every keyword and a value of every kind, and commits the answers as [`scripts/engines.json`](scripts/engines.json). A property or a keyword no engine reads is no part of the table: of the data's longhands 118 are left out, and of its keywords 798.

The engines are also asked what the data does not know to ask. Each lists its properties, and every property is tried with every identifier of the data and with the keywords of an engine's own and the prefixed keywords of standard properties that `engineWords` of `scripts/by-hand.ts` lists (`textAlign: "-webkit-center"`, `display: "-webkit-inline-box"`, `rtlOrdering: "visual"`), with every identifier in a value an engine computes for an element nothing styles, and with a text for each kind written as text. That found 144 keywords and 18 kinds on properties of the data (`textAlign: "-webkit-center"`, `scale: "50%"`, the areas `positionTryFallbacks` takes) and 15 properties the data has no grammar for. A keyword an engine keeps as another text is a legacy name of that one and stays out. A prefixed property is a key where two engines or more read it and none reads the name without the prefix: the key is that name and the stylesheet writes the prefixed one (`tapHighlightColor` is `-webkit-tap-highlight-color`, `textSecurity`, `userDrag`, `userModify`, `boxReflect`, and the `box*` keys of the box `lineClamp` clamps). A keyword outside the pool is not found: discovery reads no engine's source.

The table has 424 keys and 2,496 keywords. Chromium does not read 11 of the keys and 205 of the keywords, Firefox 82 and 466, WebKit 49 and 310; 51 keys and 367 keywords are read by one engine alone. A keyword is read where the engine keeps the declaration's text. A look that names one is refused with a sentence that says so. One that some engines read is in the table, and its documentation names them (`overlay`: Chromium alone). The plugin's option `engines` and the command's `--engines` hold a build to a baseline: with `engines: 3` a key or a keyword fewer than three of the engines read is refused when its module is compiled, with the engines that read it. Where a property has two names the key is the one more engines read: `fontStretch`, and `fontWidth` names it. A test fails when the answers were written for other versions of the engines than Playwright pins, or for other questions than the table asks now, and a browser test asks each engine again. What the data does not say is in [`scripts/by-hand.ts`](scripts/by-hand.ts): the 24 longhands no look sets with the reason for each (obsolete or deprecated for another, or set by another key; a look that names `clip` is told to write `clipPath`, which cuts the same rectangle), the parts of a grammar a constructor of `Css` writes, and the parts no look can write yet. `node scripts/properties.ts --report` prints all three.

The groups set their longhands to one value: `paddingBlock`, `paddingInline`, `marginBlock`, `marginInline`, `insetBlock`, `insetInline`, `gap`, `borderRadius`, `cornerShape`, `borderColor`, `borderWidth`, `borderStyle`, `overflow`, `overscrollBehavior`, `placeItems`.

Every key takes `inherit`, `initial`, `unset`, `revert`, `revert-layer` and `revert-rule`. Two keys have no property of their name: `fontSmoothing` is the two prefixed properties a browser on macOS reads, and `lineClamp` cuts a text after some lines, written as `-webkit-line-clamp`, on an element with `display: "-webkit-box"`, `boxOrient: "block-axis"` and a hidden overflow. Each of the three is a key of its own, written beside it. Some keys are written under a prefixed name too, which Safari reads: `backdropFilter`, `backgroundClip: "text"`, `userSelect`, `textSizeAdjust`, `boxDecorationBreak` and `initialLetter`.

A value is a keyword of the key, a number or a length written as text (`"0.5rem"`, `0`), a token, or a value `Css` makes. CSS written as a stylesheet has it is refused with the constructor to reach for: `"calc(…)"` is `Css.plus`, `Css.minus`, `Css.times` and `Css.over`, and a color is hex or made by a constructor: `"red"` and `"rgb(0 0 0 / 50%)"` are not taken. A length is no percentage where no engine reads one (`borderWidth`, `outlineOffset`, `borderSpacing`), and no value is below 0 where none reads one (`paddingBlock`, `backgroundSize`, `transitionDuration`); a delay may be (`marginBlockStart: "-5px"`). A key's documentation names the constructors of the composed values it takes, and so does its type error. Where CSS takes several values, the key takes them by composition:

- `Css.list(a, b)` is several values of one key, joined as the key joins them: `strokeDasharray: Css.list("4px", "2px")`, `anchorName`, `counterIncrement`. `willChange` and `transitionProperty` name properties, with `Css.props("opacity", "translate")`.
- The lists a browser reads side by side are held to one length: the layers of an element's background (`backgroundImage`, which a `Surface.decor` writes) and of its mask (`maskImage`, which `Surface.mask` writes). `image: Css.list(a, b)` beside `size: Css.list("cover", "contain", "auto")` in one `Surface.mask` is a type error on both fields. One value beside lists is the value of each. An element's animations and its transitions are one list each, written whole by `Motion.animations` and `Motion.transitions`, so no look names keyframes or properties another times. `filter` takes a reference beside its functions, `Css.list(Css.url("#grain"), Css.filter({ blur: "2px" }))`, and `positionTryFallbacks` its fallbacks in the order they are tried.
- `Css.seq(a, b)` is values one after another: `containIntrinsicBlockSize: Css.seq("auto", "300px")`, `counterReset: Css.seq(Css.ident("step"), 3)`.

Both are typed by the key: a list of values the key does not take, and a sequence it does not have, are type errors, and are refused when the style module runs. Where a key takes a value with no text form, `Css` has its constructor:

| Key                                                               | Written with                                                                                                                                                                                                                                                                                                                                                                            |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a color                                                           | `"#0068d6"`, `Css.lightDark`, `Css.mix`, `Css.rgb`, `Css.oklch`, `Css.system`                                                                                                                                                                                                                                                                                                           |
| a length, a number, a time, an angle                              | text, or `Css.plus`, `Css.minus`, `Css.times`, `Css.over`, `Css.min`, `Css.max`, `Css.round`                                                                                                                                                                                                                                                                                            |
| a length the screen gives                                         | `Css.env("safe-area-inset-bottom")`, with what a browser that knows no such name reads, `0px` unless given                                                                                                                                                                                                                                                                              |
| a segment of a folded viewport                                    | `Css.viewportSegment("width", 0, 0, "100vw")`: `env(viewport-segment-width 0 0, 100vw)`, which Chromium alone reads                                                                                                                                                                                                                                                                     |
| `boxShadow`                                                       | `Css.shadow`, `Css.shadows`                                                                                                                                                                                                                                                                                                                                                             |
| `Motion.fade`, `Motion.move`, `Motion.discrete` (transitions)     | a key (`"opacity"`) or `Css.props("opacity", "backgroundColor")`: keys as a look names them, the physical names a part writes, and `overlay` beside `display` for a popover that leaves with a transition; a duration, `Motion.calmed(t)` for a key that moves; an easing; and `{ delay }`, a time of 0s or more, which a hover card waits before it opens                              |
| an animation's and a transition's easing                          | a keyword, or `Css.cubicBezier`                                                                                                                                                                                                                                                                                                                                                         |
| `translate`, `transformOrigin`, `maskPosition`, `maskSize`        | a length or a keyword, or `Css.xy` for two; `backgroundPosition`, `backgroundSize` too                                                                                                                                                                                                                                                                                                  |
| `fontFamily`                                                      | `Css.fontStack`, of names and of families `FontFace.family` made                                                                                                                                                                                                                                                                                                                        |
| `content`                                                         | `Css.str`                                                                                                                                                                                                                                                                                                                                                                               |
| `gridTemplateColumns`, `gridTemplateRows`                         | `Css.tracks(["1fr", Css.minmax(0, "1fr"), Css.fitContent("20rem")])`                                                                                                                                                                                                                                                                                                                    |
| `gridAutoRows`, `gridAutoColumns`                                 | a size, `Css.minmax`, `Css.fitContent("20rem")`, or `Css.tracks` with no count: a browser reads no `repeat()` there                                                                                                                                                                                                                                                                     |
| `clipPath`, `maskImage`, an animation's `timeline`, `cornerShape` | `Css.inset`, `Css.linearGradient("bottom", "transparent", "#00000099")`, `Css.scroll`, `Css.superellipse`                                                                                                                                                                                                                                                                               |
| `backgroundImage`, `maskImage`                                    | `Css.linearGradient`, or `Css.radialGradient(["50%", "100%"], ["currentColor", "2px"], "transparent")`: circles out of a point                                                                                                                                                                                                                                                          |
| `filter`, `backdropFilter`                                        | `Css.filter({ blur: "8px", saturate: 1.8 })`: its functions in the order written                                                                                                                                                                                                                                                                                                        |
| `textShadow`                                                      | `Css.textShadow({ y: "1px", blur: "2px", color })`, one layer or several, each with its color                                                                                                                                                                                                                                                                                           |
| `gridColumnEnd`, `gridRowEnd` and their starts                    | a line's number, or `Css.span(2)` for a number of tracks                                                                                                                                                                                                                                                                                                                                |
| `scale`                                                           | a number, or `Css.factors(-1, 1)` for one across and one down                                                                                                                                                                                                                                                                                                                           |
| keyframes, and how they run                                       | `Motion.keyframes(frames, { reduced })`, run by `Motion.animations(Motion.animate(keyframes, { duration, delay, easing, iterations, direction, fill }))`                                                                                                                                                                                                                                |
| a color by its channels                                           | `Css.hsl(210, 80, 50)`, `Css.hwb`, `Css.lab`, `Css.lch`, `Css.oklab`, `Css.inSpace("display-p3", [1, 0.5, 0])`                                                                                                                                                                                                                                                                          |
| a color made from another                                         | `Css.from(color.accent, "oklab", { l: (l) => Css.times(l, 0.9), alpha: () => 0.5 })`: `oklab(from … calc(l * 0.9) a b / 0.5)`                                                                                                                                                                                                                                                           |
| a text size, a length between two, and by an anchor               | a size of a type scale, `TypeScale.make({ body: "1rem", display: Css.fluid("1.5rem", Css.plus("1rem", "3vw"), "3.5rem") })`, a fluid size's largest bound at most 2.5 times its least; `Css.clamp("1rem", "2rem", "3rem")`, `Css.abs`, `Css.mod`, `Css.rem`, `Css.anchor("end", { of: Css.anchorName("tip") })` in an inset, `Css.anchorSize("inline")` in an inset, a size or a margin |
| a name                                                            | `Css.ident("card")` for `containerName` (not `and`, `or`, `not`), a counter, a grid line (not `span`) or area; `Css.anchorName("tip")` for `anchorName`, `positionAnchor`, `anchorScope`; `Css.dashed("tip")` for a timeline. A name is any text but a keyword of CSS, written as an identifier: `Css.ident("1a")` is `\31 a`                                                           |
| an image, a font or a cursor by its address                       | `Css.url("/img/paper.png")`, and `Css.imageSet([Css.url("/a.png"), "1x"], [Css.url("/a@2x.png"), "2x"])`, `Css.crossFade`                                                                                                                                                                                                                                                               |
| `backgroundImage`, `maskImage`, `borderImageSource`               | `Css.conicGradient({ from: "90deg" }, "#000000", "#ffffff")`, `Css.radialGradientWith({ figure: "ellipse", at: "center" }, …)`, and each gradient's `repeating…` form                                                                                                                                                                                                                   |
| `objectPosition`, `backgroundPosition`, `offsetPosition`          | `Css.position(["right", "8px"], ["bottom", "8px"])`: a side and how far from it                                                                                                                                                                                                                                                                                                         |
| `animationTimingFunction`, a transition's easing                  | `Css.linear(0, [0.25, "75%"], 1)`, `Css.steps(4, "jump-end")`                                                                                                                                                                                                                                                                                                                           |
| `transform`                                                       | `Css.transform({ perspective: "600px" }, { rotateY: "30deg" }, { skewX: "4deg" })`: its functions in the order written                                                                                                                                                                                                                                                                  |
| a number computed from an angle, a power, a rounded value         | `Css.sin`, `Css.cos`, `Css.tan`, `Css.asin`, `Css.acos`, `Css.atan`, `Css.atan2`, `Css.pow`, `Css.sqrt`, `Css.log`, `Css.exp`, `Css.hypot`, `Css.sign`, `Css.round(a, step, "up")`                                                                                                                                                                                                      |
| a color by its name, and colors mixed in a space                  | `Css.named("rebeccapurple")`; `Css.mix(a, 30, b, "oklab")`; `Css.linearGradient({ to: "top left", in: "oklch" }, [a, "10%", "30%"], b)`                                                                                                                                                                                                                                                 |
| `d`, `clipPath`, `offsetPath`                                     | `Css.path("M0 0L10 10Z")`: data of SVG's grammar in at most 32,768 characters, each number below 1e308 (see Limitations), in the types and when the module runs; past one engine, the build holds each number to the float Chromium and WebKit parse it as                                                                                                                              |
| `rotate`                                                          | an angle, or `Css.turned("x", "45deg")` for a turn about an axis                                                                                                                                                                                                                                                                                                                        |
| `aspectRatio`                                                     | a number, or `Css.ratio(16, 9)`                                                                                                                                                                                                                                                                                                                                                         |
| `gridTemplateColumns`, `gridTemplateRows`                         | `Css.tracks([Css.lines("full"), "1fr", Css.lines("end")])` for named lines, `Css.subgrid()` for the tracks of the grid around                                                                                                                                                                                                                                                           |
| `gridTemplateAreas`                                               | `Css.areas(["head", "head"], ["side", "main"])`, and `gridRowStart: Css.ident("main")`                                                                                                                                                                                                                                                                                                  |
| `clipPath`, `shapeOutside`, `offsetPath`                          | `Css.circle("50%", "center")`, `Css.ellipse`, `Css.polygon(["50%", 0], ["100%", "100%"], [0, "100%"])`, `Css.rect`, `Css.xywh`, `Css.path("M0 0 L10 10 Z")`, `Css.ray("45deg")`                                                                                                                                                                                                         |
| `animationTimeline`, `animationRangeStart`                        | `Css.view("inline")`, a timeline's name by `Css.dashed`, and `Css.range("entry", "25%")`                                                                                                                                                                                                                                                                                                |
| `content`, `quotes`                                               | `Css.content([Css.str("("), Css.counter(Css.ident("step")), Css.str(")")], { alt: "" })`, every counter of a name from the outermost in, `Css.counter(Css.ident("step"), { between: "." })` (`counters()`), and `{ style }` for a counter style of `Css.ident`, `CounterStyle.make` or `Css.symbols`, `Css.attr("data-label")`, `Css.quotes(["«", "»"])`                                |
| `listStyleType`, `counterReset`                                   | a keyword, `Css.ident` for a counter style of CSS's own and `CounterStyle.make` for one of the app's, `Css.symbols("cyclic", "*", "†")`; `Css.reversed(Css.ident("step"))` for a counter that counts down (Firefox)                                                                                                                                                                     |
| a number computed in a style module                               | `Css.number(share, { min: 0, max: 100 })`, `Css.number(count, { min: 1, whole: true })`                                                                                                                                                                                                                                                                                                 |
| `fontStyle`, `fontFeatureSettings`, `fontVariationSettings`       | `Css.oblique("14deg")`, `Css.feature("liga", 0)`, `Css.list(Css.axis("wght", 625), Css.axis("slnt", -4))`                                                                                                                                                                                                                                                                               |
| `cursor`                                                          | a keyword, or `Css.cursor([Css.url("/hand.svg"), [Css.url("/hand.png"), 4, 4]], "pointer")`: images, each with its point or none, and the keyword shown where none can be drawn                                                                                                                                                                                                         |

A recipe maps props to looks. Use `Recipe.withDefault`, `Recipe.optional` or `Recipe.flag` to define what happens when a caller omits a prop. The name `undefined` is reserved for an omitted value.

Use `Recipe.literals(["horizontal", "vertical"])` when a prop only matters in combination with another prop. Use `Recipe.like(variant, looks)` to share cases and defaults across elements. Supply a look for each case, including `Look.empty` for a case with no styles.

For each property, the compiler starts with `base`, applies the matching variant and then applies matching compounds. A more specific rule replaces the entire property, including its conditional branches. If a variant replaces the base color, it also removes the base hover color.

Two independent variants cannot set the same property. Move the shared decision into a compound using `{ when, look }` or `{ when, by, looks }` for a table indexed by another variant.

<!-- demo: packages/strict-css/test/guide/button.css.ts -->

```ts
// A style module: everything a button can be drawn with, as one recipe.
import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Contrast from "@kutur-kit/strict-css/Contrast";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Focus from "@kutur-kit/strict-css/Focus";
import * as Forced from "@kutur-kit/strict-css/Forced";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Surface from "@kutur-kit/strict-css/Surface";
import * as Token from "@kutur-kit/strict-css/Token";

import { palette, space, tone } from "./tokens.css.ts";

// Conditions are values. A conjunction is one too.
const hover = Cond.and(Cond.hover, Cond.hoverable);

/**
 * What effect/ui/kit's Button does to its element: it marks a disabled one with
 * `data-disabled`. A caller may set every property but `boxShadow`, and may theme `tone` and
 * `palette`: with an override, or with a theme of an element around the button. The shadow
 * reads both, so a contract that listed neither would be refused.
 */
const facts = Part.facts({ states: { disabled: true } });

export const root = Part.make("app/Button", facts, {
  deny: ["boxShadow"],
  tokens: [tone, palette],
});

const control = Look.merge(
  // The ring outside the box under the keyboard's focus, held to 3:1 on every surface, and an
  // edge inside the box under forced colors, which drop the fill.
  Focus.ring({
    color: palette.accent,
    width: "2px",
    gap: "2px",
    edge: Forced.edge({ color: "ButtonBorder", inside: true }),
  }),
  // A button takes focus: what fades it is Focus.shown's, which the build reads in each cell of
  // focus. A disabled one fades, and takes no input.
  Focus.shown({ opacity: { rest: 1, [facts.states.disabled]: 0.5 } }),
  Look.make({
    display: "inline-flex",
    alignItems: "center",
    paddingInline: space.pad,
    paddingBlock: "0.5rem",
    // A finger needs 44px each way (WCAG 2.5.5): the audit's touch variation holds it.
    minBlockSize: { rest: "auto", [Cond.coarse]: "2.75rem" },
    minInlineSize: { rest: "auto", [Cond.coarse]: "2.75rem" },
    borderRadius: "0.375rem",
    // A disabled button takes no input: WCAG 2.2 asks no ratio of its label. The build checks
    // every other state against its fill, and the fill against the page.
    contrast: { rest: Contrast.text, [facts.states.disabled]: Contrast.inactive },
  }),
);

const solid = Surface.own({
  label: "solid",
  // Under the pointer, darker: toward the label it would be 3.89:1, which the build refuses.
  fill: { rest: tone.base, [hover]: Css.mix(tone.base, 85, "#000000") },
  ink: tone.on,
});

const ghost = Surface.own({
  label: "ghost",
  fill: { rest: "transparent", [hover]: Css.mix(tone.base, 6, "transparent") },
  ink: tone.base,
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
- `Recipe.Drawn<typeof button, { variant: "ghost" }>["color"]` is the type of `tone.base`: `Token.Var<"color", "tone", "base", …>`, with the groups reading it reads. It reads one case a prop: of `{ wide: boolean }` it is a sentence, since a recipe draws one of two rows for it.

| Operation                      | Result                                                                                                                              |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| `Look.merge(a, b, c)`          | Combines two or more looks. Their properties must be disjoint.                                                                      |
| `Look.replace(a, b)`           | Replaces matching properties in `a` with those in `b`. Other longhands in the same group survive. Nest calls to apply a third look. |
| `Look.omit(a, ["userSelect"])` | Removes named properties, for example when a component writes them inline. Unknown keys are errors.                                 |

`Look.replace` and `Part.override` also support `pipe(a, Look.replace(b))` and `pipe(look, Part.override(contract))`. `Look.merge` requires all arguments in one call.

Every value the types read is known where it is written. A look, a case, a variant, a default or a target that is one of several (`flag ? a : b`, a spread of one) is refused with a sentence wherever a look is taken: the choice is a variant of a recipe. `Look.merge` takes its looks written out, and refuses a list of a length the types do not know. The lists of `Part.make` and `Part.facts` are written in place or declared `as const`.

### On an element

This section covers the optional Effect UI binding. For another renderer, use [Drawing.make](#a-binding-for-another-renderer). In Effect UI, pass the element factory `h`, a tag and a look or recipe to `Style.on`.

- `Style.on(h, "div", look)`, for a look or a recipe with no prop
- `Style.on(h, "button", recipe, { props, override, part, wrap, lend, focus })`

Pass a tag so the binding can start with a fresh element. Effect UI gives the same type to a bare element and one that already has classes or component behavior. Chain attributes and children on the result, as in `Style.on(h, "li", item).key(id).attr("aria-label", name).children(text)`.

If you pass `props`, name every prop and use `undefined` to select a default. You can omit `props` entirely when all variants have defaults or are optional and there are no dynamic values. Both `Style.on(h, "article", card)` and `Style.on(h, "article", card, { override })` work in that case.

Use `part` to attach component behavior before the binding applies styles. Pass a part directly, as in `part: popover.positioner`, or supply a function. Return the same element or `undefined` to render nothing. The return type reflects that choice. Returning another element or adding a class or style causes `NotBare`. Wrapping the element before styling can trigger `Resealed`. Use `wrap` for that instead.

A component that takes one more part for its element types that option with `Style.Lend`, the element a part is given: `(element: Style.Lend<Html.H<Msg>["button"]>) => Style.Lend<Html.H<Msg>["button"]>` takes a part of effect/ui/kit as it is, and the component gives the element through it before its own.

Use `wrap` to place the styled element in a portal or append content after its children, as in `wrap: (drawn) => drawn.children(Chevron(h))`. Return the element or a parent containing it. Dropping it causes `Unplaced`. Changing its class, style or reserved state causes `Resealed`. If the part returns `undefined`, the binding skips `wrap`. Commands required by siblings added in `wrap` become requirements of the view.

`lend` draws an element for a part of effect/ui/kit that takes it beside its own. A scrollbar takes its thumb that way: it writes the thumb's states, sets the hook that writes the thumb's length inline and builds the thumb into the scrollbar, all where it is applied. So the thumb is drawn inside the scrollbar's part, and `lend` names the element that part is given: `Style.on(h, "div", scrollbar, { part: (element) => scrollArea.scrollbar({ element, thumb: Style.on(h, "div", thumb, { lend: element }), keepMounted: true }) })`.

The result is the scrollbar. `lend` takes the element of the part that is running and nothing else: `true`, an element `h` makes and a drawn element are type errors, and an element kept from a part that has returned is `NotBare`. The part that takes a lent element writes its states over the element's. An element no part took is sealed as any drawn element is, and so is a drawn element given to such a part without `lend` (`Resealed`).

Effect UI checks the final node in the browser and on the server. Violating any of these rules raises `Resealed`.

- Only the recipe and its override may supply classes.
- Inline styles may contain dynamic properties and declarations allowed by the part contract.
- A state of its part is as `part` wrote it, where it was applied or in a hook it set. A state written after `part` returned is refused, and so is a style.

The binding writes the class and style in a `forward` hook. Inspect the rendered node to see them. The hook checks writes from later methods, hooks and parts. A part can wrap a control alongside a hidden input, for example, but it must preserve the control.

A component of effect/ui/kit that takes an element and returns a type of its own, as `Button` and a detached `DialogTrigger` do, is given as `part`. Given a drawn element it does not type-check where its view is used: a drawn element requires `Style.Drawn`, which a parent does not inherit and no view provides, and such a component returns its own type with the requirements of the element it took (`Type 'Drawn' is not assignable to type 'never'`). A part that is generic in its element, as `dialog.trigger`, returns the drawn element's own type and takes one.

An element that takes focus shows it (WCAG 2.2 2.4.7). A look writes no outline: `Focus.ring` draws one outside the box under `:focus-visible`, `Focus.inside` one inside it, `Focus.within` one on a container while focus is inside it, and each states how the element shows its focus, its facet. A drawing that writes no outline keeps the browser's ring. `Focus.delegated` removes the element's own ring for its container's: `Style.on` of a `button`, an `a`, an `input`, a `select`, a `textarea`, a `summary`, an `iframe`, or the element of a part whose facts say `focusable: true`, with a drawing whose base, or a case of it the props may choose, is `Focus.delegated`, names the container with `focus: { within: drawing }`, a drawing of `Focus.within`: `Style.on(h, "input", input, { focus: { within: group } })`. `Focus.waived({ because })` removes the ring and says why no indicator is owed, which the build's report lists. Each is held in the types, and `focus` adds nothing where the element is drawn. The build holds the ring's color to 3:1 against what the constructor says it lies on, and opaque (see Contrast). What can hide or move such an element and its ring (`opacity`, `scale`, `zoom`, `rotate`, `translate`, `transform`, `clipPath`, the `offset` keys) is given to it by `Focus.shown(fields)` alone: `Style.on` of an element that takes focus refuses a drawing that writes one of them in a plain look, and the build reads what `Focus.shown` writes in each cell of focus, where the element keeps the browser's ring too (SC122). `Focus.shown({ scale: { [Cond.active]: 0.98 } })` is a press that shrinks a button, and `Focus.shown({ opacity: { [Cond.disabled]: 0.5 } })` a disabled one: a cell of `:disabled` is inactive by its condition. A value that hides and moves nothing (an `opacity`, `scale` or `zoom` of 1 or `"100%"`, a turn of `"0deg"`, a move of `0` or `"0px"`, `"none"`, and a motion path's initial `offsetDistance: "0%"` and `offsetRotate: "auto"`) is a plain look's. A value `Css` makes is not one of them, as its type does not carry its numbers: `translate: Css.xy(0, 0)` on such an element is refused, and `translate: "none"` is taken. `Focus.shown` given a run or a list of runs says to wrap them in `Motion.animations(...)`. Keyframes that set one of these keys, or whose answer under reduced motion does, are run on such an element by `Focus.shown(Motion.animations(...))`: the build reads the frames each run holds the element in, its last where it fills forwards (its first for a count of 0, which ends where it starts), its first through a delay of more than 5 seconds where it fills backwards, and every stop where it repeats without end, runs longer, or is paused in the cell (`playState: "paused"`, which holds whatever frame it was paused at), in each cell of focus. Its own `zoom`, `scale` and `transform` and those of a frame multiply: three factors of 0.5 draw an eighth, which is refused. An entrance that fills none passes its frames in a moment and is taken; a run on a scroll or a view timeline, a delay the build cannot evaluate, and a timing function that overshoots its stops on a run that repeats are refused (SC122): `Focus.shown(Motion.animations(Motion.animate(rise, { duration: "200ms", easing: "ease-out" })))` is an item that rises into place.

An element `h` has no tag for, such as `h.el("my-item")` or a custom element, is drawn from a record that names it: `Style.on({ item: h.el("my-item") }, "item", look)`.

<!-- demo: packages/strict-css/test/guide/button.ts -->

```ts
// A view: it draws effect/ui/kit's Button with the recipe. It makes no style.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Html from "effect/ui/html/Html";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import * as UiButton from "effect/ui/kit/Button";

import { button } from "./button.css.ts";

// `Style.on` makes the element, so a caller gives none.
type Kit<Msg> = Omit<NonNullable<Parameters<typeof UiButton.Button<Msg>>[1]>, "element">;

/** The kit's options, the recipe's props, and `style` for a caller's override. */
export type ButtonOptions<Msg> = Kit<Msg> & Recipe.Options<typeof button>;

export const Button = <Msg>(h: Pick<Html.H<Msg>, "button">, options: ButtonOptions<Msg> = {}) => {
  const { variant, tone, wide, style, ...kit } = options;

  return Style.on(h, "button", button, {
    // Every prop of the recipe is named, so a variant added to it is an error here.
    props: { variant, tone, wide },
    override: style,
    // The kit's component is given the element `h` makes, before the seal.
    part: (element) => UiButton.Button(h, { ...kit, element }),
  });
};
```

### A caller, and the stylesheet

Create an override with `Part.override(contract, look)` in a style module. The contract identifies a specific element. For example, `Part.OverrideOf<typeof parts.button>` accepts only button overrides. If you have the recipe, use `Recipe.part(button)` and `Recipe.Override<typeof button>`.

Overrides use a later cascade layer. Replacing a property overrides every state of that property. The build checks each exported override against every matching recipe row and reports failures at the override.

Two contracts can use the same classes with different contrast declarations. Within one contract, identical classes must have identical declarations about contrast and surfaces. Otherwise neither the compiler nor the browser audit can distinguish the overrides. The compiler reports `SC126 OverridesAlike`, including for overrides generated by a helper or a loop.

<!-- demo: packages/strict-css/test/guide/page.css.ts -->

```ts
// A caller's style module: a look of its own, and an override for the button's contract.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";

import { root } from "./button.css.ts";
import { ground } from "./tokens.css.ts";

export const toolbar = Look.make({ display: "flex", gap: "0.5rem" });

/**
 * An override is held to the button's contract where it is written. The build reads it over
 * every row of the button's recipe: a box taken out of the flow names what it lies on.
 */
export const corner = Part.override(
  root,
  Look.make({ on: [ground], position: "absolute", insetInlineEnd: "1rem" }),
);
```

<!-- demo: packages/strict-css/test/guide/page.ts -->

```ts
// A caller's view: it draws buttons, one with an override. It makes no style.
import type * as Html from "effect/ui/html/Html";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { Button } from "./button.ts";
import { corner, toolbar } from "./page.css.ts";

export const view = <Msg>(h: Html.H<Msg>) =>
  Style.on(h, "div", toolbar).children(
    Button(h, {}).children("Save"),
    Button(h, { variant: "ghost", tone: "accent", style: corner }).children("Help"),
  );
```

Without the plugin, call `Sheet.css()` after the style modules have loaded or use `Sheet.css(button, toolbar)` for a subset. `Sheet.classes()` lists classes and their declarations. A mark has a class but no declaration. In Vitest with the plugin, these functions see the modules loaded so far. In a browser without the plugin, the rules go into one `<style data-strict-css>` element. A compiled app loads the generated CSS file instead.

### A wrapper

If a wrapper sets properties of its own, expose `Part.narrow(contract, own)` to callers. Pass `Override.compose(own, style)` to the wrapped component. The narrowed contract prevents callers from replacing properties the wrapper owns.

The caller's override must target that exact narrowed contract. For nested wrappers, narrow the inner wrapper's contract again and compose each pair in order. This lets the compiler check the combined result for each wrapper separately.

<!-- demo: packages/strict-css/test/guide/danger.css.ts -->

```ts
// A wrapper's style module: a button that is always red, and what its caller may still set.
import * as Css from "@kutur-kit/strict-css/Css";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Token from "@kutur-kit/strict-css/Token";

import { root } from "./button.css.ts";
import { tone } from "./tokens.css.ts";

/**
 * The wrapper's own override of the button: a theme of the tone, which the contract lists. The
 * build reads it under every button that reads the tone, so its red is lighter on a dark page,
 * where a ghost button's label lies on the page.
 */
export const red = Part.override(
  root,
  Token.theme(tone, {
    base: Css.lightDark("#cb2a2f", "#ff8a8d"),
    on: Css.lightDark("#ffffff", "#0a0a0a"),
  }),
);

/** The button's contract, less the keys `red` sets: what the wrapper's `style` option takes. */
export const dangerRoot = Part.narrow(root, red);
```

<!-- demo: packages/strict-css/test/guide/danger.ts -->

```ts
// A view that wraps another: it sets keys of its own and still takes a caller's override.
import type * as Part from "@kutur-kit/strict-css/Part";
import type * as Html from "effect/ui/html/Html";

import * as Override from "@kutur-kit/strict-css/Override";

import { Button, type ButtonOptions } from "./button.ts";
import { type dangerRoot, red } from "./danger.css.ts";

export type DangerOptions<Msg> = Omit<ButtonOptions<Msg>, "style" | "tone"> & {
  /** An override made for `dangerRoot`: it cannot set what the wrapper set. */
  readonly style?: Part.OverrideOf<typeof dangerRoot>;
};

export const DangerButton = <Msg>(
  h: Pick<Html.H<Msg>, "button">,
  options: DangerOptions<Msg> = {},
) =>
  // The two overrides as one. They share no key: the caller's was made for the narrowed contract.
  Button(h, { ...options, style: Override.compose(red, options.style) });
```

### A part, its states and other elements

`Part.facts` says what a headless part does to its element. A state is a `data-*` attribute the part writes: `selected: true` is `data-selected`, there while the state is on and absent while it is off, and `edge: ["start", "end"]` is `data-edge="start"` or `data-edge="end"`. `facts.states.selected` and `facts.states.edge.start` are the conditions that read them. `writes` lists the longhands the part writes in the element's inline style in every state, which no look of the element then sets, `sometimes` what it writes there in some states only or what has no longhand, as the style attribute spells it (`transform`, `transition-duration`), and `vars` the custom properties it writes there, each with its kind: `vars.activeWidth` is a value that reads `--active-width`. A custom property a part writes in some states only is given with what it is otherwise: `anchorWidth: ["length", "0px"]` is read as `var(--anchor-width, 0px)`. What it is otherwise is a text of the variable's kind, in the types too: a length for a length, and for a position a keyword or two of them, as `transformOrigin: ["position", "top left"]`. A variable given with its kind alone is read bare. Where its part has written none, a declaration that reads it is invalid when the browser computes it, and the property is as if no look set it: `blockSize` is `auto`. So a length that is `auto` until a part measures it is declared with no value otherwise. `focusable: true` says the part gives an element that is no control a `tabindex`, so that it takes focus: `Style.on` asks its drawing to show that focus, as it asks a `<button>`'s. A part writes no `colorScheme`, in `writes` or `sometimes`: the build reads each pair in a scheme it sees, and one written inline it does not (#ededed of the dark scheme on a light page's white is 1.17:1).

A state named like a pseudo-class shadows it on the part's element. `Part.facts({ states: { disabled: true } })` makes `[Cond.disabled]` and `[Cond.enabled]` in a look of that part's recipe, or in an override of its contract, a type error with a sentence that names `facts.states.disabled`: the part writes `data-disabled` where it disables the element, `aria-disabled` on a focusable one among them, and `:disabled` holds only of a form control the browser disables. A look behind a cast is refused the same way when the style module runs. The types see the part wherever a look meets it, in `Recipe.make` and `Part.override`, and a look a constructor made carries the conditions an author gave it (`Motion.animations({ rest: [], [Cond.open]: [...] })`), so no lint or build rule is needed beside them. The table of the states that shadow a condition is in "Looks, conditions and a recipe".

<!-- demo: packages/strict-css/test/guide/tabs.css.ts -->

```ts
// A style module: tabs drawn over a headless part. What the part does to its elements, one
// variant two elements share, a compound for each of its cases, and conditions that read another
// element.
import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Surface from "@kutur-kit/strict-css/Surface";

import { palette, space } from "./tokens.css.ts";

/**
 * What the part does to a tab. A state is a `data-*` attribute the part writes on the element:
 * `selected: true` is `data-selected`, there or not, and `edge: ["start", "end"]` is
 * `data-edge="start"` or `data-edge="end"`.
 */
const tabFacts = Part.facts({ states: { selected: true, edge: ["start", "end"] } });

/**
 * What it does to the indicator: `writes` are the longhands it writes in the element's inline
 * style, which no look then sets, and `vars` the custom properties it writes there, each with
 * the kind of its value. `activeWidth` is `--active-width`.
 */
const indicatorFacts = Part.facts({
  writes: ["insetInlineStart"],
  vars: { activeWidth: "length" },
});

/** The list names itself, with a container for what is inside to ask the width of. */
const list = Cond.mark("tabList");

/** A tab names itself with its facts, so another look reads its states. */
const tabMark = Cond.mark("tab", tabFacts);

export const listLook = Look.make({
  mark: list,
  containerType: "inline-size",
  position: "relative",
  display: "flex",
  // `has`: an element inside the list is a selected tab.
  borderBlockEndColor: {
    rest: "transparent",
    [Cond.has(tabMark, tabFacts.states.selected)]: palette.text,
  },
  borderBlockEndStyle: "solid",
  borderBlockEndWidth: "1px",
});

/** One variant of two elements, declared once: cases that draw nothing, and the default. */
const variant = Recipe.withDefault(Recipe.literals(["line", "pill"]), "line");

/** A caller may set anything on a tab but its color, which says which one is selected. */
export const tabPart = Part.make("app/Tabs.tab", tabFacts, { deny: ["color"], tokens: [palette] });

export const tab = Recipe.make(tabPart, {
  base: Look.merge(
    // A tab is a button, which the engine fills where no look does: its own fill, and its label's
    // color, which a state of the part, read off its facts, changes.
    Surface.own({
      label: "tab",
      fill: "transparent",
      ink: { rest: palette.accent, [tabFacts.states.selected]: palette.text },
    }),
    Look.make({
      mark: tabMark,
      // An `aria-*` attribute with a value, which the part writes too.
      fontWeight: { rest: 400, [Cond.aria("selected", "true")]: 600 },
      // The list is at least this wide: a container query of the marked element.
      paddingInline: { rest: "0.5rem", [Cond.minInlineSize(list, "30rem")]: space.pad },
      // A value of a state, and a value only some browsers draw.
      borderStartStartRadius: {
        rest: 0,
        [tabFacts.states.edge.start]: "0.5rem",
      },
      textWrapStyle: { rest: "auto", [Cond.supports("textWrapStyle", "balance")]: "balance" },
    }),
  ),
  variants: {
    // The cases and the default of `variant`, with this element's looks.
    variant: Recipe.like(variant, {
      line: Look.empty,
      pill: Look.make({ borderEndEndRadius: "9999px", borderEndStartRadius: "9999px" }),
    }),
    active: Recipe.flag(),
  },
  // While `active`, a look for each case of `variant`: `by` names the variant, and `looks` has
  // every case of it.
  compound: {
    held: {
      when: { active: true },
      by: "variant",
      looks: {
        line: Look.make({ textDecorationLine: "underline" }),
        // A held pill is a fill that holds the label: a surface of its own, whose ink is read on it.
        pill: Surface.own({
          label: "tabHeld",
          fill: palette.surface,
          ink: { rest: palette.accent, [tabFacts.states.selected]: palette.text },
        }),
      },
    },
  },
});

export const indicator = Recipe.make(Part.make("app/Tabs.indicator", indicatorFacts), {
  base: Look.merge(
    Surface.decor({ fill: palette.accent }),
    Look.make({
      position: "absolute",
      insetBlockEnd: 0,
      blockSize: "2px", // The custom property the part writes. `insetInlineStart` is the part's to write inline: a
      // look that set it would be a type error.
      inlineSize: indicatorFacts.vars.activeWidth, // `beside`: a selected tab is in the same parent as the indicator.
      opacity: { rest: 0, [Cond.beside(tabMark, tabFacts.states.selected)]: 1 },
    }),
  ),
  variants: {
    variant: Recipe.like(variant, { line: Look.empty, pill: Look.make({ display: "none" }) }),
  },
});
```

The view below has a part written in place of one of effect/ui/kit, to show what one does: it writes the attributes its facts declare to the element it is given, and returns it. `Style.on` seals the element after, so a view that draws it writes none of them.

<!-- demo: packages/strict-css/test/guide/tabs.ts -->

```ts
// A view: the tabs, drawn over a part written here in place of one of effect/ui/kit. The part
// writes the states its facts declare; the recipes read them.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Html from "effect/ui/html/Html";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { indicator, listLook, tab } from "./tabs.css.ts";

export interface TabsOptions extends Recipe.Options<typeof tab, "active"> {
  readonly names: ReadonlyArray<string>;
  readonly selected: string;
  /** The tab held down. */
  readonly active?: string | undefined;
}

export const Tabs = <Msg>(h: Html.H<Msg>, options: TabsOptions) =>
  Style.on(h, "div", listLook)
    .attr("role", "tablist")
    .children(
      options.names.map((name, index) =>
        Style.on(h, "button", tab, {
          props: { variant: options.variant, active: options.active === name },
          override: options.style,
          // What a headless part does: it is given the element `h` makes, writes its states and
          // returns it. A state that is on is the attribute with no value, and one that is off
          // is no attribute. A state with values is written with the value.
          part: (element) =>
            element
              .attr("role", "tab")
              .attr("aria-selected", options.selected === name ? "true" : "false")
              .attr("data-selected", options.selected === name ? "" : undefined)
              .attr("data-edge", index === 0 ? "start" : "end"),
        })
          .key(name)
          .children(name),
      ),
      // The part writes the width of the selected tab as a custom property, and its place inline.
      // A view has no way to: this element's style is its recipe's.
      Style.on(h, "span", indicator, { props: { variant: options.variant } }),
    );
```

### A dynamic prop, a mark and a placement

Use `Token.dynamic` for numbers that become available at runtime, such as a progress percentage. Reference the token in a look, list it once under the recipe's `dynamic` key and pass the number as a prop. A dynamic look needs that recipe. Using it directly, passing it as an override or omitting the dynamic prop from the recipe fails validation.

Use `mark` to name an element for `Cond.within`, `Cond.beside`, `Cond.has`, `Cond.scope` or a container query.

For Effect UI document styles, use `Style.htmlClass` and `Style.bodyClass` in the head. Pass a look or a recipe without a part or dynamic props. Name all recipe props.

<!-- demo: packages/strict-css/test/guide/meter.css.ts -->

```ts
// A style module: a meter whose width is a number the page computes, in a row that names itself
// for what is inside it, with a fill that is the meter's own.
import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Motion from "@kutur-kit/strict-css/Motion";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Surface from "@kutur-kit/strict-css/Surface";
import * as Token from "@kutur-kit/strict-css/Token";

import { ground, palette } from "./tokens.css.ts";

/** A number the view gives: the share of the track that is filled, written inline. */
const share = Token.dynamic("share", { unit: "%", initial: 0 });

/**
 * The fill is the meter's own. `Token.local` registers a property that does not inherit, so a
 * theme of an element around the meter does not set it, and the contract below lists no group.
 */
const fill = Token.local("fill", { color: "#0068d6" });

/** A mark: the row names itself, and a look inside reads the row's state. */
const row = Cond.mark("row");

export const rowLook = Look.make({ mark: row, display: "grid", gap: "0.25rem" });

/** A caller may set the height, and nothing else. */
export const track = Part.make("app/Meter.track", Part.noFacts, { allow: ["blockSize"] });

export const meter = Recipe.make(track, {
  base: Look.merge(
    // A bar: no text on it, at any opacity, which may change while the row around it is
    // hovered.
    Surface.decor({ fill: fill.color, opacity: { rest: 0.75, [Cond.within(row, Cond.hover)]: 1 } }),
    Look.make({ inlineSize: share, blockSize: "0.25rem" }),
  ),
  // A theme of a local group sets its tokens on the element the recipe draws.
  variants: { full: Recipe.flag(Token.theme(fill, { color: "#1a7f37" })) },
  // The recipe lists the number, so its view gives it as a prop.
  dynamic: { share },
});

/**
 * Keyframes are made by Motion.keyframes and run by Motion.animate. A frame holds values, never
 * branches. Each stop of keyframes on text is read as a state of it: an opacity there is 0 or 1.
 * Under reduced motion this one plays none.
 */
const pulse = Motion.keyframes({ "50%": { opacity: 0 } }, { reduced: "none" });

/**
 * A label shown while the page waits: a pseudo-element is a key with fields of its own, and the
 * animation stops for a user who asked for less motion.
 */
export const waiting = Look.merge(
  Look.make({
    "::after": { content: Css.content([Css.str("…")], { alt: "" }), color: palette.text },
  }),
  Motion.animations(Motion.animate(pulse, { duration: "1s", iterations: "infinite" })),
);

/**
 * A spinner of twelve steps. Its stops are counted as changes, 13 in a second, and the statement
 * says none of them flashes an area; the build's report lists it.
 */
const spin = Motion.keyframes(
  { to: { rotate: "1turn" } },
  {
    reduced: "none",
    flashes: Motion.noFlash({ because: "twelve spokes turn in place; no area changes luminance" }),
  },
);

export const spinning = Motion.animations(
  Motion.animate(spin, { duration: "1s", iterations: "infinite", easing: Css.steps(12) }),
);

/**
 * A look for `<html>`: the head takes a look, or a recipe with no dynamic prop. `<html>` paints
 * the app's one ground.
 */
export const page = Surface.page(ground);
```

<!-- demo: packages/strict-css/test/guide/meter.ts -->

```ts
// A view: a dynamic prop, a placement and the document's head. It makes no style.
import type * as Html from "effect/ui/html/Html";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { meter, page, rowLook, waiting } from "./meter.css.ts";

/** A meter in a row. `done` is a number from 0 to 1. */
export const Meter = <Msg>(h: Html.H<Msg>, done: number) =>
  Style.on(h, "div", rowLook).children(
    Style.on(h, "div", meter, {
      // `share` is the dynamic prop: any finite number, written to the element's inline style.
      props: { full: done >= 1, share: done * 100 },
      // The drawn element, sealed, placed in another: here a wrapper that clips it.
      wrap: (drawn) => h.div.attr("role", "presentation").children(drawn),
    }),
    // What else an element holds is written to what `Style.on` returns.
    ...(done < 1 ? [Style.on(h, "span", waiting).attr("role", "status")] : []),
  );

/** Entries for the document's head: the look's classes on `<html>`. */
export const head = [Style.htmlClass(page)];
```

### Values `Css` makes, and a pipe

<!-- demo: packages/strict-css/test/guide/gallery.css.ts -->

```ts
import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Surface from "@kutur-kit/strict-css/Surface";
// A style module: values with no text form of their own, each made by its constructor of `Css`,
// three looks put together, and an override made in a pipe.
import { pipe } from "effect/Function";

/** As many columns as fit, each at least 12rem, and rows of one height. */
export const gallery = Look.make({
  display: "grid",
  gridTemplateColumns: Css.tracks([Css.minmax("12rem", "1fr")], "auto-fill"),
  gridAutoRows: "10rem",
  gridAutoFlow: "row dense",
  gap: "1rem",
});

export const tilePart = Part.make("app/Gallery.tile", Part.noFacts, { deny: ["filter"] });

export const tile = Recipe.make(tilePart, {
  base: Look.merge(
    // An image draws no text, so its filter changes none the build reads: a decor's. A filter's
    // functions, in the order they are applied.
    Surface.decor({
      filter: { rest: "none", [Cond.hover]: Css.filter({ brightness: 1.1, saturate: 1.2 }) },
    }),
    Look.make({ objectFit: "cover", objectPosition: "center" }),
  ),
  // An item that spans two tracks each way.
  variants: {
    wide: Recipe.flag(Look.make({ gridColumnEnd: Css.span(2), gridRowEnd: Css.span(2) })),
  },
});

/** A caption cut after two lines: the one layout every browser clamps lines in. */
const clamped = Look.make({
  display: "-webkit-box",
  boxOrient: "block-axis",
  lineClamp: 2,
  overflow: "hidden",
});

const lettered = Look.make({
  // Layers, the first on top: each has its own color, a hex beside a composed one.
  textShadow: Css.textShadow(
    { y: "1px", color: "#000000" },
    { y: "1px", blur: "2px", color: Css.rgb(0, 0, 0, 0.4) },
  ),
});

/**
 * A scrim over a photo the build knows nothing of: the caption's own fill, with its white text.
 * It is checked over the worst grey any photo can be, and white text holds 5.74:1 on it over
 * white.
 */
const shaded = Look.merge(
  Surface.own({ label: "scrim", fill: Css.rgb(0, 0, 0, 0.6), ink: "#ffffff" }),
  Look.make({ on: Surface.unknown }),
);

/** Three looks as one: no two of them set a key in common. */
export const caption = Look.merge(clamped, lettered, shaded);

/**
 * A gradient: the side or the angle it runs to, then two stops or more. It draws no text: the
 * build reads no image, and refuses one under text.
 */
export const fade = Surface.decor({
  image: Css.linearGradient("bottom", "transparent", Css.rgb(0, 0, 0, 0.6)),
});

/**
 * A row of chips that fades the chips scrolled past its edges, along its own scroll: the build
 * knows the mask, and what lies under a faded edge scrolls out of it whole.
 */
export const chips = Look.merge(
  Surface.scrollFade({ axis: "inline", size: "1.5rem" }),
  Look.make({ display: "flex", gap: "0.5rem" }),
);

/** A dialog's backdrop: what is behind it is blurred. */
export const dialog = Look.make({
  "::backdrop": Look.merge(
    Surface.decor({ fill: Css.rgb(0, 0, 0, 0.4) }),
    Look.make({ backdropFilter: Css.filter({ blur: "8px" }) }),
  ),
});

/** A caller's override, piped: the contract first, as in `Part.override(contract, look)`. */
export const raised = pipe(Look.make({ zIndex: 1 }), Part.override(tilePart));
```

### Values the browser computes for the element

Some functions of CSS are computed for each element: what holds where it is drawn, its place among its siblings, an attribute. Each is a constructor of `Css`, typed by what it gives, so a key takes it only where its grammar does:

- `Css.when(branches, otherwise)` is `if()`: the first branch whose condition holds, `otherwise` where none does, `Css.when([[Cond.minWidth("48rem"), "2rem"]], "1rem")`. A condition is one of `Cond` of the page (a query of the media, `Cond.supports`, `Cond.supportsSelector`) or `Cond.ownToken(token, value)`, the element's own token at a value, `style(--token: value)`. A state of the element, a mark, `Cond.print` and `Cond.screen` are refused: a state is a branch of the look, and `media()` asks of a feature and no type of media. `Cond.ownToken` is refused as a branch of a look, since no rule asks an element of its own token, and it is a test alone: `Css.when` in a branch's value asks it with another condition, and the values swapped ask its negation. Its test is the one `Cond.ownToken` makes, which no text spells: the run holds a text spelt by hand to a token that was made and to the token's kind, and `kit/strict-css-condition-key` of `@kutur-kit/oxc/strict-css` reports a test of any kind typed as text. A conjunction that never holds is refused, as in a look, and so is a test that decides nothing: one an earlier branch asks, and one of a `Css.when` in a branch's value, or in a branch of a look, that never holds there or holds wherever the branch does (`[Cond.dark]: Css.when([[Cond.not(Cond.dark), "1px"]], "2px")`, `Cond.ownToken(t.n, 3)` inside `Cond.ownToken(t.n, 2)`). A token of `Token.local` has no value where no element sets it, so a test of its default never holds and is refused, by `Cond.ownToken` and `Cond.token`. The values are of one kind, `otherwise`'s, and none is a keyword. The key holds each to its range, as it holds one value: `zIndex: Css.when([[Cond.dark, 1]], 0.4)` is refused.
- `Css.calcSize(basis, (size) => …)` is `calc-size()`, a size computed from another, which is how a size transitions to and from `auto`: `Css.calcSize("auto", (size) => size)`. The basis is an intrinsic size, a length or percentage, another `Css.calcSize`, or `any`, which has no size to compute with: `Css.calcSize("any", () => "10rem")`. A length of 0 is written `0px` there, since no engine reads a bare 0 in `calc-size()`. A size of `auto`, and one computed from one, is a value of its own kind, taken where the key takes `auto` (`inlineSize`, `minBlockSize`, `flexBasis`); the other bases by every size, least and most size. Neither is a length. Firefox reads no `calc-size()`, so a size that opens to one opens to `auto` where it is not read:

  ```ts
  const grown = Css.calcSize("auto", (size) => size);

  Look.make({
    "::details-content": {
      blockSize: {
        rest: "auto",
        [Cond.supports("blockSize", grown, { as: "grown" })]: { rest: 0, [Cond.open]: grown },
      },
      overflowBlock: "clip",
    },
  });
  ```

- `Css.siblingIndex` and `Css.siblingCount` are numbers to compute with: `Css.times("40ms", Css.siblingIndex)`, the value first and the number it is multiplied by after it. `Css.progress(value, start, end)` is how far a value is between two, a number from 0 to 1. `Css.random(least, most, step?)` and `Css.randomItem(a, b, …)` pick for each element, and `Css.calcMix(a, share, b)` mixes two values as `Css.mix` mixes two colors. The values of each are of one kind, the first's; a bare `0` is a number, as in every calculation, so `Css.random(0, "9px")` is refused, and so is a bare `0` after a length in every calculation, `Css.plus(size, 0)` in `Css.calcSize` among them: no engine reads `max(1px,0)` or `calc-size(auto,size + 0)`, and `"0px"` is written. Each value `Css.randomItem` picks from, and the fallback of `Css.attrAs` and `Css.inherit`, is held to the key's range. A calculation of a percentage is refused where the key's lengths are none, as `"50%"` is: `borderWidth: Css.max("5%", "1px")`. A calculation whose operands are each a percentage is a percentage, which a key of percentages alone takes (`fontStretch: Css.max("50%", "60%")`), and one of percentages and lengths is a length. A percentage `Css.attrAs`, `Css.inherit` or a custom function gives is taken wherever a length that may be a percentage is, and so is a token whose default is a percentage: `Token.vars("box", { inset: "5%" })` is refused by `borderWidth`, and a theme gives a percentage to no token whose default is none. `Css.when` and `Css.randomItem` of percentages are a percentage, which `opacity` and `fontStretch` take. Text given to a constructor, in every slot and inside a list or a record too (a point of `Css.shape`, a stop of a gradient, a field of `Css.shadow`, a step of `Css.transform`, a value of `Css.list`), is held as a key holds it, in the types and when the module runs: `Css.alpha("#12345", 0.5)`, `Css.random("1e3px", "1px")`, `Css.env("safe-area-inset-top", ".5px")` and `Css.max("-0px", "1px")` are refused. A slot is held to what its function reads, as a key is: an offset and a blur of `Css.shadow`, `Css.textShadow` and a drop shadow, a blur, `translateZ`, the third length of `translate3d` and `perspective` take no percentage, and a blur, a perspective, a radius and the size of `Css.xywh` nothing below 0.
- `Css.alpha(color, alpha)` is a color with another alpha in its own space, the alpha a number or a function of the color's own; `Css.contrastColor(color)` is white or black, whichever contrasts more.
- `Css.attrAs(name, kind, otherwise?)` reads an attribute as a length, a number, a color, an angle, a time or a percentage: `attr(data-size type(<length-percentage>), 10rem)`. `Css.attr` reads it as text. `Css.inherit(token, otherwise?)` is the token's value on the parent.
- `Css.image(color)` is an image of one color, `Css.paint(name)` an image a paint worklet draws, `Css.filterImage(image, filter)` an image with a filter applied, and an option of `Css.imageSet` names the type of its file, `[Css.url("a.avif"), "1x", "image/avif"]`. `Css.urlWith(href, { crossOrigin, referrerPolicy, integrity })` is an image asked for as the request says: an engine reads the request where an image is fetched and drops it under a filter, a clip or a marker, so it is an image and no address.
- `Css.shape(start, commands, fillRule?)` is an outline of typed commands (`{ line: { to: [x, y] } }`, `{ arc: { by, of, sweep } }`, `"close"`, a curve of one control point or two), for `clipPath`, `offsetPath` and `shapeOutside`; a length of it may be a token or a calculation. Firefox drops a fill rule in `offsetPath`, which holds one to Chromium and WebKit. `objectViewBox` takes a rectangle alone, `Css.inset`, `Css.rect` or `Css.xywh`: no engine reads another shape there. An edge of `Css.rect` may be `"auto"`, the box's own edge; `Css.xywh` is a corner and a size, and takes none. `Css.superellipse(curve)` is the curve of a corner: any finite number, below 0 a curve into the box, and `"infinity"` or `"-infinity"` for the square corner and the notch. `Css.paletteMix(a, share, b, space?)` mixes two font palettes, and `Css.dynamicRangeLimitMix(a, share, b)` two limits of a high dynamic range.

Where fewer engines read a function than every one, its constructor says which, and the build's `engines` holds it when the module runs, as it holds a key: `if()`, `calc-size()`, `palette-mix()` and a request's `crossOrigin`, `referrerPolicy` and `integrity` are read by Chromium and WebKit, `random-item()`, `calc-mix()`, `inherit()`, `filter()` and `cross-fade()` by WebKit, `attr()` with a type by every engine in every key of its kind (the step tries `Css.attrAs` of each kind in each key that takes it, and `keyedEngines` holds it by the kind it makes), and `paint()` and `dynamic-range-limit-mix()` by Chromium. A value made of one carries it, and the key it is set on holds it again to the engines that read both: `columnHeight` (Chromium) refuses `Css.calcMix` (WebKit) at every baseline, and `shapeOutside` holds `Css.shape` and `Css.path` to Chromium and WebKit, which read `shape()` and `path()` there while Firefox does not. A key the engine step tried a function in holds it to what each engine read there (`keyedEngines` of the same file). The step tries a calculation, `random()`, `calc-mix()` and `sibling-index()` with a value of each kind they make (`calc(2 + 1)`, `calc(5% + 1%)`, `calc(7deg + 1deg)`) in every key that takes that kind, under the names the stylesheet writes the key by: `strokeWidth: Css.plus(2, 1)` is held to Chromium and WebKit, `cx: Css.calcMix(1, 50, 3)` is read by no engine, and `maskBorderWidth: Css.plus("1px", "2px")` is read by the two that read `-webkit-mask-box-image-width`. A value is held by the kind of the whole: `sibling-index()`, `sibling-count()` and `progress()` make a number, and a calculation of another kind with one in it is that kind, so `cx: Css.times("7px", Css.siblingIndex)` is a length every engine reads where `cx: Css.siblingIndex` is a number Chromium alone reads. A number that rounds to 0 is tried beside one that does not: a grid has no line 0, and `gridColumnStart: Css.plus(1, 1)` is held to Firefox and WebKit, which read `calc(0.2 + 0)` there. A call of a custom function is held to the engines that read `@function` in the key, and a call given to another's argument to WebKit, which alone computes it: `columnHeight` (Chromium) refuses one. `src/internal/functions.ts` has the tables, and test/engines.test.ts holds them to `scripts/engines.json`.

### Fonts, counter styles, fallbacks, pages and view transitions

Eight at-rules are a module each. What `make` gives is a value of one kind, which the key that reads it takes and no other key does: a family for `fontFamily`, a palette for `fontPalette`, a counter style for `listStyleType`, a fallback for `positionTryFallbacks`, a page for `page`, a transition for `viewTransitionName`. Named alternates are turned on by `FontFeatures.alternates`, a value of `fontVariantAlternates`, and a custom function is called by `CustomFunction.call`, a value of the kind it returns. A name written as text, `Css.ident("card")`, is refused by those keys: it would name a rule that may not exist.

A rule is named by its content, as keyframes are, and a build gives it a short name. A view transition is named by its author, since a page snapshots one element under each name; a second transition of the name with other parts is a `Clash`. The stylesheet has a rule where a class reads its value: a family no look reads is in no stylesheet, and its files are never asked for.

<!-- demo: packages/strict-css/test/guide/rules.css.ts -->

```ts
// Rules a value names: each is made in a style module, and is in the stylesheet where a look
// reads its value.
import * as CounterStyle from "@kutur-kit/strict-css/CounterStyle";
import * as Css from "@kutur-kit/strict-css/Css";
import * as CustomFunction from "@kutur-kit/strict-css/CustomFunction";
import * as FontFace from "@kutur-kit/strict-css/FontFace";
import * as FontFeatures from "@kutur-kit/strict-css/FontFeatures";
import * as FontPalette from "@kutur-kit/strict-css/FontPalette";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Motion from "@kutur-kit/strict-css/Motion";
import * as Page from "@kutur-kit/strict-css/Page";
import * as PositionTry from "@kutur-kit/strict-css/PositionTry";
import * as Surface from "@kutur-kit/strict-css/Surface";
import * as ViewTransition from "@kutur-kit/strict-css/ViewTransition";

// `@font-face`: a family is its faces, and a value of `fontFamily`.
const inter = FontFace.family(
  FontFace.make({
    sources: [
      FontFace.local("Inter"),
      FontFace.source(Css.url("/fonts/inter.woff2"), { format: "woff2" }),
    ],
    weight: [100, 900],
    display: "swap",
  }),
  FontFace.make({
    sources: [FontFace.source(Css.url("/fonts/inter-italic.woff2"), { format: "woff2" })],
    weight: [100, 900],
    style: "italic",
    display: "swap",
  }),
);

export const body = Look.make({ fontFamily: Css.fontStack(inter, "system-ui", "sans-serif") });

// `@font-palette-values`: the colors a family's color glyphs are drawn with, a value of
// `fontPalette`.
const muted = FontPalette.make(inter, { base: "dark", colors: [[0, "#808080"]] });

export const quiet = Look.make({ fontFamily: inter, fontPalette: muted });

// `@font-feature-values`: the font's alternates by names, which a value of
// `fontVariantAlternates` turns on. A name the rule lacks is a type error.
const alternates = FontFeatures.make(inter, {
  styleset: { rounded: [3, 5] },
  characterVariant: { slashedZero: [2] },
});

export const figures = Look.make({
  fontFamily: inter,
  fontVariantAlternates: FontFeatures.alternates(alternates, {
    styleset: ["rounded"],
    characterVariant: ["slashedZero"],
  }),
});

// `@function`: a value of one kind computed from typed parameters, and a call of it, a value of
// that kind (Chromium and WebKit).
const gutter = CustomFunction.make({ size: "length", steps: "number" }, "length", (p) =>
  Css.times(p.size, p.steps),
);

export const spaced = Look.make({
  paddingInline: CustomFunction.call(gutter, { size: "0.5rem", steps: 3 }),
});

// `@counter-style`: a value of `listStyleType`, and of a counter's `style`.
const dagger = CounterStyle.make({ system: "cyclic", symbols: ["†", "‡"], suffix: " " });

export const notes = Look.make({ listStyleType: dagger });

// `@position-try`: where an anchored element is placed when it overflows where its look places
// it. A browser tries the fallbacks in the order of the list.
const above = PositionTry.make({ positionArea: "block-start", marginBlockEnd: "4px" });

// It lies over whatever is under it where it is placed, so it paints a fill of its own.
export const popup = Look.merge(
  Surface.own({ label: "popup", fill: "#ffffff", ink: "#171717" }),
  Look.make({
    position: "absolute",
    positionArea: "block-end",
    marginBlockStart: "4px",
    positionTryFallbacks: Css.list("flip-inline", above),
  }),
);

// `@page`: the sheet an element is printed on, with its margin boxes and its first page.
const sheet = Page.make({
  size: ["a4", "portrait"],
  margins: { top: "20mm", right: "15mm", bottom: "20mm", left: "15mm" },
  boxes: { "bottom-center": { content: Css.content([Css.counter(Css.ident("page"))]) } },
  first: { margins: { top: "40mm" } },
});

export const report = Look.make({ page: sheet });

// A view transition: the name an element is snapshotted under, and the rules of that name's
// pseudo-elements. Two animations of one element are two lists of one length. A part takes no
// branch, so its keyframes move nothing: nothing could say what is drawn under reduced motion.
const fadeIn = Motion.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } });

const tintIn = Motion.keyframes({ from: { color: "#5a7a9a" } });

const hero = ViewTransition.make("hero", {
  navigation: "auto",
  // The browser moves and sizes the group: under reduced motion the stylesheet stops every
  // group, and the snapshots fade.
  group: { animationDuration: "300ms" },
  old: { animationName: "none" },
  new: {
    animationName: Css.list(fadeIn, tintIn),
    animationDuration: Css.list("200ms", "300ms"),
  },
});

export const card = Look.make({ viewTransitionName: hero });
```

- **`FontFace`**: `source(Css.url(…), { format, tech })` and `local(name)` are where a face comes from. `weight` is 1 to 1000, `"normal"` or `"bold"`; `style` is `"normal"`, `"italic"`, `"oblique"` or `Css.oblique("12deg")`, a slant in degrees (Chromium alone keeps `oblique 1turn`, which is 360deg: an angle no engine keeps in degrees); `stretch` is a percentage of 0 or more or its keyword. Each is one value or the two ends of a variable font's, in either order, as a browser reads them: `weight: [100, 900]`, `style: ["-12deg", "0deg"]`. `unicodeRange` is ranges up to U+10FFFF, the lower end first. `sizeAdjust` is a percentage; the three overrides take `"normal"` too. `featureSettings` takes `Css.feature`, `variationSettings` `Css.axis` (Chromium and Firefox) and `languageOverride` an OpenType tag, `Css.str("TRK")`: 1 to 4 characters of printable ASCII with no quote or backslash, as `fontLanguageOverride` takes (Firefox). Each number and range is checked in the types as a look's value is, and two faces of one family that say the same of it are refused there too.
- **`FontPalette`**: `make(family, { base, colors })` is a palette of a family `FontFace.family` made: every engine drops one of a generic family. `base` is `"light"`, `"dark"` or the index of the font's palette, a whole number 0 or more; `colors` replaces entries of it, each its index and a color in hex, the one form of a color every engine keeps there (each drops `currentColor`, `light-dark()` and a token). Both are checked in the types.
- **`FontFeatures`**: `make(family, { swash, stylistic, ornaments, annotation, styleset, characterVariant })` names a family's alternates, each name with the index of the font's alternate: one index, a number, for the first four, a list of one or more for a stylistic set, a list of one or two for a character variant, each a whole number from 0 to 2147483647. Every engine drops a second index of a swash, a third of a character variant, a negative one and one with a fraction, and keeps `@styleset{a:21}` and `@character-variant{a:100 1}`. A name is letters, digits, `-` and `_` and no keyword of CSS; a name another rule of the family gives another index is a `Clash`, since the stylesheet would read one of the two. `alternates(rule, { swash: "flourish", styleset: ["rounded"], historicalForms: true })` takes names of that rule alone, a name as text for the first four kinds and a list for a set and a variant, in the types, each once and one of each kind that takes one, and writes the functions in the order the engines write them; `historicalForms` alone is the keyword `"historical-forms"`, which the key takes. The alternates are drawn where the element's font is of the rule's family. No engine reads `@historical-forms`.
- **`CustomFunction`**: `make(parameters, returns, result)` takes parameters by name, each a kind a token registers that a key takes (`color`, `length`, `percentage`, `number`, `angle`, `time`), the kind returned, and the result, computed from the parameters by the constructors of `Css`: each parameter is a value of its kind, written `var(--0)` in the function's own scope, where no token's name and no fact's starts with a digit. A parameter may have a default, written as text, `{ steps: { kind: "number", otherwise: 2 } }`, which a call that leaves the argument out computes with; a number is written as JavaScript prints it, `1e+21` for 1e21, which the engines that read `@function` read. `call(fn, { size: "1rem", steps: 3 })` takes an argument of each parameter's kind, may leave out one with a default (and takes no `undefined` for it), and takes no other name; a default before an argument given is written in its place. A browser puts the result in place of the call as the value it computed, so a call of a measure is written in `calc()`, `calc(--gutter(.5rem,3))`, which rounds it where a key takes whole numbers and holds it to the key's range, as every calculation is: `fontWeight` computes 1000 of a result of 2000, where `font-weight:--f(2000)` alone is dropped. A length parameter takes a percentage, so a key whose lengths are none refuses a call given one, or one that leaves one to a default. Chromium and WebKit read `@function`, so `engines: 3` refuses it. The result reads tokens as any value does, and no fact of a part: give the fact as an argument. A parameter read outside the result of its function is refused when the stylesheet is written.
- **`CounterStyle`**: the options are held to the system. `numeric` and `alphabetic` take two symbols or more, `additive` takes `additiveSymbols` with whole weights that fall, and `extends` takes another style and no symbols. A symbol is text: no engine keeps an image. `first`, the ends of a `range` (the lower first, or `"auto"`) and a `pad` are whole numbers in the types. `speakAs` takes a keyword or another style; Chromium and Firefox read it, Chromium alone `"spell-out"`, and the build's `engines` holds each keyword by its own answer of the engine step.
- **`PositionTry`**: it sets the insets, the margins, the sizes, `alignSelf`, `justifySelf`, `positionAnchor` and `positionArea`. A browser reads no other property in the rule, and each is refused.
- **`Page`**: `size` is `"auto"`, a paper, a paper turned, one length for a square sheet or two; a length is 0 or more and no percentage, which no engine reads. `margins` are by the side of the sheet (`top`, `right`, `bottom`, `left`), since a sheet has no direction of text, and take a length of any sign, a percentage or `"auto"`, reading no token. `boxes` are the sixteen margin boxes, each with properties as a look names them. `first`, `left`, `right` and `blank` hold what differs on those pages. Chromium alone keeps margin boxes and `marginSafety`, Chromium and Firefox `orientation`, and Firefox alone `blank`; the build's `engines` holds each box and each `marginSafety` by its own answer of the engine step, and its refusal names the one written.
- **`ViewTransition`**: `group`, `imagePair`, `old` and `new` are the rules of `::view-transition-group(name)` and the three others. `navigation` (`"auto"` or `"none"`) and `types` write `@view-transition`. `make` names a transition by a hash of its name, so no other stylesheet or script can name it; `exposed` writes the name as given, for a script or a stylesheet the package does not write, and no short name of the build is one. `makeClass` is a value of `viewTransitionClass`, alone or in `Css.list`: its parts are drawn for each element of the class, `::view-transition-old(*.name)`. A part's value by condition is by `Cond.reducedMotion` alone, written as a media query around its rule; its `animationName` takes no branch, and keyframes that move are `Motion.keyframes(frames, { reduced })`, whose answer plays under reduced motion. Keyframes that move with no answer are refused in the types and when the module runs. `pseudoElement(transition, part)` is the key of a look drawn on `<html>` that draws a part by conditions, as the transition's type.

A form fewer engines keep than the build's `engines` asks for is refused when the module runs, as a key or a keyword is: `scripts/engines.json` has what each engine keeps of each at-rule (`descriptors`), read back from the CSSOM, and of a font's source what it loads: `format("collection")` and `tech(color-CBDT)` Chromium alone, `format("svg")` WebKit alone, `tech(features-graphite)` Firefox alone, and `tech(color-COLRv1)`, `tech(color-SVG)` and `tech(color-sbix)` two engines. A page's margin in viewport units is read by Chromium and WebKit.

The lists a browser reads side by side (an animation's names and durations) are of one length in a fallback, a margin box and a part of a transition, across `Look.merge` and `Look.replace`, and in every combination of a recipe's cases over its base: `{ base: names of two, variants: { speed: { slow: durations of three } } }` is refused, and so are a case of one variant with two names and one of another with three durations.

The properties inside a fallback, a margin box and a part of a transition are a value each: no branch, and no value that reads a fact of a part.

## The build

<!-- demo: packages/strict-css/test/guide/vite.config.ts -->

```ts
// The app's Vite config. In a Vitest config the plugin is optional: with it, tests import the
// compiled style modules.
import { strictCss } from "@kutur-kit/strict-css/vite";
import { defineConfig } from "vite";

export default defineConfig({ plugins: [strictCss()] });
```

The Vite plugin executes style modules in Node using your Vite config. Helpers, imports and `import.meta.env` run at build time. Keep browser globals and request-specific data out of these files.

The plugin serializes the exports shown below. It marks compiled looks and recipes with `Drawing.compiled` and freezes them. Recreating the array by hand causes `Uncompiled`. The marker registry is shared across package copies in the same JavaScript realm so separately bundled modules can use the same binding.

| Export                                                                                | In the compiled module                                                                              |
| ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| a look that reads no fact of a part                                                   | `f(["a0 b1"])`: its classes, marked by `Drawing.compiled`                                           |
| a recipe                                                                              | `f([base, allowed, defaults, tables, dynamic, states, writes])`                                     |
| an override                                                                           | `"Oa0 Ob1"`: its classes, in the layer above every recipe's                                         |
| a condition, text, a finite number, a boolean, `null`, and objects and lists of these | itself: a hole, `undefined`, `-0`, a key `__proto__`, a frozen object and one with no prototype too |
| a look that reads a fact, a contract, a token, a value, facts, a variant, a function  | `undefined`: it exists while styles are built                                                       |

The compiler groups properties that depend on the same variants into a lookup table. Each combination of variant values requires one row. The limits are 256 rows per table and 1,024 per recipe. If you see `SC006 TooManyRows`, use the listed properties and variants to split independent decisions. The compiled `allowed` expression validates the entire override. The `states` expression matches reserved `data-*` attributes.

The stylesheet has a rule for each class an export holds. A look that only a recipe or another look was made of, and a look nothing exports, add nothing. Rules under one query share its block, and a rule under two is written inside the block of the one the rules beside it share: `@media (width>=48rem){.a{…}@media (prefers-color-scheme:dark){.a{…}}}`. A class's rules stay in the order the class holds them, which decides the branch drawn, so a query's block is written again where another class's block must stand between two of them. One object exported under two names is one object in the bundle; an object that two exports hold inside them is written in each, and a recipe a second style module hands on is a second object there. What no literal holds as the style module made it is refused (`SC111 NotKept`): an object that holds itself, a symbol for a key, data nested past 64 levels and a member whose getter throws. So is a module that exports the name `then`: whatever imports such a module whole is given what `then` gives.

Strict CSS reserves two cascade layers. Recipes use `sc` and overrides use `so`. Declaring either layer in another stylesheet could change their precedence, so the build reports `SC107`.

- **`vite build`** scans imports from all environment entry points and evaluates reachable style modules. It assigns short names, emits a single content-hashed stylesheet and links it from `index.html`. The stylesheet bypasses Vite's CSS pipeline. Import `href` from `virtual:strict-css` for its URL. Use `vite build --app` to share names across client and server builds.
- **`vite build` with `build.lib`** requires `names: "hash"`. Ship the resulting stylesheet with the bundle. To distribute a library that consumers can recompile with their own Vite plugin, use [the CLI](#the-command).
- **`vite build --watch`** compiles the style modules again after an edit of one, or of a file one imports.
- **`vite dev`** compiles each style module on first import. It uses hashed classes and inserts a `<style>` element per module. When a dependency changes, Vite updates only CSS if the exports stay the same. Otherwise it updates importers too. The plugin keeps its own dependency cache under `cacheDir`.
- **Vitest** can run the original style modules directly. Add the plugin to test compiled imports and catch module-level failures. Tests must import build-only values such as tokens from another style module or they get `SC103`. Run `vite build` or `strict-css check` separately for cross-module checks, including contrast across surfaces, schemes and combined flashes. Vitest excludes style modules and their importers from its disk cache when the plugin is active.
- **A short name means nothing outside its build.** The stylesheet's address is from the same build as every class in the bundle, so HTML and stylesheet of two builds do not meet unless they are put together by hand. A server build run apart from its client build takes the client's names with `names: { from: "dist/client/.vite/strict-css.json" }`, and is refused without them (`SC106`). The file holds a hash of every token's default, so a server build made after a default changed is refused too. An app that links a stylesheet under a fixed name, or inserts HTML of another deploy, sets `names: "hash"`.
- **Short names follow use.** The class written most takes the shortest name, so one edit can rename classes it did not touch and change the hash of every chunk that holds one. `names: "hash"` keeps a class's name for as long as its rules are the same, at eight or nine characters a class.

| Option      | Type                                                                                     | Default                           | Does                                                                                                      |
| ----------- | ---------------------------------------------------------------------------------------- | --------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `names`     | `"hash" \| "short" \| { prefix?: string; avoid?: ReadonlyArray<string>; from?: string }` | short in a build                  | `"hash"` for hashed names in every build, or `{ prefix, avoid, from }`                                    |
| `include`   | `RegExp`                                                                                 | `*.css.ts`, `.mts`, `.js`, `.mjs` | which files are style modules, by path                                                                    |
| `always`    | `ReadonlyArray<string>`                                                                  | none                              | style modules to compile besides those the walk reaches, as paths from the root                           |
| `libraries` | `ReadonlyArray<string>`                                                                  | dependencies with a manifest      | packages whose style modules the build compiles with the app's                                            |
| `engines`   | `1`, `2` or `3`                                                                          | `1`                               | the baseline: how many of Chromium, Firefox and WebKit must read a key or a keyword for a look to take it |
| `authoring` | `RegExp`                                                                                 | `*.test.*`, `*.spec.*`            | modules that may import `Look`, `Recipe`, `Token`, `Css`, `Cond` and `Part` besides style modules         |
| `schemes`   | `["light"]`, `["dark"]` or `["light", "dark"]`                                           | both                              | the schemes the app draws, which the stylesheet's root states and every check reads alone                 |

`include` and `authoring` are one expression each: several patterns are joined with `|`. An option of another type, and an option the plugin does not have, fail the config where the plugin is made, with the option's name.

### The app's schemes

Set `schemes` to `["light"]`, `["dark"]` or `["light", "dark"]`. The plugin writes `color-scheme` on `:where(:root)` in layer `sc` and checks only the selected schemes. Development and Vitest use the same setting. Empty, duplicate or reversed lists fail validation. The CLI accepts `--schemes light`, `--schemes dark` or `--schemes light,dark`.

- **Light alone**: `strictCss({ schemes: ["light"] })`. The page is light on a dark system too, `Css.lightDark` draws its first color, and the build checks that one. The dark half of a color, as `@kutur-kit/ui` ships both, is neither drawn nor checked.
- **Dark alone**: `strictCss({ schemes: ["dark"] })`, the same of the dark scheme.
- **Both, following the system**: the default. The root is `color-scheme: light dark`, and the page follows the system's setting.
- **Both, with the app's own choice**: a recipe of `<html>` whose cases are `Surface.page(ground, { scheme: "light" })` and `{ scheme: "dark" }`, and a case of none (`Look.empty`) for the system's. A look writes no `colorScheme`: a scheme is the page's, or a region's. A class on `<html>` sets its scheme over the root's, whatever the system says, and the build reads each case of the recipe in its scheme.

- **A region of the other scheme**: a surface that holds it, `Surface.make(ground, { fill, ink, scheme: "dark" })` in a light app. The page and its ground stay light. The surface's own pair is read in its scheme, and what may lie on it (an element that sets no scheme, with no `on` or an `on` that names it) in that scheme over that surface alone, beside the app's scheme over the others. That brings back the dark half: every element that may lie on the region, a library's controls among them, is read in the dark half of each token and of each theme the app makes, so a brand of single colors needs a dark half too (`Css.lightDark`), or a theme on the surface (`Surface.make`'s `theme`). A refusal read there names the region: `dark scheme, at rest, where it lies on the surface band in page.css.ts` for an element with a fill of its own, `on the surface band in page.css.ts` for one without. `on: [ground]` says an element never lies there. A ground whose fill answers forced colors asks the same of a surface's fill: `{ rest: "#14101f", [Cond.forcedColors]: Css.system("Canvas") }`.

A region of one scheme is always a surface, and never `<html>`: `<html>` draws the ground, and what lies on the ground is read over the ground's fill in the app's schemes. `Style.htmlClass` of a look or a recipe with a case that is another surface is a type error, and the build refuses a recipe of the page's look with a case that is a region (`SC115`). A scheme of the page outside the stated ones is refused at the build (`SC121 SchemeUndrawn`), with the option named. So is a branch on the system's scheme in an app of one scheme, of any key (`Cond.dark` or `Cond.not(Cond.dark)`, in a look, a theme, a token's default, `Css.when`, or a frame of keyframes the look names): there the system's setting does not say which scheme the page is drawn in. Where the value does not branch itself, the refusal names the frame of keyframes and the token whose default branches. A part writes no scheme inline: `colorScheme` in `writes`, and `color-scheme` or `all` (which resets it) in `sometimes` of `Part.facts`, are type errors, and refused when the facts are made.

```text
SC121 SchemeUndrawn: page.css.ts html: colorScheme at rest is "dark": the app draws the light scheme alone (the option schemes is ["light"]), so the page would draw the dark scheme there, which no check of the build read. Remove it, or add "dark" to the option schemes.
```

`Sheet.css()` is no build: it states no scheme on the root, and a page drawn with it draws `color-scheme` as its own looks set it.

For server rendering, import `href` from `virtual:strict-css` and link that stylesheet in the HTML head. Add `@kutur-kit/strict-css/client` to the `types` array in your tsconfig or add `/// <reference types="@kutur-kit/strict-css/client" />` to a declaration file.

<!-- demo: packages/strict-css/test/guide/server.ts -->

```ts
// A server's entry in an app built with the plugin: the page's HTML in a document that links the
// stylesheet of the same build. `virtual:strict-css` is the plugin's module, and its types are
// `@kutur-kit/strict-css/client`.
import * as Render from "@kutur-kit/strict-css/effect-ui/Render";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as HtmlServer from "effect/ui/html/HtmlServer";
import { href } from "virtual:strict-css";

import { view } from "./page.ts";

const App = Html.component({ name: "App", model: Schema.Struct({}), message: Schema.Never }).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => h.main.children(view(h)),
});

const template = `<!doctype html><html><head><link rel="stylesheet" href="${href}" /></head><body><div id="app"><!--app-html--></div></body></html>`;

/**
 * The document, or a `StyleError.StyleError`: effect/ui leaves a view that threw out of the page and
 * lists the error, and `Render.strict` fails the render with it.
 */
export const document = HtmlServer.renderToHtml(App, {}).pipe(
  Render.strict,
  Effect.map((rendered) => HtmlServer.document(template, rendered)),
);
```

### Vitest

<!-- demo: packages/strict-css/test/guide/vitest.config.ts -->

```ts
// A Vitest config with the plugin: a test imports the compiled style modules, and what a build
// refuses of a module or of a look by itself fails the test file that loads the module. Without
// the plugin the same tests run with the style modules as they are written.
import { strictCss } from "@kutur-kit/strict-css/vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [strictCss()],
  test: { include: ["src/**/*.test.ts"] },
});
```

### A server with no plugin

<!-- demo: packages/strict-css/test/guide/static.ts -->

```ts
// A server with no plugin: the style modules run where they are imported, and `Sheet.css()` is
// the stylesheet of everything they made. An app that mounts in a browser provides
// `Render.layer`, so a view that threw a `StyleError` is reported and not left out of the page
// in silence.
import * as Render from "@kutur-kit/strict-css/effect-ui/Render";
import * as Sheet from "@kutur-kit/strict-css/Sheet";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as HtmlServer from "effect/ui/html/HtmlServer";

import { Tabs } from "./tabs.ts";

export const App = Html.component({
  name: "Static",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.main.children(Tabs(h, { names: ["One", "Two"], selected: "One", variant: undefined })),
});

/**
 * The page with its stylesheet inline. `Sheet.css()` is read after the render: a style module
 * the page imports has run by then, and its rules are in the text.
 */
export const page = HtmlServer.renderToHtml(App, {}).pipe(
  Render.strict,
  Effect.map(
    (rendered) =>
      `<!doctype html><html><head><style>${Sheet.css()}</style></head><body>${rendered.html}</body></html>`,
  ),
);

/**
 * For the app's runtime in a browser: a `StyleError` a view throws there is thrown again from a
 * task of its own, as an uncaught error, or given to the function passed here.
 */
export const reported: Array<string> = [];

export const StyleErrors = Render.layer((error, path) => {
  reported.push(`${path}: ${error.message}`);
});
```

### The command

```sh
strict-css build dist                # a library: compile dist/**/*.css.js in place
strict-css extract src --out app.css # the stylesheet of some style modules, hashed names
strict-css check src                 # run style modules and report what is refused
strict-css check src --engines 3     # and refuse what fewer than three engines read
strict-css check src --schemes light # an app of the light scheme alone
```

`strict-css build` is for a library, after its own build. It runs each `dist/**/*.css.js` in Node and leaves two files for it: `button.css.js`, the compiled exports as literals with hashed names, and `button.css.src.js`, the module as it was authored. It writes `dist/strict.css`, and `dist/strict-css.json`, a manifest that names the compiled modules. A package states another place for its manifest with `"strictCss"` in its `package.json`.

- An app with no plugin imports the compiled modules and links `dist/strict.css`.
- An app with the plugin runs the authored modules in its own build, with its own copy of this package. The library's classes get the app's names and are checked as the app's are, only the exports the app imports add rules, and the app's style modules can read the library's tokens, theme them with `Token.theme`, call its helpers and make an override for a contract it exports. Nothing of a library is taken from data: the manifest holds no class and no contract.
- The command does the same for a style module it runs: an import of a compiled `*.css.js` is answered with the `*.css.src.js` beside it. So `strict-css extract` and `check` take an app's override for a compiled library's contract.
- A dependency of the app's `package.json` that has a manifest is found without being listed. Any other is named in `libraries`, as is a library published as it was written, with no `strict-css build`. A compiled library the build was not told of is refused (`LibraryNotListed`): its classes would have that library's names and no rule in the app's stylesheet.

On validation failure, the CLI prints the location and reason, exits with status 1 and writes no stylesheet or manifest. `check` reports errors per module. When piping output through `tee`, enable `set -o pipefail` so CI sees the failure.

Use `strict-css extract` to generate a static stylesheet without a bundler. Node and the extractor generate the same hashed class names from the same style definitions.

`strict-css audit` prints what the audit kept as files (see The audit's command below).

## The audit

Use `@kutur-kit/strict-css/Audit` in browser tests to check layout, focus, motion and assumptions about the rendered page. The audit stays out of application bundles unless you import it. Run axe-core separately for accessible names, roles, ARIA and text contrast.

Provide a Vitest or Playwright host layer. Call `Audit.run` to inspect findings or `Audit.check` to fail a test. Both run checks in the page and return structured results. Vitest imports the audit module directly. Playwright injects a bundled script that includes Effect. When computed styles cannot determine a color, the audit samples screenshots.

### Layout stability

Use `const report = yield* Audit.layout` after the page reaches the state you want to test, before running checks that move focus or scroll. Provide only `Audit.layerPlaywright(page)` or `Audit.layerVitest(page)`. The page can use any CSS or rendering framework.

- `report.overflowX` measures how far the document extends beyond the viewport in CSS pixels. A horizontally scrolling table inside a container can still pass.
- `report.stability` is `null` when the browser lacks the Layout Instability API. In Chromium, use `expect(report.stability?.cls).toBe(0)` to fail on any unexpected shift or missing measurement.
- `report.stability.shifts` lists each shift’s score, time in milliseconds since navigation and `hadRecentInput` flag. Each source gives the element that moved, if available, and its previous and current rectangles. The element that moved may be below the one that caused the shift.

The measurement waits for fonts and two animation frames. It reads the browser’s buffered entries for the current document. Repeated calls include earlier shifts. A new document starts a fresh measurement. For an isolated test, open a fresh page. The score uses the largest burst of unexpected shifts, with gaps under one second and a total duration under five seconds. Shifts after recent input remain in the report but do not count toward the score. The top document cannot report movement inside embedded frames.

### Forced-color selections

Use `Forced.pair("highlight")` for text on a system highlight. Chromium can paint a Canvas backplate behind HighlightText and hide the label. The generated rule keeps that system pair together, removes shadows and background images, and uses the text color for borders and decorations. Label wrappers inherit the text color, including flex and grid labels. For inline SVG icons, use `fill="currentColor"` or `stroke="currentColor"` and leave unpainted areas set to `none`. Nested controls and generated pseudo-elements return to browser color adjustment. Test custom icons and text in both contrast themes.

### Check control styles before rendering

`Look.make`, `Look.merge`, `Look.replace` and `Recipe.make` reject a literal minimum above the corresponding maximum when both use the same unit and apply together. A maximum of zero works across units. The `BoxConstraints` diagnostic identifies the properties and conditions. The check skips dynamic values, mixed units and pairs with more than 12 independent conditions.

The browser audit checks `Focus.delegated` against the rendered ancestors in the build manifest. A missing visible `Focus.within` ancestor produces a `Statement` finding with reason `FocusDelegation`.

### Check control rows and shortcuts

Run `Audit.auditControls({ root: "main" })` after the controls appear. It returns `automatic` and `declared` group reports plus `uncovered` groups with selectors for their roots and members. A failed geometry check raises `GeometryFailed`. Use `Audit.checkControls` to fail on uncovered groups or an empty inventory. Both work with plain HTML and any CSS. Run them separately from `Audit.check`, which checks accessibility.

- A single-line flex row with a direct input, textarea or select and a button gets `Audit.controlRow`. It checks alignment, equal height, top inset and text collisions. The preset expects two members by default. Set `count` and `items` for longer or wrapped structures.
- Sibling `kbd` elements in a button, link, menu item or enclosing `kbd` get `Audit.keycaps`. A single character, including a combined Unicode character, must be square within 2 CSS pixels by default. Set `tolerance` to change this limit and the row alignment tolerance. A multi-character key such as Ctrl can grow. For multi-character labels and icons, the ink must span at least 16% of the width and 20% of the height. Icon keys must also be square. Narrow characters such as I have no default density threshold. For punctuation, symbols and lowercase letters, the default vertical check accounts for the glyph’s position relative to a capital H in the same font. Set an explicit `optical.tolerance` to compare the ink directly to the key center.
- Other sibling controls, controls inside nested single-control wrappers in a flex or grid layout and groups such as forms, fieldsets, toolbars and tab lists need a contract. Pass `groups` to check them. One contract must cover every visible member together. Separate checks on each member cannot detect differences between them. A declared `exclude` accounts for matching members without measuring them. The scan stops at nested composites and wrappers with several controls.

Discovery ignores isolated controls and clipped screen-reader helpers. Controls with `aria-hidden` or zero opacity can still occupy space and receive clicks, so discovery includes them. Specify `count` when a missing control should fail the test.

For centered labels and icons, set `paint: "pixels"` and `optical: {}`. The audit compares screenshots with and without text and graphics. It checks the center of the changed pixels' bounding box against the center of the control on both axes. `optical.tolerance` defaults to 2 CSS pixels. `minWidthRatio` and `minHeightRatio` specify the minimum fraction of each dimension the ink must span, from above 0 to 1. Narrow the check with `optical.items`, for example to check only the button beside a left-aligned text field.

Keep the measured controls fully in view and pause animation. Missing ink and offscreen controls fail the optical check. In a declared scrolling group, partially or fully clipped items are reported as `unmeasurable`. Scroll them into view and check again. It measures text, including native button, submit and reset labels, inline SVG and images. A background icon or generated content alone needs a different check. The measured center can differ from the perceived center of asymmetric artwork. Set a tolerance appropriate to your design. The `checkControls` example below checks two shortcut keys and a search row.

### Catch movement and overlap in a component

Use `Css.innerRadius("9px", "4px")` in the style module to derive a 5px inner corner. Pass the full distance between the border boxes, including padding and border. The result stops at zero. The type checker and build reject percentages, negative literals and unitless lengths. Use `"0px"` for zero.

Use `Audit.checkGroup` to verify the result in a browser. This example assumes a toolbar with two text-only toggle buttons with IDs `left` and `right`. Both toggles start released. Run it on a disposable test page. Clicks can change application state. Provide one host per page. If a test already provides the host, omit the `Effect.provide` calls.

<!-- demo: packages/strict-css/test/guide/audit/geometry.ts -->

```ts
import type { Page } from "playwright";

import * as Audit from "@kutur-kit/strict-css/Audit";
import * as Geometry from "@kutur-kit/strict-css/Geometry";
import { Effect, Match, type Scope } from "effect";

const alignment = Geometry.group({
  name: "Alignment",
  axis: "row",
  gap: "2px",
  inset: "4px",
  radius: "9px",
  corners: "concentric",
  sizing: "uniform",
});

const toolbar = {
  ...alignment.audit,
  root: "#bar",
  items: ":scope > button",
  count: 2,
  distinct: "aria-pressed",
} as const satisfies Audit.GroupOptions;

export const checkToolbar = (page: Page) =>
  Effect.gen(function* () {
    const widths = yield* Audit.breakpoints();
    yield* Audit.checkWidths([320, 375, ...widths], Audit.checkGroup(toolbar));
    yield* Audit.checkContent({
      root: toolbar.root,
      items: toolbar.items,
      cases: [{ text: "" }, { text: "123456789" }, { text: "Speichern", textScale: 2 }],
    });
    yield* Audit.checkGroup({
      ...toolbar,
      states: "all",
      paint: "pixels",
      clearGap: true,
      sequence: [
        { click: "#left", expect: { "aria-pressed": true } },
        { hover: "#right" },
        { click: "#left", expect: { "aria-pressed": false } },
      ],
    });
  }).pipe(Effect.provide(Audit.layerPlaywright(page)));

export const checkTabs = (page: Page) =>
  Effect.gen(function* () {
    const tabs = Audit.tabs({
      root: "#settings-tabs",
      activation: "manual",
      paint: "pixels",
      labels: [
        { kind: "text", text: "Profile" },
        { kind: "text", text: "Security" },
      ],
      labelContrast: 4.5,
      panelText: ["Profile settings", "Security settings"],
      panelContrast: 4.5,
      preserve: ["#page-title"],
      baseline: true,
    });

    yield* Audit.checkContainerWidths(
      "#settings-panel",
      [280, 320, 480],
      Audit.checkGroup({ ...tabs, states: "rest" }),
    );
    yield* Audit.checkGroup(tabs);
  }).pipe(Effect.provide(Audit.layerPlaywright(page)));

export const checkPreview = (page: Page, hydrate: Effect.Effect<void>) =>
  Audit.checkHydration({ root: "main", items: "iframe, h2" }, hydrate).pipe(
    Effect.provide(Audit.layerPlaywright(page)),
  );

export const checkVariations = (
  open: (scenario: Audit.Scenario) => Effect.Effect<Page, Error, Scope.Scope>,
) =>
  Audit.checkScenarios({
    widths: [320, 375, 768, 1280],
    schemes: ["light", "dark"],
    directions: ["ltr", "rtl"],
    textScales: [1, 2],
    content: ["default", "long", "empty"],
    pointer: ["fine", "coarse"],
    check: (scenario) =>
      Effect.gen(function* () {
        const page = yield* open(scenario);
        const text = scenario.content;

        const labels = Match.value(text).pipe(
          Match.when("default", () => ["Left", "Right"] as const),
          Match.when("long", () => ["Align left", "Align right"] as const),
          Match.orElse(() => ["", ""] as const),
        );

        yield* Audit.verifyScenario(scenario, {
          root: toolbar.root,
          items: toolbar.items,
          baseFontSize: 16,
          labels,
        }).pipe(
          Effect.andThen(Audit.checkGroup(toolbar)),
          Effect.provide(Audit.layerPlaywright(page)),
        );
      }),
  });

export const checkControls = (page: Page) =>
  Audit.checkControls({
    root: "main",
    groups: [
      Audit.keycaps({ root: "#shortcut", count: 2, gap: 3 }),
      Audit.controlRow({
        root: "#search",
        gap: 8,
        paint: "pixels",
        optical: { items: "button", tolerance: 2, minWidthRatio: 0.25 },
      }),
    ],
  }).pipe(Effect.provide(Audit.layerPlaywright(page)));
```

Keep shared layout data in a plain module. Call `Geometry.group` separately in a style module and a Node test. Use `radius`, `inset`, `gap` and `innerRadius` in the styles and spread `audit` into the test. The gap uses px. Pixel radii and insets give exact expectations. For tokens and relative lengths, the audit checks the measured relationship between corners. Add independent expectations such as `count`, a measured gap or a particular theme's inset to catch mistakes in the shared data.

Keep the group local to the style module. The Vite plugin rejects exporting it alongside compiled styles or importing `Geometry` in client code. Use plain data for presets that must run through that plugin.

### Check combinations and reproduce failures

Your fixture applies each scenario. In the example, `open` creates a Playwright context with the requested viewport width, scheme and touch support. It also sets the document direction, text size and labels. Use `Effect.acquireRelease` to close each context. `Audit.verifyScenario` checks the viewport, media queries, direction, visible label elements, text and computed font size before running the group check. It cannot infer what your content names mean.

`Audit.scenarios(options)` lists the scheduled cases. The default covers every pair of settings. Use `coverage: "exhaustive"` to cover interactions among three or more settings. `Audit.checkScenarios` stops at the first failure and returns a `ScenarioFailed` with the case and original error.

To collect multiple failures, pass the same options and a `signature(error)` function to `Audit.exploreScenarios`. Include the failing rule and target in the signature. The report lists each scheduled case and one example per signature. The reducer resets one setting at a time to the first value on that axis, keeping a change only if the signature still matches. It retries the reduced case and reports `reproduced`. This search can miss a smaller combination. Replay it with `Audit.replayScenario(failure.scenario, check)`. Each attempt gets its own Effect scope. The caller must assert that the report's `failures` array is empty to fail CI.

### Tabs and toggle groups

Pass `Audit.tabs({ root: "#tabs", activation: "manual" })` or `Audit.toggleGroup({ root: "#tools", selection: "multiple" })` to `Audit.checkGroup`. Both default to `states: "all"` and pixel comparisons. Scroll the group into view first. Use an isolated Playwright page because real inputs change focus, selection and application state.

- Tabs require one selected tab. With automatic activation, arrow keys select. With manual activation, Enter and Space each get a separate pass. The active tab must control a visible `tabpanel` labelled by that tab. With `panels: true`, the audit counts only panels linked to this list by `aria-controls` or `aria-labelledby`. Pass a selector such as `panels: "#settings [role=tabpanel]"` to catch unrelated or unlinked panels in the same section. Use `panelText` in tab order to require a visible text fragment after activation. An empty entry skips that tab's text check. The audit checks panel bounds against clipping ancestors and samples clip paths in the viewport. It cannot verify the shape of an offscreen clip path. Assert application-specific outcomes separately.
- Toggle groups select direct child buttons and activate with Space. Set `selection` to `"single"` for exactly one pressed button, `"optional"` for zero or one, or `"multiple"` for independent buttons. For optional and multiple selection, the audit activates each enabled button twice with each input to check both selection and deselection. A multiple toggle must leave its peers unchanged.
- Keyboard checks use Tab and Shift+Tab to leave and re-enter the group from both sides. Focus must return to the single tab stop without changing selection. The audit uses temporary stops at the document edges so groups work in isolation. It visits every stop in both directions and checks wrapping. With two stops, both arrows must work but the report marks direction as skipped because either arrow leads to the same target. Horizontal arrows follow the group's reading direction. Use `orientation: "vertical"` for up and down arrows. Disabled members are skipped by default. Choose `disabledFocus: "include"` if arrow keys can focus ARIA-disabled members. Native disabled controls and inert subtrees stay outside the keyboard route.
- After keyboard checks, both presets click each member and verify selection. Use `pointer: "touch"` with a touch-enabled context for taps instead of mouse input. A touch run skips hover and press simulation. It rejects hover steps. The audit checks that a hit-testable disabled member leaves selection unchanged.
- `Audit.auditGroup` returns the selectors and a log of inputs on success. Inspect `observations` for skipped inputs and `measurements` for each check by target and state. A measurement can be `checked`, `skipped` or `unmeasurable`. For example, a disabled button skips text contrast and an offscreen label has no pixel sample. Check for `unmeasurable` entries if your test requires complete coverage. A state can recur as focus or selection moves. Activating an already selected single-choice item counts as skipped because an unchanged selection cannot prove the handler ran. `Audit.checkGroup` discards this report. Set `count` to catch a missing member even if it no longer matches the selector.
- Use `states: "rest"` for static checks. The report marks automatic keyboard and pointer checks as skipped. An explicit `sequence` still runs. `checkContainerWidths` sets one HTML element's border-box width without resizing the viewport. It reports when layout constraints prevent a requested width and restores inline properties on exit.

### Check a popup that a key opens

`Audit.checkPopup({ trigger: "#actions", popup: "#menu", key: "Enter" })` focuses the trigger, presses the key and waits until the page rests. Some part of what `popup` matches must then show in the window, and none after Escape, or it reports `PopupVisibility`. After both keys a drawn element must have the focus, or it reports `KeyboardNavigation`. It reads where the focus puts the trigger, then with it scrolled out. The first findings end the check, and `Audit.popup` returns them.

Both require `Audit.Driver`, which only `Audit.layerPlaywright` provides, and no build statements. Start with the popup closed. `key`, `"Enter"` by default, takes any key of Playwright's `keyboard.press`. A popup has a second to open or close.

`canScrollOut`, `true` by default, says whether the check can scroll the trigger out of the window while it keeps the focus. It scrolls each box around it down by script. The visit is made at least where the trigger first leaves, and up to a window further while scrolls move it. A trigger that a scroll hides in place, as by an `opacity` of 0, counts as scrolled out. The check waits a second for rows added at an end, which stay. One that never leaves costs five seconds if the page goes on adding rows or takes scrolls back. The check tries this before any key, and again for the second visit, and fails with an `AuditError` of reason `PopupCheckFailed` if the page says otherwise:

- "cannot be scrolled out of the window". Put content below it, or pass `canScrollOut: false`, which skips the second visit, if the layout keeps it there, as a sticky header does.
- "loses the focus when it is scrolled out of the window".
- "can be scrolled out of sight", with `canScrollOut: false`, or where it shows again or loses the focus further on for good.

The reason is the same if `trigger` is not one element, takes no focus or shows no part with it, if the page does not rest within five seconds or, without a finding, cannot be put back, or if it has no `document.scrollingElement`. A key that navigates gives an `AuditError`. The wait needs animation frames and a running clock.

- A part shows if 1x1 CSS pixel of its box is inside the window and every box that clips it, and neither `display`, `visibility` nor an `opacity` of 0 hides it. The `opacity` around an open popover or modal dialog does not count, nor text directly in an element without a box or a height.
- A focused element must have a box of that size or hold a drawn element that has one, also outside the window or clipped away by a box around it. A native field may have no size or an `opacity` of 0, as behind a drawn mark. The focus on `body` or `html` counts as on nothing, also with a `tabindex`.
- At its end, the check closes with Escape what the key left open and puts back the focus and the scroll offsets of elements still on the page. A focus in a frame counts as on the frame. Other changes stay, and a key that types does so twice: open a combobox with `"ArrowDown"`.

Limits:

- Readers scroll differently where the page snaps or handles the wheel. The check never scrolls up: a trigger near the end of a page stays, and none is read below the window.
- Where the visit is less than a window further, a popup that follows its trigger may show and pass.
- Set `overflow: hidden` on `html` to lock the window in every engine. The check also takes as locked a window whose `body` hides its overflow while `html` or `body` is contained, as by `container-type`, and in WebKit one whose `html` sets only `overflow-y: clip`. In Firefox it passes a popup that a fixed, contained `body` clips away.
- A popup passes if it shows in part, lies behind another element or is a transparent layer: name the drawn element. A turned or rounded box can pass by an empty corner, as can one that `clip`, `clip-path`, `mask`, `filter` or `backface-visibility` hides.
- A child that escapes a clipping trigger or focused element, as a fixed one does, is not followed.
- A popup that the browser hides through `position-visibility`, as with an anchor scrolled away, does not show. The check tests nine points of a box. It passes a hidden one that takes no pointer or is inert, as outside an open modal dialog, and counts the focus in it as drawn.
- `trigger` and `popup` find elements of the document, and a shadow root counts as part of its host.
- The rest of the audit reads names such as `document.body`, which a form named `body` replaces.
- The Escape can also close a dialog around the trigger. A popup stays open if it ignores Escape, or if its key changed neither the focus nor its box, nor an attribute or the visibility of it or the trigger.
- Six frames without a change count as rest, also once the page is put back. The check misses what a debounced handler or a late focus does later, and a new window.

### Group options

- `root` must select one container. `items` selects visible descendants. `checkGroup` checks the resting state by default. With Playwright, `states: "all"` also hovers, focuses and presses each enabled item. A `sequence` runs in order after those checks. Each step must select one enabled group item. Use a stable selector. A click can assert a boolean `aria-pressed`, `aria-selected`, `aria-checked` or `aria-expanded` value. Set `clickOutcome: "toggle"` to require a change in `aria-pressed`, `"press"` to require `aria-pressed="true"` or `"select"` to require the attribute named by `distinct` to become true. Selection defaults to `aria-selected`. An explicit `expect` takes precedence.
- `checkGroup` checks that items fit the group and the group fits its parent box. It also checks clipping ancestors and the viewport. It checks DOM and tab order against the visual order, including RTL rows, and tests which element receives pointer hits across the rounded controls. For intentional exceptions set `containment`, `visualOrder` or `hitOwnership` to `false`. Each check is opt-in for `geometry`.
- `sizing: "uniform"` checks cross-axis size and inset, so a row can still have different label widths. `clearGap: true` requires pixel mode and reports paint from either neighbour in the gap. Leave it off for a deliberate shadow.
- `distinct` compares the computed paint of peers with opposite ARIA states, including generated marks. When a separate marker provides the selection style, set `indicator` to its selector. The marker must fit the selected item. A thin line can sit along the group edge if it aligns with the item. The audit counts pixels that change by more than four levels in a color channel. It requires the smaller of one quarter of the marker area and the length of the item’s shorter side, with a minimum of four pixels. If forced colours hide the marker, the controls still need distinct selection styles.
- With `paint: "pixels"`, set `selectionContrast` for the minimum fill contrast between enabled peers in opposite states of the `distinct` attribute, which it requires. Set `hoverContrast` for the change from rest to hover. Both use the most frequent interior color and accept ratios from 1 to 21. Gradients and images can defeat that estimate.
- Set `labels: "text"` to require visible text on every member. For mixed controls, pass one entry per member in DOM order, such as `labels: ["text", { kind: "icon", text: "Save" }]`. An explicit string in `text` must match the entire label after whitespace folding. An icon needs a graphic and a name from `aria-labelledby`, `aria-label`, hidden helper text or image alt text. Pixel mode checks that the graphic changes the screenshot. Use `"screen-reader"` for a hidden text helper without a required graphic. These checks cover common naming patterns. Test the accessible names with Playwright as well.
- `panelText` matches a fragment, including text split across lines or elements. The audit checks each character against clipping and reserves space for an ellipsis. Bounds mode samples opaque covers at character centers. It can miss generated content, images and translucent covers. In pixel mode, `panelContrast` sets the minimum contrast for the matched text. The default is 1.1 to detect missing ink. Empty entries skip the check. A fragment outside the viewport is unmeasurable.
- `labelContrast` compares text with the pixels behind each glyph. The audit hides the text for a screenshot. On patterned backgrounds it also repaints the text in a contrasting color to locate strokes that blend into the background. It ignores SVG titles, ARIA-hidden decorations and clipped screen-reader helpers. Group opacity, filters, blends and text fills clipped to glyphs use the strongest observed contrast. In pixel mode, declaring labels or enabling forced colors sets a default minimum of 1.1 to catch missing text. Where the browser controls the palette it may keep text opaque, so the audit uses the highest contrast in the text rectangle. These estimates can miss faint text. Check real system themes as well.
- `focusObscured` defaults to true in `checkGroup`. It checks clipping and blocked pointer hits on focused controls. Pixel mode also catches a fully covered control behind an overlay that passes pointer events through.
- `textCollision: true` checks intersections between text rectangles and other text or icons. For rows, `baseline: true` estimates first-line baselines from font metrics. Use `tolerance` for fractional differences.
- `checkWidths` runs a check at each listed width and restores the viewport even on failure. If that check provides another page's layer of its own, it is measured on that page, which `checkWidths` does not resize. `Audit.breakpoints()` returns widths around px, em and rem viewport queries in readable stylesheets. It skips inaccessible cross-origin sheets and assumes a 16px initial font size unless you pass another value. `checkContent` replaces leaf text temporarily, scales the target font and checks for collapsed boxes and overflow. It restores the original child nodes and inline styles. `checkWidths` and `breakpoints` require `Audit.Driver`, so they do not compile under `Audit.layerVitest`.
- `checkStability` tracks original boxes on each animation frame, including offscreen changes and movement after input. It measures document coordinates for ordinary elements and viewport coordinates for fixed elements. Without `items` it watches the root and all visible descendants. Use stable wrappers for replaced content.
- `preserve: ["#title", "#footer"]` watches the position and size of each named element during actions. Each selector must match one visible element in the document. Set `scroll: true` to report changes to scroll offsets on the watched elements and their ancestors. For a scrolling group, set `scrollAxis` to `"x"` or `"y"`. The root may scroll on that axis. The audit accounts for browser rounding of less than half a CSS pixel at the final scroll stop, independently of `tolerance`. Focused items must fit, and ancestor scrolling still fails. Pixel checks skip partially visible items until they scroll fully into view. An item wider or taller than the scrollport on the scrolling axis fails containment.
- `transientOverlap: true` samples boxes, outlines and outer shadow bounds on animation frames during actions. It waits for finite animations in the group. The bounds estimate can include transparent areas. Pixel comparisons run at settled states only.
- Start `checkHydration` on server markup before releasing scripts. Wait for the app's ready signal inside the supplied Effect. The check waits for fonts, measures movement and compares visible item counts. A navigation ends the measurement.
- `paint: "bounds"` estimates the reach of outlines and outer shadows. `paint: "pixels"` compares screenshots with each item temporarily transparent. It can catch pseudo-elements painting into a neighbour. Scroll the whole group into view first. Keep other content still. The check samples inside rounded boxes and ignores channel differences of two levels or less.
- `checkGroup` includes an annotated viewport PNG as a data URL in `GeometryFailed.screenshot` when it finds a problem. Set `report: false` to omit the image. Other geometry checks opt in with `report: true`. Images can include sensitive page content. A movement report shows the final view and the largest measured change.
- `axis` orders a row or column visually and checks cross-axis alignment. `align` defaults to `"center"` and also accepts `"start"` or `"end"`. Set `gap` to a distance or `"equal"` to compare with the first gap.
- `inset` checks the distance between outer and inner border boxes at the ends. `corners: "concentric"` in `checkGroup` or `concentric: true` in `checkGeometry` subtracts the measured inset on each axis from the corresponding outer radius, with a minimum of zero. A 9px corner with a 4px inset needs a 5px inner radius. For a single nested surface use `checkGeometry` without `axis`.
- Distances are CSS pixels. `tolerance` defaults to 0.001 CSS px to absorb coordinate rounding. Set it to zero for exact comparisons. Use `exclude` to omit a subtree or `allowOverlap` to allow intersections involving a particular item. Both require a matching `selector` and a reason in `because`.

Content failures use `ContentFailed`. Geometry checks fail with `GeometryFailed` and list the element, state, property, expected value and measurement. Use `geometry`, `interactions` or `stability` to inspect findings directly. Invalid options and missing targets fail with `AuditError`.

### Browser setup

<!-- demo: packages/strict-css/test/guide/audit/vitest.browser.config.ts -->

```ts
// A Vitest config of browser mode that runs each test in Chromium once per variation of the
// audit: light, dark, reduced motion, forced colors in either scheme, narrow and touch.
import * as Audit from "@kutur-kit/strict-css/Audit";
import { strictCss } from "@kutur-kit/strict-css/vite";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [strictCss()],
  // Bundled before the first test, so Vite does not find the audit's page program, loaded when a
  // host layer is built, while a test runs and reload the page under it. The plugin names what
  // a compiled style module imports.
  optimizeDeps: { include: ["@kutur-kit/strict-css/Audit"] },
  test: {
    include: ["**/*.test.ts"],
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

<!-- demo: packages/strict-css/test/guide/audit/page.test.ts -->

```ts
// The guide's page drawn in Vitest browser mode, and the audit run on it.
import { layer } from "@effect/vitest";
import * as Audit from "@kutur-kit/strict-css/Audit";
import { Effect, Layer, Schema } from "effect";
import { BrowserHost, Html } from "effect/ui/html";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { view } from "../page.ts";

const Page = Html.component({
  name: "Page",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({ init: () => ({}), update: ($) => $.model, view: (h) => view(h) });

// The element the page is drawn in, taken out when the test ends.
const container = Effect.acquireRelease(
  Effect.sync(() => document.body.appendChild(document.createElement("main"))),
  (element) => Effect.sync(() => element.remove()),
);

// The host, which reads the page's pixels through Vitest's screenshots, and the statements the
// plugin serves: what the page's style modules state, read on each run.
const audited = Layer.mergeAll(Audit.layerVitest(page), Audit.layerStatementsServer());

// Each test builds the layer, and with it a recorder of motion, before it draws.
layer(audited, { buildPerTest: true })("the page", (it) => {
  it.effect("passes the audit", () =>
    Effect.gen(function* () {
      yield* BrowserHost.mountEffect(Page, {}, yield* container);

      yield* Audit.check();
    }),
  );

  it.effect("has no target a pointer misses at AA, as data", () =>
    Effect.gen(function* () {
      yield* BrowserHost.mountEffect(Page, {}, yield* container);

      expect(yield* Audit.run({ level: "AA", rules: ["Target"] })).toEqual([]);
    }),
  );
});
```

<!-- demo: packages/strict-css/test/guide/audit/playwright.ts -->

```ts
// The audit from Node: Chromium opens the page at `url` once per variation, and the run fails
// with the findings of the first variation that has any, or with why the page did not open.
// `statements` is the build's `.vite/strict-css-statements.json`, which the audit holds the
// page to.
import * as NodeServices from "@effect/platform-node/NodeServices";
import * as Audit from "@kutur-kit/strict-css/Audit";
import { Data, Effect, Layer } from "effect";
import { chromium } from "playwright";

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

export const audited = (url: string, statements: string) =>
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

      // Built before the first navigation: the motion recorder is an init script, which runs in
      // every document the page opens. Options every page shares are the host's defaults: any
      // page of the app may hold a payment frame, which no rule checks, and a selector of the
      // defaults may match nothing. A call's own options are the page's, and each must match.
      yield* Effect.gen(function* () {
        yield* Effect.tryPromise({ try: () => page.goto(url), catch: failed }).pipe(
          Effect.filterOrFail(
            (response) => response?.ok() === true,
            (response) => new PageNotServed({ url, status: response?.status() ?? null }),
          ),
        );

        yield* Audit.check();
      }).pipe(
        Effect.provide(
          Layer.mergeAll(
            Audit.layerPlaywright(page, { defaults: [{ exclude: "#payment-frame" }] }),
            Audit.layerStatementsFile(statements),
          ),
        ),
      );
    }
  }).pipe(Effect.scoped, Effect.provide(NodeServices.layer));
```

`AuditFailed` names where the page was and what the browser emulated (scheme, reduced motion, forced colors, pointer and width) on its first line, so a failure in CI is reproduced in one step: under Playwright the page's URL, under Vitest the test file, relative to the project's root, and the instance that ran it (`page.where`). Vitest has no public way to name the test file: the run reads its runner's own globals, and the page's URL where they are missing. A page the server answers with an error, or one with nothing rendered in scope, is no pass: the example fails with `PageNotServed`, and the audit with `NothingRendered`.

In Playwright Test each variation is a project, `projects: Audit.variations.map(({ name, context }) => ({ name, use: context }))`, and a test provides `Audit.layerPlaywright(page)` with the fixture's `page`. WebKit emulates no forced colors (see the engines below), so give the two forced-colors variations to Chromium or Firefox projects alone. A test of [effect-playwright](https://github.com/Jobflow-io/effect-playwright) gives the layer the page its `Page` service holds: `page.use(async (raw) => raw)`.

| Layer                                       | Host                                                                                                                                                                                                                                                                                                                                  |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Audit.layerVitest(page, { defaults })`     | Vitest browser mode: the test's own page. `page` is Vitest's, from `vitest/browser`, with the Playwright provider: its screenshots give the program the page's pixels. Fails with `UnsupportedHost` in Node, and in a DOM such as happy-dom, whose boxes measure 0×0.                                                                 |
| `Audit.layerPlaywright(page, { defaults })` | a page of `playwright` or `playwright-core` 1.65 or later, driven from Node: an init script puts the program in every document, and the layer puts it in the open one. Not in a frame. The program calls back to Node for `page.screenshot` during a run. Also provides `Audit.Driver`, which the checks that drive the page require. |

`checkWidths`, `breakpoints`, `verifyScenario`, `popup`, `checkPopup`, `interactions` and `checkInteractions` require `Audit.Driver`, a service that holds nothing and says that the page can be driven. Only `Audit.layerPlaywright` provides it, so they do not compile under `Audit.layerVitest`. The same holds for `checkGroup` and `auditGroup` where the type of the options says `states: "all"` or holds a `sequence`. Options typed as `Audit.GroupOptions`, as `Audit.tabs` returns them, compile under both layers, and so does a driven group in the `groups` of `checkControls` or `auditControls`.

TypeScript picks the requirements of `checkGroup` and `auditGroup` by the options where you call them. If you pass one as a callback whose requirements it infers, as in `Effect.forEach(groups, Audit.checkGroup)`, it reads the last signature, which requires `Audit.Driver` for every group. The same holds for `pipe`, `Effect.flatMap` and `Array.prototype.map`. To check groups at rest under Vitest, write the call: `Effect.forEach(groups, (group) => Audit.checkGroup(group))`. A driven group still requires the driver there.

A callback parameter that is itself typed with `Audit.Host` alone accepts `checkGroup` and `auditGroup` and hides the requirement. A driven group checked through it compiles under Vitest and fails at run with an `AuditError` of reason `InvalidOption`.

Where you annotate an effect that drives the page, name `Audit.Host | Audit.Driver`. An annotation by `ReturnType<typeof Audit.checkGroup>` or `ReturnType<typeof Audit.auditGroup>` takes the last signature and so asks for the driver at rest too, so let TypeScript infer the type from the call.

Without the driver, as in a test run that checks no types, the checks fail in one of two ways:

- `checkWidths`, `breakpoints`, `verifyScenario`, `popup`, `checkPopup`, `interactions` and `checkInteractions` die with "Service not found: @kutur-kit/strict-css/Audit/Driver".
- `checkGroup` and `auditGroup` fail with an `AuditError` of reason `InvalidOption` before they measure a group that drives the page, however its options are typed. `checkControls` and `auditControls` fail with the same error when its turn comes, after the groups before it are checked.

A check that drives the page drives the `page` of the `Audit.Host` it measures through. `Audit.Driver` holds no page, so the check stays on that page where the driver comes from another page's layer. A layer that wraps `Audit.Host` spreads the host it wraps, `Audit.Host.of({ ...host, screenshot })`, to keep the page. It keeps the driver with `Layer.provideMerge(Audit.layerPlaywright(page))`, which `Layer.provide` hides. If the driver is there and the host has no `page`, as one built without the spread, a check that drives fails with an `AuditError` of reason `InvalidOption` before it resizes the window or sends an input. Checks that only measure still run with such a host. To change how the page is driven, give `Audit.layerPlaywright` a page with members of your own.

`defaults` are the options every run in the host's scope starts from, merged in order: a library's preset, then the app's own, `Audit.layerVitest(page, { defaults: [EffectUiAudit.preset, { exclude: "#payment-frame" }] })`. They are what the host provides as `Audit.Defaults`, and one host serves a page, so they are given in one place: a second host layer built while one serves the page, as two examples merged with `Layer.mergeAll` give, fails with `SecondHost`. `Effect.provideService(Audit.Defaults, options)` replaces them whole for one effect, a preset among them; to add options to one run, pass them to the run. Give options every page shares to `defaults`, where a selector may match nothing; give a page's own to its call, where each selector must match.

Wait for the content you want to test before calling `Audit.run`. It waits two animation frames so resize observers can size new content, then waits for finite animations and any configured `settling` attributes to clear. It cannot predict when a network response will arrive.

Each host layer starts a recorder of CSS transitions and animations when it is built and stops it when its scope closes. It follows a navigation and `page.setContent`. Build the layer before the app draws: before the first `goto` in Playwright, and per test in Vitest with `buildPerTest`, so a test's log holds its own motion alone. Under reduced motion at the strict level, a run fails with `MotionUnrecorded` where an element in scope was drawn before the recorder started (`startedLate`), where no recorder runs (`notRunning`), or where the document was replaced under it (`documentReplaced`).

| Option             | Default | Does                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------------ | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `root`             | `body`  | the elements checked, with the panels their `aria-controls` and `aria-owns` name                                                                                                                                                                                                                                                                                                                                              |
| `exclude`          | none    | subtrees no rule checks; they still cover what lies under them. Each selector of a call's own `exclude` must match an element, or the run fails with `MatchesNothing`; one of `defaults` may match nothing                                                                                                                                                                                                                    |
| `level`            | strict  | `"strict"`: 24px targets with no spacing exception, 44px under a coarse pointer, 2px focus outlines, a focus change read in pixels over a 2px perimeter's area, no movement under reduced motion. `"AA"`: WCAG 2.2 AA, where a focus change read in pixels reaches 3:1 over a 1px line 24px long, or as long as the box's shorter side where that is shorter, the audit's own floor for a change people see (AA sets no area) |
| `rules`            | all     | the rules to run, by name, one or more. Edge, Focus, Nesting and Flashes also give `Unmeasured` findings, which no rule of its own gives                                                                                                                                                                                                                                                                                      |
| `hairline`         | none    | text fields that rest at a faint edge on a fill of their own: outside forced colors, Edge asks such a field's fill for 1.05:1                                                                                                                                                                                                                                                                                                 |
| `settling`         | none    | attribute names, as `data-entering`, that mark an element entering or leaving; a run waits until none is on the page, or fails with `NotSettled` after 5s                                                                                                                                                                                                                                                                     |
| `states`           | none    | attribute names of states State holds under forced colors, beside `aria-checked`, `aria-selected`, `aria-pressed` and `aria-current`                                                                                                                                                                                                                                                                                          |
| `disabled`         | none    | additional selector for inactive controls. Focus still checks ARIA-disabled controls in the tab order or a composite widget with roving focus. A generic box needs a role that supports `aria-disabled`                                                                                                                                                                                                                       |
| `inline.sometimes` | none    | properties a class may set although the element's style attribute sets them now, one or more by selector                                                                                                                                                                                                                                                                                                                      |
| `checkedByEye`     | none    | what a person checked by eye where the audit cannot measure, by selector: `{ "#hero .cta": ["edge"] }`, one or more of `edge`, `mark`, `focus`, `text` and `flashes`. No `Unmeasured` finding is raised for it. Each key of a call's own must match an element, or the run fails with `MatchesNothing`                                                                                                                        |

A call's options merge over the host's `defaults`: `root`, `level` and `rules` the call's, `exclude`, `hairline` and `disabled` joined, `settling`, `states`, `inline.sometimes` and `checkedByEye` united. Options are checked before the page is measured: a selector the browser does not parse, a selector where `settling` or `states` takes an attribute name, and a value the types would refuse, given by a cast or from data, fail the run with `InvalidOption`, which names the option. An empty list, `rules: []` or `checkedByEye: { "#a": [] }`, is refused in the types and with `InvalidOption`: it would check nothing.

A library can give its pages' options as a preset, as `@kutur-kit/ui/audit` does, which an app gives the host before its own: `{ defaults: [preset, own] }`.

Every finding has `at` (the element, as `button#save "Save"`), `pseudo`, `message`, `wcag` and a `reason` with what was measured. `Audit.Finding` is the union as a tagged union of Schema: `findings.filter(Audit.Finding.guards.Target)` keeps one tag, `Audit.Finding.isAnyOf(["Target", "Unmeasured"])` several, and `Audit.Finding.match` takes a case a tag.

| Finding      | WCAG                                        | Reports                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Reasons                                                                                              |
| ------------ | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `Edge`       | 1.4.11                                      | a control's edge, or a button's mark, below 3:1 against what is behind it, from computed colors or, over an image, a gradient or a translucent layer and for a mark drawn as an image, in pixels; a button without text whose mark draws no pixel (an empty or unpainted SVG, an empty element, an icon that did not load), or that holds nothing and whose fill stands below 3:1                                                                                                                                                                                                                              | `LowContrast`, `FaintFill`, `Sampled`, `NoMark`                                                      |
| `Focus`      | 2.1.1, 2.4.7, 1.4.11, 2.4.11, strict 2.4.13 | no change under keyboard focus, a ring below 3:1, an outline under 2px, a change that covers too little area by 3:1 in pixels, a covered element, an outline a clipping box hides wholly, a focused element drawn at an opacity below 0.1 with its ancestors' or below half its size, a box that scrolls and hides text or an image past its edge with nothing on it or in it that could take the keyboard ([limits](#limitations)). The engine's own ring of style auto, which WCAG exempts, is not held to 3:1 or 2px, in the engine's color or the text's where the engine computes it so (Firefox, WebKit) | `Unchanged`, `LowContrast`, `Thin`, `SmallChange`, `Covered`, `ClippedAway`, `Unseen`, `Unreachable` |
| `Target`     | 2.5.8, strict 2.5.5                         | a target smaller than 24px, or 44px under a coarse pointer; at AA, one a 24px circle around meets another; one large enough that another box covers where a pointer aims, unless Focus found it `Covered`                                                                                                                                                                                                                                                                                                                                                                                                      | `Undersized`, `Crowded`, `Covered`                                                                   |
| `Reflow`     | 1.4.10                                      | a box that makes the page scroll sideways, or that reaches past the viewport in a fixed box                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | `Scrolls`, `FixedPastEdge`                                                                           |
| `Clipped`    | 1.4.10, 1.4.12                              | text a box cuts off or ends in an ellipsis, as drawn or once 1.4.12's spacing applies                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | `Cut`, `Ellipsis`, `CutWhenSpaced`                                                                   |
| `Motion`     | strict 2.3.3                                | movement under reduced motion: a CSS transition or animation the recorder logged, a script's Web Animation still running, and a transition declared on `::details-content`                                                                                                                                                                                                                                                                                                                                                                                                                                     | `Recorded`, `Scripted`, `DetailsContent`                                                             |
| `State`      | 1.4.1, 1.4.3, 1.4.11                        | under forced colors, a state paints like a peer in another state or a label has no visible ink on a selected control or a control that keeps its own colors                                                                                                                                                                                                                                                                                                                                                                                                                                                    | `PaintsAlike`                                                                                        |
| `Inline`     | none                                        | class declarations a declaration of the element's style attribute shadows, one finding a declaration as written, read in the element's direction                                                                                                                                                                                                                                                                                                                                                                                                                                                               | `Shadowed`                                                                                           |
| `Unmeasured` | 1.4.11, 1.4.3, 2.4.7, 2.3.1                 | an edge, mark, focus change or text read in pixels that shows no pixel where it lies, or a large box that changes often through a filter or an image: check it by eye, and record it in `checkedByEye`                                                                                                                                                                                                                                                                                                                                                                                                         | `Unseen`, `OverImage`, `Filtered`                                                                    |
| `Statement`  | 1.4.3, 1.4.11                               | a statement of the build the page contradicts, or an element of the build's classes no drawing draws                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | `TextFound`, `NotDisabled`, `DrawnSmaller`, `NotLayered`, `KeptLow`, `Unidentified`                  |
| `Nesting`    | 1.4.3                                       | text that sets its own color on a surface or fill the build did not read it over, or that reads low on an image, a gradient or a translucent layer, in pixels                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `Unread`, `Sampled`                                                                                  |
| `Flashes`    | 2.3.1                                       | boxes that flash more than three times a second together over more than a quarter of a field, by luminance or by a saturated red                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | `General`, `Red`                                                                                     |

A run that cannot measure fails with `AuditError`, whose `reason` says why: `InvalidOption`, `RootNotFound`, `MatchesNothing` (a selector of the call's own `exclude` or `checkedByEye` matches nothing), `NothingRendered` (nothing the run checks has a box or shows text once the page settled: an empty root, a body with no element, or a scope `exclude` leaves out whole; a root that draws itself, as a field does, counts, and so does what an open shadow root holds), `ForcedColorsUnemulated` (the page matches `forced-colors: active` and its colors are not replaced), `NotSettled` (an animation on the document's clock still runs after 5 seconds; one on a scroll or a view timeline is at rest where the page is scrolled to), `MotionUnrecorded`, `FocusVisibleUnsupported`, `NoCanvas`, `PixelsFailed` (the host's screenshot failed, or its image did not decode), `UnsupportedHost`, `NotInstalled` (the document holds no program), `SecondHost` (a second host layer for a page one serves), `ScriptMismatch` (it holds another build's), `ResultUndecoded`, `HostFailed`, `StatementsUnreadable` (no plugin serves them, no file is at the path, or the file is of another version), `StatementsStale` (the page links the stylesheet of another build than the statements') and `ArtifactsUnsaved` (the page was measured and its screenshots could not be kept: see Screenshots and HTML below).

### Pixels

Computed styles give a color for most of what the rules measure. Where they give none, the run reads the page's pixels: after the rules that measure the page at rest, it scrolls each element it asks about into view, sets the page as a screenshot needs it, takes the screenshot of the viewport through the host and puts the page back, with transitions off and focus events kept from the app as in the rest of the run. A page that needs no pixels takes no screenshot.

| What                                                                                                                                                                                                                                        | Screenshots                                                                                                                                | Read                                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a control's edge over an image, a gradient or a translucent layer, or with its own gradient, border image, opacity, filter or blend                                                                                                         | the page, and the control hidden                                                                                                           | bands 1px wide along its outline and each corner's two radii, from outside its outline and shadows to inside its border; each place along the outline is told apart by the band that stands furthest from what lies behind it there, as a dark border on a light part and a light fill on a dark one, and the edge is the contrast nine in ten of the places reach (`Edge`, `Sampled`)                           |
| a button's mark over one, or drawn as an image: an image, a mask, a background image, an SVG `<image>` or a gradient or pattern fill; or what a button holds where computed styles find no paint in it, as an empty SVG or an empty element | the page, what the button holds hidden, and the button hidden                                                                              | the pixels the mark changes: the contrast a quarter of them reach (`Edge`, `Sampled`); a mark that changes no pixel where the button shows is `NoMark`, and the button's border is not taken for it                                                                                                                                                                                                              |
| text on one                                                                                                                                                                                                                                 | the page, and the text hidden (its color, decoration and `-webkit-text-fill-color` transparent), a halo of another color than its ink kept | the ink over the pixel behind each glyph's pixel, a halo included, at its least, against 4.5:1 or 3:1 for large text; where a filter, a blend or `-webkit-text-fill-color` changes what the glyphs show, the glyph pixel that stands furthest from what lies behind it; text that changes no pixel where the page shows it reads 1:1 (`Nesting`, `Sampled`)                                                      |
| an outline over one, outside the box or inside it                                                                                                                                                                                           | the element focused, and the same with its outline removed (`outline-style: none`) and its box-shadow put back to the one it has at rest   | the outline's pixels that stand 3:1 from what lies under them (the box, its shadows, a halo, the backdrop), in the layout focus gives, each pixel the engine smooths counted by the share of it the outline's color covers, against the area asked; an outline of style `auto` by its computed color over what lies under each CSS px it covers, as WebKit run by Playwright draws none (`Focus`, `SmallChange`) |
| a change of focus with neither an outline nor a ring, or a shadow's ring over one                                                                                                                                                           | nothing focused, and the element focused                                                                                                   | the pixels whose color changes by 3:1 or more, where focus lays the box (a skip link focus brings onto the page by its offsets is read where it shows), against the area asked; none changed is `Unchanged` (`Focus`, `SmallChange`)                                                                                                                                                                             |

The area asked of a focus change is, at the strict level, a 2px perimeter of the box following each corner's two radii (WCAG 2.4.13), and at AA a 1px line 24px long, a pointer target's side, or as long as the box's shorter side where that is shorter: WCAG 2.2 AA asks the change for 3:1 and to be visible with no area, and the line is the audit's own floor for a change people see, which an underline or a bar along one side meets, on a card as on a link. The strict area is of the part of the box the viewport shows. The area read meets the area asked within 2%, and at least one CSS px²: a 2px outline drawn inside a rounded box is the perimeter asked, and reads up to 1.2% short of it at its smoothed corners. An outline under 2px at the strict level is `Thin`; no `SmallChange` is raised beside it where some of the outline stands 3:1 from what lies under it, and the advice is then to widen it or give it a halo.

Each element asked about is scrolled to the centre of the viewport, so what it draws past its box lies in the screenshot. Where the page hits no point of it there, as where a box covers it or a box clipping its overflow hides it, it is `Unmeasured` with reason `Unseen`, unless the Focus rule found it `Covered`, which is then its one finding. Where it shows, an edge, mark, outline or text that changes no pixel is a finding, not `Unseen`: text a blend turns the color of what lies behind it reads 1:1. What is behind is unknown to computed styles over a background image or gradient, under a box that filters, blends or blurs what is under it or that is partly transparent, in a translucent box out of the flow, which lies over something other than its ancestors, and over a box out of the flow that is no ancestor and lies under half or more of the element, as a hero's image or block laid under the content. A hidden part is held by a paused Web Animation, so no observer of the app runs. A message names a backdrop by its id or by the selector that finds it, and advises darkening or lightening by which way the color it is read against leaves room.

`Audit.variations` are seven browser contexts: `light`, `dark`, `reduced-motion`, `forced-colors-light`, `forced-colors-dark`, `narrow` (320×640, 400% of 1280px) and `touch` (320×640 with a coarse pointer). `Audit.variation(name)` gives one. Each has a `name` and a `context` that Playwright's `newPage` and a Vitest instance's `contextOptions` take.

Each rule is tested on a page that fails it and on one that passes, in these engines:

| Engine   | Vitest host                                                                                 | Playwright host                                                                                                                                                                                                        |
| -------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Chromium | every rule and every read of pixels, in the seven variations                                | findings, motion through navigation and `setContent`, a strict CSP, frames, State under forced colors, pixels read during a run and under a strict CSP; statements from a build's file, a stale file and a missing one |
| Firefox  | every rule and every read of pixels, in light, under reduced motion and under forced colors | the same as Chromium                                                                                                                                                                                                   |
| WebKit   | every rule but State, and every read of pixels, in light and under reduced motion           | the same as Chromium, but under forced colors, where a run fails with `ForcedColorsUnemulated`: WebKit matches the media query and paints the author's colors                                                          |

### The build's statements

Some things the build takes on the author's word: what an element lies on, that a decor holds no text, that a control is disabled. The plugin writes them, by the classes an element drawn with each look and recipe holds, and of a recipe drawn with callers' overrides by the recipe's classes and the overrides' together, with the overrides' statements and colors laid over the recipe's rows, to `.vite/strict-css-statements.json` of the client's output, and in dev and Vitest serves those of every style module compiled so far at `/@strict-css/statements.json`. No chunk, page or stylesheet names the file, so it costs the app nothing. A run reads them through `Audit.Statements` and checks the page against them: `run` and `check` require it, beside the host.

| Layer                                    | Statements                                                                                                                  |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `Audit.layerStatementsServer(origin?)`   | what the plugin serves, read on each run: the page's own origin in Vitest, or a dev server's address from Node              |
| `Audit.layerStatementsFile(path)`        | a build's `.vite/strict-css-statements.json`, read on each run; needs a `FileSystem`, such as `NodeServices.layer`'s        |
| `Audit.layerStatementsNone({ because })` | none, for a page no style module draws. The reason is in the message of every `AuditFailed`, so a reader sees what was left |

An element is found by the classes of the build it holds, less a caller's override's: `Style.on` gives it exactly the classes its look or recipe comes to, and a class the build did not make, which a renderer of `Drawing.make` may add beside them, is left out. An element whose classes of the build no drawing draws together is `Unidentified`. Which branch of a statement holds now is read with the page's own cascade, a rule of each branch written as the stylesheet writes it. Where two looks draw the same classes and state different things, a finding is raised only where every one of them states it.

| Statement                                     | A `Statement` finding where                                                                                                                                                                                                                                         | Reason         |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| `Surface.decor`                               | text is shown in it or in a descendant whose drawing sets no text color: a text node, what `::before` or `::after` writes (a string, a counter, an attribute), an input's value or placeholder, or a select's chosen option. Text at a font size of 0 shows nothing | `TextFound`    |
| `Contrast.nothing`, `Contrast.mark`           | the same: text in it or in a descendant whose drawing sets no text color, whatever color a style attribute or the browser gives it, since no look checked its contrast                                                                                              | `TextFound`    |
| `Contrast.inactive`, in the branch that holds | it is enabled: the platform does not disable it or a control around it, no element around it of a role that supports `aria-disabled="true"` sets it, it is not `inert`, and the option `disabled` does not name it                                                  | `NotDisabled`  |
| `Contrast.large`                              | a text of it or of a descendant whose drawing sets no text color is drawn below 24px, or 18.667px at 700, by its computed size and the scale of its box                                                                                                             | `DrawnSmaller` |
| `on: Surface.unknown`                         | neither it nor a box it lies in is in the top layer, or `absolute`, `fixed` or `sticky` over something else the page draws: an app's root out of the flow that holds the whole page lies over nothing                                                               | `NotLayered`   |
| `Forced.keep`, under forced colors            | a text of it or of a descendant whose drawing sets no text color reads below 4.5:1, or 3:1 large, over the fill behind it                                                                                                                                           | `KeptLow`      |
| `Focus.waived`                                | never: the Focus rule raises no `Unchanged` for an element every drawing of which states it                                                                                                                                                                         |                |
| none                                          | it holds classes of the build that no look or recipe draws together                                                                                                                                                                                                 | `Unidentified` |

`Nesting` reads what lies on what. An element whose drawing sets its own text color, with no opaque fill of its own, lies on the nearest box around it that paints a surface (by its drawing, or a caller's override that paints one) or a fill, a translucent one as it shows over what is behind it; a box out of the flow lies on what is drawn beneath it, at 9 points across it. Text on a surface the build did not read it over (its `on`, or else the ground and the regions) is a finding: a false `on`, text in a `Surface.own` it does not name, or text on a fill no surface paints. Text on a background image or gradient is read in pixels (see Pixels above); where no pixel of it shows, it is `Unmeasured`. A look's class is named by its content, so two looks of one content that name two surfaces in `on` are one class, and `Nesting` reads the surfaces of both for it: text written alike in two features is taken on either feature's surface. Give the text of each a look of its own content where that matters.

`Flashes` runs whatever the statements: every animation still running in scope after the page settles, CSS or Web Animations, is paused and sought through one second in 60 steps, and what each animated box shows is read at each step, at 9 points across it: the fills of the box and of the boxes it holds there, through their opacities and the box's, over what is behind it. Boxes that change together are averaged by area in each field of 341×256 CSS px (WCAG's 10° of view at 1024×768); 8 changes in the second (more than three flashes, as the build counts them) over more than a quarter of a field is a finding, of relative luminance (`General`) or of a saturated red (`Red`, WCAG's red flash: red at least 80% of the channels, and a change of 20 in (R − G − B) × 320). A box over a quarter of a field that changes as often through a filter or a background image, whose pixels no computed style gives, is `Unmeasured`. Each animation is put back as it was.

### Snapshots and reports

A run is also kept as data. `Audit.snapshot(name, options)` is one run as a `Snapshot`: the page and what the browser emulated, the host, the options as the run resolved them, which rules were checked (`coverage`), whether the build's statements were read (`statements`), and each finding as a `FindingObservation`. An observation is the finding with its `Subject`: the element by its id, or by a selector that finds it, or the page for `Flashes`. The subject tells one element's findings from another's whatever their labels. `name` is what the snapshot is known by, such as a route or a state of the page; without one it is `page.where`. Findings do not fail a snapshot: `Audit.checkSnapshot(snapshot)` fails with `AuditFailed`, as `check` does of the run.

| On a snapshot | Gives                                                                                                                                                                                                                                                                                                                              |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `key`         | the name and the variation as one string: what pairs two snapshots in a diff and names the files kept of one. The variation is the name `Audit.variationOf(snapshot.page)` gives, one of `Audit.variations`, or else the scheme, width, height, pointer, reduced motion and forced colors written out. The page's URL is not in it |
| `findings`    | the findings, as `run` gives them                                                                                                                                                                                                                                                                                                  |
| `unchecked`   | why the build's statements were not read, or `null`                                                                                                                                                                                                                                                                                |
| `summary`     | `findings`, the count, and the counts `byRule`, `byReason` (as `Edge.LowContrast`), `byWcag` and `bySubject`                                                                                                                                                                                                                       |

`Audit.recorded(effect)` gives the effect's value beside a `Report` of every snapshot its runs made: each `snapshot`, `run`, `check`, `compare` and `checkAgainst` in it records what it measured, a `check` that failed among them. The effect requires nothing more and fails as it did. A name repeated in one variation gets a suffix in the report, as `account (#2)`. A recording inside another names its runs as the outer one does, so every report and the saved screenshots agree. `Audit.report(snapshots)` makes a report of snapshots taken elsewhere, in the order of their keys. `report.summary` adds to a snapshot's counts `pages`, `passed` (no finding, the statements read and a rule checked), `unchecked`, `byPage` and `shared`: one rule's findings on one subject in two or more snapshots, which a shell every page draws would otherwise owe on each.

`Audit.SnapshotJson` and `Audit.ReportJson` are their schemas as JSON text. `Audit.ReportableJson` decodes a snapshot, a report or a diff as the class it was.

### Diffs and policies

`Audit.diff(before, after)` is what changed between two snapshots, a `PageDiff`, or between two reports, a `ReportDiff`, whose snapshots are paired by `key`. It is pure, and in a pipe takes `after` alone. Findings are paired by subject, rule and pseudo-element, and where a rule gives several on one element, by what each is of: an edge's part, a property, a statement. Each is a `FindingDiff`:

| Change             | Is                                                                                                 |
| ------------------ | -------------------------------------------------------------------------------------------------- |
| `Unchanged`        | the same finding with the same measures on both sides                                              |
| `Added`, `Removed` | a finding on one side alone                                                                        |
| `Changed`          | one finding on each side, with a `FieldDelta` for each field that differs (`deltas`) and a `trend` |
| `Ambiguous`        | several findings of one kind on one subject that differ: pairing them would be a guess             |

A `trend` is `improved` or `worsened` only where the change proves it: every field that changed is the finding's measure or a color that restates it, and every measure moved one way. Anything else is `differs`. The measures are the contrast of `Edge`, `Focus.LowContrast`, `Nesting.Sampled` and `Statement.KeptLow`, an outline's width (`Focus.Thin`), the area focus changes (`Focus.SmallChange`), the points reached of `Target` and `Focus.Covered`, the size drawn (`Statement.DrawnSmaller`) and two where less is better: how far a box reaches past the viewport (`Reflow`) and how far one that hides something scrolls on each axis (`Focus.Unreachable`). A change of any other finding `differs`.

Beside its findings a diff says what else differs between its sides: `context` (the axes `where`, `scheme`, `reducedMotion`, `forcedColors`, `pointer`, `width` and `height`), `options`, `coverage` and `statements`. `diff.summary` counts the changes, in all and `byRule`; a report's also counts the pages and gives the counts `byPage`.

`Audit.checkDiff(diff, policy)` fails with `AuditDiffFailed` where the policy refuses the diff. The error holds the `diff` and the `reasons`, each a `DiffFailureReason`, and its message is the diff as text and a line for each reason. With no policy these are refused:

| Reason                                            | Refused where                                                                                                                                     |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Added`                                           | a finding was added, each finding of an added page among them                                                                                     |
| `Worsened`, `Differs`                             | a finding changed with no proven improvement                                                                                                      |
| `Ambiguous`                                       | findings cannot be paired                                                                                                                         |
| `Unmeasured`, `Unidentified`                      | a finding of the second side is still left to a person (`Unmeasured`) or to a drawing no look draws (`Statement`, `Unidentified`), changed or not |
| `PageAdded`, `PageRemoved`                        | a report gained or lost a snapshot                                                                                                                |
| `ContextChanged`                                  | an axis of the context differs                                                                                                                    |
| `HostChanged`, `OptionChanged`, `CoverageChanged` | the sides were measured by another host, with other options or with other rules checked                                                           |
| `StatementsChanged`                               | one side read the build's statements and the other did not, or each left them unread for another reason                                           |
| `UncheckedStatements`                             | both sides left the statements unread for one reason                                                                                              |
| `DuplicateSnapshotKey`, `InvalidSnapshot`         | a side holds one key twice, or a snapshot no run can have measured. No policy lets these through                                                  |

A removed finding and a proven improvement pass. A `DiffPolicy` is `{ allow, allowContextChanges, allowUncheckedStatements }`: `allow` names reasons by their tags, `allowContextChanges` the axes that may differ, as `["scheme"]` to compare a page's light and dark, and `allowUncheckedStatements: true` lets `UncheckedStatements` through. A policy is read against the snapshots a diff holds, not the changes it lists, so a diff decoded from a file that leaves a change out is refused all the same.

`Audit.compare` is the page before and after an action, as a diff: a snapshot, the action, a second snapshot. `open.pipe(Audit.compare("menu"), Effect.flatMap(Audit.checkDiff()))` holds a menu a test opens to what the page owed before. The action comes first, `Audit.compare(action, name, options)`, or is piped, `action.pipe(Audit.compare(name, options))`. The snapshots are named `menu (before)` and `menu (after)`, or as `{ before, after }` in place of the name says, and both runs take `options`. The action's failure is the comparison's.

### Kept snapshots

`Audit.checkAgainst(name, options)` holds the page to the snapshot kept under this name and the run's variation: it runs, reads the kept snapshot through `Audit.Snapshots`, and gives the diff from the kept one to the run's. Its options are a run's, with `policy`, a `DiffPolicy`, beside them.

- Where nothing is kept, it fails with `AuditReportError` of reason `Missing`, whose message names the file and says to run with `{ update: true }`.
- Where the policy refuses the diff, it fails with `AuditDiffFailed`. Here a removed finding is refused too, as `Removed`: a kept snapshot that lists a finding the page no longer has is stale, and would let the finding come back unseen. `policy: { allow: ["Removed"] }` lets it through.
- Where the layer updates, it writes the run's snapshot and refuses nothing. A first run compares to itself. It replaces a file that no longer decodes, such as one an older version wrote.

| Layer                                                         | Keeps                                                                                                                                                                                                                                                                                                      |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Audit.layerSnapshotsFile(directory, { update })`             | one JSON file for each key in the directory, from Node; needs a `FileSystem` and a `Path`, such as `NodeServices.layer`'s                                                                                                                                                                                  |
| `Audit.layerSnapshotsVitest(commands, directory, { update })` | the same files from a test in Vitest browser mode, which Vitest's server reads and writes: `commands` is Vitest's, from `vitest/browser`, and `directory` is relative to the project's root. Updating needs `api.allowWrite`, which Vitest turns off by default where `api.host` is exposed to the network |
| `Audit.layerSnapshotsMemory(snapshots, { update })`           | snapshots in memory, for a test. The layer fails to build with `AuditReportError` where two of them have one key                                                                                                                                                                                           |

`update` is false where it is left out. A file is named by the key's letters and digits and a hash of the whole key, as `account-light-b7dc03c2.json`, so no name of a page writes outside the directory. It holds the snapshot as JSON, the same bytes for the same snapshot, whichever of the two layers wrote it. A file under one key's name that keeps another's snapshot is refused.

`Audit.readSnapshot`, `Audit.writeSnapshot`, `Audit.readReport` and `Audit.writeReport` read and write one file by its path. A file is decoded strictly: a field this version does not know, a key written twice and a snapshot no run can have measured are refused. A write makes the directory where there is none, and from Node replaces the file whole or leaves it as it was; the Vitest layer writes in one call. Each fails with `AuditReportError`:

| Reason                     | Where                                                                                                                                          |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `Missing`                  | no file is at `path`; `baseline` names the kept snapshot that was asked for                                                                    |
| `Unreadable`, `Unwritable` | the file or the directory at `path` cannot be read or written; `issue` says why                                                                |
| `Undecoded`                | the text at `path` is no artifact of this version; `issue` says why                                                                            |
| `InvalidInvariant`         | what a snapshot or a report holds cannot be: a finding of a rule that was not checked, one key twice, a file that keeps another key's snapshot |

### Screenshots and HTML

With an artifacts layer beside the host, each run keeps screenshots of what it measured: the viewport, and a crop of each finding with 8px around its box. Without one a run takes only the screenshots its rules need. The images and the boxes are kept apart from the snapshot, whose JSON is the same with them or without.

| Layer                                              | Keeps                                                                                                                                                        |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Audit.layerArtifactsFile(directory, { capture })` | for each snapshot a `.meta.json`, a `.page.png` and a `.finding-N.png` for each crop, named as the snapshot's own file is; needs a `FileSystem` and a `Path` |
| `Audit.layerArtifactsMemory({ capture })`          | the same in memory: `yield* Audit.MemoryArtifacts` gives them by `snapshot.key`                                                                              |

`capture` is `"page"`, `"findings"` or `"both"`, the default. A finding with no box in the viewport has no crop. A run that measured the page and could not keep its screenshots fails with `AuditError` of reason `ArtifactsUnsaved`. Under `Audit.recorded`, the files of a repeated run follow the name the report gives it.

`Audit.readArtifacts(directory)` reads a directory back as an `ArtifactBundle`: a map from `snapshot.key` to the capture's `meta`, its `pagePng` and its `findingPngs`. Only regular files directly in the directory are read. `Audit.attachMedia(snapshot, { video, trace })` records beside the snapshot's captures where a video or a trace of the run was saved, as a path or an http or https address. It does nothing where no artifacts layer is provided.

| Formatter                                                   | Prints a snapshot, a report or a diff as                                                      |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `Audit.formatText(value)`                                   | text for a terminal                                                                           |
| `Audit.formatMarkdown(value)`                               | Markdown, with every string of a page escaped                                                 |
| `Audit.formatHtml(value, { title, artifacts, links })`      | one HTML document that loads nothing                                                          |
| `Audit.writeHtml(path, value, { title, artifacts, embed })` | that document as a file; needs a `FileSystem` and a `Path`, and fails with `AuditReportError` |

`formatText` and `formatMarkdown` are formatters of `effect/Formatter`. The HTML document gives the counts, the pages by variation, what the pages share, how each was measured, then each finding or change with what it measured. Its script searches and filters the findings and switches the theme; without the script every finding still shows. Every string of a page is written as text, and the document's policy lets its own script run and no other.

Given `artifacts`, the document boxes each finding on its page's screenshot, and shows the two sides of a diff beside each other or one over the other. What `artifacts` and `links` take follows the value, and the shape of another kind is a type error:

| Value                            | `artifacts`                                                    | `links`                                                       |
| -------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------- |
| a snapshot or a report           | one bundle                                                     | one directory                                                 |
| a diff                           | `{ before, after }`, a bundle for each side, one side at least | `{ before, after }`, a directory for a side that has a bundle |
| a value typed `Audit.Reportable` | not taken                                                      | not taken                                                     |

`formatHtml` holds each image in the document. `links` names a directory as the document will reach it, and each image is then linked by its file's name under that directory. A side of a diff with no directory holds its images. A link needs its bundle: `artifacts` that may be `undefined` is taken as it is where nothing is linked, and so is one side of a diff beside a side that is given.

`writeHtml` takes directories where `formatHtml` takes bundles, in the same shapes, and reads each with `readArtifacts`. It has `embed` where `formatHtml` has `links`: with `embed: false`, which needs `artifacts`, it links each image by its path from the document.

`Audit.HtmlOptions<T>` and `Audit.WriteHtmlOptions<T>` are the options of a value of type `T`. A value typed `Audit.Reportable` may be a snapshot or a diff, so it takes a `title` alone until it is narrowed, as `Audit.Reportable.match` does. So does a value typed `any`, and one typed by a type parameter, whatever the parameter extends. A function that gives screenshots takes its value as `Audit.Snapshot | Audit.Report` or as `Audit.PageDiff | Audit.ReportDiff`, or takes the options from its caller as `Audit.HtmlOptions<T>`.

A bundle maps `snapshot.key`, the snapshot's name and variation, to its capture, and a directory names its files by that key. Each side of a diff finds its snapshots in its own bundle. Two runs of the same pages have the same keys, so each run keeps its own directory. The types do not say which run a bundle is of: `before` is the run of the diff's first side and `after` the run of its second. `Audit.compare` names its two snapshots apart and one layer captures both, so its diff takes that bundle or directory as both sides, and `writeHtml` reads the directory once where both sides are given the same path.

In a report's diff the document leaves out the two page images of a compared page where neither shows what the other does not: both are held in the document, their files are the same bytes, both were captured at the same viewport size, the page is comparable and it has no finding on either side. The page's section says `Screenshot files identical on both sides, not shown` and keeps the rest, the links to a recording among them. A linked image stays. So do the images of added and removed pages, and those of a snapshot, a report and the diff of one page. No option brings the images back: they are in the directory of the artifacts.

The verdict counts changes to findings, as a report's table by page and variation does, so a diff with none reads `No finding changes`. Given the screenshots of a side, a report's diff has the counts of `Audit.diffScreenshots` beside the verdict. A page of it whose two files differ while no finding of the page changed is marked in its section and in its cell of the table, and listed with a link under `Screenshot files differ with no finding change`. The diff of one page shows its two images with no counts and no mark: `Audit.diffScreenshots` compares its two files. A report's diff read from a file is held to its snapshots: a page whose two snapshots a report does not pair, of two names or of a name and variation another page has too, keeps both images and has no mark.

`Audit.diffScreenshots(diff, { before, after })` compares the screenshot files of a diff's two sides, from an `ArtifactBundle` for each. It gives a `ScreenshotDiff`: the pages the diff pairs, in the diff's order, each with a `status`, and their counts as `summary`. A report's added and removed pages are in neither.

| Status        | The page's two screenshot files                |
| ------------- | ---------------------------------------------- |
| `Identical`   | hold the same bytes                            |
| `Differs`     | hold different bytes                           |
| `NotCompared` | are not both there: a side's bundle holds none |

In `summary`, `compared` is `identical + differing`, and `compared + notCompared` is every page the diff pairs. Each side's file is looked up in its own bundle by its own snapshot's key, so the diff of `Audit.compare`, whose two snapshots one artifacts layer captured, takes that layer's bundle as both sides.

The comparison is of the PNG files' bytes, not of decoded pixels: two encodings of the same pixels differ. It holds between runs whose captures are deterministic, with fixed data and clock and a pinned browser and operating system. An upgrade of the browser can make many files differ. No policy reads the comparison, and `Audit.checkDiff` passes a diff whose screenshots differ.

`formatText` and `formatMarkdown` print a `ScreenshotDiff` as the section that follows its diff: the counts on one line, then the pages whose files differ and those not compared, by name. A diff with its screenshots is `[diff, screenshots].map(Audit.formatMarkdown).join("\n\n")`.

### The audit's command

```sh
strict-css audit report report.json                   # a snapshot or a report, as text
strict-css audit report report.json --format markdown # or json, or html
strict-css audit report report.json --format html --artifacts shots > report.html
strict-css audit diff before.json after.json          # what changed, and 1 where it is refused
strict-css audit diff before.json after.json --allow Added --allow-context scheme
strict-css audit diff before.json after.json --format html \
  --before-artifacts shots/before --after-artifacts shots/after > diff.html
strict-css audit diff before.json after.json --format markdown \
  --before-artifacts shots/before --after-artifacts shots/after # and which screenshot files differ
```

`strict-css audit report` prints a file `Audit.writeSnapshot` or `Audit.writeReport` wrote. `strict-css audit diff` prints what changed between two snapshots or two reports and holds it to a policy as `Audit.checkDiff` does: it prints the diff, and where the policy refuses it, prints the reasons to the error output and ends with 1.

| Flag                                              | Of       | Does                                                                                                                                  |
| ------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `--format`                                        | both     | `text`, the default, `markdown`, `json` or `html`                                                                                     |
| `--artifacts dir`                                 | `report` | the screenshots of the file's snapshots, as `Audit.layerArtifactsFile` wrote them                                                     |
| `--before-artifacts dir`, `--after-artifacts dir` | `diff`   | the screenshots of the first file's snapshots and of the second's                                                                     |
| `--allow reason`                                  | `diff`   | a reason to let through, by its tag; may repeat. Any reason `DiffPolicy` allows but `Removed`, which a diff of two files never raises |
| `--allow-context axis`                            | `diff`   | an axis of the context that may differ, as `scheme` or `width`; may repeat                                                            |
| `--allow-unchecked-statements`                    | `diff`   | lets two sides stand that both left the build's statements unread for one reason                                                      |

`--format html` shows the screenshots, held in the document. Of a diff, `text` and `markdown` given both directories print after the diff what `Audit.diffScreenshots` gives of them, so the output is `[diff, Audit.diffScreenshots(diff, { before, after })].map(Audit.formatText).join("\n\n")`, or the same with `Audit.formatMarkdown`. A screenshot file that differs refuses nothing.

| `--format`         | `report` takes `--artifacts` | `diff` takes `--before-artifacts` and `--after-artifacts` |
| ------------------ | ---------------------------- | --------------------------------------------------------- |
| `html`             | yes                          | either, or both                                           |
| `text`, `markdown` | no                           | both, or neither                                          |
| `json`             | no                           | neither                                                   |

A directory a format does not take is refused. A file that is not there or is no artifact of this version, a snapshot given with a report, and a refused directory each print one line to the error output and end with 1.

## What is refused

Strict CSS checks different mistakes at different stages. These checks cover supported API calls. They cannot protect against code that mutates internal objects, forges values, bypasses TypeScript or builds nodes directly with `View.build`. The lint rule `kit/strict-css-realm-key` flags direct use of the internal `Symbol.for("strict-css")` key.

| Where it failed       | What to look for                                                                                                                          |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| TypeScript            | Read the message under `"strict-css"`. For example, `Wrong<"write paddingBlock and paddingInline">` tells you how to replace a shorthand. |
| Oxlint                | Check the rule name in the `@kutur-kit/oxc/strict-css` preset.                                                                            |
| Style module or build | Look for a `Refusal` code such as `SC103`. The CLI and plugin prefix their own configuration and file errors with `strict-css:`.          |
| Rendering             | Inspect the `StyleError` reason and the supplied values.                                                                                  |

The following examples show the property, condition or variant that TypeScript rejects.

<!-- demo: packages/strict-css/test/guide/rejected.ts -->

```ts
// What the types refuse. Each line under a `@ts-expect-error` is an error, and the sentence
// after it is what the compiler says.
import type * as Html from "effect/ui/html/Html";

import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import { button, root } from "./button.css.ts";
import { Button } from "./button.ts";
import { palette } from "./tokens.css.ts";

declare const h: Html.H<never>;

declare const wide: boolean;

/** A contract that refuses a caller the color, and lists no token group. */
const inked = Part.make("app/Inked", Part.noFacts, { deny: ["color"] });

const forced = Cond.forcedColors;

const focused = Cond.focusVisible;

// @ts-expect-error -- "columnRuleWidth": "@forced-colors" and ":focus-visible" can both hold and neither says more: nest one in the other
Look.make({ columnRuleWidth: { rest: "2px", [forced]: "1px", [focused]: "3px" } });

// @ts-expect-error -- "color": ":hovre" is no condition of Cond
Look.make({ color: { rest: "#000", ":hovre": "#111" } });

// @ts-expect-error -- "inlineSize": "1.rem" is not a number as JavaScript prints it: write 1rem, 0.5rem
Look.make({ inlineSize: "1.rem" });

// @ts-expect-error -- these fields are one of several records: a look is one record. A choice a view makes is a variant of a recipe
Look.make(wide ? { color: "#000" } : { opacity: 1 });

// @ts-expect-error -- both looks set these keys: Look.replace says which one is drawn
Look.merge(Look.make({ color: "#000" }), Look.make({ color: "#111" }));

// @ts-expect-error -- this look is one of several: a look is one record. A choice a view makes is a variant of a recipe
Look.merge(wide ? Look.make({ color: "#000" }) : Look.make({ opacity: 1 }), Look.empty);

// @ts-expect-error -- "opacity": a browser draws only an opaque color on a visited link: a look writes color alone under Cond.visited
Look.make({ opacity: { rest: 1, [Cond.visited]: 0.5 } });

// @ts-expect-error -- "filter" does not take "blur(4px)": Css.filter makes a value it takes
Look.make({ filter: "blur(4px)" });

// @ts-expect-error -- this contract refuses these keys
Part.override(root, Look.make({ boxShadow: "none" }));

// @ts-expect-error -- Type '"app/Inked"' is not assignable to type '"app/Button"': the override was made for another component
Button(h, { style: Part.override(inked, Look.make({ zIndex: 1 })) });

// @ts-expect-error -- a key this contract refuses a caller reads these token groups, which an element around can set: list each in the contract's tokens, or make it with Token.local or Token.consts
Recipe.make(inked, { base: Look.make({ color: palette.text }) });

// @ts-expect-error -- these props of the recipe are not given: name each, `undefined` for its default
Style.on(h, "button", button, { props: { variant: "ghost" } });

// @ts-expect-error -- a contract is not drawn: draw the recipe made with it
Style.on(h, "button", root);

// @ts-expect-error -- Style.on takes the view's h and a tag, and makes the element itself
Style.on(h.button.class("mine"), "button", button, {
  props: { variant: undefined, tone: undefined, wide: undefined },
});

// @ts-expect-error -- h has no element "buton"
Style.on(h, "buton", button);

// @ts-expect-error -- a part returns the element it is given, or undefined where it draws none
Style.on(h, "div", Look.empty, { part: () => h.div });

// @ts-expect-error -- wrap returns an element that holds the one it is given: h.section.children(drawn)
Style.on(h, "div", Look.empty, { wrap: () => h.section });

// @ts-expect-error -- this element's class and style are its recipe's
Button(h).class("mine");

// @ts-expect-error -- this attribute is a state of the element's part
Button(h).attr("data-disabled", "");

// @ts-expect-error -- a sealed element takes no forward hook
Button(h).forward((node) => node);
```

When a style module runs, the same programs are refused again for a cast or JavaScript, with the errors of `@kutur-kit/strict-css/Refusal`. A build places each at the line of the style module that made the value. Vite prints it as a build error, the command prints one line and exits 1, and under Vitest with the plugin the test file that loads the module fails.

| Code and `_tag`       | Refused                                                                                                                                                                                                            |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `SC001 InvalidValue`  | a value its key or its constructor does not take; a number not written as JavaScript prints it (`"1.rem"`)                                                                                                         |
| `SC002 Unreachable`   | a branch no element can be in: a condition with its negation, two values of one state                                                                                                                              |
| `SC003 SelfReference` | a theme that sets a token to a value that reads the token, by itself or through other tokens it sets; two themes that do so once `Look.merge` or `Look.replace` makes one look of them                             |
| `SC004 Clash`         | a dynamic property made twice with another unit; a second `Cond.mark` of one name, made elsewhere in the app or in a library of it; two hashes that meet, of two classes, two token groups or two tokens' keys     |
| `SC005 Ambiguous`     | two branches of a property that overlap, or two rules of a recipe that set one key, where neither says more                                                                                                        |
| `SC006 TooManyRows`   | variants that decide one key in more than 256 combinations, or a recipe of more than 1,024 rows                                                                                                                    |
| `SC007 Exposed`       | a key a contract refuses a caller, drawn with a token of a `Token.vars` group the contract does not list: read by itself, through another token's default, through keyframes or through a theme of the same recipe |

The types refuse the first two routes of `SC007` too, and the build the last two alone.

A build refuses these besides, each with the file and, where one line is at fault, the line:

| Code and `_tag`             | Refused                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `SC101 ModuleThrew`         | a style module, or a module it imports, throws when it runs: it reads `document`, for one                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `SC102 MixedExport`         | one export that holds a look and a token, or any compiled value and a build-time one                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `SC103 BuildOnlyImport`     | an ordinary module imports or hands on a contract, a token, a look that reads a fact, a value or a function of a style module, imports the module as a namespace, or takes one that exports such a value whole, with `export *`, `import()` or `import.meta.glob`                                                                                                                                                                                                                                                  |
| `SC104 AuthoringInBundle`   | an ordinary module imports `Look`, `Recipe`, `Token`, `Css`, `Cond` or `Part` as a value, with `import()` too                                                                                                                                                                                                                                                                                                                                                                                                      |
| `SC105 NotScanned`          | a style module the walk did not reach, met by the bundler after classes were named. It names each module Vite could not read, with what Vite said                                                                                                                                                                                                                                                                                                                                                                  |
| `SC106 NamesMissing`        | a server build with short names and no names of the build that wrote the stylesheet, names that lack a class, or a token with another default than that build's                                                                                                                                                                                                                                                                                                                                                    |
| `SC107 NameTaken`           | a short class that another stylesheet of the build, or a `<style>` of its page, has a rule for; a short custom property or short keyframes it declares; the layer `sc` or `so` named in one, in any case and behind a comment or an escape                                                                                                                                                                                                                                                                         |
| `SC108 ManifestInvalid`     | a library's manifest of another version, or one that names a module whose authored file is gone                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `SC109 LibraryNotListed`    | a module of a package `strict-css build` compiled, in a build that was not told of the package                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `SC110 LookAsText`          | an export that is text holding a look's class and is no look: looks joined in a template, a selector written with a class                                                                                                                                                                                                                                                                                                                                                                                          |
| `SC111 NotKept`             | an export no literal holds as it was made: an object that holds itself, a symbol for a key, data nested past 64 levels, a getter that throws; a module the build runs that exports `then`                                                                                                                                                                                                                                                                                                                          |
| `SC112 LowContrast`         | text or a stated mark of an exported look or a recipe's row drawn below its WCAG 2.2 ratio on its fill, or over a surface it may lie on, in a branch, a scheme and a theme; a surface's ink or placeholder below 4.5:1 on its own fill; an outline that shows focus below 3:1 over a surface; under forced colors with `forcedColorAdjust: "none"`, two system colors that are no pair                                                                                                                             |
| `SC113 Unstated`            | a look or a row that paints a fill or an image and sets no color, so the text on it is an ancestor's                                                                                                                                                                                                                                                                                                                                                                                                               |
| `SC114 Unresolved`          | a pair that reads what the build cannot know: a color a part or a view writes when the page runs, an image, a filter or a blend mode, a system color outside forced colors or beside an author's within them, the engine's grey of a placeholder, one scheme held over the page's surface, a registered token's `Css.lightDark` apart from the root's scheme, a page the app makes no surface for, or a row of `Surface.scrollFade` whose overflow on its axis a recipe's case makes other than `auto` or `scroll` |
| `SC115 SurfaceMisdrawn`     | a surface drawn otherwise than the build reads it: a fill that lets what is under it show, an element that is the surface and paints another fill or draws its text in other colors, or a surface as a case of `<html>`                                                                                                                                                                                                                                                                                            |
| `SC117 Flashes`             | an animation that can change 8 times in a second (more than 3 flashes), or a repeating pattern its keyframes move                                                                                                                                                                                                                                                                                                                                                                                                  |
| `SC118 Unzoomable`          | a text size that zoom up to 500% does not bring to twice its size                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `SC121 SchemeUndrawn`       | a scheme the app does not draw (the option `schemes`): the page's (`Surface.page(ground, { scheme })`), or a branch on the system's scheme in an app of one, keyframes' frames among them                                                                                                                                                                                                                                                                                                                          |
| `SC122 FocusUnseen`         | an element whose `Focus` ring the build reads and that draws nothing in a cell of its focus: faded, scaled below 0.5 by its factors together, moved 100px or more off the start of the page, or fixed past the window                                                                                                                                                                                                                                                                                              |
| `SC123 DuplicateSurface`    | a surface written as another is, whatever its label: the same fill, ink, states, themes, scheme and forced pair, at two places of one package or at one place under two labels. Keep one and import it                                                                                                                                                                                                                                                                                                             |
| `SC124 DuplicateGroup`      | a token group written as another under its label at two places of one package, which is one group; or a ground written as another whatever its label, also at one place under two labels. Keep one and import it                                                                                                                                                                                                                                                                                                   |
| `SC125 DuplicateKey`        | one contract key given to `Part.make` at two places of one package, which makes two contracts one component. Give each its own key, or make the second with `Part.also`                                                                                                                                                                                                                                                                                                                                            |
| `SC126 OverridesAlike`      | two overrides of the same classes made for one key that state apart (`on`, a `Contrast` statement), which an element drawn with either cannot tell apart. Make them one override that states what holds wherever it is drawn (in `on`, every surface it lies on), or tell them apart by a value one sets                                                                                                                                                                                                           |
| `SC127 ContainerCapability` | A query can run without a matching container type, or an explicit `containerName` overrides the generated name while the query can run. Use `size` for block size, orientation or aspect ratio, `inline-size` or `size` for inline size and `scroll-state` for scroll queries. The compiler skips marks with no known drawing.                                                                                                                                                                                     |

`SC103` is what would be `Uncompiled` in a page, met at build time. An index file that hands on contracts and tokens is itself a style module (`index.css.ts`): a style module hands on anything, and an ordinary module hands on what a compiled module keeps. `SC107` is about short names alone: a rule for `.a0` in the app's own CSS would draw on every element the build gave that class. `names.avoid` lists classes the build may not assign. `names.prefix` puts lowercase letters in every short name: at the start of a custom property (`--appa`), of keyframes (`appk0`) and of a class (`appa0`), and after the capital of a class that starts with one, since a contract reads a class by that capital (`Oappa0` for a caller's override, `Bapp0` for a theme or a mark).

When an element is drawn, `Style.on` throws the `StyleError` of `@kutur-kit/strict-css/StyleError` with one of these reasons, in every build. `StyleError.isStyleError` tells one from any other error.

| Reason        | Holds                   | What was wrong                                                                                                                                                                                                                                                 |
| ------------- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NotBare`     | `tag`                   | What `h` holds under the tag has a `forward` hook of its own; or `part` returned anything but the element it was given, with no class or style written; or `lend` names no element of a part that is running                                                   |
| `Resealed`    | `tag`, `class`, `style` | The element was built with a class written to it, with an inline declaration its part's contract does not list, or with a state written, changed or taken off after `part` returned; or by anything but its own hook. `class` and `style` are what was written |
| `Unplaced`    | `tag`                   | `wrap` returned an element that does not hold the drawn one as it was built while `wrap` ran                                                                                                                                                                   |
| `Uncompiled`  | `given`                 | What was drawn is no look or recipe `Look.make`, `Recipe.make` or a compiled module made: a class string, a list a program wrote and read back through an array of a wider type, or a look that reads a fact of a part                                         |
| `UnknownCase` | `variants`, `props`     | A prop is no case of its variant: the variants of the table that had no row, and the props given                                                                                                                                                               |
| `Denied`      | `override`              | The override sets a key the recipe's contract refuses, or one key twice, as `Override.compose` joins two that its types refuse                                                                                                                                 |
| `NotFinite`   | `prop`                  | A dynamic prop is no finite number                                                                                                                                                                                                                             |

Read the error name and payload together. For example, `UnknownCase {"variants":["size"],"props":{"size":"xl"}}` means the recipe has no `xl` case for `size`.

Runtime checks catch invalid values that can pass static checks, such as a missing array entry or a recipe read through a wider type.

Effect UI can omit a failed view and continue rendering. A failure at the root can leave the entire page empty. Check the server result’s `failures` or use `@kutur-kit/strict-css/effect-ui/Render` to handle style failures explicitly.

- **`Render.strict`** fails a server render with the first `StyleError` it lists: `HtmlServer.renderToHtml(App, props).pipe(Render.strict)`. A render that lists none succeeds with its other failures, which are the app's to read. `Render.styleErrors(rendered)` gives the list.
- **`Render.layer(onStyleError?)`** is a `MessageLog` layer for a mount or a render. It gives each `StyleError` of a failed view to the handler, with the view's path. With no handler it throws the error from a task of its own, where nothing catches it: a browser reports it as it does any uncaught error, and Node ends the process. effect/ui builds a log entry for every message while a log is provided, and has one log: `Render.log` is the same as a value, for `MessageLog.fanoutAll`.

A page that does not import `Render` holds none of it.

### Lint rules

Enable `@kutur-kit/oxc/strict-css` in your Oxlint config. These rules catch mistakes that can survive type checking.

| Rule                           | How to fix the report                                                                                                                                          |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `kit/strict-css-no-spread`     | Replace spreads inside constructors with explicit properties or `Look.merge`. A later property can silently overwrite a spread value.                          |
| `kit/strict-css-condition-key` | Use `Cond` values instead of handwritten selectors, including inside combinators. Use constructors for highlight, shadow part and view transition keys.        |
| `kit/strict-css-in-place`      | Use the public Effect UI binding. Direct access to `elementAttrs`, `elementProps`, `View.build`, `View.toNode` or `View.withFields` can bypass element checks. |
| `kit/strict-css-realm-key`     | Remove direct access to private registry symbols. Create looks and recipes through the public constructors.                                                    |

<!-- demo: packages/strict-css/test/guide/lint.ts -->

```ts
// An app's `oxlint.config.ts`, with the rules for this package: no spread in what a constructor
// is given, and a branch keyed by the value `Cond` makes and not by its text.
import strictCss from "@kutur-kit/oxc/strict-css";
import { defineConfig } from "oxlint";

export default defineConfig({ extends: [strictCss] });
```

### Accessibility checks

Strict CSS classifies properties by how they affect accessibility. You can set ordinary properties directly. Use `Surface` for fills, `Focus` for outlines, `Motion` for transitions and animations, and `TypeScale` for font sizes. These constructors supply the information needed for validation. The API rejects `speak` and `speakAs`. Use semantic HTML for screen reader output.

Restrictions depend on context. A property allowed on an element may be unavailable in keyframes, on a pseudo-element, during a view transition or on a focusable control.

A text size is a size of a type scale: `TypeScale.make({ body: "1rem", heading: "1.5rem", display: Css.fluid("2rem", Css.plus("1rem", "3vw"), "4rem") })`, each a length of px, rem, pt, em or % written as a literal, a size keyword, a `Css.fluid` whose bounds are within 2.5 times, or a calculation of lengths zoom scales. `fontSize` takes a size of a scale, a token whose default is one (a theme of such a token gives one too), or `inherit`; a frame of keyframes takes none. A text size branched by a width, a height or a density of the window, or a size of a container, keeps its sizes within 2.5 times of each other, as zoom moves the window across the condition: the types read sizes of px, rem (16px), pt (4/3px) and the size keywords together, and a `Css.fluid` by both its bounds, and the build every size (SC118). Such a size is of no em, %, or `inherit`: each is a share of the size around, which may be branched by the window too, and the two multiply (1rem or 2.4rem around 1em or 2.4em drew text at a third of its size at 200%); write it in rem. A `zoom` or a `scale` written as numbers and branched by the window keeps its factors within 2.5 times too, and a `rotate` so branched turns in the plane, `"45deg"`: a turn out of it, `Css.turned("y", a)`, draws the text edge-on by a factor the build does not read. `smaller` and `larger` are not taken: a step from the size around is an em, `"1.2em"`, and a reset to it is `"1em"` in a scale or `inherit`. A theme of a token gives it a value of its kind and takes no `inherit`: a token keeps its value from around where no theme sets it.

Keyframes are made by `Motion.keyframes` and run by `Motion.animations(Motion.animate(keyframes, options))` alone: `duration`, `delay`, `easing`, `iterations`, `direction`, `fill` and the rest, each a value of the key it writes. A delay is a time literal with its unit, `"0s"` or `"120ms"`, and a count a number literal or `"infinite"`, so the build knows the frame each run starts and ends at; on text it refuses one that starts or ends between two stops, and one on a scroll or a view timeline, which holds the text between two stops for as long as the page is scrolled there (S7). A row that sets no color of its own is read in each frame its keyframes set a color, a fill of text or an opacity. A look of animations writes every key of each, so it replaces another's whole: `Motion.animations.none` runs none, and an empty list under a condition, `Motion.animations({ rest: [...], [Cond.open]: [] })`, runs none there, in both preferences of motion where the other list's keyframes have an answer of their own. Lists under conditions may hold different numbers of runs: a browser reads each rule's lists side by side. An option is held as the key it writes takes it where `Motion.animate` is called, and a type error of one names the option, `the option fill does not take "auto"`. A paused run (`playState: "paused"` in a cell) holds whatever frame it was paused at, so on text it is refused like a run past 5 seconds. A run has no `composition`: a frame added to the element's own value draws a value neither states (`#595959` added to `#595959` drew text at 2.12:1), so the build reads a frame as the value drawn.

A program that engines read is refused for one more reason than its spelling: it is known to fail a success criterion of WCAG 2.2 at level A or AA, or 2.3.3 (Animation from Interactions) at AAA. Each check below reads one field of a look, in the types where its values are literal and with `InvalidValue` when the style module runs, so a value made by a computation meets the same sentence:

#### Properties that require a constructor

If a declaration prevents the compiler from evaluating accessibility, the diagnostic names the supported constructor or the explicit exception. These restrictions apply to overrides too.

| Property or behavior          | How to express it                                                                                                                                                                                                                  |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Backgrounds and color schemes | Use `Surface` for all `background*` properties and `colorScheme`, including pseudo-elements and view transitions. For a changing fill, use surface states with `Motion.fade("backgroundColor", t)`. Keyframes cannot change fills. |
| Focus outlines                | Use `Focus` or `Forced.edge` for outline style, width, color and offset.                                                                                                                                                           |
| Forced colors                 | Use `Forced.as(value, name)` at the field or branch level, outside mixes, shadows and `Css.lightDark`. Use `Forced.keep({ because })` for `forcedColorAdjust`.                                                                     |
| Animation                     | Use `Motion.transitions` with unique keys and nonnegative delays. Supply reduced-motion frames through `Motion.keyframes(frames, { reduced })`. Use `Motion.smoothScroll` for smooth scrolling.                                    |
| Hover visibility              | Use `Reveal.onHover` to show content on hover. Keep keyboard access and touch input in mind.                                                                                                                                       |
| Decorative content            | Use `Surface.decor` for a fill containing no text. Use `Contrast.nothing({ because })` when an element has no readable text. The report includes your reason.                                                                      |

**Color and paint**

- A regular look accepts numeric opacity, `Css.filter({ dropShadow })`, backdrop blur or drop shadows and `mixBlendMode: "normal"`. The same restrictions apply in keyframes. `Surface.decor` permits additional effects because it cannot contain text.
- Use `Css.mix` in `srgb`, `srgb-linear`, `oklab`, `lab` or `xyz`. Use `Css.from` in `rgb`, `lab` or `oklab`. Polar spaces can produce different hues for gray across engines.
- `Css.hsl`, `Css.hwb`, `Css.lch` and `Css.oklch` normalize literal hues to degrees in the range from 0 inclusive to 360 exclusive, rounded to six decimals. For example, `-120` becomes `240deg` and `"-0.25turn"` becomes `270deg`. Use JavaScript’s standard number spelling. The parser rejects `".5turn"` and `"01deg"`. Tokens and calculations resolve during validation.
- Under `Cond.visited`, only `color` may change. Use a surface for browser-painted pseudo-elements such as highlights, `::file-selector-button` and `::picker(select)`. Browser defaults can change contrast. For example, `#767676` on Chromium’s file button background of `rgb(239, 239, 239)` gives only 3.95:1.
- Do not branch directly on `Cond.forcedColors` for colors, shadows, images, filters, `scrollbarColor`, `animationName`, token defaults, themes or `Css.when`. This includes negated and nested conditions. If a surface is clear at rest, put its forced color pair on the painted state. A pair at rest would apply to every state.

**Text and zoom**

- Keep `textDecorationThickness` at `auto`, `from-font` or at most `0.15em` or `2px`. Set `WebkitTextStrokeWidth` to zero. A wider stroke or line can obscure glyphs.
- Use literal offsets of at most `2px` or `0.15em` in `Css.textShadow`. Limit blur to `8px` or `0.5em`.
- Use viewport and container units for text only in the middle term of `Css.fluid(min, preferred, max)`. The bounds must be literals in the same unit, with `min ≤ max ≤ 2.5 × min`. Do not use page-supplied values such as `Css.attrAs` for text size or viewport and container terms for `zoom` or `scale`. `Css.plus` and `Css.minus` take two terms.
- For `Contrast.large({ fontSize, fontWeight })`, supply a literal size, a keyword of `x-large` or larger, or a fluid size with a sufficient minimum. Do not merge this declaration with `zoom`, `scale`, `transform`, `fontSizeAdjust` or an axis rotation.

**Pointer conditions**

Hover styles must keep content visible, including when hover comes from a mark. You can change colors, borders, corners, shadows, glyph appearance, decorations, the cursor and stacking order. The compiler checks contrast for each combination.

- Limit border width and translation on each axis to `8px` or `0.5rem`. Limit letter spacing changes to `0.1em` or `2px` in either direction.
- Rotate in the plane and keep a single scale factor between 0.5 and 2, or the equivalent percentage.
- Keep icon fills and strokes opaque. The compiler checks resolved token values too. Conditional themes can change only color and shadow tokens.
- Keep decorative content visible in every branch. Use an opaque fill, a visible image, opacity of at least 0.5 and filters without opacity or blur.
- When overriding a token whose default uses `Motion.calmed`, use `"0s"` or another `Motion.calmed` value.

| What is refused                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Criterion     | What answers it                                                                                                                                                                                                    |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `content` outside `::marker`, on a key or in a frame of `Motion.keyframes`, of text a screen reader reads, or of an image, a resource, an attribute's text, a counter or a quotation mark written on the key; `Css.content` of text that says something, an image, a resource or an attribute's text with no `alt`; `Css.quotes` of a mark that says something, which `open-quote` draws                                                                                                                    | 1.1.1         | `Css.content(parts, { alt })`, `""` for a decoration; `Css.str("")` or text of spaces and `. , : ( )` alone; a counter and a quotation mark through `Css.content(parts)`; marks of `Css.QuoteMark` alone, as `"«"` |
| A key of an animation written by a look (`animationName`, `animationDuration`, `animationDelay` and the rest): `Motion.animations(Motion.animate(...))` writes them all; keyframes that move made with no answer (`Motion.keyframes(frames)`), in a look, a pseudo-element, a recipe and a part of a view transition; a branch by `Cond.reducedMotion` an author writes; a delay that is no time literal, a count below 0                                                                                   | 2.3.3         | `Motion.keyframes(frames, { reduced })`, with still keyframes or `"none"` as `reduced`                                                                                                                             |
| A transition written by hand; `Motion.move` of a duration that is not 0s under reduced motion (`"1ms"` among them); `Motion.fade` of a key that moves; a transition of `all`                                                                                                                                                                                                                                                                                                                                | 2.3.3         | `Motion.transitions(Motion.fade("opacity", t), Motion.move("scale", Motion.calmed(t)))`                                                                                                                            |
| `scrollBehavior: "smooth"`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | 2.3.3         | `Motion.smoothScroll`                                                                                                                                                                                              |
| `Style.on` of an element that takes focus (`a`, `button`, `input`, `select`, `textarea`, `summary`, `iframe`, or a part whose facts say `focusable: true`) with a drawing whose base, or a case the props may choose, removes its ring for its container's (`Focus.delegated`), with no `focus: { within }` naming a drawing of `Focus.within`; a ring's color of `currentColor`, a wide keyword, a system color, an alpha below 1 or a part's fact                                                         | 2.4.7, 1.4.11 | `focus: { within: frame }`, where `frame` holds `Focus.within(...)`; or `Focus.waived({ because })`                                                                                                                |
| A key branched by the pointer that can hide what the element draws, whatever its values: `opacity`, `clipPath`, `translate` past 8px or in em, `transform`, a size, `textIndent`, `content`, an icon's paint clear in a branch, answered or not                                                                                                                                                                                                                                                             | 1.4.13        | `Reveal.onHover(look, { focus, touch: "shown" })`                                                                                                                                                                  |
| `fontSize` that is no size of a type scale (`TypeScale.make`), no token whose default is one and no keyword every key takes, and any text size in a frame of keyframes; a size of a type scale, or a theme of a token that scales, with a length of the viewport or a container outside `Css.fluid` (`"4vw"`, `Css.plus("1rem", "1vw")`, `Css.max("1rem", "4vw")`, a call of a custom function given `"4vw"`, `Css.minus("2rem", "1vw")`); `Css.fluid` whose largest bound is more than 2.5 times its least | 1.4.4         | `Css.fluid(min, preferred, max)`: `Css.fluid("1rem", Css.plus("1rem", "1vw"), "2.5rem")`                                                                                                                           |

A key moves unless it is `opacity`, `visibility`, `display`, `displayVisibility`, `overlay`, `contentVisibility`, `interactivity`, `fill`, `stroke` or a color: no engine stops an animation, a transition or smooth scrolling under `prefers-reduced-motion: reduce`, and fades are kept on purpose. A key the table gains later counts as moving, and so do keyframes the build does not hold. A token answers forced colors where its default's branch `[Cond.forcedColors]` is a system color of the user's palette, `currentColor` or such a token, or where its default is one, or where every branch of its default but `rest` is under `Cond.not(Cond.forcedColors)` and `rest` is one; its type says so (`Token.Var`'s last parameter is `"forced"`), and `Css.system` gives `Css.System<N>`, a color that holds its name. `Css.system` takes the 19 system colors of CSS Color 4, which every engine reads; a branch under forced colors takes the 13 of them Chromium draws otherwise under a light and a dark palette (`test/built/forced.test.ts`). A term of a text size is read as zoom reads it: a length of the viewport or a container is fixed, and every other length, `px` and `pt` among them, scales, since zoom scales a CSS pixel. A term multiplied by 0, a difference of two equal terms and a sum of a term and its negation scale nothing. A term that scales and is subtracted, negative, or multiplied or divided by a number not known to be 0 or more is against zoom, and makes a size beside a length of the viewport fixed (beside scaled terms alone it scales with them): zoom can shrink it to nothing (`Css.minus("4vw", "0.5rem")` draws 4.8 device pixels at 100% zoom in a 320px window and 0 at 200%). `min()`, `max()`, `clamp()` and `random()` are fixed where one of their values is, since that one can be chosen: `Css.max("1rem", "4vw")` draws 102.4 device pixels at 100%, 200% and 500% zoom in a 2560px window. A counter needs no alt: a screen reader reads its number, as it reads a list's. A value made of colors (`Css.TintRead`) and what a calculation's terms are to zoom (`Css.ZoomRead`) are in a value's type, as what it reads is.

The colors a build would compare are evaluated by the package's own code (`internal/color.ts`): hex and the 148 names, `rgb`, `hsl`, `hwb`, `lab`, `lch`, `oklab`, `oklch`, `color()` in each of its spaces but `rec2020`, `color-mix()` in each of those and each hue method with premultiplied alpha, relative colors, `alpha()`, `contrast-color()` and `light-dark()`, clipped to sRGB a channel at a time and composited source-over. A composite is an interval, each step rounded to 8 bits down and up, and the WCAG ratio is the worst it holds. A hue below 0 is turned into 0 to 360, the hue of a grey converted into a mix's space is missing, as the engines read it, a color written in the mix's own space keeps its channels as written, its hue among them (`hwb(200 70% 50%)`), also where it comes through `var()`, `light-dark()`, a relative color whose origin is written in the space, or a mix in the space, and a channel written `none` of a color mixed in its own space takes the other color's. A mix in `hsl` or `hwb` of a mix in it is not known: Firefox reads the inner one as a grey of sRGB and paints `#4d87c4` where Chromium and WebKit paint `#4d91c4`. A color of `rec2020`, or a mix in it, is not known either: WebKit reads it by the curve CSS Color 4 now gives, and Chromium and Firefox by the one before. `test/browser/contrast.test.ts` draws effect-ui's color formulas, pairs within a step of 4.5:1 and 3:1 and each form above in Chromium, Firefox and WebKit, in both schemes, among them a grey mixed in `hsl` and `hwb`, a hue below 0 and a channel `none` in a mix, and holds every engine's pixel inside the interval.

#### Contrast

The build reads what every element it can draw puts its text on, once every style module of the app has run: each exported look and each row of each exported recipe, compounds among them. It holds each pair of ink and fill to WCAG 2.2: 4.5:1 for text, 3:1 for text of at least 24px (18pt) or of 18.667px (14pt) at a weight of 700, and 3:1 for a mark that says something (1.4.11). A size is read at its least: 1rem is 16px, since `Style.htmlClass` of a drawing that sets a `fontSize` at all is a type error (the page's size goes on `<body>`), and a point 4/3 of a pixel, `medium` is 16px and `x-large` 24px, `clamp()` is its first argument and `max()` the largest of the arguments the build reads; a size in `em` or `%`, or one the build cannot read, is not large, and `bolder` is not bold. A row's `zoom`, `scale` and `transform` scale the size it is drawn at, the smaller axis of a scale (24px at a zoom or a scale of 0.5 is 12px, and is not large); one the build cannot read makes it not large (a skew, a matrix that turns), and so does a `fontSizeAdjust` other than `none`. The ratio is not rounded: 4.499:1 fails. The pass reads:

- every cell of the conditions the colors, their tokens and the statements read, less the cells `Cond` proves never hold;
- the schemes the app draws (the option `schemes`, both by default), and the scheme of each region of another it may lie on;
- the defaults and nested themes of the tokens each row reads. An inner theme replaces only the tokens it sets. An inherited declaration keeps the value of each `var()` reference where the declaration was set;
- visible borders, including pseudo-element borders, and SVG `fill` and `stroke` at 3:1. The check applies `fillOpacity` and `strokeOpacity` to their respective paints. For a separator or other decoration, wrap the look in `Contrast.decorative(look, { because: "the headings identify each section" })`. The report lists the reason. The exemption follows the decorative branches. A caller’s replacement color, text and focus rings still have to pass;
- focus indicators on exported looks, recipe rows and overrides;
- where the element's fill lets what is under it show, each region it may lie on, the fill composited over each; an `opacity` strictly between 0 and 1 in a cell that does not state `Contrast.inactive` and is not of `Cond.disabled` (a cell of `:disabled` is inactive by its condition), of an element that is no `Surface.decor`, is refused (`SC114`): it fades text by an amount the check reads only on a disabled element;
- a placeholder's color over its element's fill, and the engine's grey nowhere: a surface's `placeholder` colors it, `Style.on` of an `input` or a `textarea` with a drawing that colors none with a value at rest is a type error, since WebKit draws its own at 2.35:1 on white, and a region's placeholder is held to 4.5:1 over its fill (`SC115`);
- a ring a `Focus` constructor draws, held as a mark to 3:1 (1.4.11) against what the constructor says it is adjacent to (F3): `Focus.ring` and `Focus.within` against every region the element may lie on, in every scheme and theme the app draws, a surface's theme of the ring's color among them, and with a gap of 0 against the element's own fill too; `Focus.inside` against the element's own fill in each cell of focus, its states among them, composited over each region where the fill lets it show. `#e5e5e5` on white is 1.25:1 at the worst rounding. The ring's color is opaque once evaluated in every scheme and theme (F2): a token themed clear, or a mix toward transparent, is refused (`SC112`), as Chromium draws no ring in a clear one. A ring of one color on `Surface.unknown` is refused (`SC114`); one with a `halo` holds its two colors 9:1 apart and nothing else is read, since one of the two is then 3:1 from any backdrop (WCAG technique C40). Under forced colors a ring outside the box is `CanvasText` and one inside it the text of the pair its element's fill is drawn in (`forced`, `CanvasText` unless given), read by name against what it lies on there in Chromium's light and dark palettes (F4): `CanvasText` outside a highlighted item lies on its `Highlight`, 1.38:1. A ring outside the box of an element whose cells set `clipPath` or a mask is refused (F6): the clip cuts it. So is any ring of its own, inside the box too, in a cell where `Surface.scrollFade` draws its mask: WebKit clips a mask to the border box, and the fade cuts an inside ring at a faded edge. A ringed element that draws nothing in a cell of its focus, forced colors among them, is refused (`SC122 FocusUnseen`, F3): an opacity of 0, or not 1 outside a disabled cell; a `zoom`, `scale` and `transform` whose product is below 0.5, or one the build cannot read (a zoom of 0 is drawn as 1); a box of no size whose overflow is hidden, for `Focus.inside`; a move of 100px or more off the start of the page by an inset, a margin, a `translate` or a translate of `transform` (a percentage of a translate is of the element's own box, so `-50%` centres it); and a box `position: fixed` placed 256px or more from an edge of the window, or 100% of it, which no scroll brings into view. An element that writes no outline keeps the browser's ring, which WCAG exempts; `Style.on` of an element that takes focus with such a drawing is a type error where a look of it writes an opacity of 0, a `scale` or a `zoom` below 0.5, a `transform`, a `translate`, or an inset or a margin that is negative, of the viewport, 256px or more, or a value the types do not read: the ring may be drawn off the window. `Focus.ring` draws one the build reads in each cell;
- under forced colors, a surface's pair (`forced: Forced.pair(role)`) by name (X3): another look of the row that writes the pair's text or fill with another name, or with none, is refused, as the engine forces it to `CanvasText` on the pair's fill; a row that names in `on` a surface whose pair is not drawn on `Canvas` inherits its text there, or writes `Forced.as(color, "currentColor")`, and paints no fill of the author's: an author color is `CanvasText` on `Highlight` in Chromium (about 1.4:1), and an author fill is `Canvas` under `HighlightText` in Firefox, white on white. Such a surface is out of the default `on`: what lies on it names it. A row of `Forced.keep` is read in every cell under forced colors as on the page, over its own opaque fill, since the elements around draw the user's colors: text with no opaque fill of its own is refused there (`SC114`) (X2). A ring of a system color is read over a fill of one in Chromium's light and dark palettes and in Firefox's, whose `Highlight` is 2.94:1 on its `Canvas`, except the text of a pair over the pair's own fill, which is the user's palette to keep apart (of the colors and fills the `Focus` constructors and `Forced.pair` give a ring today, none is below 3:1 in Firefox's palette alone); and `Forced.edge` takes the colors 3:1 from `Canvas`, `Field` and `ButtonFace` in each (`Forced.edgeColors`: `CanvasText`, `ButtonBorder`, `ButtonText`, `FieldText`, `GrayText`, `LinkText`, `VisitedText`, `ActiveText`), in the types and when the module runs;
- text painted in one fill, `Surface.textFill({ fill })`, in that color over what is under the element (no fill takes `clip: "text"`, which has no single color); and a surface drawn on an element whose `display` is `contents` in some cell, which paints no fill, is refused (`SC114`);
- a statement against what its row writes: a `Surface.decor` holds no text, in it or on it, so a text color in its row (`color`, `WebkitTextFillColor`, a placeholder's, and a pseudo-element's, as `"::first-line"` or `"::before"`) and generated content that draws glyphs (`Css.content` of text, an attribute's text, a counter or a quotation mark) are refused by the build (`SC114`; `#dddddd` on a decor of `#eeeeee` drew 1.17:1 by the element, by `::first-line` and by `::before`), by `Look.merge` or a recipe's case, and are a type error in the merge; a visited link's color is drawn with the alpha of its color where it is not visited, so a translucent one beside `Cond.visited` is refused (`SC114`), and a type error where the color is written as a literal: a token's alpha is its default's and its themes', which the build reads and the types do not; a text color of `initial` or `revert` draws the engine's color, and is refused where it is written (`inherit` and `unset` take the color around it, a pseudo-element's its element's); keyframes that change a mask on an element that holds no `Surface.mask` are refused (`SC114`); and a region's element draws its text in the region's pair, so a fill of text, a placeholder of its own, an opacity between 0 and 1 outside a cell of `Cond.disabled` or `Contrast.inactive`, keyframes that hold it at one there (where they fill forwards, repeat, or run longer than 5 seconds), and keyframes that set a color of text are refused by the build (`SC115`), and the fill of text and the opacity are a type error in `Look.merge`; a popup that fades in to its own opacity, a reveal of `Reveal.onHover`, a drop shadow, a backdrop's blur and a blend of `"normal"` draw its pair, and are taken; its ring is read as any element's;
- an own fill that reads a token a region themes, under the region's theme as well as its default (`Surface.make`'s `theme`), as text on a fill that lets the region show is;
- every stop of every animation of the element, whatever its fill mode, count and direction, as a state of it: its color, its fill of text over its color and its opacity. The frames between two stops are transient where a run lasts 5 seconds or less and starts at a stop: a duration over 5 seconds or one the build cannot evaluate, a delay that is negative or that the build cannot evaluate, and a run that fills `forwards` or `both` and ends between two stops (a count of 0.5 ends half way; `alternate` reverses an odd last run) are refused (`SC114`): keyframes to a transparent color leave the label unseen in every engine, and black to white held half way is 2.86:1 on `#767676`;
- a box's shadow that reaches more than 0.5rem past its border box (its larger offset, its spread above 0 and its blur), in a cell where the box is not `absolute` or `fixed` and names no `on: Surface.unknown`, is refused (`SC114`): an inline box's shadow, and a positioned one's, is painted over the text of the lines before it (a spread of 100vmax left a paragraph one color in three engines);
- what lies on a surface under each state of the surface's own element: a card darker under the pointer is read with the caption on it at rest;
- `<html>`, a look whose fill and color are the ground's two tokens (`Surface.page(ground)`, with a scheme or not), on its ground alone: it lies on no other surface, and a recipe of it with a case that is a surface is refused (`SC115`);
- the themes a caller's override makes (`Part.override(part, Token.theme(...))`), under which every element that reads the group is read, as a theme look's are;
- each exported override over every row of every recipe of its contract's key, as the element it is passed to draws it: its fill under the recipe's text color, its color on the recipe's fill, its placeholder, opacity and ring, and its keys in the checks of focus, motion and flashes. The types pass an override only to a recipe of its key, so these are the elements an app can draw with it. An override made for a contract `Part.narrow` made is read with each set of exported overrides of the key that set only keys the contract narrowed and none in common, as `Override.compose` joins them, narrowing by narrowing. A refusal names the override and the row, `app.css.ts pale over field.css.ts field { hint: "plain" }`, each export of the override's classes where two share them (`raised or lifted`), and is placed at the override. A low contrast says to change the override's color or give it a fill of its own with `Surface.own`: `on` does not change the rows it is read over. `strict-css check` compiles every style module of each compiled library the checked modules import, as its manifest lists them, so it reads an app's override of a library's contract over the library's recipes as a build does, also a recipe only a view imports. It reads the library's modules a view of the app never imports too, and refuses an override over a recipe the build would not reach. An override of a key no recipe of the build has is read as an element of its own, over what an element lies on by default.

`Style.on` of a `button`, `select`, `input`, `textarea`, `option`, `mark` or `dialog` with a drawing that holds no Surface at rest (in a look, a recipe's base, or every case of one variant) is a type error: the engine fills each with a system color the build does not read, and `#ededed` on a button's ButtonFace is 1.02:1. `Surface.clear`, for an element recolored from around it, takes a `color` beside it. An `a` takes a `color` at rest that is no keyword of the element around it: a link's LinkText `#0000ee` is drawn at 1.21:1 on a `#0050a8` surface. An `input` and a `textarea` take the surface's `placeholder`, unless the surface is a decor (a checkbox, a range) or the drawing states `Contrast.nothing({ because })` or `Contrast.inactive` at rest; a placeholder only under a condition is refused here, at `Style.on`, and not by the surface. One sentence names everything the drawing leaves to the engine. The element is found by the tag `h` makes, so a record of elements keyed by another name is held the same. A box positioned `absolute`, `fixed` or `sticky` in some cell lies over what the build does not know: text in it with no opaque fill of its own, and no `on`, is refused (`SC114`), and so is such a box that holds no text of its own, as what lies in it is drawn over the same, and one whose `on` is `Surface.unknown`. A ring outside such a box lies over `Surface.unknown` unless `on` names what it lies on. Text a pseudo-element draws in a color of its own (`::before`, `::first-letter`, `::marker`) is read over its own fill or its element's. `Contrast.inactive` at rest in a look drawn alone or in a recipe's base is refused (`SC114`): it exempts an element that is never disabled; it is taken under a condition (`Cond.disabled`, a part's state) or in a variant's case.

Every fill is a surface's. `Surface.ground(name, { fill, ink })` makes the page's: a token group of `fill` and `ink`, which `Surface.page(ground, { scheme })` paints on `<html>`; `scheme` holds the page in one scheme, for a case of an app's own choice. `Style.htmlClass` takes a drawing that holds `Surface.page` (in a look, a recipe's base, or every case of one variant), and no other surface. `Surface.make(ground, { label, fill, ink, placeholder, theme, scheme })` makes a region: a look that paints its fill and its ink and themes the ground's `fill` on its element, and `theme` themes other tokens there. An element that names no `on` lies on every region and the ground, read over each in each state of its fill. A region's fill is opaque: a literal that is not is a type error, and a composed one is refused (`SC115`). `scheme: "dark"` (or `"light"`) holds one scheme on it, in an app of that scheme or of the other: the region and what lies on it are read in that scheme alone. `Surface.own({ label, fill, ink, placeholder, contrast })` is a control's own fill and the color of its label, which its icon inherits. It may let what is under it show (`"transparent"` at rest, a tint under the pointer): its ink is read over the fill composited over each region. It is no region: an element that sets its own color inside it names it in `on`. `Surface.decor({ fill, image, position, size, repeat, attachment, origin, clip, blend, opacity, filter, mixBlend })` is a fill that holds no text, in it or on it: a scrim, a track, a separator, a photo's filter. It states that nothing is read, and nothing lies on it. `Surface.clear` paints `transparent`. A pseudo-element takes a Surface's look in place of its fields, for its fill: `"::selection": Surface.own({ fill, ink })`. A surface's fill and ink have a value at rest. The build gives a surface made by `Surface.make` or `Surface.own` its id: a hash of its definition as written, the same in a build, a dev server, Vitest and an app that installs a library, so two modules may each have a `badge` of their own, and `on` names the one imported. `label` is optional, spelt as a name is, and only names the surface in a sentence, with its module: `on the surface badge in card.css.ts` (with its line where its module has two of the label, and `at card.css.ts:12` where it has none). Files are named from the folder that holds every style module the pass compiled; the audit's manifest names them from the app's root. A helper that passes a label on types it as a union of literals (`label: "card" | "panel"`): `string` or a generic `<const L extends string>` is a type error, since the types check a literal's spelling. A surface written as another is refused whatever its label (`SC123 DuplicateSurface`): the same token references or literals for its fill, ink, placeholder, every state, theme, scheme and forced pair, whatever the order its conditions are given in, at two places of one package, or at one place under two labels (a helper given the label, a loop). The sentence names both (`The surfaces card in a.css.ts and panel in b.css.ts are written alike`, or `at a.css.ts:4` for one of no label), and is placed at the one written later by file path and line, so a build, a dev server and `strict-css check` place it alike, though the later one may be a shared module, the one to keep. Two tokens of one value today are two surfaces, as a theme may part them. The same place run again, as a dev server runs an edited module, is the same surface. A dev server refuses the copy, and any module of the pair it compiles again; a module it compiled before the copy was made is served from its cache, unrefused. Two packages are apart: an app that writes what a library writes, or a library a package manager installs twice, is not refused, since an app cannot import what a library does not export; the two are one id, an element drawn with either is read as drawn with that surface, and a sentence and the audit's manifest name both (`chip in chip.css.ts or tag in tag.css.ts`). A package is the nearest folder above a file whose package.json has a `name`: one that only sets `type` is no package. A copy of a surface a library exports is taken too: the build does not read a library's export map, so it cannot tell an exported surface from one written inline in a recipe. Import the library's where it exports one. A surface is named by the file it is written in: a helper's file where a helper made it. A look says what it lies on with `on`: a list of regions and own surfaces, or `Surface.unknown`, any opaque color, alone or as a list of it. An opaque fill of the element's own is read there over black and over white; one that lets it show over black, white and the grey that brings the fill nearest the ink, which is the worst a backdrop can be. A translucent ink there is refused (`SC114`).

A look says what its colors draw with `contrast`, by condition as any field: `Contrast.text` where it sets `color` and says nothing, `Contrast.mark`, `Contrast.nothing({ because })` (an element that draws no text a reader reads, with a reason the build's report lists; a fill that holds none is `Surface.decor`) and `Contrast.inactive` (a control that takes no input, which WCAG asks no ratio of; at rest in a look `Style.on` draws or in a recipe's base it is a type error, as it would exempt an element that is never disabled, and taken under `Cond.disabled` or in the case of a variant that disables it). Text is held to 4.5:1 at any size unless a look states `Contrast.large({ fontSize: text.xl })` or `Contrast.large({ fontSize: text.lg, fontWeight: 700 })`, where `text` is a type scale (`TypeScale.make({ lg: "1.2rem", xl: "1.5rem" })`): a look of the size, and of the weight where one is given, which the types hold to a step of 24px, 1.5rem or 18pt or more at any weight, or 18.667px, 1.1667rem or 14pt at a weight of 700 or more, written as a px, rem or pt literal or as the least bound of `Css.fluid`. A size given no weight sets none, so `Look.merge(Contrast.large({ fontSize: text.xl }), Look.make({ fontWeight: 600 }))` is a semibold heading; a literal size is a type error that names the type scale. The build reads the size again in each cell, with the element's other looks, and refuses the statement where the text is drawn smaller or under a zoom, a scale, a transform or a turn in depth it cannot read (`SC114`); a turn in the plane draws it at its size. Neither `contrast` nor `on` is a class: a look that states one has the classes of its keys alone.

```text
SC112 LowContrast: card.css.ts card, light scheme, at rest: text color #777 (#777777) on backgroundColor #fff (#ffffff) is 4.47:1 at worst rounding; text needs 4.5:1 (WCAG 2.2 1.4.3). It fails 1 more time besides: the element, dark scheme, at rest. Change a color, name what it lies on with on: [...] where it lies on fewer surfaces, or say what the color draws with contrast.
```

A refusal names the element (its module and export, and a recipe's row), the scheme, the cell and the theme or surface, the pair as written and as painted, and the ratio against what is needed, at the line of the call that made the look that sets the color or the fill. Each element is refused once a code, with a count of the other rows and cells that fail. A value the build cannot know is refused (`SC114`) and never passed: a color a part or a view writes is read through `Css.contrastColor` of the same opaque fill (`Css.alpha(x, 1)`), which every engine draws at the WCAG maximum, or over `Surface.unknown`. Under forced colors the user's palette is drawn and the author's colors are compared nowhere but in a row of `Forced.keep`; there two system colors are compared by name, a pair of `CanvasText` and `Canvas`, `LinkText`, `VisitedText` or `ActiveText` and `Canvas`, `FieldText` and `Field`, `ButtonText` and `ButtonFace`, `HighlightText` and `Highlight`, either way round. Outside forced colors a pair of those is taken by name too: `CanvasText` on `Canvas` follows the user's colors at 21:1. A `backdropFilter` of blurs and shadows alone changes no color of a surface, and is read as none. `test/browser/contrast.test.ts` draws a pair the check refuses at 4.23:1 and one it takes at 4.62:1, which Chromium, Firefox and WebKit each draw at 4.31:1 and 4.80:1.

The Vite plugin's build, `strict-css check`, `strict-css extract` and `strict-css build` run the check, and a build's error names every refusal of it; `vite dev` and Vitest compile a module at a time and do not. On effect-ui's style modules the check of contrast took 230 to 241 ms and the checks below 59 to 65 ms at a load average of 4.4 to 5, sampled by Node's profiler over nine runs (`strict-css check` of `packages/effect-ui/src`).

#### Focus, motion, flashes and zoom

The same pass reads each element for what else is owed of it, where the build alone sees it: a recipe's row puts several looks together, and a duration, a color or a size that reads a token is known by the token's default and its themes. Each element is refused once a code, at the line of the call that made the field at fault, with a count of the other rows and cells that fail:

| Code and `_tag`    | Refused                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Criterion | What answers it                                                                                 |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- | ----------------------------------------------------------------------------------------------- |
| `SC117 Flashes`    | an animation that can make 8 changes in some window of one second (more than 3 flashes), counted by its stops, not by what they change: each segment between two stops is one change, `steps(n)` is n, `linear()` its turns and one more, a cubic-bezier that leaves [0, 1] is 3, and the jump back at a cycle's end is one unless the direction alternates or the stop draws what the element does (a full turn). A run that fills none jumps into its first frame at the end of its delay. The animations of a list and the row's pseudo-elements are laid on one timeline of their durations, delays, counts and directions, in each cell, scheme and theme. Where every key the keyframes animate is a color or an opacity the build reads, they are counted by relative luminance in each scheme instead: a run of one direction is one change, a turn of less than 10% or one whose darker end is at 0.80 or above none, and a saturated red keeps every change. The element's own value before a run and after it is read as a stop, and a group of colors (`borderColor`) as its longhands. A repeating animation whose duration the build cannot evaluate is refused; one a scroll drives is counted as its whole timeline played in one second, by itself. Every row that repeats, or that plays once and changes after it starts (a delay, a stop between its ends, steps), is added up over the app with the busiest of the others. A row that paints a repeating gradient of 3 stops or more, or an image it repeats, and runs keyframes that move, is refused too: the pattern flickers where its stripes pass | 2.3.1     | a longer duration, fewer stops, or `flashes: Motion.noFlash({ because })` in `Motion.keyframes` |
| `SC118 Unzoomable` | a `fontSize`, a size of a type scale the element is drawn at, that zoom up to 500% does not bring to twice its size, in a window 320 to 2560 pixels wide, and one that reads the viewport through what the build cannot evaluate, a custom function's result, outside `Css.fluid`: the style module refuses each form that reaches it outside `Css.fluid` first; and a `fontSize`, `zoom`, `scale` or `transform`, or animations, branched by a width, a height or a density of the window, or a size of a container, whose branches draw the text more than 2.5 times apart, or by a factor the build does not read (a skew, a matrix, a turn out of the plane), or a size of em, % or `inherit` so branched, as zoom moves the window across the condition; animations so branched are read by the frames they hold the element in                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | 1.4.4     | `Css.fluid(min, preferred, max)`; branches within 2.5 times                                     |

```text
SC117 Flashes: a.css.ts jumping, at rest: this animation can change 10 times in a second (more than 3 flashes, WCAG 2.2 2.3.1): slow it, or state flashes: Motion.noFlash({ because }) in the options of Motion.keyframes.
```

A part of a view transition is the document's, so its value by condition is by `Cond.reducedMotion` or `Cond.not(Cond.reducedMotion)` alone, written as a media query around the part's rule; its `animationName` takes no branch, and is `Motion.keyframes(frames, { reduced })` where its keyframes move. A part plays once, as the document changes once: an `animationIterationCount` other than 1 is a type error and refused when the module runs, and so are what `Motion.animate` takes no option of (`animationComposition`, `animationTimeline`, `animationRangeStart`, `animationRangeEnd`, an `animationPlayState` other than `running`), and a delay or a duration that is no time literal from 0s to 1s as JavaScript prints it (`120ms`, `0.25s`; a list's each item, and under reduced motion as at rest): a transition ends when its parts' animations end, and holds the page on its snapshots with input blocked until then, so a paused part, one along a scroll, and one that waits or runs for a day held it in Chromium, Firefox and WebKit. A part writes these keys itself, and not through `Motion.animate`, as it may time the browser's own animation of it with no keyframes (`group: { animationDuration: "300ms" }`), and its keyframes change 7 times at most in the run (each stop, and into the first and out of the last, counted as one second), unless `Motion.noFlash({ because })` states they make no flash (WCAG 2.2 2.3.1). Under reduced motion the stylesheet stops every group of a view transition, `@media (prefers-reduced-motion:reduce){::view-transition-group(*){animation-name:none}}`, written where an element names its snapshot: the browser moves and sizes a group by its own animation, which no engine stops there, and a group of `match-element` or `auto` has no rule an author could answer it in. A group's own rule after it says more, and the snapshots still cross-fade. A part whose facts say `focusable: true` is one its element takes focus by (a `tabindex` the part writes): `Part.takesFocus(facts)` reads it, for a test that holds it against the part. The build lists each statement it took in place of a check, `Focus.waived`, `Forced.keep` and `Motion.noFlash`, with its reason and its place, in the report of `.vite/strict-css-statements.json` of the client's output and in what `strict-css check` prints; the file also holds what each look and recipe states, by its classes, which the audit reads. `test/built/owed.test.ts` draws what each constructor writes in Chromium, Firefox and WebKit, with forced colors or reduced motion emulated: a ring outside the box is `CanvasText` under forced colors on a highlighted element too, and one inside the box the pair's text; an edge of `Forced.edge` is drawn at rest and the ring in its place under focus; a container's ring is drawn while focus is inside it; a ring of two colors is seen over black and white; `Forced.as` draws its name; text with no color inside a pair draws the pair's; `Forced.keep` keeps a fill; a move stops under reduced motion and a fade does not; `Motion.keyframes` plays its answer; `Motion.smoothScroll` scrolls at once there; a named group and a `match-element` one stop; a reveal is hidden until the pointer or the focus is on its mark, and shown where the device cannot hover; an animation at 200ms turns more than 6 times a second; and `Css.fluid("1rem", Css.plus("1rem", "4vw"), "2.5rem")` reaches twice its size by zoom in a window 320, 1280 and 5120 pixels wide.

### What CSS has beside its properties

`scripts/inventory.ts` has an entry for each at-rule, descriptor, selector, media and container feature and function the W3C's data (`@webref/css`) names: the constructor that writes it, or why none does. The engines are asked which of the at-rules, selectors and features they read, and `test/inventory.test.ts` holds each entry to the answers. Each function is asked as a text of it under each property whose grammar in the data takes it, or under a property of the kind it gives where the data names none (`width` for `abs()`). A function a constructor writes is asked in every key that takes a value of the kind it makes, under the names the stylesheet writes the key by (`-webkit-line-clamp` for `lineClamp`), and `calc()`, `random()`, `calc-mix()`, `progress()` and `sibling-index()` with a value of each kind. An engine reads it where `CSS.supports` takes the declaration and the engine keeps it when it is set and read back, and computes it where the declaration changes the computed style of the property, or the size of the element's box, against an element without it. A function the data gives only inside another (`media()` in `if()`, `cross-origin()` in `url()`) is read where the declaration is. Of the 46 functions no constructor writes, 41 no engine reads, and the other 5 are left out for a reason below; every one an engine reads it also computes. The selectors and rules written last were asked whether they compute, and each computes where it is read: `:read-write` in all three, `:heading` and `::field-content` in WebKit, `:interest-source`, `:interest-target` and `::interest-button` in Chromium, `@function` in Chromium and WebKit. What a page cannot bring about is not asked: a cue being shown (`::cue()`, `:current`), a navigation in progress, an immersive session, and a font with the alternates `@font-feature-values` names. A rule asked inside another is read where the outer rule's text has it: every engine keeps `@font-feature-values` and drops `@historical-forms` inside it, and Firefox and WebKit keep `@page` and drop its margin boxes. `device-posture`, which Chromium and WebKit read and the data lacks, has an entry too. Each value of a media feature of keywords is asked by itself, and has an entry of its own: a constructor, the negation of one, or `Cond.and` of negations for a value that is none of the others (`prefers-contrast: no-preference`). Of 490 names, 341 are written, and of 53 values, 52; none is left as not yet expressible:

| Kind               | Written | No engine reads it | Left out for a reason below |
| ------------------ | ------- | ------------------ | --------------------------- |
| At-rules           | 37      | 15                 | 4                           |
| Descriptors        | 36      | 14                 | 0                           |
| Selectors          | 110     | 37                 | 15                          |
| Media features     | 31      | 10                 | 5                           |
| Media values       | 52      | 0                  | 1                           |
| Container features | 8       | 1                  | 2                           |
| Functions          | 119     | 41                 | 5                           |

| Left out                                                                                                                                                          | Why                                                                                                                                                                                                                                                      |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@layer`                                                                                                                                                          | The package owns the layers: `sc` for looks and `so` for a caller's overrides, so an override wins whatever the order of the stylesheets. An author's layer would be ordered against them by the order of the stylesheets, which the build does not fix. |
| `@import`                                                                                                                                                         | Raw CSS text.                                                                                                                                                                                                                                            |
| `@namespace`                                                                                                                                                      | The package writes no selector of another namespace.                                                                                                                                                                                                     |
| `::slotted()`, `:host`, `:host()`, `:host-context()`, `:has-slotted`                                                                                              | A shadow tree's own: each matches from the stylesheet of a shadow tree, and the package writes the document's. `::part()` is written: `ShadowPart`.                                                                                                      |
| `:is()`                                                                                                                                                           | Selector text: a condition is typed one at a time, and `Cond.and`, `Cond.not` and the marks combine them.                                                                                                                                                |
| `:where()`                                                                                                                                                        | The package writes it around each condition, so a look's class alone gives its specificity.                                                                                                                                                              |
| `:read-write`                                                                                                                                                     | A second spelling of `Cond.not(Cond.readOnly)`: each engine matches it exactly where it matches no `:read-only`.                                                                                                                                         |
| `:scope`                                                                                                                                                          | The root of a scope: `Cond.scope` draws the elements inside it, as `Cond.within` does, and the root is drawn by a look of its own.                                                                                                                       |
| `width`, `height` of a container                                                                                                                                  | Physical sizes: `Cond.minInlineSize` and `Cond.minBlockSize` say them in the flow's terms, as a look's keys do.                                                                                                                                          |
| `@-webkit-keyframes`, `::-webkit-input-placeholder`, `:after`, `:before`, `:first-letter`, `:first-line`, `:matches()`, `-webkit-image-set()`, `rgba()`, `hsla()` | Legacy aliases of what is written.                                                                                                                                                                                                                       |
| `device-width`, `device-height`, `device-aspect-ratio`, `-webkit-device-pixel-ratio`, `-webkit-transform-3d`                                                      | Deprecated, or a legacy prefixed feature: `Cond.minResolution` says the density, and every engine that reads `-webkit-transform-3d` draws 3D transforms.                                                                                                 |
| `dynamic-range: standard`                                                                                                                                         | Every device has it: a look's rest is what it draws there.                                                                                                                                                                                               |
| `ident()`                                                                                                                                                         | Raw text: a name joined from text, where the names it stands for, of keyframes and of a view transition, are the ones the build writes from typed values.                                                                                                |
| `param()`                                                                                                                                                         | Raw text: the name of a custom property of the linked image, a name of another document that no build holds to anything.                                                                                                                                 |

Of a rule's descriptors, a form some engines drop is refused where the build's `engines` asks for more. Every engine keeps any `format()` and `tech()` of a font's source as text, so those are asked by loading a face: an engine that reads one asks for the file, and one that does not skips the source. No engine asks for `embedded-opentype` or `incremental`, and `FontFace.source` takes neither.

## A binding for another renderer

Call `Drawing.make(recipe, { props, override })` or `Drawing.make(look)`. The function reads no DOM state and returns a tuple. Destructure it as `const [classes, style, states, writes] = Drawing.make(look)`.

- `classes` is the class attribute. It can be empty or start with a space if there is no base class.
- `style` contains inline declarations for dynamic props, such as `--a:40%;--b:2px`. It is empty for a static look.
- `states` is a regular expression matching attributes reserved for the part, such as `data-selected`. It is `undefined` if there are none.
- `writes` is a regular expression matching the inline declarations the part may set. It is `undefined` if the part has no permitted writes.

To validate a part's inline style, serialize its declarations as `left:4px;--anchor-width:120px`. Use lowercase names followed immediately by a colon. Spaces before names and trailing whitespace are allowed. Values cannot contain semicolons. The final semicolon is optional. The expression accepts the following names.

- for each longhand in the facts' `writes`: its own name (`inset-inline-start`), the physical name of a flow-relative one (`left`, `right`, `width`), each shorthand that sets it (`inset`), and `-webkit-user-select` for `user-select`;
- each name in the facts' `sometimes`, as written there;
- each custom property of the part.

If the renderer uses a style object, serialize it before validation. `Drawing.Writes<R>` lists the longhands and custom properties from the part's facts. Only the runtime expression accepts physical aliases and `sometimes` entries.

For an object-based style API, use `Drawing.declarations(recipe, { props })`. It returns dynamic properties as a record such as `{ "--a": "40%" }`. Bundlers can omit this helper when you only use the string form.

Apply the class and inline style yourself. Reject caller-supplied classes, inline styles and reserved states. Use `Drawing.matches` to validate part writes and `StyleError.fail` to report violations. `Drawing.make` can throw `Uncompiled`, `UnknownCase`, `NotFinite` or `Denied`.

For a typed binding, use `Drawing.Drawable<R>` and `Drawing.Arguments<R, P>`. Add binding-specific options through `Drawing.Arguments<R, P, More>`. You can omit the options when there are no required props. The example below uses the same signature to render HTML strings.

Only pass trusted tag names, attribute names and child HTML to this example. It escapes attribute values but inserts children as raw HTML.

<!-- demo: packages/strict-css/test/guide/text.ts -->

```ts
// A binding for another renderer: it draws an element as HTML text. It imports `Drawing` and
// `StyleError` and nothing of effect/ui: what `Drawing.make` gives is all it draws with and all
// it holds the element to.
import * as Drawing from "@kutur-kit/strict-css/Drawing";
import * as StyleError from "@kutur-kit/strict-css/StyleError";

/** Attributes by name. One that holds an empty text is written as its name alone. */
export interface Attributes {
  readonly [name: string]: string;
}

/** What an element has beside its recipe. */
export interface Element {
  /** What the caller writes: any attribute but the class, the style and a state of the part. */
  readonly attributes?: Attributes | undefined;
  /**
   * What the element's part writes: its states, and under `style` its share of the inline
   * style. A headless component of this renderer would be given the element and write these.
   */
  readonly part?: Attributes | undefined;
  readonly children?: string | undefined;
}

const escaped = (text: string): string => text.replaceAll("&", "&amp;").replaceAll('"', "&quot;");

const written = (attributes: Attributes): string =>
  Object.entries(attributes)
    .map(([name, value]) => (value === "" ? ` ${name}` : ` ${name}="${escaped(value)}"`))
    .join("");

// The class and the style: one that holds nothing is no attribute at all.
const drawn = (name: string, value: string): string =>
  value === "" ? "" : ` ${name}="${escaped(value)}"`;

/**
 * An element as HTML text, drawn with a recipe or a look. Its signature is `Drawing`'s own
 * types, so it refuses what `Style.on` refuses of a recipe, its props and its override. With no
 * options it draws a look, or a recipe whose every variant may be left out.
 */
export const draw = <R, const P extends Drawing.Props<R> = Drawing.Props<R>>(
  tag: string,
  target: Drawing.Drawable<R>,
  ...given: Drawing.Arguments<R, P, Element>
): string => {
  const [classes, style, states, writes] = Drawing.make<R, P>(target, ...given);
  const [options = {}]: readonly [Element?] = given;
  const { attributes = {}, part: { style: partStyle = "", ...partAttributes } = {} } = options;

  const resealed = (given: Attributes): never =>
    StyleError.fail("Resealed", { tag, class: given["class"], style: given["style"] });

  // The class and the style are the recipe's, and a state is the part's: no caller writes one.
  for (const name of Object.keys(attributes)) {
    if (/^(class|style)$/i.test(name) || Drawing.matches(states, name)) resealed(attributes);
  }

  // The part writes no class, and of the inline style what its contract lists.
  if ("class" in partAttributes || (partStyle !== "" && !Drawing.matches(writes, partStyle))) {
    resealed({ ...partAttributes, style: partStyle });
  }

  const inline = [style, partStyle].filter((declarations) => declarations !== "").join(";");

  return `<${tag}${drawn("class", classes)}${drawn("style", inline)}${written({
    ...attributes,
    ...partAttributes,
  })}>${options.children ?? ""}</${tag}>`;
};
```

## Size and cost

With Effect supplied by the app, the minified Effect UI binding and its runtime dependencies measure 2,242 bytes (1,300 bytes gzipped). The renderer-independent subset with `Drawing.make`, `Drawing.matches` and their error handling measures 672 bytes (479 bytes gzipped). These figures exclude generated CSS, app-specific recipe tables and Effect itself. The table shows the measured gzip cost of individual checks.

| Check                                                 | Bytes | What it refuses                                                                                                                                                                             |
| ----------------------------------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Resealed` where a part set hooks                     | 111   | a hook a part set, through a function generic in its builder, that builds another element in the element's place; a write the caller chained before it ran                                  |
| `Resealed` where the element is built                 | 48    | a class, a style or a state written by a function generic in its builder, by a hook or by a part of the kit applied after, or written before to an element in a record for `h`              |
| `Uncompiled`                                          | 36    | a list read back as a recipe or a look through an array of a wider type                                                                                                                     |
| `Denied` of one key twice                             | 34    | two overrides of one key joined by `Override.compose`, one of them read back through an array of a wider type                                                                               |
| `UnknownCase`                                         | 25    | a prop that is no case, read past the end of a list or a record whose type says it is one, or through an array of a wider type                                                              |
| `NotFinite`                                           | 22    | a dynamic prop that is `NaN` or infinite                                                                                                                                                    |
| `NotBare` of what `part` returns                      | 25    | a part that returns another element, or writes a class or a style to the one it is lent through a function generic in its builder; a state written before to an element in a record for `h` |
| `NotBare` of `lend` and of a hook in a record for `h` | 15    | `lend` that names an element kept from a part that has returned; an element with a `forward` hook of its own in a record for `h`, which the seal's would replace                            |
| `Denied` of a key the contract refuses                | 13    | an override read back through an array of a wider type                                                                                                                                      |
| `Unplaced`                                            | 13    | a `wrap` that returns an element that requires the drawn one and does not hold it                                                                                                           |

Besides the checks, `wrap` is 22 bytes gzipped and `htmlClass` and `bodyClass` 35. A look or a recipe is marked under a symbol of the realm's registry where it is made or compiled, which every copy of the package reads: a compiled module's bundle also holds `Drawing.compiled`, one function for the page, which each compiled module imports.

`pnpm bench` times one element as a view draws it, effect/ui's builder included. On one machine with Node 26.13.1:

| What is built                                                | Time    |
| ------------------------------------------------------------ | ------- |
| An element with a class and no look                          | 32 ns   |
| An element drawn with a look                                 | 156 ns  |
| An element drawn with a recipe of no variant and an override | 197 ns  |
| A button drawn with a recipe of six variants and an override | 316 ns  |
| `Button` of effect/ui/kit alone, with a class                | 186 ns  |
| The same button with `Button` of effect/ui/kit as its `part` | 790 ns  |
| An element drawn with a look and placed with `wrap`          | 222 ns  |
| A page of 216 drawn elements, rendered to HTML on the server | 0.14 ms |

Most of what a look costs is the `forward` hook the seal runs in, which effect/ui copies the builder for when it is set and again when the element is built. The hook builds the element, copies its attributes into a record of its own, reads that and writes the class first among them. An element whose part set hooks is built twice: once without them, to read what its caller wrote, and once with them. An override is matched against its contract on each draw, and against one expression that refuses one key twice. A table is one property read a variant. A look and a recipe are not frozen: a browser reads a frozen list several times slower than one that is not, and a write in place to a value the package made is out of scope (see What is refused).

The seal is a hook and not a class of its own. A subclass of the element's class that refuses the write where it is made builds one element faster, and a page slower: effect/ui copies a builder once for each key of `attrs` on a class that overrides `attr`, and each sealed class is one more shape at every call of its builder's methods. When the two were measured, a page of 216 drawn elements took a quarter to three fifths longer to render with such a class.

A compiled look is its classes, two to four characters each with short names, in a list `Drawing.compiled` marked: one import a compiled module, about 60 bytes, and three bytes a look or a recipe. A recipe is its tables: a row is its classes and the name of its case. A table has a row for every combination of the variants that decide its keys, so a compound that names eight flags makes 256 rows of which one differs; past that the recipe is refused (`SC006`). A local token adds one `@property` rule of about 40 bytes to the stylesheet. A recipe of a part that writes inline also carries the expression those declarations must match, 50 to 300 bytes by what the part writes: a positioner's is the longest.

The types are exact, and the compiler pays for it. The four components of `test/app` and their shared looks and tokens are 1,011,726 type instantiations with one checker, and about 1.7 million with the four TypeScript starts by default, which split the files another way on each run, in about 0.4 s and 275 MB (`test/cost.test.ts` holds the first, less the package's own declarations, to a budget). An app's own looks and tokens are most of it. About 160,000 of any program's count are effect/ui's own: the first call of one component by another infers `Msg` through `Html.H<Msg>`. A declaration file holds a look's fields and a recipe's definition as written, since `Recipe.Drawn` reads them: a library's declarations are about one and a half times the size of its style modules.

## Limitations

- **A mask is a scroller's fade, or the author's statement.** `Surface.scrollFade({ axis, size })` writes the fade of a scroller's edges from its scroll, which the build knows, and its keyframes are the only ones that change a mask (a frame of a mask is a type error elsewhere, and refused when the module runs). Its size is a length literal of at most `4rem`, `4em` or `64px`, and the fade is held to a quarter of the box from each edge, so half of the box is drawn whole at any scroll; a longer fade covered text the reader cannot scroll out of it. It writes the scroller's overflow on its axis, `auto`, since a box the reader cannot scroll would keep its end edge faded: another look that writes it is a type error in `Look.merge`. The mask cuts the scroller's own focus ring, outside the box and inside it (WebKit clips a mask to the border box and drew no pixel of a ring), so a look that holds the fade and a `Focus.ring`, `Focus.inside` or `Focus.within` is a type error and refused by the build: a scroller that takes focus is drawn with `Focus.delegated`, and a container around it with `Focus.within`. A scroller that takes focus by `tabindex`, or one Chromium and Firefox focus because it holds no control, keeps the browser's ring where `Style.on` does not see that it takes focus, and the fade cuts that ring: draw such a scroller with `Focus.delegated` too, and a container around it with `Focus.within`. Safari focuses no scroller by itself, so one that holds no control needs `tabindex="0"` there, with a role and a name. Any other mask is written by `Surface.mask({ because, image, size, ... })`, as an avatar of a stack cuts its edge under the next one: the build reads no such mask, since where the cut lies against the text inside depends on the page's layout, so a mask that cuts text a reader needs draws it at a contrast nothing checks, and the build's report lists the reason. The audit does not read a mask in pixels yet. `scrollFade` defaults to horizontal layout. For vertical or sideways text, pass the scroller's `writingMode` to `Surface.scrollFade`. It sets the mode on the scroller and turns the mask with its logical axis. The build cannot infer a mode inherited from an ancestor.
- **Paint and reading order.** The compiler checks explicit border colors where a border style draws them, and SVG paint on the element itself. Browser control accents, pseudo-element borders, inherited SVG paint and layout order still need review on the page.
- **Runtime CSS.** Without compilation, browser imports include the style constructors, property table and stylesheet writer. They insert CSS with JavaScript and emit rules even for intermediate looks.
- **Bundlers.** The package provides a Vite plugin. With other bundlers, use the CLI to extract CSS or precompile a library.
- **Build environment.** Style modules execute in Node. Reading `window` or `document` fails the build. Use recipe variants or dynamic properties for runtime values.
- **A style module takes the build's values, not the page's.** `import.meta.env.SSR` is true and `window` is undefined in one, whichever environment imports its looks. State kept on `globalThis` by a style module lasts as long as the process.
- **The runner's server loads the app's config file.** Plugins given to a programmatic `build()` with no config file are not in it, so a style module reached only through a module such a plugin writes is `NotScanned` until it is listed in `always`. The walk resolves as a server does: an app whose client and server resolve an import to different modules lists what the walk misses in `always`.
- **In `vite dev` and in Vitest, `import.meta.glob` and an `import()` with a computed name are not read.** A build reads every module's imports again after Vite has written those two as imports of the files they match, and refuses a style module taken whole that has a build-time export (`SC103`). Dev serves each module as it is asked for, so there a build-time export read that way is `undefined`.
- **In `vite dev`, the overlay of a refused style module clears after an edit of another file**, though the module is still refused: Vite clears its overlay on every update. The refusal is in the terminal, and comes back with the next edit of the module.
- **A dependency added to `package.json` while a dev server runs is not found as a library**: libraries are discovered when the plugin starts.
- **An ordinary module that a style module and a view both import runs twice**, once in the build and once in the page: what a style module adds to a list of it is not in the page's.
- **Some values of CSS have no way to be written yet.** `node scripts/properties.ts --report` lists every part of a property's grammar that is untyped, on 14 keys among 424. No engine reads eleven of them (`stripes()`, `element()`, `child()`, `running()`, `snap-block()`), so a look that wrote one would draw nothing. Three are gaps: `animationTrigger`'s actions (Chromium and WebKit), `param()` (WebKit), left out with a reason, and `add()` of `mathDepth`. Each of those keys takes its other values. A named color is `Css.named("rebeccapurple")` and no text, and a list of keyframes is one animation.
- **Two places among the children counted one way take steps and offsets from -999 to 999 in one branch.** The types and the run compare them exactly (`Cond.nth(3, 1)` and `Cond.nth(6, 2)` never meet, and are refused), with the arithmetic of the checker; past 999 it costs more than the check is worth, so both refuse such a pair. One place by itself takes any whole number.
- **The baseline is the build's.** `engines` holds the looks a plugin or the command compiles; a look made in a test or in a page with no plugin takes what any engine reads. It holds keys, keywords, pseudo-elements, the least number of a key where fewer engines read it than read the key (`hyphenateLimitChars: 0` is read by Firefox and WebKit, and refused at `engines: 3`), and the forms of a rule. It holds a branch by the forms of its conditions the engines were asked of: a pseudo-class, a media feature and each value of one, a container's feature and a scroll state (`Cond.targetCurrent` and `Cond.stuck(mark)` are refused at `engines: 2`, `Cond.heading` at `engines: 3`). A query of `@supports` is read by every engine, whatever it answers, and is held to none. It holds a kind of value, a sequence and a list where fewer engines read it in a key than read the key: `cx: 5` is refused at `engines: 2`, Chromium alone reading a number there, and `counterReset: Css.reversed(name)` and its sequences, Firefox alone. A calculation, `random()`, `calc-mix()`, `sibling-index()` and `progress()` are held by the kind of the whole value in each key, which the step tried.
- **A custom function is a result of typed parameters, and no more of `@function`**: a parameter's default has the fields `kind` and `otherwise` and no other, a default written as text and no value `Css` makes, no parameter of a syntax that is none of the kinds above (`*`, a list; `type(<length>)` is `<length>` spelt another way), no local custom property and no `@media` or `@supports` inside it, and no result of a token's kind that is no registered syntax. Named alternates are of one family a rule; `@font-feature-values` of several families is several rules.
- **Some at-rules have no form yet**: an `@page` that is no element's (a page is named, and an element's `page` reads it). `Page` sets a size, an orientation, margins and margin boxes, and no other property of the page's own box.
- **Some failures a reader meets are not refused.** WebKit draws no forced colors: emulated, it matches `(forced-colors: active)` and draws every author color, keyframes' among them, as written, so what is refused under forced colors is what Chromium and Firefox draw. Firefox's emulated palette draws `HighlightText` on `Highlight` at 2.94:1: that is the user's palette, trusted by name. The evaluator reads a grey of `oklch` as Firefox and WebKit do: Chromium takes the hue of `rgb(118 118 119)` as missing in an `oklch` mix and paints `#a65b56` where the interval is `#975c8a..#985d8b`, and the evaluator also reads a channel `none` of a color mixed in another space, as `lch` in `oklch`, as 0, where the engines carry it over. Firefox alone paints a few mixes apart from the evaluator and the two other engines: a relative color of a grey of sRGB in a space with a hue (`hsl(from #808080 h s l)`), and `hsl(200 120% 50%)`. The contrast of keyframes is read at every stop, and between two stops only where a run lasts 5 seconds or less: the mix the timing function draws between them is transient, and not read.
- **The check of contrast reads what the build knows of an element, and not where a page puts it.** A `zoom`, a `scale` or a `transform` an ancestor sets is not read. An element that sets no color and paints nothing is read where its color is set, and text is read over every region the app makes unless `on` names some: the nesting of elements is the page's. `<html>` is known by `Style.htmlClass` and by a recipe whose case is the page's look. Each pair is held at the worst rounding to 8 bits of each composite, which can cost up to about 0.17 of a ratio where alphas are stacked: `rgb(0 0 0 / .545)` on `rgb(0 104 214 / .08)` over white is refused at 4.41:1, and every engine draws it at 4.52:1. `vite dev` and Vitest compile a module at a time and run no check: a build refuses what dev drew.
- **Some statements are the author's own claims about the page, which a CSS-only build cannot see, and a false one passes.** The build takes each as written: `on: [...]`, which says what an element lies on, and of a positioned box with no fill, that it lies inside what it names, so what lies in it is held by that surface's statement; `Contrast.large`, that no ancestor scales the text down (a `scale` of 0.5 on a parent draws a 24px heading 15px tall); `Surface.own`, that nothing inside it sets its own color unless it names the surface in `on`; `Surface.decor`, that no text lies in it or on it; `Surface.unknown` as `on`, that the backdrop is unknown and opaque, and that the element lies over the page as a layer, as a popup does, so its shadow past 0.5rem is the page's stacking; `Contrast.nothing({ because })`, that an element draws no text a reader reads; `Contrast.inactive` under a condition or in a variant's case, that the prop or the state says the element is disabled; `Contrast.mark`, that the colors draw a mark and no text; `focus: { within }` with `Focus.delegated`, that the container named draws the element's focus; `Focus.waived({ because })`, that the element owes no indicator; `Forced.keep({ because })`, that a row keeps its own colors under forced colors for a reason; `Motion.noFlash({ because })`, that keyframes make no general or red flash; and `Reveal.onHover`'s `focus`, that the focus named is inside the element it reveals. A surface whose pair under forced colors is drawn on another than `Canvas` is out of the default `on`: a row inside one that does not name it is not read there. The build lists `Focus.waived`, `Forced.keep`, `Motion.noFlash` and `Contrast.nothing` with their reasons and the line each is on (the report in `.vite/strict-css-statements.json`); the others carry no reason and are not listed. The audit holds most of them to a page a test draws (see The audit, The build's statements).
- **A region is opaque, and lies on no other.** An own surface's fill that lets what is under it show is composited over each region and the ground. A region whose fill lets what is under it show is refused (`SC115`): a region declares nothing it lies on, so a translucent one would be read over every region at once, which no page draws. A field's wash or a tint is a control's own fill (`Surface.own`), which what lies in it names in `on`.
- **An app with no ground, or with two, is refused where a backdrop is read, and not by itself.** `Style.htmlClass` takes a drawing that holds `Surface.page`; a second ground in another module is read as one more surface.
- **A translucent surface over an unknown backdrop is refused, though its own text could be read.** A positioned box with a fill that lets what is under it show, on `Surface.unknown`, is `SC114`: what lies in it and names it is read over its fill, and the build composes no fill along a declared `on`. A sticky header takes an opaque fill.
- **A ring inside the box is drawn in its pair's text under forced colors, which the constructor is told.** Chromium does not keep `currentColor` as an outline's color there: an inside ring of it on a highlighted item computed to the item's own `Highlight`. `Focus.inside` writes `CanvasText` unless given `forced: "HighlightText"` (or another text of a pair), and the build reads that name against the element's own fill under forced colors. A view transition of `viewTransitionName: "auto"` made no group of a same-document transition in Chromium and Firefox, so the stylesheet's rule that stops every group is drawn of a named group and a `match-element` one in the tests.

- **The build's checks of focus, motion, flashes and zoom read what the build knows of an element.** An element is an exported look, a recipe's row, or a row with an exported override of its key laid over it; a value a part or a view writes inline (effect/ui/kit writes `transition-duration` on a drawer while a finger holds it) and a `Forced.keep` an ancestor states are not read. A ring is the `Focus` constructor's, read where the constructor says it lies, and refused in a cell of focus where its element draws nothing (`SC122`: an opacity of 0, or below 1 where it is not disabled; a zoom, a scale and a transform whose product is below 0.5, or one the build cannot read; a box of no size whose overflow is hidden, for a ring inside it; a move of 100px or more off the start of the page; a fixed box placed past the window). An ancestor's clip, opacity or move, a sibling drawn over it and a replaced element under it are the page's. An element that keeps the browser's ring is given what hides or moves it by `Focus.shown` alone, keyframes among them, and the build reads it in each cell of focus; the types hold its insets and margins to none that is negative, of the viewport, 256px or more, or a token, in any branch: a move a token or a calculation writes is drawn with `Focus.ring`, which the build reads in each cell. A refusal of `Style.on` names the key, not the look, variant or case that writes it. `Style.on` asks a drawing of an element that takes focus for its facet in the types alone, by a look's fields, a recipe's base, the cases its props may choose and its compounds; a check where an element is drawn would be bytes of the view's runtime. A flash is counted by the stops of its keyframes, not by what they change, so a tiny fast blinker that WCAG takes is refused, and so is a ring of spokes that turns: `Motion.noFlash({ because })` answers it. A transition under reduced motion is held to exactly 0s: 1ms is refused, though it moves nothing a reader sees. A text size reads a viewport's term as zoom does, and `Css.min("1rem", "50vw")` is refused though it doubles: write `"1rem"`. Zoom is read up to 500%, as `Css.fluid`'s bounds are: a `fontSize`, `zoom`, `scale` or `transform`, or animations, branched by a width, a height or a density of the window, or a size of a container, holds its branches within 2.5 times of each other (`SC118`), so `1rem` and `0.5rem` under a window narrower than 64rem doubles at 400% and does not grow at 200%. A row's own branches are read together; an ancestor's zoom, scale or transform by a condition multiplies the row's, and is the page's, which the build does not read yet. Text revealed on a scroll or a view timeline is refused, as it holds between two stops while the page is scrolled there: a reveal of text plays on the document's clock. An animation whose duration a part or a view writes is not counted, nor is a pattern moved by a transition; one a scroll drives is counted as its whole timeline played in one second, as a fling of the wheel plays it, and by itself, not added to the app's. Flashes are counted of an opacity by its own number, not over the fill it shows, unless the row is a decor of one opaque fill that names the surfaces it lies on (`on`): it is composited over each, as a color's luminance. A decor that names none may lie on another decor or an image: a white scrim faded to 0.85 over a black decor flashed. A border's color is read as the element's own where its keyframes leave a stop out, its longhands alike. The flashes of rows that repeat or are staggered are added up over the app, in one preference of motion at a time (a spinner where motion is welcome is not added to the fades that play under reduced motion), whatever their size; a run that starts and ends on the element's own values makes no jump between two cycles or after the last, nor does a full turn of a spinner (`to: { rotate: "360deg" }`); a run that fills backwards changes into its first frame as it is given, with every other row that appears then, counted once, so a list of six items that rise 50ms apart is taken; three dots of 6px that pulse in turn, and a dashboard's few small animations together, are refused as if they lay on one another, and `Motion.noFlash({ because })` answers each. An animated image (a GIF, an APNG, an animated SVG) is not read for motion or flashes.
- **What is owed is read of each field by itself.** A key branched by the pointer is refused unless it is one that hides nothing (`pointerSafe` of internal/table.ts), whatever its values, or one held to values that hide nothing (`pointerBounded`: a scale of one number from 0.5 to 2, a move of at most 8px or 0.5rem on each axis, an icon's `fill` or `stroke` that is not `none`, `transparent` or a hex of alpha 0), so a size that grows, or an `opacity` that dims under the pointer, is refused with the others. A token's paint is taken under the pointer as drawn, in the types and the run: an icon's `fill` through a token clear at rest is not read. A decor branched by the pointer is held to an opaque fill, an image that is not `none`, an opacity of 0.5 or more and a filter of no opacity or blur. A shadow, a border or a fill under the pointer that covers what lies beside its element is stacking, the page's: a box fixed or absolute, or one that names `on: Surface.unknown`, whose spread shadow covers a row until it is hovered is taken. A shadow in the flow is held to 0.5rem past its box: an inline box's of that reach can still cover the foot of the line above it. A state a part's fact holds (`scrollArea.hovering`) is read as any state, not as the pointer's. A text size reads a token by its default, and `Css.inherit` by what it falls back to; `Css.attrAs` in a text size, a `zoom` or a `scale` is refused, as the attribute may be a length of the viewport: a theme of a `Token.vars` group drawn in another look is held where it is made, to its token's default. `Css.fluid`'s two bounds are held to one unit and to 2.5 times by the types, digit by digit, and again when the style module runs. A call of a custom function is read by the types as its arguments and its result together, not through what the function makes of an argument; in a text size such a call stands as `Css.fluid`'s middle term.
- **An override of a key no recipe of the build has is read as an element of its own.** The build joins an override to the exported recipes of its key that the pass compiled; a library compiled with no authored style modules beside it gives none, and its overrides are read over what an element lies on by default. One key is refused at two places of a package (`SC125`), but two packages may each give one key: a library names its keys with its package's name so that none is shared by chance.
- **An override is read over every variant of its component.** Its type passes it with any props, so an override made for a ghost button is read over the solid one too: a muted label it sets is refused on the solid fill (3.07:1), though the view gives it with `variant: "ghost"` alone. Give it a color that reads over each, or a fill of its own with `Surface.own`, or draw it in a wrapper with a variant of its own; an override that names the variants it is for is not built.
- **One look made for two keys is told apart by the recipes' classes.** The build reads it for each key with that key's statements, and the audit tells an element of one from one of the other by its recipe's classes. Two recipes of two keys that draw the same classes, each given that look with other statements, are read apart by the build and not by the audit. Where one module exports that look for both keys, a refusal names both exports. A key typed `never` is not refused: an expression of that type does not return.
- **Some checks read the style module, not the page's tree.** The flashes of every animation that repeats, or that plays once and changes after it starts (by a delay, a stop between its ends or steps), are added up over the app with the busiest of the others, as one element may lie in another or beside it (`SC117`); two animations that each play once from their start, as two popups appear, are not added, and a look drawn on an element and on its descendant is counted once. A `tabindex` or `contenteditable` given to a sealed element whose drawing delegates its ring is refused by the types alone, and so is a clip or a mask on a focusable element that keeps the browser's ring: the view runtime holds no check.
- **A token's value in a query is text or a name.** `Cond.token` takes a value of the token's kind written as text, as a theme writes it and held as a look holds it (`"#0068d6"`, `"2rem"`, `700`; `"#00000"` and `"1e3px"` are type errors), or the `Css.ident` of an ident token (`Cond.token(panel, theme.mode, Css.ident("loud"))`), in letters, digits, `_` and `-`, written as it is: a name with a digit first, or a dash and a digit, is written escaped and is a type error (`Css.ident("1x")`). A value `Css` composes otherwise, and a string token, are not compared.
- **A value computed by the program is held by the types alone.** A number widened to `number` and a union in `Css.list` are type errors; when the style module runs each is one JavaScript value like a literal, so the run writes it. A number `Css.number` checked is taken by a key where its ends prove the key's range, and the run and the build read it as the number it is. The run cannot tell them apart without a type, and a lint rule has none: so the types ask a `Css.number` for the range its key takes (`Css.number(1, { min: 0, max: 2 })` is refused as an `opacity`, `Css.number(1, {})` as a `zIndex`), and the run reads the number, which is within it. A key named twice in one list of `Motion.transitions` is refused when the module runs, not by the types: an item's type holds no names.
- **A compound with two variants is held over each of their cases by itself, not over both at once.** The types hold a compound's look over the base and over each case of each variant it names; the run holds every combination. The types hold a recipe's base and the cases of its variants in every combination, a look's lists in any branch, and those `Look.merge` and `Look.replace` put together, at the element and under each pseudo-element.
- **A value typed `Css.Value<"fallback">`, `"page"`, `"transition"`, `"transitionClass"` or `"counterStyle"` is made by its module alone, and an anchor by `Css.anchorName`.**
- **A range is held for a number and a length written as text.** One inside `Css.seq` or a calculation is read when the style module runs and not in the types, and a calculation's result is never known: what is known of it is whether it may be a percentage, which a key whose lengths are none refuses in both. The values of `Css.list`, the values `Css.when` and `Css.randomItem` choose among, the fallback of `Css.attrAs` and `Css.inherit` and the result of a custom function are each held as one value of the key is, in both.
- **A test of `Css.when` is held to the tests around it by its literals.** A test that never holds or always holds under a branch is refused where it repeats a literal of the branch, or one that excludes it (`[[Cond.dark, Css.when([[Cond.not(Cond.dark), a]], b)]]`). A test implied by another through a range (`Cond.minWidth("20rem")` under `Cond.minWidth("10rem")`) or through `Cond.and` in another order is not found, and neither is a `Css.when` passed through another constructor (`Css.times`, `Css.max`, a custom function's argument): the types would carry the tests through every constructor's result, a cost to every value, and the run alone would refuse what the types take.
- **A token whose default is a percentage stays a length.** It is a length that may be a percentage, which `inlineSize` takes and `borderWidth` refuses, and a theme may give it `"5px"`: it is no `Css.Value<"percentage">`.
- **`random()` and `random-item()` are written with their default sharing.** `Css.random` writes no option of sharing, and `Css.randomItem` writes `auto`: the other options (a name, `element-shared`, `fixed`) are not written yet, so two values cannot share one pick.
- **`:nth-child()` counts among the children a mark names, and no other selector**: `Cond.nth(2, 1, row)`. A key with an argument takes one of a constructor's names, and a contract leaves none to a caller.
- **A pseudo-element's own state is read under three of them.** Under `"::scroll-marker"` the three places of a marker, and under a scroll button `Cond.disabled` and `Cond.enabled`, are written after the pseudo-element, and under `"::cue"` `Cond.past`, `Cond.future` and `Cond.current` in its argument; those three are refused anywhere else, where no element is in one. Under every other pseudo-element a condition reads the element it is drawn from: `::part(label):hover` and `::view-transition-old(hero):only-child` are not written.
- **A key of the document's pseudo-elements is drawn on `<html>`.** `"::view-transition"` and the keys of `ViewTransition.pseudoElement` are the root's; a look that has one and is drawn on another element draws nothing there, and the types do not refuse it.
- **`:visited` takes the text's color alone, and its value is not held to be opaque.** A browser takes the alpha of a color there from the value at rest; a look writes no other key under it.
- **A style module is imported by name.** `import * as s from "./tabs.css.ts"` is `BuildOnlyImport`, whatever the module exports.
- **With the plugin in Vitest or in `vite dev`, `Sheet.css(look)` gives the rules of the whole module** that made the look: a compiled module holds its rules as text.
- **A recipe's themes are not followed for a circle across its base and variants.** `Token.theme`, `Look.merge` and `Look.replace` refuse tokens set in a circle in one look (`SC003`); a base that sets `--a` from `--b` and a variant that sets `--b` from `--a` are two looks, and are built.
- **A condition the lint rule cannot follow to a constructor is taken from a parameter or another module.** `strict-css-condition-key` refuses a computed key that is text, a call of a function that is not the package's (`[same("~within(x)")]`), a read of a record or a list the module writes, and any other expression, and follows a name of the module to what it is bound to. A key given as a function's parameter, or imported from another module, is typed by what it is given there and is taken: such a text typed by hand is met by the constructor's checks when the style module runs.
- **Short names can meet a class of a stylesheet the build does not emit.** `NameTaken` sees the CSS files and the page of the same build only. Set `names.prefix` or `names.avoid`.
- **A page and a stylesheet of two builds, or a missing stylesheet.** The page links its stylesheet by the hash of its bytes, so the two are of one build unless a deploy puts them together by hand. Nothing in the page checks that the file arrived: a missing stylesheet is an unstyled page and a failed request.
- **`strict-css build` compiles a directory once.** It refuses a directory that has a manifest: build the library again first.
- **`strict-css check` runs style modules, as Node does.** It does not read the imports of ordinary modules, so `BuildOnlyImport` and `AuthoringInBundle` are the plugin's alone. A module that needs the bundler (an alias, `import.meta.env`, an import with no extension, an `enum`) is refused with `SC101`: such an app is checked by `vite build`. It enters no `node_modules` and no linked directory.
- **A compiled library in an app with no plugin gives the app its recipes, looks and overrides alone.** Its tokens, helpers and contracts are `undefined` in the compiled modules, so an app's own style module that reads one throws when it runs. Such an app draws the library and makes no override for it.
- **A library's style modules run in the app's build.** They are code the app already runs in a page. In dev, a dependency that is no library and makes tokens is loaded once by Node: an edit inside `node_modules` needs a restart.
- **A stylesheet's source map** points each rule to the export that first holds its class, not to the call that made it.
- **Reflection is out of scope** (see What is refused). TypeScript takes a read-only value where a writable one is asked for, and holds no read-only field to a write whose key is generic, so each form there type-checks on a sealed element, a look or a recipe. Without casts, a builder whose hooks were taken off is the element `h` made, with no class of a recipe, and a node built by hand is drawn as it is. `kit/strict-css-in-place` reports, as a courtesy, the forms that name effect/ui's own: the builder fields `elementAttrs` and `elementProps`, `View.build`, `View.toNode` and `View.withFields`, and `View` under another name, handed on with `export … from` or loaded with `import()`. It reports no general JavaScript, and not the builder fields `hooks` and `owned`, which are words an app uses for its own data. A drawn element's `hooks` is a read-only list in its type, so `drawn.hooks[0] = hook` and `drawn.hooks.length = 0` are type errors, and it has no `push`; a write the types take goes through a type that reads the list as writable, which a rule that reads names does not see.
- **A name and a value written as text are at most 256 characters.** The types read a mark's, a state's, a highlight's, a part's and a transition type's name, a language tag and a value that starts as a number does a character at a time, and the checker stops such a reading at a depth it sets, with no sentence. A longer one is refused first in the types and when the module runs, with a sentence: engines read such a name, and the package does not.
- **A path's data is at most 32,768 characters, and each number below 1e308.** The types read a path 128 characters a step, and stop at that many. Firefox reads a path's numbers as doubles and keeps any finite one; the types and the run take a number below 1e308, with at most 308 digits before its point and an exponent of at most 308, which Firefox reads in any spelling. Between 1e308 and 1.7976931348623157e308 what Firefox keeps depends on how its arithmetic rounds the spelling, and the package refuses such a number. Chromium and WebKit read a number in floats of 32 bits, a digit at a time, and drop a path whose number, or whose integer before the point, is past the largest float, or whose exponent is past 38: `3.4028235e38` is kept and `340282340000000000000000000000000000000` is not. The run follows that arithmetic (`floats` in `src/internal/path.ts`, held to the three engines by test/browser/engines.test.ts) where the build's `engines` is 2 or 3, and the types do not: a path Chromium and WebKit drop is a type error nowhere, and refused by such a build.
- **A pseudo-element's own state is held under three of them (a scroll marker, a scroll button and a cue), and not under a scrollbar's or a slider's parts.** Chromium and WebKit read `::-webkit-scrollbar-thumb:hover`, `:active` and the scrollbar's own pseudo-classes, and `::-webkit-slider-thumb:hover`; a hover under `"::scrollbar-thumb"` is the element's (`.x:where(:hover)::-webkit-scrollbar-thumb`), and the thumb's own hover has no form yet.
- **A key under a pseudo-element is held by the key, not by its keywords.** WebKit draws `display: none` and `display: contents` on `"::first-line"` and `"::first-letter"`, which take away the pseudo-element's own style, and draws no other keyword of `display` there; the key takes every keyword it takes on an element. A keyword held under one pseudo-element alone has no place in the table, whose keywords are a key's everywhere.
- **What the seal holds is the node its hook builds.** A class, a style or a state written to the builder by any method, a helper generic in its builder, or a hook of a part is refused when the element is built, not at the call that writes it.
- **A stylesheet from elsewhere is not held.** A `<style>` element, markup set as `innerHTML` and a linked file can each hold a rule that matches a sealed element, and a rule outside the layers of this package wins over every rule inside them. CSS gives a class no way to refuse another rule. A stylesheet the build does not see can also name the layers `sc` and `so` before this package's does, and order them.
- **A record written by hand can give `Style.on` a written-to element.** `Style.on({ div: h.div.class("x") }, "div", look)` type-checks: to the types the record is an `h`, and effect/ui types a written-to element as a bare one. A class, a style or a state written to it is `Resealed` where it is built, as one written after. Given `part`, each is `NotBare`: the part is lent the element, and what the element came with is not the part's. A `forward` hook of its own is `NotBare`. The record is how an element `h` has no tag for is drawn, and an element in it is as `h` would make it: attributes are written to what `Style.on` returns. The record's key names the element, not its tag: `Style.on({ article: h.div }, "article", recipe)` draws the recipe on a `<div>`, with its class and nothing else, as `{ item: h.el("my-item") }` draws it on a custom element. `Button(h).pipe(Style.on(recipe))` and `Style.on(h.div.class("x"), …)` are type errors.
- **The function given as `part` is the part.** `Style.on` cannot tell a part of effect/ui/kit from a function an app wrote: both are functions of the element, and an app's own headless part is as much a part. So what `part` writes of the states its contract lists, where it is applied or in a hook it sets, is drawn, and so is an inline declaration its contract lists, with any value. A function generic in its builder (`<B extends { attr(name: string, value: string): B }>(b: B) => b.attr("data-selected", "")`) given as `part` forges a state that way. What `part` cannot do in any build: write a class or a style to the builder (`NotBare`), or set a hook that appends a class, declares a property the contract does not list, builds another element in the element's place or returns a copy of it with another class (`Resealed`).
- **Two piped combinators in one `flow` are not composed.** `flow(Look.replace(a), Part.override(contract))` is a type error: the second is held to the look the first gives, and that look is not known before the function is called. One piped combinator in a `flow` is held to its look where the function is called, and so is one after a function whose result is known. A chain is written `pipe(look, Look.replace(a), Part.override(contract))`.
- **An element lent to a part is that part's from the start.** It is drawn inside the part that takes it, so what that function writes to it before the kit's part takes it is the part's own, as above: a property the lent element's contract lists, and a state of its contract that the kit's part does not write. A part of effect/ui/kit writes every state it has, on or off, so one of those written before is replaced. A class, and a property the contract does not list, are `Resealed`.
- **A function generic in its builder writes to a sealed element in the types.** TypeScript compares a method declared in a constraint both ways, so `<B extends { attr(name: string, value: string): B }>(b: B) => b.attr("style", …)` takes a sealed element. What it writes is `Resealed` or `NotBare`, but inside `part`, as above.
- **A part whose result's requirements hold a type parameter is refused.** `part: (element) => slider.thumb({ element, input })` with `input` of a type parameter `I` returns an element that requires `Requirements<I>`, which the types cannot hold to the element lent before `I` is known. Give the second element a concrete type.
- **A part's facts are written by hand.** effect/ui/kit's types name no attribute and no inline property a part writes. A property a part writes that its facts leave out is `Resealed` where the element is built, in each state that writes it: a state no test reaches fails in the page. A state's name that the part never writes is refused by nothing, and the look that reads it is never drawn.
- **What a part writes to the element in the page is not read.** A part of effect/ui/kit also writes to its element after it is mounted, as a scroll area writes its thumb's `transform` and a positioner its insets. The seal reads the element effect/ui builds in a render, and does not watch the DOM.
- **`wrap` places the element among another's children where it is called.** What it returns is asked whether the drawn element was built inside it. An element that holds the drawn one in a place built later, such as a view of its own, is `Unplaced`. `wrap: (drawn) => h.section.children(flag ? drawn : undefined)` type-checks, since a child that may be there has the requirements of one that is, and is `Unplaced` where the flag is off.
- **An attribute that draws passes the seal.** The seal holds `class`, `style`, `dataset` and the states of the part. `width` on an `<img>`, `fill`, `opacity` and `transform` on an SVG shape, `hidden` and `popover` are attributes of the element that a browser draws with, and a caller writes them to a drawn element whatever its contract refuses: an icon is drawn with `fill` and `stroke`. A rule of the recipe that sets the same property is drawn over a presentational attribute.
- **A look that reads the element's own state follows it, whoever writes it.** `Cond.aria("selected", "true")`, `Cond.hidden`, `Cond.disabled`, `Cond.checked`, `Cond.empty` and `Cond.rtl` read what an element means: `aria-selected`, `disabled` and `hidden` are attributes effect/ui types for every element, a view sets them on an element it draws (`aria-current` on a link, `disabled` on a button), and a part of effect/ui/kit sets them for its own. A look that reads one is free of any part (`Look.Free`), so no contract names an owner to hold the attribute to, and a seal over attributes could not own `:checked`, `:empty` or `:hover` at all. A state a caller must not set is a state of the part: `Part.facts({ states })`, which a look reads as `facts.states.selected` and the seal holds.
- **A record typed as less than it holds makes a look typed as less than it draws.** `const less: { readonly color: "#000" } = full` and `Look.make(less)` is a look of `color` to the types and of every field of `full` when the style module runs. No signature tells the two apart: a type parameter is inferred from the type of its argument, and a record written in place and one typed in a variable have one type. What is made of such a look is still held to what it holds: `Part.override`, `Look.merge` and `Recipe.make` read its fields again when the style module runs, and refuse a key the contract refuses or two looks share. Write a look's fields where the look is made.
- **The keys a look sets are one table.** A property that is not in it has no key: one no engine reads. Two states that can both hold (`hover` and `active`, `hover` and `disabled`) are a pair the property decides by nesting one, and two variants that set one key are a compound: neither is decided for the author.
- **A `StyleError` leaves its view out of the page unless the app asks otherwise.** effect/ui catches what a view throws. `Render.strict` fails a server render, and `Render.layer` throws the error uncaught in a page, at the cost of a log entry for every message. Without either, the error is in effect/ui's log and in a server render's `failures`.
- **A theme of a `Token.vars` group reaches every element inside the one it is set on**, whatever their contracts. The types and `SC007 Exposed` hold the keys a contract refuses a caller to the groups it lists. The types read what a value's type holds: the groups a value reads, the tokens it reads by name (`Css.ThemeRead`, as `~token:palette.ink`), and what the declarations of the keyframes it names read (`Css.Frames`). So a refused key that reads a token the same look themes to a value of another group is a type error, and so are keyframes that read an unlisted group. Two routes are the build's alone: a token a refused key of one look reads and another look of the recipe themes (a theme in the base and a key of a case), and a value that came through a helper typed `Css.Value<"color">`, which names no group. A helper that is generic in its argument (`<C extends Css.Value<"color">>(color: C)`) keeps the groups. A key the contract leaves a caller reads any group, since a caller sets that key anyway. What CSS itself inherits reaches an element too: a refused key written in `em`, or with `currentColor`, follows the font size and the color around it.
- **A local token's default is one value.** Its property does not inherit, so a declaration under a media query at the root would stay at the root. A default by condition is given to a `Token.vars` token the local one reads, in a group the contract lists.
- **A spread and a condition typed as text are a lint rule's to report**, in the `/strict-css` preset of `@kutur-kit/oxc`. `Look.make({ ...base, color })` has the type of the record it makes, and the style module that runs is given that record. The rules read what is written in a constructor's arguments: a record built in a variable and given by name is not read.
- **The piped forms cost more to check.** `pipe(a, Look.replace(b))` and `pipe(look, Part.override(contract))` cost about four times what the data-first forms do: `pipe` has a signature for each number of arguments.
- **A value typed `any` is not refused** by the types. The style module refuses it when it runs.
- **Some refusals are the build's, not the types'.** Each is still refused at compile time, by the build or `strict-css check`. A token's alpha beside `Cond.visited`: a token's value is its default and every theme of it, made in other modules than the look, so the types of the look cannot see a theme that makes it translucent, and refusing every token there would refuse an ordinary link; the build reads each theme. A region held at a partial opacity by its keyframes: the type of keyframes holds the keys they change and not each stop's value, nor which stop the run's fill, direction and count hold; the build reads the held stop. A compound's look that colors text over a decor: the types read a recipe's base under each case and two variants' cases together, as `Look.merge` reads two looks, and not a compound's look over them.
- **A computed number is refused where a range is held, unless `Css.number` checked it.** `Css.mix(a, 120, b)`, `Css.cubicBezier(2, 0, 1, 1)`, `zIndex: 1.5`, `opacity: 2`, `fontWeight: 1e21` and `gridColumnStart: 0` are type errors, and so is a share of the type `number`: no check of the types reads it. `Css.number(share, { min: 0, max: 100 })` checks it when the style module runs and gives a number whose type holds its ends, which a constructor takes where they are within its range. A key of a look takes no computed number: a value the page computes is a dynamic property. A length is held to its sign in the types (`inlineSize: "-1rem"`) and to its range when the style module runs. A hex color is held to its digits in a look, in keyframes, in a token and among the values of `Css.list`, `Css.when` and `Css.randomItem`; given to a constructor of `Css`, of `CustomFunction` or of a rule as text (`Css.mix("#12", …)`, a stop of a gradient, a fallback of `Css.attrAs`), it is refused in the types and when the style module runs, and so is a length spelt with an exponent, a zero below 0 or a zero after the point (`Css.plus("1e3px", "1px")`, `"-0px"`, `"1.50px"`). A text the types know as `string` alone is read when the style module runs. The types read that text of a literal and not of a type parameter, so a helper that hands a value of its own type parameter to a constructor takes a composed value, `<R extends string>(ink: Css.Value<"color", R>) => Css.shadow({ color: ink })`, and keeps what it reads; one typed `<C extends Css.In["color"]>(ink: C)` is refused. A dynamic prop is any finite number: a negative size is written as given.
- **A cycle of tokens is found in one `Token.theme`.** `Token.theme(tone, { base: tone.on, on: tone.base })` is a type error for a token that reads itself or one other, and `SelfReference` for a cycle of any length. Two themes that are merged, or set on an element and one inside it, are not followed.
- **`Part.Any` and `Look.Any` are for holding, not for making.** A contract widened to `Part.Any` is refused by `Recipe.make`, `Part.override` and `Part.narrow`, and a look widened to `Look.Any` wherever its fields are read: nothing can be said of either.
- **A dynamic property is its element's own.** A look of a child that reads the number of its parent's recipe is a type error: the child's recipe lists the property too, and its view gives the number.
- **An override made for another contract is refused with both keys and grants** (`Override<"app/Badge", "zIndex", never, never>` is not assignable to `Fitting<"app/Chip", Grant<…>, never>`) and no sentence: `style` is an option of a component, typed by the contract alone. The first line names the two keys: the one the override was made for, and the one the component takes.
- **`Cond.dark` follows the user's setting**, not an element's `colorScheme`. In a region of `scheme: "dark"` on a light page, `Css.lightDark` draws its dark color and `Cond.dark` does not hold. So a color under `Cond.dark` or `Cond.not(Cond.dark)` is refused, in a look, a token's default, a theme and `Css.when`, and so are a sequence of colors (`scrollbarColor`) and keyframes that set a color there, and its sentence names `Css.lightDark`; a value of another kind under it (an opacity, a shadow's length) still follows the system alone. In an app of one scheme (the option `schemes`) a branch on it of any key is refused (`SC121`): the page is drawn in that scheme whatever the setting says. In an app of both, a choice of the app's own on `<html>` draws a scheme the setting does not say either; the build cannot tell which branch is meant, so a value of another kind there is the author's to keep in step.
- **A build stops at the first refused style module**, at the place of the call that threw: Vite ends a build at the first error a plugin throws. `strict-css check` and `strict-css extract` report one refusal for each style module. A module stops at its first throw, as any JavaScript does, so its next refusal is reported when the first is fixed. The types report each refusal of a literal at its own line; the run refuses what they could not read.
- **A look that reads a state or a custom property of a part is drawn by a recipe only**, on a part with that fact. Given to `Style.on` by itself it is a type error and `Uncompiled`.
- **The build does not read the page yet**: what lies on what, where boxes are on screen, and what a view or a script does at run time. The audit checks the statements and the nesting in a page as a test draws it, and only there: a state the test does not draw is not checked. Of the statements, `Focus.delegated` with `focus: { within }`, `Reveal.onHover`'s `focus`, `Contrast.text` and `Motion.noFlash` (whose keyframes Flashes counts like any others) are not held to the page. Text painted on a `Surface.decor` from outside it is not found, nor a `Surface.unknown` box's backdrop, nor the contrast of text a `Forced.keep` element holds over an image under forced colors: the statement rule reads computed colors, and an image gives none.
- **The audit finds an element by its classes.** An element drawn by hand with the build's classes is checked as the drawing it matches; one with a class the build did not make is not checked. Two looks of the same classes that state different things are held to what both state. In dev the statements are those of every style module compiled so far, so what the build reads text over includes the surfaces of modules other tests compiled.
- **Flashes reads fills.** A box is read by its background color over what is behind it, through its opacity: an animated image, a gradient, a change of text color alone and a transition a script restarts between runs are not counted, and a red flash is counted as any other change of luminance.
- **The audit reads the top document**: a frame's content is not checked, and the Playwright host puts its program in no frame.
- **What moved is logged from CSS transitions and animations.** `element.animate()`, smooth scrolling and animated images go unlogged. Motion is checked only under `prefers-reduced-motion: reduce`, and State only under forced colors, so each needs a variation that emulates it.
- **Pixels are read in the viewport, at CSS scale, with the element scrolled to its centre.** A box taller or wider than the viewport is read where the viewport shows it, and its focus change against the area of that part. A box covered at the centre of the viewport and not at its edge, as under a box fixed across the middle, is `Unseen` though focus scrolls it to the edge. An edge is read where nine in ten of the places along it reach its contrast, so a part of an edge under a tenth of its length may read low; at CSS scale a pixel the engine smooths at a border off the pixel grid reads between its colors, and an image taken at a device scale is read by the pixel in each CSS px that stands furthest apart. A mark is read by the contrast a quarter of its pixels reach. A button without text that holds nothing is a swatch, its fill its mark, held to 3:1 against what is behind it: a white swatch on a white page is recorded in `checkedByEye` once a person checked it. A change of focus is compared with the page with nothing focused, so a layout that focus changes elsewhere (`:focus-within` on a stack) counts what moves; an outline is read in the focused layout instead. A ring a pseudo-element draws, or a shadow's ring, over an image is read as a change of focus. An outline of style `auto` in another color than the engine's own ring is held to that color, as Chromium draws it; Firefox draws its accent in its place, and WebKit run by Playwright draws none. A text-shadow of another color than the ink is read as what lies behind the glyphs; one of the ink's own color, drawn to thicken it, is hidden with the text. A box out of the flow that lies under less than half of an element, as a slider's track under its thumb, is not read as what lies behind it. The backdrop of a box that states `on` is not read in pixels yet, and neither are boxes that change through a filter or an image many times a second, which are `Unmeasured`.
- **Inline reads class rules**: of a selector list, only the selectors whose subject names a class are read, so a style attribute that shadows a rule of an element or attribute selector is not reported.
- **State compares peers.** A lone switch has no peer in another state, so the audit cannot tell whether its fill signals a change. Under forced colors it can still check for invisible text on controls that use `forced-color-adjust: none`.
- **Content a clipping box hides wholly is hidden on purpose** to Clipped and Reflow, as a collapsed panel, a closed drawer or a carousel's other slides are: a control moved wholly past the edge of a box with `overflow-x: hidden` is not reported.
- **Edge holds controls to 3:1, and a listbox is none**: a `listbox`'s options' text identifies it, as a native select's list does, so its edge is not held.
- **`Focus.Unreachable` judges plain boxes only.** It reports a box that scrolls and hides text or an image past its edge, where nothing on it or in it could take the keyboard. It reads the markup and the styles and presses no key, since Safari does not make such a box a tab stop. A box that passes is not proven reachable. These are not judged:
  - the page and the body, an `svg` that scrolls, and any box of a page in quirks mode or in `designMode`;
  - a box that is hidden or at an opacity of 0, itself or by what is around it, or that stands in a shadow tree, in a disabled `fieldset` or in what the `disabled` option names;
  - a box whose `display` is not `block`, `flow-root`, `list-item`, `inline-block`, `flex`, `inline-flex`, `grid` or `inline-grid` (so a table that scrolls as a table, and a `-webkit-box`), one under 16px wide or high within its borders and scroll bars, one with a `text-overflow` other than `clip`, one with a reversed `flex-direction` or `flex-wrap`, and one with `align-content` or `justify-content` at anything but `normal`, `start`, `flex-start`, `flow-start`, `stretch` or a `space-` value;
  - a box that is, or holds, anything but elements of plain text, a list or a table, an `hr`, images and shapes of an SVG: a control or a part of one, disabled or not, an `output`, a `progress`, a `meter`, a `form`, a `fieldset`, a `legend`, an `a` with or without an `href`, a `map`, a label, a disclosure, a dialog, a canvas, media, a frame, an `embed` or an `object`, a custom element, a shadow root, `ruby`, `menu`, `slot`, `style`, `script`, `link`, `meta`, `template`, `noscript`, MathML, anything of an SVG but `g`, `title` and its shapes (so `text`, `use` or `defs`), an obsolete element such as `center` or `font`, or an unknown one;
  - a box that has, or holds an element that has, `tabindex`, `role`, `contenteditable`, `popover`, `inert`, `draggable`, `accesskey`, `usemap`, `is` or an ARIA attribute, in any value. So a `role` without a `tabindex` silences it. `aria-label` does not matter, nor does `aria-hidden` on an element in the box, though nothing in that element counts;
  - a box in any of those. Around it a `form`, a `fieldset`, `aria-labelledby` and `aria-describedby` do not matter either, and `aria-hidden` does;
  - every box while a modal is open, also in an open shadow root: a native one, an element with `aria-modal="true"` that is shown, or one that fills the screen. Run the audit with it closed too. An ARIA modal that only its opacity or its place hides counts as open;
  - a box that is named, or that holds or lies in an element that is named, by an element of the page in an ARIA relationship, `for`, `commandfor`, `interestfor` or `popovertarget`, as an attribute or as the property of it that a script sets;
  - a box that a link of the page leads to or into, and every box of a page with a link within the page whose fragment holds `:~:`, written or percent-encoded, as a link to a text does (`#:~:text=`), or cannot be percent-decoded, as `#50%`;
  - a box that is, or lies in, an element placed `absolute` or `fixed`, or one with a transform, a zoom, a perspective, a filter, an offset path, a clip path, a border shape, a mask, `contain`, `content-visibility`, a line clamp, columns, a writing mode other than `horizontal-tb`, `interactivity: inert` or `-webkit-user-modify`; and one with `content-visibility`, `-webkit-user-modify` or `visibility: collapse` in it;
  - a box that does not lie, within its own borders and scroll bars, wholly in those of each box around it whose `overflow` is not `visible`. That holds on both axes, also where only one of them clips: a box that reaches below one with `overflow-x: clip` is shown there, and is not judged. The overflow of the page itself does not count;
  - a box that lies in part beside the window, even if the page scrolls sideways, or above the page, or above or below the window where the page's `overflow-y` is `hidden` or `clip`;
  - a box whose text takes more than 5,000 readings to place.

  What counts is what is out of view when the audit runs, above the present scroll offset too, and each edge is compared to within 1px. Text counts where a whole line lies above or below the view of the box, or where a word passes its side by more than its font size plus a positive `letter-spacing`. A word is a stretch of letters, marks and numbers in the sense of Unicode, so not white space, punctuation or symbols, nor most emoji. A character that Unicode lists as default-ignorable does not count either, also where Unicode calls it a letter or a mark, as the Hangul filler (U+3164). An emoji made with one of them may count: a keycap does in each engine, the information sign with an emoji selector (U+2139 U+FE0F) in some. The word must be at least 1px wide and over 4px high, and a scroll must bring its middle into view on both axes. So in a box with `overflow-x: hidden`, a word, or a sentence written without spaces, does not count where it starts at the edge of the box's view and is over twice as wide as that view. Text does not count where an element between it and the box is hidden, positioned, clips, scrolls, has `aria-hidden` in any value or has one of the styles above. Nor does it count where the alpha of its fill color times the opacity of its element and of everything around that is under 0.1, so text in a transparent color that `background-clip: text`, a stroke or a shadow draws is missed.

  An image counts where at least half of its width or half of its height is out of view, of what a scroll can show of it. Each axis is read alone and not the area: an image of which 60px of 100px show both ways does not count. As with text, neither it nor an element between it and the box is hidden, positioned, `aria-hidden` or of one of the styles above, no element between the two clips or scrolls (the image's own `overflow` is not read), a scroll can bring its middle into view and its opacity, times that of everything around it, is at least 0.1. The image must also have an `alt` that is not blank, have arrived whole and be over 4px on each side. One with a padding, a border, an `object-position` or an `object-fit` other than `fill` and `cover` does not count, as its picture may be in view while the rest of it is not. Text of a pseudo-element and a drawing do not count. An icon written as a word of its font (a ligature) counts as that word unless it is `aria-hidden`.

  Text and images in what `exclude` names do not count, though a control there still stops the rule for the box around it.

  What a script or a style does later cannot be read, nor what a pixel shows. The finding is wrong for a box that
  - a script scrolls by itself, on a key or from a control beside it, or that a control opens, by a script or a style (`:checked`, `:target`, `:focus-within`), where none of the attributes above names it: the "Next" button of a carousel, a "Show all";
  - has a closed shadow root on a plain element;
  - hides only text that no reader could see, because something covers it, a `corner-shape` cuts it away, it has the color of what is behind it, or `::first-line` or `::first-letter` hides it, or an image whose hidden part is blank.

  Leave such a box out with `exclude`, or name it in the control: `aria-controls` silences the rule. `Focus.waived` and `checkedByEye` do not. Fonts and line breaks differ by engine, so a text near the edge may count in one and not in another. WebKit leaves the scroll bar at the left of a right-to-left element out of `clientLeft`, so the audit cannot tell on which side a bar that takes room is. It then takes the wider view of the box, with the bar's room, and leaves that room out on both sides of a box around it. This avoids a false report, except of a word that lies under the bar at every offset, which counts as one that a scroll shows. It can miss a word within the width of the bar from the edge, or a box that lies in part within that width of the edge of one around it. An engine reads only the properties and values it has: Firefox reports a box that `-webkit-user-modify` makes editable or that has a mask border or a border shape, and Chromium alone leaves out one with `interactivity: inert`. A transform on an element of `display: contents`, or `translate`, `rotate` or `scale` on an inline one, stops the rule in some engines only.

- **Focus reads the siblings after an element only where the element shows no box of its own**, as a visually hidden input beside the box that draws its ring.
