// What an ordinary design system writes that the property table once refused: a dialog over a
// blurred backdrop, a data table, a skeleton that shimmers, a text cut after some lines, a
// header that sticks, a gallery on a grid. Each look is held to the rules it compiles to, and
// each constructor to what it refuses.
import { describe, expect, it } from "vitest";

import * as Cond from "../src/Cond.ts";
import * as Css from "../src/Css.ts";
import * as Look from "../src/Look.ts";
import * as Sheet from "../src/Sheet.ts";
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
      overflowY: "auto",
      scrollbarGutter: "stable",
      "::backdrop": {
        backgroundColor: Css.rgb(0, 0, 0, 0.4),
        backdropFilter: Css.filter({ blur: "8px", saturate: 1.8 }),
      },
    });

    expect(declared(dialog)).toEqual([
      // Safari before 18 reads the prefixed name alone.
      "::backdrop-webkit-backdrop-filter:blur(8px) saturate(1.8);backdrop-filter:blur(8px) saturate(1.8)",
      "::backdropbackground-color:rgb(0 0 0/.4)",
      "max-inline-size:min(90vw,32rem)",
      "overflow-y:auto",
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

    const row = Look.make({ backgroundColor: { rest: "transparent", [Cond.even]: "#fafafa" } });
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
    const shimmer = Look.keyframes({
      from: { backgroundPosition: Css.xy("200%", 0) },
      to: { backgroundPosition: Css.xy("-200%", 0) },
    });

    const skeleton = Look.make({
      backgroundImage: Css.linearGradient(
        "90deg",
        ["#eee", "0%"],
        ["#f8f8f8", "50%"],
        ["#eee", "100%"],
      ),
      backgroundSize: Css.xy("200%", "100%"),
      backgroundRepeat: "no-repeat",
      animationName: shimmer,
      animationDuration: "1.5s",
      animationIterationCount: "infinite",
    });

    const css = Sheet.css(skeleton);

    expect(css).toContain("background-size:200% 100%");
    expect(css).toContain("background-repeat:no-repeat");
    expect(css).toMatch(
      /@keyframes \w+\{from\{background-position:200% 0\}to\{background-position:-200% 0\}\}/,
    );
  });

  it("a text cut after three lines", () => {
    const clamped = Look.make({ display: "-webkit-box", lineClamp: 3, overflow: "hidden" });

    expect(declared(clamped)).toEqual([
      // Every browser reads the prefixed name, with the box's direction beside it.
      "-webkit-box-orient:vertical;-webkit-line-clamp:3;line-clamp:3",
      "display:-webkit-box",
      "overflow:hidden",
    ]);
    expect(declared(Look.make({ lineClamp: "none" }))).toEqual([
      "-webkit-line-clamp:none;line-clamp:none",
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

    const thumb = Look.make({
      objectFit: "cover",
      objectPosition: "center",
      filter: {
        rest: "none",
        [Cond.hover]: Css.filter({
          brightness: 1.1,
          dropShadow: { y: "2px", blur: "4px", color: "#00000040" },
        }),
      },
    });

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

  it("a heading with a shadow, and one painted with a gradient", () => {
    const heading = Look.make({
      textShadow: Css.textShadow(
        { y: "1px", blur: "2px", color: "#0003" },
        { x: "-1px", color: "#fff" },
      ),
      backgroundClip: "text",
      color: "transparent",
    });

    expect(declared(heading)).toEqual([
      // `text` is read under the prefixed name by every browser.
      "-webkit-background-clip:text;background-clip:text",
      "color:transparent",
      "text-shadow:0 1px 2px #0003,-1px 0 0 #fff",
    ]);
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
      'InvalidValue Css.filter: "-1px" is not taken. It takes 0 or more.',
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
      "a text's shadow with a negative blur",
      () => Css.textShadow({ blur: "-2px", color: "#000" }),
      'InvalidValue Css.textShadow: "-2px" is not taken. It takes 0 or more.',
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

  it("a key takes the kind made for it and no other", () => {
    const make = untyped(Look.make);

    expect(thrown(() => make({ textShadow: Css.shadow({ color: "#000" }) }))).toBe(
      'InvalidValue textShadow: a shadow is not taken. It takes a textShadow, "none".',
    );
    expect(thrown(() => make({ filter: "blur(4px)" }))).toBe(
      'InvalidValue filter: "blur(4px)" is not taken. It takes a filter, "none".',
    );
    expect(thrown(() => make({ gridColumnEnd: "span 2" }))).toBe(
      'InvalidValue gridColumnEnd: "span 2" is not taken. It takes a number, a span, "auto".',
    );
    expect(thrown(() => make({ lineClamp: 0 }))).toBe(
      "InvalidValue lineClamp: 0 is not taken. It takes a whole number, 1 or more.",
    );
  });
});
