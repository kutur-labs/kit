// What an ordinary design system writes that the property table once refused: a dialog over a
// blurred backdrop, a data table, a skeleton that shimmers, a text cut after some lines, a
// header that sticks, a gallery on a grid. Each look is held to the rules it compiles to, and
// each constructor to what it refuses.
import { describe, expect, it } from "vitest";

import * as Cond from "../src/Cond.ts";
import * as Css from "../src/Css.ts";
import * as Look from "../src/Look.ts";
import * as Motion from "../src/Motion.ts";
import * as Part from "../src/Part.ts";
import * as Recipe from "../src/Recipe.ts";
import * as Sheet from "../src/Sheet.ts";
import * as Surface from "../src/Surface.ts";
import * as Token from "../src/Token.ts";
import { animated } from "./animated.ts";
import { thrown } from "./thrown.ts";
import { untyped } from "./untyped.ts";

// The declarations of a look, sorted: a class's name is a hash, and no test of this file is
// about one.
const declared = (look: Look.Any): ReadonlyArray<string> =>
  [...Sheet.css(look).matchAll(/\.\w+([^{]*)\{([^}]*)\}/g)]
    .map(([, selector = "", body = ""]) => `${selector}${body}`)
    .sort();

describe("a design system's looks", () => {
  it("a dialog over a blurred backdrop", () => {
    const dialog = Look.make({
      position: "fixed",
      maxInlineSize: Css.min("90vw", "32rem"),
      overflowBlock: "auto",
      scrollbarGutter: "stable",
      "::backdrop": Look.merge(
        Surface.decor({ fill: Css.rgb(0, 0, 0, 0.4) }),
        Look.make({ backdropFilter: Css.filter({ blur: "8px" }) }),
      ),
    });

    expect(declared(dialog)).toEqual([
      // Safari before 18 reads the prefixed name alone.
      "::backdrop-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)",
      "::backdropbackground-color:rgb(0 0 0/.4)",
      "max-inline-size:min(90vw,32rem)",
      "overflow-block:auto",
      "position:fixed",
      "scrollbar-gutter:stable",
    ]);
  });

  it("a data table with striped rows and a header that sticks", () => {
    const table = Look.make({
      borderCollapse: "collapse",
      borderSpacing: 0,
      tableLayout: "fixed",
      captionSide: "bottom",
    });

    const row = Surface.decor({ fill: { rest: "transparent", [Cond.even]: "#fafafa" } });
    const head = Look.make({ position: "sticky", insetBlockStart: 0, zIndex: 1 });

    expect(declared(table)).toEqual([
      "border-collapse:collapse",
      "border-spacing:0",
      "caption-side:bottom",
      "table-layout:fixed",
    ]);
    expect(declared(row)).toEqual([
      ":where(:nth-child(even))background-color:#fafafa",
      "background-color:transparent",
    ]);
    expect(declared(head)).toEqual(["inset-block-start:0", "position:sticky", "z-index:1"]);
  });

  it("a skeleton that shimmers", () => {
    // A fill's keys are a Surface's: no keyframes write them (S1, S7). The band moves instead.
    const shimmer = {
      from: { translate: Css.xy("-100%", 0) },
      to: { translate: Css.xy("100%", 0) },
    } as const;

    const skeleton = Look.merge(
      Surface.decor({
        image: Css.linearGradient("90deg", ["#eee", "0%"], ["#f8f8f8", "50%"], ["#eee", "100%"]),
        size: Css.xy("200%", "100%"),
        repeat: "no-repeat",
      }),
      animated({
        animationName: Motion.keyframes(shimmer, { reduced: "none" }),
        animationDuration: "1.5s",
        animationIterationCount: "infinite",
      }),
    );

    const css = Sheet.css(skeleton);

    expect(css).toContain("background-size:200% 100%");
    expect(css).toContain("background-repeat:no-repeat");
    expect(css).toMatch(/@keyframes \w+\{from\{translate:-100% 0\}to\{translate:100% 0\}\}/);
    expect(
      thrown(() => untyped(Motion.keyframes)({ from: { backgroundPosition: "0 0" } })),
    ).toMatch(/the key "backgroundPosition" is not taken\. It is written by a Surface/);
    // Round c3: a row that flashes yellow as it updates was sent to a Surface, which a frame
    // takes none of.
    expect(thrown(() => untyped(Motion.keyframes)({ from: { backgroundColor: "#fef08a" } }))).toBe(
      'InvalidValue Motion.keyframes: the key "backgroundColor" is not taken. Keyframes change no fill: a fill that changes is a Surface\'s state, its fill by condition, with Motion.fade("backgroundColor", t).',
    );
  });

  it("a text cut after three lines", () => {
    const clamped = Look.make({
      display: "-webkit-box",
      boxOrient: "block-axis",
      lineClamp: 3,
      overflow: "hidden",
    });

    // Every browser reads the prefixed names. The box's direction is a key of its own.
    expect(declared(clamped)).toEqual([
      "-webkit-box-orient:block-axis",
      "-webkit-line-clamp:3",
      "display:-webkit-box",
      "overflow:hidden",
    ]);
    expect(declared(Look.make({ lineClamp: "none" }))).toEqual(["-webkit-line-clamp:none"]);
    // Round 2: `lineClamp` wrote the direction too, so a look of both keys had two rules of
    // `-webkit-box-orient` and the later one was drawn.
    expect(declared(Look.make({ lineClamp: 2, boxOrient: "inline-axis" }))).toEqual([
      "-webkit-box-orient:inline-axis",
      "-webkit-line-clamp:2",
    ]);
  });

  it("a gallery on a grid, with an item that spans two tracks", () => {
    const gallery = Look.make({
      display: "grid",
      gridTemplateColumns: Css.tracks([Css.minmax("12rem", "1fr")], "auto-fill"),
      gridAutoRows: "10rem",
      gridAutoFlow: "row dense",
    });

    const wide = Look.make({ gridColumnEnd: Css.span(2), gridRowStart: 1 });

    // An image's filter is a decor's: it draws no text.
    const thumb = Look.merge(
      Surface.decor({
        filter: {
          rest: "none",
          [Cond.hover]: Css.filter({
            brightness: 1.1,
            dropShadow: { y: "2px", blur: "4px", color: "#00000040" },
          }),
        },
      }),
      Look.make({ objectFit: "cover", objectPosition: "center" }),
    );

    expect(declared(gallery)).toEqual([
      "display:grid",
      "grid-auto-flow:row dense",
      "grid-auto-rows:10rem",
      "grid-template-columns:repeat(auto-fill,minmax(12rem,1fr))",
    ]);
    expect(declared(wide)).toEqual(["grid-column-end:span 2", "grid-row-start:1"]);
    expect(declared(thumb)).toEqual([
      ":where(:hover)filter:brightness(1.1) drop-shadow(0 2px 4px #00000040)",
      "filter:none",
      "object-fit:cover",
      "object-position:center",
    ]);
  });

  // An edge drawn inside the box and a shadow outside it are two layers of one `boxShadow`:
  // a layer that lost its `inset` would be drawn outside, around the box.
  it("a box's shadow: an inset edge, an outer shadow, and the two as layers", () => {
    const edge = Css.shadow({ inset: true, spread: "1px", color: "#0003" });
    const lifted = Css.shadow({ inset: false, y: "2px", blur: "4px", color: "#0003" });

    expect(declared(Look.make({ boxShadow: edge }))).toEqual(["box-shadow:inset 0 0 0 1px #0003"]);
    expect(declared(Look.make({ boxShadow: lifted }))).toEqual(["box-shadow:0 2px 4px 0 #0003"]);
    expect(declared(Look.make({ boxShadow: Css.shadows(edge, lifted) }))).toEqual([
      "box-shadow:inset 0 0 0 1px #0003,0 2px 4px 0 #0003",
    ]);
  });

  // S6: text clipped to a background has no single color to check: Surface.textFill paints it
  // in one, and no fill takes `text`.
  it("a heading with a shadow, and one painted in a fill of one color", () => {
    const heading = Look.merge(
      Surface.textFill({ fill: "#102030" }),
      Look.make({
        textShadow: Css.textShadow(
          { y: "1px", blur: "2px", color: "#0003" },
          { x: "-1px", color: "#fff" },
        ),
      }),
    );

    expect(declared(heading)).toEqual([
      "color:#102030",
      "text-shadow:0 1px 2px #0003,-1px 0 0 #fff",
    ]);
    expect(thrown(() => untyped(Surface.decor)({ clip: "text" }))).toBe(
      'InvalidValue Surface.decor: clip: "text" is not taken. Text clipped to a background has no single color to check: Surface.textFill paints it in one.',
    );
  });
});

