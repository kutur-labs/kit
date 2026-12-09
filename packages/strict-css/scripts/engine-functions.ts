// What a browser engine reads and computes of each function of the W3C's data, and of the
// selectors, at-rules and descriptors written from what an engine computes of them.
// scripts/engines.ts sends `answered` to the three engines Playwright pins and writes the
// `functions` and `computes` of scripts/engines.json; test/inventory.test.ts holds the inventory
// to them, and test/browser/engines.test.ts asks each engine again.
//
// A function is tried with a text of it under each property whose grammar takes it: the ones
// scripts/engines.ts finds in the data from `of`, or the ones a sample names where the data gives
// none (a math function, a function a whole value is replaced by). It is:
//
// - read where `CSS.supports` takes the declaration and the engine keeps it when it is set and
//   read back. A function the data gives only inside another (`media()` in `if()`, a modifier in
//   `url()`) is read where the declaration with the outer one is: what computes tells them apart.
// - computed where the declaration changes the engine's computed style of the property, on the
//   element or on its `::before`, against a control without it, or the size of the element's
//   box, which a value computed only at layout changes. A function in a condition of `if()` is
//   tried with `auto` as the other branch, which the control computes too.
//
// A selector is computed where an element in its state takes a rule of it and one outside does
// not; an at-rule or a descriptor, where an element takes the value a rule of it gives. What a
// page cannot reach (a cue being read, a font with the alternates a rule names) is `unreached`.
//
// The function closes over nothing, since Playwright sends its text.

import type { Built } from "./engine-drawn.ts";

/** A text of a function, and where it is tried. */
export interface Sample {
  readonly text: string;
  /**
   * The grammar the properties are found from: a function (`alpha()`), a type (`color`) or a
   * property (`'width'`), or several. The function's own name where neither this nor
   * `properties` is given.
   */
  readonly of?: string | ReadonlyArray<string>;
  /** The properties, where the data's grammar gives the function none. */
  readonly properties?: ReadonlyArray<string>;
  /** The elements `#t` (declared) and `#c` (the control) are, with anything they need. */
  readonly markup?: ReadonlyArray<Built>;
  /** Rules the declaration needs beside it. */
  readonly rules?: string;
}

const lengths = ["width"];

const numbers = ["opacity"];

// The grammar of a key that takes a number: a whole one too.
const ofNumbers = ["number", "integer"];

const angles = ["rotate"];

const contents = ["content"];

const images = ["background-image"];

const colors = ["color", "background-color"];

/** An element with its attributes and a text. */
const made = (tag: string, attributes: Readonly<Record<string, string>>, text = "x"): Built => ({
  tag,
  attributes,
  text,
});

// An anchor for the anchor functions, which compute against one.
const anchored: Pick<Sample, "markup" | "rules"> = {
  markup: [made("div", { id: "a" }), made("div", { id: "t" }), made("div", { id: "c" })],
  rules: "#a{anchor-name:--a;width:30px;height:20px}#t,#c{position:absolute;position-anchor:--a}",
};

/** By the function's name in the data, the texts it is tried with. */
export interface Samples {
  readonly [name: string]: ReadonlyArray<Sample>;
}

