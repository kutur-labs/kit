// What CSS has beside its properties, and how each is written here: an entry names the
// constructor that writes it, or says why nothing does. test/inventory.test.ts fails on a name of
// the W3C's data (@webref/css) with no entry, on an entry the data lacks, on a constructor that is
// none, and where the engines' answers (scripts/engines.json, `inventory` and `descriptors`)
// disagree with an entry. The README's table of exclusions is this file's.

/** How a name is written, or why it is not. */
export type Entry = { readonly by: string } | { readonly excluded: string };

/** By the kind of name, each name of the data with its entry. */
export interface Inventory {
  readonly [kind: string]: ReadonlyArray<readonly [name: string, entry: Entry]>;
}

export const inventory: Inventory = {
  atrule: [
    ["@-webkit-keyframes", { excluded: "a legacy alias of @keyframes, which is expressible" }],
    ["@annotation", { excluded: "not yet expressible: @font-feature-values" }],
    ["@apply", { excluded: "no engine reads it" }],
    ["@bottom-center", { by: "Page.make: boxes" }],
    ["@bottom-left", { by: "Page.make: boxes" }],
    ["@bottom-left-corner", { by: "Page.make: boxes" }],
    ["@bottom-right", { by: "Page.make: boxes" }],
    ["@bottom-right-corner", { by: "Page.make: boxes" }],
    ["@character-variant", { excluded: "not yet expressible: @font-feature-values" }],
    ["@charset", { excluded: "no engine reads it" }],
    ["@color-profile", { excluded: "no engine reads it" }],
    ["@container", { by: "Cond.minInlineSize" }],
    ["@contents", { excluded: "no engine reads it" }],
    ["@counter-style", { by: "CounterStyle.make" }],
    ["@custom-media", { excluded: "no engine reads it" }],
    ["@custom-selector", { excluded: "no engine reads it" }],
    ["@else", { excluded: "no engine reads it" }],
    ["@environment-map", { excluded: "no engine reads it" }],
    ["@font-face", { by: "FontFace.make" }],
    [
      "@font-feature-values",
      { excluded: "not yet expressible: named alternates of a font family" },
    ],
    ["@font-palette-values", { excluded: "not yet expressible: a palette of a color font" }],
    ["@function", { excluded: "not yet expressible: a custom function" }],
    ["@historical-forms", { excluded: "not yet expressible: @font-feature-values" }],
    [
      "@import",
      { excluded: "raw CSS text: a stylesheet is what the build writes, from typed values" },
    ],
    ["@keyframes", { by: "Look.keyframes" }],
    [
      "@layer",
      {
        excluded:
          "the package owns the layers: sc for looks and so for a caller's overrides, so an override wins whatever the order of the stylesheets; an author's layer would be ordered against them by stylesheet order, which the build does not fix",
      },
    ],
    ["@left-bottom", { by: "Page.make: boxes" }],
    ["@left-middle", { by: "Page.make: boxes" }],
    ["@left-top", { by: "Page.make: boxes" }],
    ["@location", { excluded: "no engine reads it" }],
    ["@media", { by: "Cond.minWidth, Cond.dark and each media feature below" }],
    ["@mixin", { excluded: "no engine reads it" }],
    [
      "@namespace",
      {
        excluded:
          "a namespace prefix: the package writes no element or attribute selector of another namespace",
      },
    ],
    ["@navigation", { excluded: "no engine reads it" }],
    ["@ornaments", { excluded: "not yet expressible: @font-feature-values" }],
    ["@page", { by: "Page.make" }],
    ["@position-try", { by: "PositionTry.make" }],
    ["@private", { excluded: "no engine reads it" }],
    ["@property", { by: "Token.vars" }],
    ["@right-bottom", { by: "Page.make: boxes" }],
    ["@right-middle", { by: "Page.make: boxes" }],
    ["@right-top", { by: "Page.make: boxes" }],
    ["@scope", { excluded: "not yet expressible: a scope held to marks" }],
    ["@starting-style", { by: "Cond.starting" }],
    ["@styleset", { excluded: "not yet expressible: @font-feature-values" }],
    ["@stylistic", { excluded: "not yet expressible: @font-feature-values" }],
    ["@supports", { by: "Cond.supports" }],
    ["@supports-condition", { excluded: "no engine reads it" }],
    ["@swash", { excluded: "not yet expressible: @font-feature-values" }],
    ["@top-center", { by: "Page.make: boxes" }],
    ["@top-left", { by: "Page.make: boxes" }],
    ["@top-left-corner", { by: "Page.make: boxes" }],
    ["@top-right", { by: "Page.make: boxes" }],
    ["@top-right-corner", { by: "Page.make: boxes" }],
    ["@view-transition", { by: "ViewTransition.make: navigation, types" }],
    ["@when", { excluded: "no engine reads it" }],
  ],
  selector: [
    ["&", { by: "Look.make: a branch of a property" }],
    ["+", { by: "Cond.beside" }],
    [
      "::-webkit-input-placeholder",
      { excluded: "a legacy alias of ::placeholder, which is expressible" },
    ],
    ["::after", { by: 'Look.make: "::after"' }],
    ["::backdrop", { by: 'Look.make: "::backdrop"' }],
    ["::before", { by: 'Look.make: "::before"' }],
    ["::checkmark", { by: 'Look.make: "::checkmark"' }],
    ["::clear-icon", { excluded: "no engine reads it" }],
    ["::color-swatch", { excluded: "no engine reads it" }],
    ["::column", { excluded: "not yet expressible: Chromium alone reads it" }],
    ["::cue", { by: 'Look.make: "::cue"' }],
    ["::cue()", { excluded: "not yet expressible: a cue's part by selector" }],
    ["::cue-region", { excluded: "no engine reads it" }],
    ["::cue-region()", { excluded: "no engine reads it" }],
    ["::details-content", { by: 'Look.make: "::details-content"' }],
    ["::field-component", { excluded: "no engine reads it" }],
    ["::field-content", { excluded: "not yet expressible: WebKit alone reads it" }],
    ["::field-separator", { excluded: "no engine reads it" }],
    ["::file-selector-button", { by: 'Look.make: "::file-selector-button"' }],
    ["::first-letter", { by: 'Look.make: "::first-letter"' }],
    ["::first-line", { by: 'Look.make: "::first-line"' }],
    ["::grammar-error", { by: 'Look.make: "::grammar-error"' }],
    ["::highlight()", { excluded: "not yet expressible: a highlight with a typed name" }],
    ["::interest-button", { excluded: "not yet expressible: Chromium alone reads it" }],
    ["::marker", { by: 'Look.make: "::marker"' }],
    ["::nth-fragment()", { excluded: "no engine reads it" }],
    [
      "::part()",
      {
        excluded:
          "a shadow tree: effect/ui renders no shadow root, and no contract declares a custom element's parts or slots",
      },
    ],
    ["::picker()", { excluded: "not yet expressible: the picker of a select" }],
    ["::picker-icon", { by: 'Look.make: "::picker-icon"' }],
    ["::placeholder", { by: 'Look.make: "::placeholder"' }],
    ["::reveal-icon", { excluded: "no engine reads it" }],
    ["::scroll-button()", { excluded: "not yet expressible: Chromium alone reads it" }],
    ["::scroll-marker", { excluded: "not yet expressible: Chromium alone reads it" }],
    ["::scroll-marker-group", { excluded: "not yet expressible: Chromium alone reads it" }],
    ["::search-text", { excluded: "not yet expressible: Chromium alone reads it" }],
    ["::selection", { by: 'Look.make: "::selection"' }],
    ["::slider-fill", { excluded: "no engine reads it" }],
    ["::slider-thumb", { excluded: "no engine reads it" }],
    ["::slider-track", { excluded: "no engine reads it" }],
    [
      "::slotted()",
      {
        excluded:
          "a shadow tree: effect/ui renders no shadow root, and no contract declares a custom element's parts or slots",
      },
    ],
    ["::spelling-error", { by: 'Look.make: "::spelling-error"' }],
    ["::step-control", { excluded: "no engine reads it" }],
    ["::step-down", { excluded: "no engine reads it" }],
    ["::step-up", { excluded: "no engine reads it" }],
    ["::target-text", { by: 'Look.make: "::target-text"' }],
    [
      "::view-transition",
      { excluded: "not yet expressible: the root of the transition's pseudo-elements" },
    ],
    ["::view-transition-group()", { by: "ViewTransition.make, ViewTransition.makeClass" }],
    [
      "::view-transition-group-children()",
      { excluded: "not yet expressible: Chromium alone reads it" },
    ],
    ["::view-transition-image-pair()", { by: "ViewTransition.make, ViewTransition.makeClass" }],
    ["::view-transition-new()", { by: "ViewTransition.make, ViewTransition.makeClass" }],
    ["::view-transition-old()", { by: "ViewTransition.make, ViewTransition.makeClass" }],
    [":active", { by: "Cond.active" }],
    [":active-view-transition", { excluded: "not yet expressible: a page in a view transition" }],
    [
      ":active-view-transition-type()",
      { excluded: "not yet expressible: a type of ViewTransition.make, as a condition" },
    ],
    [":after", { excluded: "a legacy alias of ::after, which is expressible" }],
    [":animated-image", { excluded: "no engine reads it" }],
    [":any-link", { by: "Cond.link" }],
    [":autofill", { by: "Cond.autofill" }],
    [":before", { excluded: "a legacy alias of ::before, which is expressible" }],
    [":blank", { by: "Page.make: blank" }],
    [":buffering", { excluded: "not yet expressible: a media element's state" }],
    [":checked", { by: "Cond.checked" }],
    [":current", { excluded: "not yet expressible: the element read aloud now" }],
    [":current()", { excluded: "no engine reads it" }],
    [":default", { by: "Cond.defaultOption" }],
    [":defined", { by: "Cond.defined" }],
    [":dir()", { by: "Cond.rtl, Cond.ltr" }],
    [":disabled", { by: "Cond.disabled" }],
    [":empty", { by: "Cond.empty" }],
    [":enabled", { by: "Cond.enabled" }],
    [":first", { by: "Page.make: first" }],
    [":first-child", { by: "Cond.first" }],
    [":first-letter", { excluded: "a legacy alias of ::first-letter, which is expressible" }],
    [":first-line", { excluded: "a legacy alias of ::first-line, which is expressible" }],
    [":first-of-page", { excluded: "no engine reads it" }],
    [":first-of-type", { by: "Cond.firstOfType" }],
    [":focus", { by: "Cond.focus" }],
    [":focus-visible", { by: "Cond.focusVisible" }],
    [":focus-within", { by: "Cond.focusWithin" }],
    [":fullscreen", { by: "Cond.fullscreen" }],
    [":future", { excluded: "not yet expressible: an element read aloud after" }],
    [":has()", { by: "Cond.has" }],
    [
      ":has-slotted",
      {
        excluded:
          "a shadow tree: effect/ui renders no shadow root, and no contract declares a custom element's parts or slots",
      },
    ],
    [":heading", { excluded: "not yet expressible: WebKit alone reads it" }],
    [":heading()", { excluded: "not yet expressible: WebKit alone reads it" }],
    [":high-value", { excluded: "no engine reads it" }],
    [
      ":host",
      {
        excluded:
          "a shadow tree: effect/ui renders no shadow root, and no contract declares a custom element's parts or slots",
      },
    ],
    [
      ":host()",
      {
        excluded:
          "a shadow tree: effect/ui renders no shadow root, and no contract declares a custom element's parts or slots",
      },
    ],
    [
      ":host-context()",
      {
        excluded:
          "a shadow tree: effect/ui renders no shadow root, and no contract declares a custom element's parts or slots",
      },
    ],
    [":hover", { by: "Cond.hover" }],
    [":in-range", { by: "Cond.inRange" }],
    [":indeterminate", { by: "Cond.indeterminate" }],
    [":interest-source", { excluded: "not yet expressible: Chromium alone reads it" }],
    [":interest-target", { excluded: "not yet expressible: Chromium alone reads it" }],
    [":invalid", { by: "Cond.invalid" }],
    [
      ":is()",
      {
        excluded:
          "selector text: a condition is typed one at a time, and Cond.and, Cond.not and the marks combine them",
      },
    ],
    [":lang()", { by: "Cond.lang" }],
    [":last-child", { by: "Cond.last" }],
    [":last-of-page", { excluded: "no engine reads it" }],
    [":last-of-type", { by: "Cond.lastOfType" }],
    [":left", { by: "Page.make: left" }],
    [":link", { excluded: "not yet expressible: a link not yet visited; Cond.link is every link" }],
    [":link-to()", { excluded: "no engine reads it" }],
    [":local-link", { excluded: "no engine reads it" }],
    [":low-value", { excluded: "no engine reads it" }],
    [":matches()", { excluded: "a legacy alias of :is()" }],
    [":modal", { by: "Cond.modal" }],
    [":muted", { excluded: "not yet expressible: a media element's state" }],
    [":navigation-source", { excluded: "not yet expressible: Chromium alone reads it" }],
    [":not()", { by: "Cond.not" }],
    [":nth()", { excluded: "no engine reads it" }],
    [":nth-child()", { by: "Cond.nth" }],
    [":nth-col()", { excluded: "no engine reads it" }],
    [":nth-last-child()", { by: "Cond.nthLast" }],
    [":nth-last-col()", { excluded: "no engine reads it" }],
    [":nth-last-of-type()", { by: "Cond.nthLastOfType" }],
    [":nth-of-page()", { excluded: "no engine reads it" }],
    [":nth-of-type()", { by: "Cond.nthOfType" }],
    [":only-child", { by: "Cond.onlyChild" }],
    [":only-of-type", { by: "Cond.onlyOfType" }],
    [":open", { by: "Cond.open" }],
    [":optimal-value", { excluded: "no engine reads it" }],
    [
      ":optional",
      {
        excluded:
          "not yet expressible: the opposite of Cond.required, which Cond.not(Cond.required) writes",
      },
    ],
    [":out-of-range", { by: "Cond.outOfRange" }],
    [":overscroll-closed", { excluded: "no engine reads it" }],
    [":overscroll-open", { excluded: "no engine reads it" }],
    [":past", { excluded: "not yet expressible: an element read aloud before" }],
    [":paused", { excluded: "not yet expressible: a media element's state" }],
    [":picture-in-picture", { excluded: "not yet expressible: a video in picture-in-picture" }],
    [":placeholder-shown", { by: "Cond.placeholderShown" }],
    [":playing", { by: "Cond.playing" }],
    [":popover-open", { by: "Cond.popoverOpen" }],
    [":read-only", { by: "Cond.readOnly" }],
    [
      ":read-write",
      {
        excluded:
          "not yet expressible: the opposite of Cond.readOnly, which Cond.not(Cond.readOnly) writes",
      },
    ],
    [":required", { by: "Cond.required" }],
    [":right", { by: "Page.make: right" }],
    [":root", { by: "Token.theme" }],
    [":scope", { excluded: "the root of a scope, which no rule of the package has" }],
    [":seeking", { excluded: "not yet expressible: a media element's state" }],
    [":snapped", { excluded: "no engine reads it" }],
    [":snapped-block", { excluded: "no engine reads it" }],
    [":snapped-inline", { excluded: "no engine reads it" }],
    [":snapped-x", { excluded: "no engine reads it" }],
    [":snapped-y", { excluded: "no engine reads it" }],
    [":stalled", { excluded: "not yet expressible: a media element's state" }],
    [":start-of-page", { excluded: "no engine reads it" }],
    [
      ":state()",
      {
        excluded:
          "a shadow tree: effect/ui renders no shadow root, and no contract declares a custom element's parts or slots",
      },
    ],
    [":target", { by: "Cond.target" }],
    [":target-after", { excluded: "not yet expressible: Chromium alone reads it" }],
    [":target-before", { excluded: "not yet expressible: Chromium alone reads it" }],
    [":target-current", { excluded: "not yet expressible: Chromium alone reads it" }],
    [":unchecked", { excluded: "no engine reads it" }],
    [":user-invalid", { by: "Cond.userInvalid" }],
    [":user-valid", { by: "Cond.userValid" }],
    [":valid", { by: "Cond.valid" }],
    [":visited", { by: "Cond.visited" }],
    [":volume-locked", { excluded: "not yet expressible: a media element's state" }],
    [
      ":where()",
      {
        excluded:
          "the package writes :where() around each condition, so a look's class alone gives its specificity",
      },
    ],
    [":xr-overlay", { excluded: "not yet expressible: Chromium alone reads it" }],
    [">", { by: "Cond.within" }],
    ["||", { excluded: "no engine reads it" }],
    ["~", { by: "Cond.beside" }],
  ],
  media: [
    [
      "-webkit-device-pixel-ratio",
      {
        excluded:
          "a prefixed feature of one engine, of which resolution and the transforms every engine draws say the same",
      },
    ],
    [
      "-webkit-transform-3d",
      {
        excluded:
          "a prefixed feature of one engine, of which resolution and the transforms every engine draws say the same",
      },
    ],
    ["any-hover", { by: "Cond.anyHoverable" }],
    ["any-pointer", { by: "Cond.anyCoarse" }],
    ["aspect-ratio", { excluded: "not yet expressible: a media feature" }],
    ["color", { excluded: "not yet expressible: a media feature" }],
    ["color-gamut", { by: "Cond.wideGamut" }],
    ["color-index", { excluded: "not yet expressible: a media feature" }],
    [
      "device-aspect-ratio",
      {
        excluded:
          "deprecated by Media Queries 4: the viewport's width, height and aspect-ratio say it",
      },
    ],
    [
      "device-height",
      {
        excluded:
          "deprecated by Media Queries 4: the viewport's width, height and aspect-ratio say it",
      },
    ],
    [
      "device-width",
      {
        excluded:
          "deprecated by Media Queries 4: the viewport's width, height and aspect-ratio say it",
      },
    ],
    ["display-mode", { by: "Cond.standalone" }],
    ["display-state", { excluded: "no engine reads it" }],
    ["dynamic-range", { by: "Cond.highDynamicRange" }],
    ["environment-blending", { excluded: "no engine reads it" }],
    ["forced-colors", { by: "Cond.forcedColors" }],
    ["front-limit", { excluded: "no engine reads it" }],
    ["grid", { excluded: "not yet expressible: a media feature" }],
    ["height", { by: "Cond.minHeight" }],
    ["horizontal-viewport-segments", { excluded: "not yet expressible: a media feature" }],
    ["hover", { by: "Cond.hoverable" }],
    ["inverted-colors", { by: "Cond.invertedColors" }],
    ["monochrome", { excluded: "not yet expressible: a media feature" }],
    ["nav-controls", { excluded: "no engine reads it" }],
    ["orientation", { by: "Cond.portrait" }],
    ["overflow-block", { excluded: "not yet expressible: a media feature" }],
    ["overflow-inline", { excluded: "not yet expressible: a media feature" }],
    ["pointer", { by: "Cond.coarse, Cond.fine" }],
    ["prefers-bold-text", { excluded: "no engine reads it" }],
    ["prefers-color-scheme", { by: "Cond.dark" }],
    ["prefers-contrast", { by: "Cond.moreContrast, Cond.lessContrast" }],
    ["prefers-reduced-data", { excluded: "no engine reads it" }],
    ["prefers-reduced-motion", { by: "Cond.reducedMotion" }],
    ["prefers-reduced-transparency", { by: "Cond.reducedTransparency" }],
    ["resizable", { excluded: "no engine reads it" }],
    ["resolution", { by: "Cond.minResolution" }],
    ["scan", { excluded: "not yet expressible: a media feature" }],
    ["scripting", { by: "Cond.scripted" }],
    ["shape", { excluded: "no engine reads it" }],
    ["ua-color-scheme", { excluded: "no engine reads it" }],
    ["update", { excluded: "not yet expressible: a media feature" }],
    ["vertical-viewport-segments", { excluded: "not yet expressible: a media feature" }],
    ["video-color-gamut", { excluded: "no engine reads it" }],
    ["video-dynamic-range", { excluded: "not yet expressible: a media feature" }],
    ["width", { by: "Cond.minWidth" }],
  ],
  container: [
    ["aspect-ratio", { excluded: "not yet expressible: a container feature" }],
    ["block-size", { excluded: "not yet expressible: a container feature" }],
    ["fallback", { excluded: "no engine reads it" }],
    ["height", { excluded: "not yet expressible: a container feature" }],
    ["inline-size", { by: "Cond.minInlineSize" }],
    ["orientation", { excluded: "not yet expressible: a container feature" }],
    ["scrollable", { excluded: "not yet expressible: a container feature" }],
    ["scrolled", { excluded: "not yet expressible: a container feature" }],
    ["snapped", { excluded: "not yet expressible: a container feature" }],
    ["stuck", { excluded: "not yet expressible: a container feature" }],
    ["width", { excluded: "not yet expressible: a container feature" }],
  ],
  function: [
    ["-webkit-image-set()", { excluded: "a legacy alias of image-set(), which is expressible" }],
    ["abs()", { by: "Css.abs" }],
    ["acos()", { by: "Css.acos" }],
    ["alpha()", { excluded: "not yet expressible: a value function" }],
    ["anchor()", { by: "Css.anchor" }],
    ["anchor-size()", { by: "Css.anchorSize" }],
    ["asin()", { by: "Css.asin" }],
    ["atan()", { by: "Css.atan" }],
    ["atan2()", { by: "Css.atan2" }],
    ["attr()", { by: "Css.attr" }],
    ["blur()", { by: "Css.filter" }],
    ["brightness()", { by: "Css.filter" }],
    ["calc()", { by: "Css.plus, Css.minus, Css.times, Css.over" }],
    ["calc-interpolate()", { excluded: "not yet expressible: a value function" }],
    ["calc-mix()", { excluded: "not yet expressible: a value function" }],
    ["calc-size()", { excluded: "not yet expressible: a value function" }],
    [
      "change()",
      {
        excluded:
          "not yet expressible: not asked of the engines; a value function of a draft or of another language",
      },
    ],
    ["circle()", { by: "Css.circle" }],
    ["clamp()", { by: "Css.clamp" }],
    [
      "click()",
      {
        excluded:
          "not yet expressible: not asked of the engines; a value function of a draft or of another language",
      },
    ],
    ["color()", { by: "Css.inSpace" }],
    ["color-interpolate()", { excluded: "not yet expressible: a value function" }],
    [
      "color-layers()",
      {
        excluded:
          "not yet expressible: not asked of the engines; a value function of a draft or of another language",
      },
    ],
    ["color-mix()", { by: "Css.mix" }],
    ["conic-gradient()", { by: "Css.conicGradient" }],
    ["content()", { excluded: "not yet expressible: a value function" }],
    ["contrast()", { by: "Css.filter" }],
    ["contrast-color()", { excluded: "not yet expressible: a value function" }],
    [
      "control-value()",
      {
        excluded:
          "not yet expressible: not asked of the engines; a value function of a draft or of another language",
      },
    ],
    ["cos()", { by: "Css.cos" }],
    ["counter()", { by: "Css.counter" }],
    ["counters()", { excluded: "not yet expressible: a value function" }],
    ["cross-fade()", { by: "Css.crossFade" }],
    [
      "cross-origin()",
      {
        excluded:
          "not yet expressible: not asked of the engines; a value function of a draft or of another language",
      },
    ],
    ["cubic-bezier()", { by: "Css.cubicBezier" }],
    [
      "cycle()",
      {
        excluded:
          "not yet expressible: not asked of the engines; a value function of a draft or of another language",
      },
    ],
    [
      "dblclick()",
      {
        excluded:
          "not yet expressible: not asked of the engines; a value function of a draft or of another language",
      },
    ],
    [
      "device-cmyk()",
      {
        excluded:
          "not yet expressible: not asked of the engines; a value function of a draft or of another language",
      },
    ],
    ["drop-shadow()", { by: "Css.filter" }],
    ["dynamic-range-limit-mix()", { excluded: "not yet expressible: a value function" }],
    ["element()", { excluded: "not yet expressible: a value function" }],
    ["ellipse()", { by: "Css.ellipse" }],
    ["env()", { by: "Css.env" }],
    ["exp()", { by: "Css.exp" }],
    [
      "fade()",
      {
        excluded:
          "not yet expressible: not asked of the engines; a value function of a draft or of another language",
      },
    ],
    [
      "filter()",
      {
        excluded:
          "not yet expressible: not asked of the engines; a value function of a draft or of another language",
      },
    ],
    ["first-valid()", { excluded: "not yet expressible: a value function" }],
    ["fit-content()", { by: "Css.fitContent" }],
    [
      "focusin()",
      {
        excluded:
          "not yet expressible: not asked of the engines; a value function of a draft or of another language",
      },
    ],
    [
      "focusout()",
      {
        excluded:
          "not yet expressible: not asked of the engines; a value function of a draft or of another language",
      },
    ],
    ["grayscale()", { by: "Css.filter" }],
    [
      "hdr-color()",
      {
        excluded:
          "not yet expressible: not asked of the engines; a value function of a draft or of another language",
      },
    ],
    ["hsl()", { by: "Css.hsl" }],
    ["hsla()", { excluded: "a legacy alias of hsl(), which is expressible" }],
    ["hue-rotate()", { by: "Css.filter" }],
    ["hwb()", { by: "Css.hwb" }],
    ["hypot()", { by: "Css.hypot" }],
    [
      "ictcp()",
      {
        excluded:
          "not yet expressible: not asked of the engines; a value function of a draft or of another language",
      },
    ],
    [
      "ident()",
      {
        excluded:
          "not yet expressible: not asked of the engines; a value function of a draft or of another language",
      },
    ],
    ["if()", { excluded: "not yet expressible: a value function" }],
    ["image()", { excluded: "not yet expressible: a value function" }],
    ["image-set()", { by: "Css.imageSet" }],
    ["inherit()", { excluded: "not yet expressible: a value function" }],
    [
      "input()",
      {
        excluded:
          "not yet expressible: not asked of the engines; a value function of a draft or of another language",
      },
    ],
    ["inset()", { by: "Css.inset" }],
    [
      "integrity()",
      {
        excluded:
          "not yet expressible: not asked of the engines; a value function of a draft or of another language",
      },
    ],
    ["interpolate()", { excluded: "not yet expressible: a value function" }],
    ["invert()", { by: "Css.filter" }],
    [
      "jzazbz()",
      {
        excluded:
          "not yet expressible: not asked of the engines; a value function of a draft or of another language",
      },
    ],
    [
      "jzczhz()",
      {
        excluded:
          "not yet expressible: not asked of the engines; a value function of a draft or of another language",
      },
    ],
    [
      "keypress()",
      {
        excluded:
          "not yet expressible: not asked of the engines; a value function of a draft or of another language",
      },
    ],
    ["lab()", { by: "Css.lab" }],
    ["lch()", { by: "Css.lch" }],
    ["leader()", { excluded: "not yet expressible: a value function" }],
    ["light-dark()", { by: "Css.lightDark" }],
    ["linear()", { by: "Css.linear" }],
    ["linear-gradient()", { by: "Css.linearGradient" }],
    ["log()", { by: "Css.log" }],
    ["matrix()", { by: "Css.transform" }],
    ["matrix3d()", { by: "Css.transform" }],
    ["max()", { by: "Css.max" }],
    [
      "media()",
      {
        excluded:
          "not yet expressible: not asked of the engines; a value function of a draft or of another language",
      },
    ],
    ["min()", { by: "Css.min" }],
    ["minmax()", { by: "Css.minmax" }],
    ["mod()", { by: "Css.mod" }],
    ["oklab()", { by: "Css.oklab" }],
    ["oklch()", { by: "Css.oklch" }],
    ["opacity()", { by: "Css.filter" }],
    ["paint()", { excluded: "not yet expressible: a value function" }],
    [
      "palette-mix()",
      {
        excluded:
          "not yet expressible: not asked of the engines; a value function of a draft or of another language",
      },
    ],
    [
      "param()",
      {
        excluded:
          "not yet expressible: not asked of the engines; a value function of a draft or of another language",
      },
    ],
    ["path()", { by: "Css.path" }],
    ["perspective()", { by: "Css.transform" }],
    [
      "pointer()",
      {
        excluded:
          "not yet expressible: not asked of the engines; a value function of a draft or of another language",
      },
    ],
    [
      "pointerdown()",
      {
        excluded:
          "not yet expressible: not asked of the engines; a value function of a draft or of another language",
      },
    ],
    [
      "pointerenter()",
      {
        excluded:
          "not yet expressible: not asked of the engines; a value function of a draft or of another language",
      },
    ],
    [
      "pointerleave()",
      {
        excluded:
          "not yet expressible: not asked of the engines; a value function of a draft or of another language",
      },
    ],
    [
      "pointerup()",
      {
        excluded:
          "not yet expressible: not asked of the engines; a value function of a draft or of another language",
      },
    ],
    ["polygon()", { by: "Css.polygon" }],
    ["pow()", { by: "Css.pow" }],
    ["progress()", { excluded: "not yet expressible: a value function" }],
    ["radial-gradient()", { by: "Css.radialGradient" }],
    ["random()", { excluded: "not yet expressible: a value function" }],
    ["random-item()", { excluded: "not yet expressible: a value function" }],
    ["ray()", { by: "Css.ray" }],
    ["rect()", { by: "Css.rect" }],
    [
      "referrer-policy()",
      {
        excluded:
          "not yet expressible: not asked of the engines; a value function of a draft or of another language",
      },
    ],
    ["rem()", { by: "Css.rem" }],
    ["repeat()", { by: "Css.tracks" }],
    ["repeating-conic-gradient()", { by: "Css.repeatingConicGradient" }],
    ["repeating-linear-gradient()", { by: "Css.repeatingLinearGradient" }],
    ["repeating-radial-gradient()", { by: "Css.repeatingRadialGradient" }],
    ["rgb()", { by: "Css.rgb" }],
    ["rgba()", { excluded: "a legacy alias of rgb(), which is expressible" }],
    ["rotate()", { by: "Css.transform" }],
    ["rotate3d()", { by: "Css.transform" }],
    ["rotateX()", { by: "Css.transform" }],
    ["rotateY()", { by: "Css.transform" }],
    ["rotateZ()", { by: "Css.transform" }],
    ["round()", { by: "Css.round" }],
    [
      "running()",
      {
        excluded:
          "not yet expressible: not asked of the engines; a value function of a draft or of another language",
      },
    ],
    ["saturate()", { by: "Css.filter" }],
    ["scale()", { by: "Css.transform" }],
    ["scale3d()", { by: "Css.transform" }],
    ["scaleX()", { by: "Css.transform" }],
    ["scaleY()", { by: "Css.transform" }],
    ["scaleZ()", { by: "Css.transform" }],
    ["scroll()", { by: "Css.scroll" }],
    ["sepia()", { by: "Css.filter" }],
    ["shape()", { excluded: "not yet expressible: a value function" }],
    ["sibling-count()", { excluded: "not yet expressible: a value function" }],
    ["sibling-index()", { excluded: "not yet expressible: a value function" }],
    ["sign()", { by: "Css.sign" }],
    ["sin()", { by: "Css.sin" }],
    ["skew()", { by: "Css.transform" }],
    ["skewX()", { by: "Css.transform" }],
    ["skewY()", { by: "Css.transform" }],
    [
      "snap-block()",
      {
        excluded:
          "not yet expressible: not asked of the engines; a value function of a draft or of another language",
      },
    ],
    [
      "snap-inline()",
      {
        excluded:
          "not yet expressible: not asked of the engines; a value function of a draft or of another language",
      },
    ],
    ["sqrt()", { by: "Css.sqrt" }],
    [
      "src()",
      {
        excluded:
          "not yet expressible: not asked of the engines; a value function of a draft or of another language",
      },
    ],
    ["steps()", { by: "Css.steps" }],
    ["string()", { excluded: "not yet expressible: a value function" }],
    [
      "stripes()",
      {
        excluded:
          "not yet expressible: not asked of the engines; a value function of a draft or of another language",
      },
    ],
    ["superellipse()", { by: "Css.superellipse" }],
    [
      "supports()",
      {
        excluded:
          "not yet expressible: not asked of the engines; a value function of a draft or of another language",
      },
    ],
    ["symbols()", { by: "Css.symbols" }],
    ["tan()", { by: "Css.tan" }],
    ["target-counter()", { excluded: "not yet expressible: a value function" }],
    ["target-counters()", { excluded: "not yet expressible: a value function" }],
    ["target-text()", { excluded: "not yet expressible: a value function" }],
    ["transform-interpolate()", { excluded: "not yet expressible: a value function" }],
    ["transform-mix()", { excluded: "not yet expressible: a value function" }],
    ["translate()", { by: "Css.transform" }],
    ["translate3d()", { by: "Css.transform" }],
    ["translateX()", { by: "Css.transform" }],
    ["translateY()", { by: "Css.transform" }],
    ["translateZ()", { by: "Css.transform" }],
    ["type()", { excluded: "not yet expressible: a value function" }],
    ["url()", { by: "Css.url" }],
    [
      "url-pattern()",
      {
        excluded:
          "not yet expressible: not asked of the engines; a value function of a draft or of another language",
      },
    ],
    ["var()", { by: "Token.vars" }],
    ["view()", { by: "Css.view" }],
    [
      "wcag2()",
      {
        excluded:
          "not yet expressible: not asked of the engines; a value function of a draft or of another language",
      },
    ],
    ["xywh()", { by: "Css.xywh" }],
  ],
  descriptor: [
    [
      "@color-profile/components",
      { excluded: "not yet expressible: a descriptor of a rule not expressible yet" },
    ],
    [
      "@color-profile/rendering-intent",
      { excluded: "not yet expressible: a descriptor of a rule not expressible yet" },
    ],
    [
      "@color-profile/src",
      { excluded: "not yet expressible: a descriptor of a rule not expressible yet" },
    ],
    ["@counter-style/additive-symbols", { by: "CounterStyle.make: additiveSymbols" }],
    ["@counter-style/fallback", { by: "CounterStyle.make: fallback" }],
    ["@counter-style/negative", { by: "CounterStyle.make: negative" }],
    ["@counter-style/pad", { by: "CounterStyle.make: pad" }],
    ["@counter-style/prefix", { by: "CounterStyle.make: prefix" }],
    ["@counter-style/range", { by: "CounterStyle.make: range" }],
    ["@counter-style/speak-as", { by: "CounterStyle.make: speakAs" }],
    ["@counter-style/suffix", { by: "CounterStyle.make: suffix" }],
    ["@counter-style/symbols", { by: "CounterStyle.make: symbols" }],
    ["@counter-style/system", { by: "CounterStyle.make: system" }],
    [
      "@environment-map/format",
      { excluded: "not yet expressible: a descriptor of a rule not expressible yet" },
    ],
    [
      "@environment-map/src",
      { excluded: "not yet expressible: a descriptor of a rule not expressible yet" },
    ],
    ["@font-face/ascent-override", { by: "FontFace.make: ascentOverride" }],
    ["@font-face/descent-override", { by: "FontFace.make: descentOverride" }],
    ["@font-face/font-display", { by: "FontFace.make: display" }],
    ["@font-face/font-family", { by: "FontFace.family" }],
    ["@font-face/font-feature-settings", { by: "FontFace.make: featureSettings" }],
    ["@font-face/font-language-override", { by: "FontFace.make: languageOverride" }],
    ["@font-face/font-named-instance", { excluded: "no engine reads it" }],
    ["@font-face/font-size", { excluded: "no engine reads it" }],
    ["@font-face/font-style", { by: "FontFace.make: style" }],
    ["@font-face/font-variation-settings", { by: "FontFace.make: variationSettings" }],
    ["@font-face/font-weight", { by: "FontFace.make: weight" }],
    ["@font-face/font-width", { by: "FontFace.make: stretch" }],
    ["@font-face/line-gap-override", { by: "FontFace.make: lineGapOverride" }],
    ["@font-face/size-adjust", { by: "FontFace.make: sizeAdjust" }],
    ["@font-face/src", { by: "FontFace.source, FontFace.local" }],
    ["@font-face/subscript-position-override", { excluded: "no engine reads it" }],
    ["@font-face/subscript-size-override", { excluded: "no engine reads it" }],
    ["@font-face/superscript-position-override", { excluded: "no engine reads it" }],
    ["@font-face/superscript-size-override", { excluded: "no engine reads it" }],
    ["@font-face/unicode-range", { by: "FontFace.make: unicodeRange" }],
    [
      "@font-feature-values/font-display",
      { excluded: "not yet expressible: a descriptor of a rule not expressible yet" },
    ],
    [
      "@font-palette-values/base-palette",
      { excluded: "not yet expressible: a descriptor of a rule not expressible yet" },
    ],
    [
      "@font-palette-values/font-family",
      { excluded: "not yet expressible: a descriptor of a rule not expressible yet" },
    ],
    [
      "@font-palette-values/override-colors",
      { excluded: "not yet expressible: a descriptor of a rule not expressible yet" },
    ],
    [
      "@function/result",
      { excluded: "not yet expressible: a descriptor of a rule not expressible yet" },
    ],
    ["@page/bleed", { excluded: "no engine reads it" }],
    ["@page/marks", { excluded: "no engine reads it" }],
    ["@page/page-margin-safety", { by: "Page.make: marginSafety" }],
    ["@page/page-orientation", { by: "Page.make: orientation" }],
    ["@page/size", { by: "Page.make: size" }],
    ["@property/inherits", { by: "Token.vars" }],
    ["@property/initial-value", { by: "Token.vars" }],
    ["@property/syntax", { by: "Token.vars" }],
    ["@view-transition/navigation", { by: "ViewTransition.make: navigation" }],
    ["@view-transition/types", { by: "ViewTransition.make: types" }],
  ],
};