describe("what the new values compile to", () => {
  // A filter applies its functions in turn: a blur of a saturated picture is not the same
  // picture as a saturated blur.
  it("a filter's functions in the order they are written, which is no order of their names", () => {
    const look = Surface.decor({
      filter: Css.filter({ saturate: 1.8, blur: "8px", hueRotate: "90deg", brightness: 1.2 }),
    });

    expect(declared(look)).toEqual([
      "filter:saturate(1.8) blur(8px) hue-rotate(90deg) brightness(1.2)",
    ]);
  });

  // A sum is no value where a function's argument goes: `blur(1px + 2px)` is dropped.
  it("a sum in a filter in a calc of its own, and none in a text's shadow", () => {
    const look = Surface.decor({
      filter: Css.filter({
        blur: Css.plus("1px", "2px"),
        hueRotate: Css.plus("10deg", "20deg"),
        dropShadow: { x: Css.plus("1px", "2px"), color: "#000000" },
      }),
    });

    expect(declared(look)).toEqual([
      "filter:blur(calc(1px + 2px)) hue-rotate(calc(10deg + 20deg)) drop-shadow(calc(1px + 2px) 0 0 #000)",
    ]);
    // A text's shadow takes literals alone, which the bound of its reach reads (round c3 P3).
    expect(() => untyped(Css.textShadow)({ x: Css.plus("1px", "2px"), color: "#000000" })).toThrow(
      "A text's shadow takes an offset of at most 2px or 0.15em, written as a literal: a shadow farther from its glyphs is painted over the line before, in a color the contrast check does not read there.",
    );
  });

  it("a text's shadows of a hex color, a composed one and a token, the first on top", () => {
    const ink = Token.vars("kindsTestInk", { shade: "#000001" });

    const look = Look.make({
      textShadow: Css.textShadow(
        { y: "1px", color: "#000000" },
        { x: "2px", color: Css.rgb(0, 0, 0, 0.5) },
        { blur: "3px", color: ink.shade },
      ),
    });

    expect(declared(look).map((rule) => rule.replace(/var\([^)]*\)/, "var()"))).toEqual([
      "text-shadow:0 1px 0 #000,2px 0 0 rgb(0 0 0/.5),0 0 3px var()",
    ]);
  });

  // Every browser reads `background-clip` unprefixed for a box; `text` alone needs the prefix.
  it("backgroundClip of a box under its own name alone", () => {
    const boxes = [
      Surface.decor({ clip: "border-box" }),
      Surface.decor({ clip: "padding-box" }),
      Surface.decor({ clip: "content-box" }),
    ];

    expect(boxes.flatMap(declared)).toEqual([
      "background-clip:border-box",
      "background-clip:padding-box",
      "background-clip:content-box",
    ]);
  });

  it("the tracks a grid adds: one size, a share, a track between two sizes, a list in turn", () => {
    const sizes = [
      Look.make({ gridAutoRows: "10rem" }),
      Look.make({ gridAutoRows: Css.tracks(["1fr"]) }),
      Look.make({ gridAutoRows: Css.minmax("2rem", "auto") }),
      Look.make({
        gridAutoColumns: Css.tracks(["1fr", "2rem", Css.minmax("1rem", "max-content")]),
      }),
    ];

    expect(sizes.flatMap(declared)).toEqual([
      "grid-auto-rows:10rem",
      "grid-auto-rows:1fr",
      "grid-auto-rows:minmax(2rem,auto)",
      "grid-auto-columns:1fr 2rem minmax(1rem,max-content)",
    ]);
  });

  it("a gutter on both edges, a place by two lengths, and the space between cells by two", () => {
    const look = Look.make({
      scrollbarGutter: "stable both-edges",
      // A place before the box's start is a place: `object-position` reads a negative length.
      objectPosition: Css.xy("-10px", "20%"),
      borderSpacing: Css.xy("2px", "4px"),
    });

    expect(declared(look)).toEqual([
      "border-spacing:2px 4px",
      "object-position:-10px 20%",
      "scrollbar-gutter:stable both-edges",
    ]);
  });
});