export const samples: Samples = {
  "-webkit-image-set()": [{ text: "-webkit-image-set(url(x.png) 1x)", of: "image" }],
  "abs()": [{ text: "abs(-7px)", properties: lengths }],
  "acos()": [{ text: "acos(0.5)", properties: angles }],
  "alpha()": [{ text: "alpha(from rgb(10 20 30) / 0.5)" }],
  "anchor()": [{ text: "anchor(--a top)", properties: ["top"], ...anchored }],
  "anchor-size()": [{ text: "anchor-size(--a width)", ...anchored }],
  "asin()": [{ text: "asin(0.5)", properties: angles }],
  "atan()": [{ text: "atan(0.5)", properties: angles }],
  "atan2()": [{ text: "atan2(1, 2)", properties: angles }],
  "attr()": [
    { text: "attr(data-w type(<length>))", properties: lengths },
    { text: "attr(data-x)", properties: contents },
  ],
  "blur()": [{ text: "blur(1px)" }],
  "brightness()": [{ text: "brightness(0.5)" }],
  // A function a constructor writes is tried in every key of the kind its value is: the key holds
  // the value to the engines that read it there (`keyedEngines` of src/internal/functions.ts).
  "calc()": [{ text: "calc(7px + 1px)", of: "length" }],
  "calc-interpolate()": [{ text: "calc-interpolate(0.5, 0: 7px, 1: 9px)", properties: lengths }],
  "calc-mix()": [{ text: "calc-mix(7px, 9px)", of: "length" }],
  "calc-size()": [{ text: "calc-size(auto, size * 2)" }],
  "change()": [{ text: "change()" }],
  "circle()": [{ text: "circle(7px)" }],
  "clamp()": [{ text: "clamp(7px, 1px, 9px)", properties: lengths }],
  "click()": [{ text: "click()" }],
  "color()": [{ text: "color(srgb 0.1 0.2 0.3)", of: "color" }],
  "color-interpolate()": [{ text: "color-interpolate(0.5, 0: red, 1: blue)", properties: colors }],
  "color-layers()": [{ text: "color-layers(red, rgb(0 0 255 / 0.5))", properties: colors }],
  "color-mix()": [{ text: "color-mix(in srgb, red, blue)" }],
  "conic-gradient()": [{ text: "conic-gradient(red, blue)", of: "image" }],
  "content()": [{ text: "content(text)" }],
  "contrast()": [{ text: "contrast(0.5)" }],
  // The form the engines ship, and the draft's.
  "contrast-color()": [
    { text: "contrast-color(rgb(10 20 30))" },
    { text: "contrast-color(rgb(10 20 30) tbd-fg)" },
  ],
  "control-value()": [
    {
      text: "control-value(<length>)",
      properties: lengths,
      markup: [
        made("input", { id: "t", value: "7px" }, ""),
        made("input", { id: "c", value: "7px" }, ""),
      ],
    },
  ],
  "cos()": [{ text: "cos(60deg)", properties: numbers }],
  "counter()": [{ text: "counter(x)", properties: contents }],
  "counters()": [{ text: 'counters(x, ".")' }],
  "cross-fade()": [{ text: "cross-fade(url(x.png) 50%, url(y.png))", of: "image" }],
  "cross-origin()": [{ text: 'url("x.png" cross-origin(anonymous))', properties: images }],
  "cubic-bezier()": [{ text: "cubic-bezier(0.1, 0.2, 0.3, 0.4)" }],
  "cycle()": [{ text: "cycle(italic, normal)", properties: ["font-style"] }],
  "dblclick()": [{ text: "dblclick()" }],
  "device-cmyk()": [{ text: "device-cmyk(0 0.5 0.5 0)" }],
  "drop-shadow()": [{ text: "drop-shadow(1px 1px red)" }],
  "dynamic-range-limit-mix()": [{ text: "dynamic-range-limit-mix(standard 50%, constrained 50%)" }],
  "element()": [{ text: "element(#c)" }],
  "ellipse()": [{ text: "ellipse(7px 9px)" }],
  "env()": [{ text: "env(safe-area-inset-top, 7px)", properties: lengths }],
  "exp()": [{ text: "exp(-1)", properties: numbers }],
  "fade()": [{ text: "fade(7px)" }],
  "filter()": [{ text: "filter(url(x.png), blur(1px))", of: "image" }],
  "first-valid()": [{ text: "first-valid(banana, 7px)", properties: lengths }],
  // A track's size, and a box's in CSS Sizing 4.
  "fit-content()": [
    {
      text: "fit-content(7px)",
      properties: ["grid-template-columns", "grid-template-rows", "width"],
    },
  ],
  "focusin()": [{ text: "focusin()" }],
  "focusout()": [{ text: "focusout()" }],
  "grayscale()": [{ text: "grayscale(0.5)" }],
  // The data names it `hdr-color()` and writes its grammar as `color-hdr()`.
  "hdr-color()": [
    { text: "hdr-color(rgb(10 20 30), rgb(40 50 60) 2)" },
    { text: "color-hdr(rgb(10 20 30), rgb(40 50 60) 2)" },
  ],
  "hsl()": [{ text: "hsl(10 20% 30%)", of: "color" }],
  "hsla()": [{ text: "hsla(10, 20%, 30%, 0.5)", of: "color" }],
  "hue-rotate()": [{ text: "hue-rotate(10deg)" }],
  "hwb()": [{ text: "hwb(10 20% 30%)", of: "color" }],
  "hypot()": [{ text: "hypot(3px, 4px)", properties: lengths }],
  "ictcp()": [{ text: "ictcp(0.5 0.1 0.1)" }],
  "ident()": [{ text: 'ident("a" 1)', properties: ["animation-name", "view-transition-name"] }],
  "if()": [{ text: "if(else: 7px)", properties: lengths }],
  "image()": [{ text: 'image("x.png")' }, { text: "image(rgb(10 20 30))" }],
  "image-set()": [{ text: "image-set(url(x.png) 1x)" }],
  "inherit()": [{ text: "inherit(--w, 7px)", properties: lengths }],
  "input()": [{ text: "input()" }],
  "inset()": [{ text: "inset(1px 2px)" }],
  "integrity()": [{ text: 'url("x.png" integrity("sha384-x"))', properties: images }],
  "interpolate()": [{ text: "interpolate(0.5, 0: 7px, 1: 9px)", properties: lengths }],
  "invert()": [{ text: "invert(0.5)" }],
  "jzazbz()": [{ text: "jzazbz(0.5 0.1 0.1)" }],
  "jzczhz()": [{ text: "jzczhz(0.5 0.1 10)" }],
  "keypress()": [{ text: 'keypress("a")' }],
  "lab()": [{ text: "lab(50 10 10)", of: "color" }],
  "lch()": [{ text: "lch(50 10 10)", of: "color" }],
  "leader()": [{ text: "leader(dotted)" }],
  "light-dark()": [
    { text: "light-dark(rgb(1 2 3), rgb(4 5 6))", of: "color" },
    { text: "light-dark(url(x.png), url(y.png))", properties: images },
  ],
  "linear()": [{ text: "linear(0, 0.3 20%, 1)" }],
  "linear-gradient()": [{ text: "linear-gradient(red, blue)", of: "image" }],
  "log()": [{ text: "log(2)", properties: numbers }],
  "matrix()": [{ text: "matrix(1, 0, 0, 2, 0, 0)", of: "transform-function" }],
  "matrix3d()": [
    { text: "matrix3d(1, 0, 0, 0, 0, 2, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1)", of: "transform-function" },
  ],
  "max()": [{ text: "max(7px, 1px)", properties: lengths }],
  "media()": [{ text: "if(media(width > 0px): 7px; else: auto)", properties: lengths }],
  "min()": [{ text: "min(7px, 9px)", properties: lengths }],
  "minmax()": [{ text: "minmax(7px, 9px)" }],
  "mod()": [{ text: "mod(17px, 10px)", properties: lengths }],
  "oklab()": [{ text: "oklab(0.5 0.1 0.1)", of: "color" }],
  "oklch()": [{ text: "oklch(0.5 0.1 10)", of: "color" }],
  "opacity()": [{ text: "opacity(0.5)" }],
  "paint()": [{ text: "paint(x)", of: "image" }],
  "palette-mix()": [{ text: "palette-mix(in lch, light, dark)" }],
  "param()": [{ text: "param(--x, 1)" }, { text: "param(--x: 1)" }],
  "path()": [{ text: 'path("M0 0 L7 7")' }],
  "perspective()": [{ text: "perspective(7px)", of: "transform-function" }],
  "pointer()": [{ text: "pointer()", properties: ["animation-timeline"] }],
  "pointerdown()": [{ text: "pointerdown()" }],
  "pointerenter()": [{ text: "pointerenter()" }],
  "pointerleave()": [{ text: "pointerleave()" }],
  "pointerup()": [{ text: "pointerup()" }],
  "polygon()": [{ text: "polygon(0 0, 7px 0, 0 7px)" }],
  "pow()": [{ text: "pow(0.5, 2)", properties: numbers }],
  "progress()": [
    { text: "progress(5, 0, 10)", of: ofNumbers },
    { text: "progress(5px, 0px, 20px)", of: ofNumbers },
    { text: "progress(5%, 0%, 20%)", of: ofNumbers },
  ],
  "radial-gradient()": [{ text: "radial-gradient(red, blue)", of: "image" }],
  "random()": [{ text: "random(7px, 7px)", of: "length" }],
  "random-item()": [{ text: "random-item(--x, 7px, 7px)", of: "length" }],
  "ray()": [{ text: "ray(45deg)" }],
  "rect()": [
    { text: "rect(1px, 2px, 3px, 4px)", properties: ["clip"] },
    { text: "rect(1px 2px 3px 4px)", of: "basic-shape" },
  ],
  "referrer-policy()": [{ text: 'url("x.png" referrer-policy(no-referrer))', properties: images }],
  "rem()": [{ text: "rem(17px, 10px)", properties: lengths }],
  "repeat()": [
    { text: "repeat(2, 7px)", properties: ["grid-template-columns"] },
    { text: "repeat(2, red)", properties: ["column-rule-color"] },
  ],
  "repeating-conic-gradient()": [{ text: "repeating-conic-gradient(red, blue 10%)", of: "image" }],
  "repeating-linear-gradient()": [
    { text: "repeating-linear-gradient(red, blue 10%)", of: "image" },
  ],
  "repeating-radial-gradient()": [
    { text: "repeating-radial-gradient(red, blue 10%)", of: "image" },
  ],
  "rgb()": [{ text: "rgb(10 20 30)", of: "color" }],
  "rgba()": [{ text: "rgba(10, 20, 30, 0.5)", of: "color" }],
  "rotate()": [{ text: "rotate(10deg)", of: "transform-function" }],
  "rotate3d()": [{ text: "rotate3d(1, 0, 0, 10deg)", of: "transform-function" }],
  "rotateX()": [{ text: "rotateX(10deg)", of: "transform-function" }],
  "rotateY()": [{ text: "rotateY(10deg)", of: "transform-function" }],
  "rotateZ()": [{ text: "rotateZ(10deg)", of: "transform-function" }],
  "round()": [{ text: "round(7.4px, 1px)", properties: lengths }],
  "running()": [{ text: "running(x)" }],
  "saturate()": [{ text: "saturate(0.5)" }],
  "scale()": [{ text: "scale(2)", of: "transform-function" }],
  "scale3d()": [{ text: "scale3d(2, 2, 2)", of: "transform-function" }],
  "scaleX()": [{ text: "scaleX(2)", of: "transform-function" }],
  "scaleY()": [{ text: "scaleY(2)", of: "transform-function" }],
  "scaleZ()": [{ text: "scaleZ(2)", of: "transform-function" }],
  "scroll()": [{ text: "scroll()", of: "single-animation-timeline" }],
  "sepia()": [{ text: "sepia(0.5)" }],
  "shape()": [{ text: "shape(from 0 0, line to 7px 7px, line to 0 7px)" }],
  "sibling-count()": [{ text: "calc(sibling-count() * 7px)", properties: lengths }],
  "sibling-index()": [{ text: "calc(sibling-index() * 7px)", properties: lengths }],
  "sign()": [{ text: "sign(-1)", properties: numbers }],
  "sin()": [{ text: "sin(30deg)", properties: numbers }],
  "skew()": [{ text: "skew(10deg)", of: "transform-function" }],
  "skewX()": [{ text: "skewX(10deg)", of: "transform-function" }],
  "skewY()": [{ text: "skewY(10deg)", of: "transform-function" }],
  "snap-block()": [{ text: "snap-block(7px)" }],
  "snap-inline()": [{ text: "snap-inline(7px)" }],
  "sqrt()": [{ text: "sqrt(0.25)", properties: numbers }],
  "src()": [{ text: 'src("x.png")' }],
  "steps()": [{ text: "steps(2, end)" }],
  "string()": [{ text: "string(x)" }],
  "stripes()": [
    { text: "stripes(red 1fr, blue 1fr)", properties: ["column-rule-color", ...images] },
  ],
  "superellipse()": [{ text: "superellipse(2)" }],
  "supports()": [{ text: "if(supports(color: red): 7px; else: auto)", properties: lengths }],
  "symbols()": [{ text: 'symbols(cyclic "*")' }],
  "tan()": [{ text: "tan(30deg)", properties: numbers }],
  "target-counter()": [{ text: 'target-counter("#t", x)' }],
  "target-counters()": [{ text: 'target-counters("#t", x, ".")' }],
  "target-text()": [{ text: 'target-text("#t")' }],
  "transform-interpolate()": [
    {
      text: "transform-interpolate(0.5, 0: scale(2), 1: scale(3))",
      properties: ["transform"],
    },
  ],
  "transform-mix()": [
    { text: "transform-mix(scale(2) 50%, scale(3) 50%)", properties: ["transform"] },
  ],
  "translate()": [{ text: "translate(7px)", of: "transform-function" }],
  "translate3d()": [{ text: "translate3d(7px, 7px, 7px)", of: "transform-function" }],
  "translateX()": [{ text: "translateX(7px)", of: "transform-function" }],
  "translateY()": [{ text: "translateY(7px)", of: "transform-function" }],
  "translateZ()": [{ text: "translateZ(7px)", of: "transform-function" }],
  // In an image's choice, in `attr()` and in a custom function's parameter.
  "type()": [
    { text: 'image-set("x.png" type("image/png"))', of: "image" },
    { text: "attr(data-w type(<length>))", properties: lengths },
    {
      text: "--f(7px)",
      properties: lengths,
      rules: "@function --f(--a type(<length>)){result:var(--a)}",
    },
  ],
  "url()": [{ text: "url(x.png)", of: "image" }],
  "url-pattern()": [
    {
      text: ':link-to(url-pattern("/x"))',
      properties: ["selector"],
      markup: [made("a", { id: "t", href: "/x" }), made("a", { id: "c", href: "/y" })],
    },
  ],
  "var()": [{ text: "var(--x, 7px)", properties: lengths }],
  "view()": [{ text: "view()", of: "single-animation-timeline" }],
  "wcag2()": [
    { text: "contrast-color(rgb(10 20 30) wcag2)", properties: colors },
    { text: "contrast-color(rgb(10 20 30) tbd-fg wcag2(4.5))", properties: colors },
  ],
  "xywh()": [{ text: "xywh(1px 2px 3px 4px)" }],
};