describe("what the port of the components asked for", () => {
  it("scale by two factors, an underline's offset and a context menu's cursor", () => {
    const mirrored = Look.make({
      scale: { rest: 1, [Cond.rtl]: Css.factors(-1, 1) },
      textUnderlineOffset: "0.2em",
      cursor: "context-menu",
    });

    expect(declared(mirrored)).toEqual([
      ":where(:dir(rtl))scale:-1 1",
      "cursor:context-menu",
      "scale:1",
      "text-underline-offset:.2em",
    ]);
  });

  it("refuses a factor that is no number, and factors where a key takes one number", () => {
    expect(thrown(() => untyped(Css.factors)("1px", 1))).toBe(
      'InvalidValue Css.factors: "1px" is not taken. It takes a number.',
    );
    expect(thrown(() => untyped(Look.make)({ opacity: Css.factors(1, 1) }))).toBe(
      "InvalidValue opacity: a factors is not taken. It takes a number, a percentage.",
    );
  });

  it("a custom property a part writes in some states only is read with what it is otherwise", () => {
    const facts = Part.facts({
      vars: { anchorWidth: ["length", "0px"], origin: ["position", "center"], gap: "length" },
    });

    const popup = Recipe.make(Part.make("popup", facts, {}), {
      base: Look.make({
        minInlineSize: Css.max("12rem", Css.plus(facts.vars.anchorWidth, "0.5rem")),
        transformOrigin: facts.vars.origin,
        rowGap: facts.vars.gap,
      }),
    });

    expect(
      [...Sheet.css(popup).matchAll(/\{([^{}]*)\}/g)].map(([, body = ""]) => body).sort(),
    ).toEqual([
      "min-inline-size:max(12rem,var(--anchor-width,0px) + .5rem)",
      "row-gap:var(--gap)",
      "transform-origin:var(--origin,center)",
    ]);
  });

  it("refuses what a part's custom property is otherwise where its kind does not take it", () => {
    expect(thrown(() => untyped(Part.facts)({ vars: { anchorWidth: ["length", "wide"] } }))).toBe(
      'InvalidValue Part.facts: "wide" is not taken. It takes a length.',
    );
  });
});

describe("what the rest of the components asked for", () => {
  it("a dot under today's number, and a cut out of a stacked avatar", () => {
    const today = Look.merge(
      Surface.decor({
        image: Css.radialGradient(
          ["50%", Css.minus("100%", "0.25rem")],
          ["currentColor", "0.09375rem"],
          ["transparent", "0.125rem"],
        ),
      }),
      Surface.mask({
        because: "a probe of what a mask draws",
        image: Css.radialGradient(["-8px", "50%"], "transparent", "#000"),
      }),
    );

    expect(declared(today)).toEqual([
      "background-image:radial-gradient(circle at 50% calc(100% - .25rem),currentColor .09375rem,transparent .125rem)",
      "mask-image:radial-gradient(circle at -8px 50%,transparent,#000)",
    ]);
  });

  it("refuses a gradient's centre that is no length", () => {
    expect(thrown(() => untyped(Css.radialGradient)(["center", "50%"], "#000", "#fff"))).toBe(
      'InvalidValue Css.radialGradient: "center" is not taken. It takes a length.',
    );
  });

  it("a sheet's padding past what the screen's edge covers", () => {
    const sheet = Look.make({
      paddingBlockEnd: Css.max("1.5rem", Css.env("safe-area-inset-bottom")),
      paddingBlockStart: Css.plus("1rem", Css.env("safe-area-inset-top", "0.5rem")),
    });

    expect(declared(sheet)).toEqual([
      "padding-block-end:max(1.5rem,env(safe-area-inset-bottom,0px))",
      "padding-block-start:calc(1rem + env(safe-area-inset-top,.5rem))",
    ]);
  });

  it("refuses a name the browser's surroundings do not have", () => {
    expect(thrown(() => untyped(Css.env)("viewport-inset-height"))).toBe(
      'InvalidValue Css.env: "viewport-inset-height" is not taken. It takes one of safe-area-inset-top, safe-area-inset-right, safe-area-inset-bottom, safe-area-inset-left, keyboard-inset-top, keyboard-inset-right, keyboard-inset-bottom, keyboard-inset-left, keyboard-inset-width, keyboard-inset-height, titlebar-area-x, titlebar-area-y, titlebar-area-width, titlebar-area-height.',
    );
  });

  it("a popover kept in the top layer while it leaves, and an underline in another color", () => {
    const kept = Look.merge(
      Motion.transitions(
        Motion.discrete(Css.props("display", "overlay"), "100ms"),
        Motion.fade("textDecorationColor", "100ms"),
      ),
      Look.make({
        textDecorationColor: { rest: "#999", [Cond.hover]: "#666" },
        overflowClipMargin: "4px",
      }),
    );

    expect(declared(kept)).toEqual([
      ":where(:hover)text-decoration-color:#666",
      "overflow-clip-margin:4px",
      "text-decoration-color:#999",
      "transition-behavior:allow-discrete,allow-discrete,normal",
      "transition-duration:100ms,100ms,100ms",
      "transition-property:display,overlay,text-decoration-color",
      "transition-timing-function:ease,ease,ease",
    ]);
  });

  it("refuses a property a transition cannot name", () => {
    expect(thrown(() => untyped(Css.props)("opacity", "underlay"))).toBe(
      'InvalidValue Css.props: "underlay" is not taken. It takes the keys a look sets, a token, and width, height, top, right, bottom, left, overlay, scroll-position, contents.',
    );
  });

  it("a scroller's content, its inherited bound and the cursors of a scrub area", () => {
    const scroller = Look.make({
      display: "flow-root",
      maxBlockSize: "inherit",
      maxInlineSize: "inherit",
      cursor: { rest: "ew-resize", [Cond.disabled]: "auto" },
    });

    expect(declared(scroller)).toEqual([
      ":where(:disabled)cursor:auto",
      "cursor:ew-resize",
      "display:flow-root",
      "max-block-size:inherit",
      "max-inline-size:inherit",
    ]);
    expect(declared(Look.make({ cursor: "ns-resize" }))).toEqual(["cursor:ns-resize"]);
  });

  it("a corner a popup grows from until its positioner names the point", () => {
    const facts = Part.facts({ vars: { transformOrigin: ["position", "top left"] } });

    const popup = Recipe.make(Part.make("popup", facts, {}), {
      base: Look.merge(
        Look.make({ transformOrigin: facts.vars.transformOrigin }),
        Surface.mask({ because: "a probe of what a mask draws", position: "bottom right" }),
      ),
    });

    expect(
      [...Sheet.css(popup).matchAll(/\{([^{}]*)\}/g)].map(([, body = ""]) => body).sort(),
    ).toEqual(["mask-position:bottom right", "transform-origin:var(--transform-origin,top left)"]);
  });

  it("a look less a key its part writes inline, and less one longhand of a group", () => {
    const base = Look.make({ userSelect: "none", paddingInline: "4px", color: "#111" });

    expect(declared(Look.omit(base, ["userSelect"]))).toEqual(["color:#111", "padding-inline:4px"]);
    expect(declared(Look.omit(base, ["paddingInlineEnd", "color"]))).toEqual([
      "-webkit-user-select:none;user-select:none",
      "padding-inline-start:4px",
    ]);
    expect(declared(Look.omit(base, ["paddingInline", "userSelect"]))).toEqual(["color:#111"]);
  });

  it("refuses to take a key off a look that does not set it", () => {
    expect(thrown(() => untyped(Look.omit)(Look.make({ color: "#111" }), ["opacity"]))).toBe(
      "InvalidValue Look.omit: opacity is not taken. It takes keys the look sets.",
    );
  });
});