// Where a sample names no elements: the two the declaration is compared on, each with the
// attributes `attr()` reads.
const plain = [
  made("div", { id: "t", "data-w": "7px", "data-x": "x" }),
  made("div", { id: "c", "data-w": "7px", "data-x": "x" }),
];

/** One declaration asked: `property` is `selector` where the text is a selector. */
export interface Probe {
  readonly name: string;
  readonly property: string;
  readonly text: string;
  readonly markup: ReadonlyArray<Built>;
  readonly rules: string;
}

/** The id of a probe's answer. */
export const probeId = (probe: Pick<Probe, "name" | "property" | "text">): string =>
  `${probe.name}|${probe.property}|${probe.text}`;

/** By the function's name and its text, the properties it was tried under. */
export interface Tried {
  readonly [name: string]: Readonly<Record<string, ReadonlyArray<string>>>;
}

/** The probes of what was tried, each with the elements and rules its sample gives. */
export const probesOf = (tried: Tried): ReadonlyArray<Probe> =>
  Object.entries(tried).flatMap(([name, texts]) =>
    Object.entries(texts).flatMap(([text, properties]) => {
      const sample = (samples[name] ?? []).find((one) => one.text === text);

      return properties.map((property): Probe => ({
        name,
        property,
        text,
        markup: sample?.markup ?? plain,
        rules: sample?.rules ?? "",
      }));
    }),
  );