describe("Css.filter, Css.textShadow and Css.span refuse", () => {
  const filter = untyped(Css.filter);

  it.each([
    [
      "a filter with no function",
      () => filter({}),
      'InvalidValue Css.filter: a filter with no function is not taken. A filter has a function: for none, the key takes "none".',
    ],
    [
      "a function no filter has",
      () => filter({ glow: 1 }),
      'InvalidValue Css.filter: "glow" is not taken. A filter has blur, brightness, contrast, saturate, grayscale, invert, sepia, hueRotate and dropShadow.',
    ],
    [
      "a negative blur",
      () => filter({ blur: "-1px" }),
      'InvalidValue Css.filter: "-1px" is not taken. It takes a length that is no percentage, 0 or more.',
    ],
    [
      "an amount that is no number",
      () => filter({ brightness: "110%" }),
      'InvalidValue Css.filter: "110%" is not taken. It takes a number.',
    ],
    [
      "a hue that is no angle",
      () => filter({ hueRotate: 90 }),
      "InvalidValue Css.filter: 90 is not taken. It takes an angle.",
    ],
    [
      // A browser drops a filter with a negative amount.
      "a negative amount",
      () => filter({ brightness: -1 }),
      "InvalidValue Css.filter: -1 is not taken. It takes 0 or more.",
    ],
    [
      "a drop shadow with a negative blur",
      () => filter({ dropShadow: { blur: "-1px", color: "#000" } }),
      'InvalidValue Css.filter: "-1px" is not taken. It takes a length that is no percentage, 0 or more.',
    ],
    [
      "a drop shadow with a spread",
      () => filter({ dropShadow: { spread: "1px", color: "#000" } }),
      'InvalidValue Css.filter: "spread" is not taken. A drop shadow has x, y, blur and color, and no spread or inset, which are a box\'s (Css.shadow).',
    ],
    [
      // The types refuse it (test/messages/errs.ts): left unread, the shadow was drawn without it.
      "a text's shadow with a spread",
      () => untyped(Css.textShadow)({ spread: "1px", color: "#000" }),
      "InvalidValue Css.textShadow: \"spread\" is not taken. A text's shadow has x, y, blur and color, and no spread or inset, which are a box's (Css.shadow).",
    ],
    [
      "a text's shadow with no layer",
      () => untyped(Css.textShadow)(),
      'InvalidValue Css.textShadow: a text shadow with no layer is not taken. A text shadow has a layer: for none, the key takes "none".',
    ],
    [
      "a box's shadow with a field it does not have",
      () => untyped(Css.shadow)({ sprad: "1px", color: "#000" }),
      'InvalidValue Css.shadow: "sprad" is not taken. A shadow has inset, x, y, blur, spread and color.',
    ],
    [
      "a text's shadow with a negative blur",
      () => untyped(Css.textShadow)({ blur: "-2px", color: "#000" }),
      'InvalidValue Css.textShadow: "-2px" is not taken. It takes a length that is no percentage, 0 or more.',
    ],
    [
      "a span of no track",
      () => Css.span(0),
      "InvalidValue Css.span: 0 is not taken. It takes a whole number of tracks, 1 or more.",
    ],
    [
      "a span of half a track",
      () => Css.span(1.5),
      "InvalidValue Css.span: 1.5 is not taken. It takes a whole number of tracks, 1 or more.",
    ],
  ])("%s", (_, run, refusal) => {
    expect(thrown(run)).toBe(refusal);
  });

  // Each is a declaration a browser drops.
  it.each([
    [
      "a negative space between cells",
      { borderSpacing: "-2px" },
      'InvalidValue borderSpacing: "-2px" is not taken. It takes a length that is no percentage, 0 or more.',
    ],
    [
      "a negative space between cells, as one of two",
      { borderSpacing: Css.xy("2px", "-0.5px") },
      'InvalidValue borderSpacing: "-.5px" is not taken. It takes a length that is no percentage, 0 or more.',
    ],
    [
      "negative spacing after a nested radius",
      { borderSpacing: Css.xy(Css.innerRadius("8px", "2px"), "-999px") },
      'InvalidValue borderSpacing: "-999px" is not taken. It takes a length that is no percentage, 0 or more.',
    ],
    [
      "percentage spacing after a rounded length",
      { borderSpacing: Css.xy(Css.round("8px", "2px", "up"), "50%") },
      'InvalidValue borderSpacing: "50%" is not taken. It takes a length that is no percentage, 0 or more.',
    ],
    [
      "a negative size of an added track",
      { gridAutoRows: "-1px" },
      'InvalidValue gridAutoRows: "-1px" is not taken. It takes 0 or more.',
    ],
    [
      "added tracks that repeat",
      { gridAutoColumns: Css.tracks(["1fr"], 2) },
      "InvalidValue gridAutoColumns: a repeat of tracks is not taken. It takes its tracks written out: Css.tracks with no count. A browser reads repeat() in gridTemplateRows and gridTemplateColumns alone.",
    ],
    [
      "a gutter on both edges that is not stable",
      { scrollbarGutter: "both-edges" },
      'InvalidValue scrollbarGutter: "both-edges" is not taken. It takes "auto", "stable", "stable both-edges".',
    ],
    [
      "a place written as text",
      { objectPosition: "10% 20%" },
      'InvalidValue objectPosition: "10% 20%" is not taken. It takes a position, a pair, a length.',
    ],
  ])("a look with %s", (_, fields, refusal) => {
    expect(thrown(() => untyped(Look.make)(fields))).toBe(refusal);
  });

  // A calculation's number is no build's to know: the two of a pair are held where they are text.
  it("takes a pair whose lengths are calculated, for a key that reads none below 0", () => {
    const look = Look.make({
      borderSpacing: Css.xy(Css.minus("2px", "4px"), Css.max("-1px", "0px")),
    });

    expect(declared(look)).toEqual(["border-spacing:calc(2px - 4px) max(-1px,0px)"]);
  });

  it("a key takes the kind made for it and no other", () => {
    const make = untyped(Look.make);

    expect(thrown(() => make({ textShadow: Css.shadow({ color: "#000" }) }))).toBe(
      'InvalidValue textShadow: a shadow is not taken. It takes a textShadow, "none".',
    );
    expect(thrown(() => make({ filter: "blur(4px)" }))).toBe(
      'InvalidValue filter: "blur(4px)" is not taken. It takes a filter, a url, "none".',
    );
    expect(thrown(() => make({ gridColumnEnd: "span 2" }))).toBe(
      'InvalidValue gridColumnEnd: "span 2" is not taken. It takes a span, an ident, a number, "auto".',
    );
    expect(thrown(() => make({ lineClamp: 0 }))).toBe(
      "InvalidValue lineClamp: 0 is not taken. It takes a whole number, 1 or more.",
    );
  });
});

describe("overflow and overscroll by the flow", () => {
  it("writes the logical keys and refuses the physical ones", () => {
    const css = Sheet.css(
      Look.make({ overflowInline: "hidden", overscrollBehaviorBlock: "contain" }),
    );

    expect(css).toContain("{overflow-inline:hidden}");
    expect(css).toContain("{overscroll-behavior-block:contain}");

    expect(
      [
        ["overflowX", "overflowInline"],
        ["overflowY", "overflowBlock"],
        ["overscrollBehaviorX", "overscrollBehaviorInline"],
        ["overscrollBehaviorY", "overscrollBehaviorBlock"],
      ].map(([key]) => thrown(() => untyped(Look.make)({ [key ?? ""]: "auto" }))),
    ).toEqual([
      expect.stringContaining('the key "overflowX" is not taken. Write overflowInline.'),
      expect.stringContaining('the key "overflowY" is not taken. Write overflowBlock.'),
      expect.stringContaining(
        'the key "overscrollBehaviorX" is not taken. Write overscrollBehaviorInline.',
      ),
      expect.stringContaining(
        'the key "overscrollBehaviorY" is not taken. Write overscrollBehaviorBlock.',
      ),
    ]);
  });
});