/** A selector, an at-rule or a descriptor asked whether it computes. */
export interface Named {
  /** `kind|name`, as `inventory` of scripts/engines.json has it. */
  readonly id: string;
  readonly markup: ReadonlyArray<Built>;
  readonly rules: string;
  /** What is compared on `#t` and `#c`. */
  readonly property: string;
  readonly pseudo?: string;
  /** The element focused before the two are compared. */
  readonly focus?: string;
}

// A custom property: focus and the user agent's sheet change no other style the two would
// differ by.
const mark = "--m";

/**
 * The selectors, at-rules and descriptors written from what the engines compute of them, and
 * `:read-write`, which is left out as a second spelling of what is written.
 */
export const named: ReadonlyArray<Named> = [
  {
    id: "selector|:heading",
    markup: [made("h1", { id: "t" }), made("p", { id: "c" })],
    rules: ":heading{--m:1}",
    property: mark,
  },
  {
    id: "selector|:heading()",
    markup: [made("h1", { id: "t" }), made("h2", { id: "c" })],
    rules: ":heading(1){--m:1}",
    property: mark,
  },
  // Interest is shown when the invoker has focus, after its delay.
  {
    id: "selector|:interest-source",
    markup: [
      made("button", { id: "t", interestfor: "p" }),
      made("button", { id: "c" }),
      made("div", { id: "p", popover: "" }),
    ],
    rules: "button{interest-delay:0s}:interest-source{--m:1}",
    property: mark,
    focus: "t",
  },
  {
    id: "selector|:interest-target",
    markup: [
      made("button", { id: "s", interestfor: "t" }),
      made("div", { id: "t", popover: "" }),
      made("div", { id: "c", popover: "" }),
    ],
    rules: "button{interest-delay:0s}:interest-target{--m:1}",
    property: mark,
    focus: "s",
  },
  {
    id: "selector|::interest-button",
    markup: [
      made("a", { id: "t", href: "#", interestfor: "p" }),
      made("a", { id: "c", href: "#", interestfor: "p" }),
      made("div", { id: "p", popover: "" }),
    ],
    rules: "#t::interest-button{color:rgb(1,2,3)}",
    property: "color",
    pseudo: "::interest-button",
  },
  {
    id: "selector|::field-content",
    markup: [
      made("input", { id: "t", value: "x" }, ""),
      made("input", { id: "c", value: "x" }, ""),
    ],
    rules: "#t::field-content{color:rgb(1,2,3)}",
    property: "color",
    pseudo: "::field-content",
  },
  {
    id: "selector|:read-write",
    markup: [made("input", { id: "t" }, ""), made("input", { id: "c", readonly: "" }, "")],
    rules: ":read-write{--m:1}",
    property: mark,
  },
  {
    id: "atrule|@function",
    markup: plain,
    rules: "@function --f(){result:7px}#t{width:--f()}",
    property: "width",
  },
  {
    id: "descriptor|@function/result",
    markup: plain,
    rules: "@function --f(){result:7px}#t{width:--f()}",
    property: "width",
  },
];

/** By `kind|name`, why what no page this step makes reaches is not asked whether it computes. */
export interface Unreached {
  readonly [id: string]: string;
}

export const unreached: Unreached = {
  "selector|:current": "matches the element read aloud, or the cue being shown",
  "selector|::cue()": "matches a cue of a playing text track",
  "selector|:navigation-source": "matches the element that started a navigation in progress",
  "selector|:xr-overlay": "matches the overlay of an immersive session",
  "atrule|@font-feature-values": "changes a drawing only with a font that has the alternates named",
  "atrule|@annotation": "changes a drawing only with a font that has the alternates named",
  "atrule|@character-variant": "changes a drawing only with a font that has the alternates named",
  "atrule|@ornaments": "changes a drawing only with a font that has the alternates named",
  "atrule|@styleset": "changes a drawing only with a font that has the alternates named",
  "atrule|@stylistic": "changes a drawing only with a font that has the alternates named",
  "atrule|@swash": "changes a drawing only with a font that has the alternates named",
};

/** What the engine is asked. */
export interface Asked {
  readonly probes: ReadonlyArray<Probe>;
  readonly named: ReadonlyArray<Named>;
}

/** The ids of the probes the engine reads and of those it computes, and of the named it computes. */
export interface Answered {
  readonly reads: ReadonlyArray<string>;
  readonly computes: ReadonlyArray<string>;
  readonly named: ReadonlyArray<string>;
}

/** Asks the engine of the page it runs in. */
export const answered = async (asked: Asked): Promise<Answered> => {
  const sheet = document.createElement("style");
  const host = document.createElement("div");
  const style = document.createElement("div").style;

  document.head.append(sheet);
  document.body.append(host);

  const build = (built: Built): Element => {
    const element = document.createElement(built.tag);

    for (const [name, value] of Object.entries(built.attributes ?? {})) {
      element.setAttribute(name, value);
    }

    if (built.text !== undefined) element.append(built.text);

    return element;
  };

  const staged = (markup: ReadonlyArray<Built>, rules: string): void => {
    host.replaceChildren(...markup.map(build));
    sheet.textContent = rules;
  };

  const element = (id: string): Element | null => host.querySelector(`#${id}`);

  // The value of a property, or nothing where the engine has no style for the pseudo-element.
  const valueOf = (of: Element, pseudo: string | null, property: string): string => {
    try {
      return getComputedStyle(of, pseudo).getPropertyValue(property);
    } catch {
      return "";
    }
  };

  const sized = (of: Element): string => {
    const box = of.getBoundingClientRect();

    return `${box.width} ${box.height}`;
  };

  const apart = (
    property: string,
    pseudos: ReadonlyArray<string | null>,
    box: boolean,
  ): boolean => {
    const declared = element("t");
    const control = element("c");

    if (declared === null || control === null) return false;

    const values = pseudos.some(
      (pseudo) => valueOf(declared, pseudo, property) !== valueOf(control, pseudo, property),
    );

    return values || (box && sized(declared) !== sized(control));
  };

  const parsed = (probe: Probe): boolean => {
    if (probe.property === "selector") return CSS.supports(`selector(${probe.text})`);

    style.cssText = "";
    style.setProperty(probe.property, probe.text);

    return (
      CSS.supports(probe.property, probe.text) && style.getPropertyValue(probe.property) !== ""
    );
  };

  const computed = (probe: Probe): boolean => {
    if (probe.property === "selector") {
      staged(probe.markup, `${probe.rules}${probe.text}{--m:1}`);

      return apart("--m", [null], false);
    }

    staged(
      probe.markup,
      `#t::before,#c::before{content:"x"}${probe.rules}#t,#t::before{${probe.property}:${probe.text}}`,
    );

    return apart(probe.property, [null, "::before"], true);
  };

  // Interest is shown a task or more after focus: some frames go by before the two are compared.
  const frames = async (count: number): Promise<void> => {
    for (let left = count; left > 0; left -= 1) {
      await new Promise((resolve) => {
        requestAnimationFrame(resolve);
      });
    }
  };

  const named: Array<string> = [];

  for (const one of asked.named) {
    staged(one.markup, one.rules);

    const focused = one.focus === undefined ? null : element(one.focus);

    if (focused instanceof HTMLElement) {
      focused.focus();
      await frames(20);
    }

    if (apart(one.property, [one.pseudo ?? null], false)) named.push(one.id);

    if (focused instanceof HTMLElement) focused.blur();
  }

  const ids = asked.probes.map((probe) => ({
    id: `${probe.name}|${probe.property}|${probe.text}`,
    reads: parsed(probe),
    computes: computed(probe),
  }));

  sheet.remove();
  host.remove();

  return {
    reads: ids.flatMap((one) => (one.reads ? [one.id] : [])),
    computes: ids.flatMap((one) => (one.computes ? [one.id] : [])),
    named,
  };
};
