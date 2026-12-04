// The stylesheet's text: what each look comes to as CSS, and how the rules are laid out. Names
// are hashes of content, so the expected text is written with each name cut to what tells it
// apart: a class to its key, a custom property to the order it first appears in.

import { beforeEach, describe, expect, it } from "@effect/vitest";

import * as Cond from "../src/Cond.ts";
import * as Css from "../src/Css.ts";
import * as Look from "../src/Look.ts";
import * as Part from "../src/Part.ts";
import * as Sheet from "../src/Sheet.ts";
import * as Token from "../src/Token.ts";
import { fresh } from "./fresh.ts";

const numbered = (text: string, pattern: RegExp, name: string): string => {
  const seen: Array<string> = [];

  return text.replaceAll(pattern, (found) => {
    if (!seen.includes(found)) seen.push(found);

    return `${name}${seen.indexOf(found) + 1}`;
  });
};

/** The stylesheet with every hashed name cut down. */
const sheet = (): string =>
  numbered(
    numbered(numbered(Sheet.css(), /--x[\da-z]{6}/g, "--t"), /--y[\da-z]{6}/g, "--d"),
    /\bk[\da-z]{6}\b/g,
    "k",
  )
    .replaceAll(/\.X[a-z]{7}\d[\da-z]{5}/g, ".X")
    .replaceAll(/\.M[a-z]{5}0/g, ".M")
    .replaceAll(/\.([a-z]+[A-Z]?)\d[\da-z]{5}/g, ".$1");

beforeEach(() => {
  fresh();
});

describe("an atom", () => {
  it("holds its key's whole cascade under one class, its steps in order at one specificity", () => {
    Look.make({
      color: ["#111111", Cond.hover("#222222"), Cond.state("disabled")("#333333")],
    });

    expect(sheet()).toBe(
      "@layer sc{.co{color:#111}.co:where(:hover){color:#222}.co:where([data-disabled]){color:#333}}",
    );
  });

  it("ranks a group below its longhands by a nested layer, whatever their order", () => {
    Look.make({ paddingInline: "1rem", paddingInlineStart: "2rem" });

    expect(sheet()).toBe(
      "@layer sc{.pds{padding-inline-start:2rem}@layer g{.pin{padding-inline:1rem}}}",
    );
  });

  it("draws a pseudo-element with longhands alone, each step before the pseudo-element", () => {
    Look.pseudo("::before", {
      content: Css.str("›"),
      paddingInline: "1px",
      opacity: [0, Cond.hover(1)],
    });

    expect(sheet()).toBe(
      "@layer sc{" +
        '.ctB::before{content:"›"}' +
        ".opB::before{opacity:0}" +
        ".pdeB::before{padding-inline-end:1px}.pdsB::before{padding-inline-start:1px}" +
        ".opB:where(:hover)::before{opacity:1}}",
    );
  });

  it("gives the same text for the same looks made in another order", () => {
    const first = () => Look.make({ color: "#111111", opacity: [1, Cond.reducedMotion(0)] });
    const second = () => Look.make({ gap: "1rem", display: ["grid", Cond.minWidth(40)("flex")] });

    first();
    second();

    const forward = Sheet.css();

    fresh();
    second();
    first();

    expect(Sheet.css()).toBe(forward);
  });
});

describe("a cascade with no value at rest", () => {
  it("declares nothing at rest, so the element keeps what it inherits", () => {
    Look.make({ visibility: [Cond.state("anchor-hidden")("hidden")] });

    expect(sheet()).toBe("@layer sc{.vi:where([data-anchor-hidden]){visibility:hidden}}");
  });

  it("shares a block when every step is under a query", () => {
    Look.make({ visibility: [Cond.forcedColors("hidden")] });
    Look.make({ color: [Cond.forcedColors(Css.system("Highlight"))] });

    expect(sheet()).toBe(
      "@layer sc{@media (forced-colors:active){.co{color:Highlight}.vi{visibility:hidden}}}",
    );
  });
});

describe("the opposite of a query", () => {
  it("is the query with `not`, for media and for @supports", () => {
    const calm = Cond.not(Cond.reducedMotion);
    const flat = Cond.not(Cond.supports("cornerShape", "squircle"));

    Look.make({ scale: [Cond.all(Cond.active, calm)(0.98)] });
    Look.make({ borderRadius: ["4px", flat("6px")] });

    expect(sheet()).toBe(
      "@layer sc{" +
        "@media not (prefers-reduced-motion:reduce){.sc:where(:active){scale:.98}}" +
        "@layer g{.rd{border-radius:4px}" +
        "@supports not (corner-shape:squircle){.rd{border-radius:6px}}}}",
    );
  });

  it("asks @supports for a composed value as it is written", () => {
    const timelines = Cond.supports("animationTimeline", Css.scroll());

    Look.make({ animationTimeline: ["auto", timelines(Css.scroll("self", "inline"))] });

    expect(sheet()).toBe(
      "@layer sc{.atl{animation-timeline:auto}" +
        "@supports (animation-timeline:scroll()){.atl{animation-timeline:scroll(self inline)}}}",
    );
  });

  it("reads a screen's density as a query of the page, which a token's default takes", () => {
    const device = Token.vars("sheetTestDevice", {
      hair: ["1px", Cond.minResolution(1.5)("0.5px")],
    });

    Look.make({ outlineWidth: device.hair });

    expect(sheet()).toBe(
      "@layer sc{:root{--t1:1px;@media (min-resolution:1.5dppx){--t1:.5px}}" +
        ".ow{outline-width:var(--t1)}}",
    );
  });
});

describe("a mark beside the element", () => {
  it("matches the marked element before or after it in one parent", () => {
    const indicator = Cond.mark("sheetTestIndicator");

    Look.make({
      backgroundColor: ["#111111", indicator.beside(Cond.not(Cond.hidden))("transparent")],
    });

    expect(sheet()).toBe(
      "@layer sc{.bg{background-color:#111}" +
        ".bg:where(.M:not([hidden])~*,:has(~.M:not([hidden]))){background-color:transparent}}",
    );
  });
});

describe("values of more than one part", () => {
  it("writes a duration for each property a transition names", () => {
    Look.make({
      transitionProperty: Css.props("color", "scale", "width", "left"),
      transitionDuration: [Css.durations("0s", "0s", "100ms", "0s"), Cond.hover("100ms")],
    });

    expect(sheet()).toBe(
      "@layer sc{.td{transition-duration:0s,0s,100ms,0s}" +
        ".tp{transition-property:color,scale,width,left}" +
        ".td:where(:hover){transition-duration:100ms}}",
    );
  });

  it("writes a pair, a cut rectangle, a gradient, a rounded length and a bounded track", () => {
    Look.make({
      translate: Css.xy("-50%", "-50%"),
      clipPath: Css.inset(0, "100%", 0, 0),
      maskImage: Css.linearGradient(
        "right",
        ["#000", Css.minus("100%", "1.5rem")],
        ["transparent", Css.minus("100%", "1px")],
      ),
      maskSize: Css.xy(Css.plus("100%", "2px"), "100%"),
      minBlockSize: Css.round(Css.times("2.25rem", 0.875), "2px"),
      gridTemplateColumns: Css.tracks(["auto", Css.minmax(0, "1fr")]),
      cornerShape: Css.superellipse(1.5),
    });

    expect(sheet()).toBe(
      "@layer sc{" +
        ".cp{clip-path:inset(0 100% 0 0)}" +
        ".gtc{grid-template-columns:auto minmax(0,1fr)}" +
        ".hn{min-block-size:round(2.25rem*.875,2px)}" +
        ".mi{mask-image:linear-gradient(to right,#000 calc(100% - 1.5rem),transparent calc(100% - 1px))}" +
        ".ms{mask-size:calc(100% + 2px) 100%}" +
        ".tl{translate:-50% -50%}" +
        "@layer g{.cs{corner-shape:superellipse(1.5)}}}",
    );
  });

  it("divides exactly, where a product would be a rounded decimal", () => {
    const radius = Token.vars("sheetTestCorner", { radius: "6px" }).radius;

    Look.make({ borderRadius: Css.times(Css.over(Css.times(radius, 5), 3), 1.5) });

    expect(sheet()).toBe(
      "@layer sc{:root{--t1:6px}@layer g{.rd{border-radius:calc(((var(--t1)*5)/3)*1.5)}}}",
    );
  });

  it("leaves out the sides of a cut rectangle that repeat the ones across", () => {
    Look.make({ clipPath: Css.inset(0) });

    expect(sheet()).toBe("@layer sc{.cp{clip-path:inset(0)}}");

    fresh();
    // A side left out between two that are written is the one across from it.
    Look.make({ clipPath: Css.inset("1px", "2px", undefined, "3px") });

    expect(sheet()).toBe("@layer sc{.cp{clip-path:inset(1px 2px 1px 3px)}}");
  });

  it("mixes in sRGB where asked, and smooths type by both prefixed names", () => {
    Look.make({
      color: Css.mix("#000000", 25, "transparent", "srgb"),
      fontSmoothing: "antialiased",
      fontFamily: Css.fontStack("system-ui", "-apple-system", "Segoe UI"),
    });

    expect(sheet()).toBe(
      "@layer sc{.co{color:color-mix(in srgb,#000 25%,transparent)}" +
        '.ff{font-family:system-ui,-apple-system,"Segoe UI"}' +
        ".fsm{-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale}}",
    );
  });
});

describe("steps under a query", () => {
  it("shares one block per query among the atoms whose last steps are under it", () => {
    Look.make({
      outlineStyle: ["none", Cond.forcedColors("solid")],
      outlineWidth: ["1px", Cond.forcedColors("2px")],
    });

    expect(sheet()).toBe(
      "@layer sc{.os{outline-style:none}.ow{outline-width:1px}" +
        "@media (forced-colors:active){.os{outline-style:solid}.ow{outline-width:2px}}}",
    );
  });

  it("gives one rule to the atoms that declare the same under one query", () => {
    Look.make({ opacity: [1, Cond.reducedMotion(0)] });
    Look.make({ opacity: [0.5, Cond.reducedMotion(0)] });

    expect(sheet()).toContain("@media (prefers-reduced-motion:reduce){.op,.op{opacity:0}}");
  });

  it("keeps a step in place when a later step of its cascade is not under a query", () => {
    Look.make({ color: ["#111111", Cond.forcedColors("#222222"), Cond.hover("#333333")] });

    expect(sheet()).toBe(
      "@layer sc{.co{color:#111}@media (forced-colors:active){.co{color:#222}}" +
        ".co:where(:hover){color:#333}}",
    );
  });

  it("orders the blocks of widths from narrow to wide, so the wider step wins", () => {
    Look.make({ display: ["block", Cond.minWidth(40)("flex"), Cond.minWidth(60)("grid")] });

    expect(sheet()).toBe(
      "@layer sc{.di{display:block}@media (min-width:40rem){.di{display:flex}}" +
        "@media (min-width:60rem){.di{display:grid}}}",
    );
  });

  it("keeps a wider step written first before the narrower one, as the cascade says", () => {
    Look.make({ display: ["block", Cond.minWidth(60)("grid"), Cond.minWidth(40)("flex")] });
    // Another atom's steps come in the blocks' order; they must not move the first atom's.
    Look.make({ opacity: [1, Cond.minWidth(40)(0.5), Cond.minWidth(60)(0)] });

    const text = sheet();

    expect(text.indexOf(".di{display:grid}")).toBeLessThan(text.indexOf(".di{display:flex}"));
    expect(text.indexOf(".op{opacity:.5}")).toBeLessThan(text.indexOf(".op{opacity:0}"));
  });
});

describe("conditions", () => {
  it("writes each condition as the selector or the rule it stands for", () => {
    const row = Cond.mark("row");

    Look.make({
      opacity: [
        0.6,
        row.within(Cond.hover)(1),
        row.after()(0.9),
        Cond.has(Cond.focusVisible)(1),
        Cond.aria("disabled", "true")(0.4),
        Cond.all(Cond.hover, Cond.not(Cond.state("side", "top")))(0.8),
        Cond.all(Cond.hoverable, Cond.active)(0.7),
        Cond.starting(0),
        Cond.supports("display", "grid")(0.5),
      ],
    });

    expect(sheet()).toBe(
      "@layer sc{.op{opacity:.6}" +
        ".op:where(.M:hover *){opacity:1}" +
        ".op:where(.M~*){opacity:.9}" +
        ".op:where(:has(:focus-visible)){opacity:1}" +
        '.op:where([aria-disabled="true"]){opacity:.4}' +
        '.op:where(:hover:not([data-side="top"])){opacity:.8}' +
        "@media (hover:hover){.op:where(:active){opacity:.7}}" +
        "@starting-style{.op{opacity:0}}" +
        "@supports (display:grid){.op{opacity:.5}}}",
    );
  });
});

describe("tokens", () => {
  const base = Token.vars("sheetBase", {
    ink: ["#111111", Cond.forcedColors(Css.system("CanvasText"))],
    unread: "#00ff00",
  });

  const role = Token.vars("sheetRole", { text: base.ink });

  it("declares a default once at the root with its steps, and no token nothing reads", () => {
    Look.make({ color: base.ink });

    expect(sheet()).toBe(
      "@layer sc{:root{--t1:#111;@media (forced-colors:active){--t1:CanvasText}}" +
        ".co{color:var(--t1)}}",
    );
  });

  it("keeps a default that reads a token where it is read, so a theme of that token reaches it", () => {
    Look.make({ color: role.text });

    expect(sheet()).toBe(
      "@layer sc{:root{--t1:#111;@media (forced-colors:active){--t1:CanvasText}}" +
        ".co{color:var(--t2,var(--t1))}}",
    );
  });

  it("sets a custom property per token of a theme, with the theme's steps", () => {
    Token.theme(base, { ink: ["#222222", Cond.hover("#333333")] });

    expect(sheet()).toBe(
      "@layer sc{:root{--t1:#111;@media (forced-colors:active){--t1:CanvasText}}" +
        ".X{--t1:#222}.X:where(:hover){--t1:#333}}",
    );
  });

  it("sets a theme's token under a condition alone, and leaves it as it is at rest", () => {
    Token.theme(base, { ink: [Cond.focusVisible("#444444")] });

    expect(sheet()).toBe(
      "@layer sc{:root{--t1:#111;@media (forced-colors:active){--t1:CanvasText}}" +
        ".X:where(:focus-visible){--t1:#444}}",
    );
  });

  it("registers a dynamic property a look reads, with its unit and its initial value", () => {
    const level = Token.dynamic("sheetLevel", "%", 25);

    Look.make({ inlineSize: level });

    expect(sheet()).toBe(
      "@layer sc{.wi{inline-size:var(--d1)}}" +
        '@property --d1{syntax:"<percentage>";inherits:true;initial-value:25%}',
    );
  });

  it("reads a dynamic rem as a number times 1rem, since a registered default takes no rem", () => {
    const space = Token.dynamic("sheetSpace", "rem", 2);

    Look.make({ rowGap: space, columnGap: Css.plus(space, "1px") });

    expect(sheet()).toBe(
      "@layer sc{.gc{column-gap:calc((var(--d1)*1rem) + 1px)}.gr{row-gap:calc(var(--d1)*1rem)}}" +
        '@property --d1{syntax:"<number>";inherits:true;initial-value:2}',
    );
  });

  it("reads a variable effect/ui/kit writes by kit's own name", () => {
    const placed = Part.facts({ vars: { anchorWidth: "length" } }).vars;

    Look.make({ maxInlineSize: Css.times(placed.anchorWidth, 2) });

    expect(sheet()).toBe("@layer sc{.wx{max-inline-size:calc(var(--anchor-width)*2)}}");
  });
});

describe("keyframes", () => {
  it("are written once under a name of their content, with the looks that play them", () => {
    const pop = Look.keyframes({ from: { opacity: 0, scale: 0.96 }, to: { opacity: 1 } });

    Look.make({ animationName: pop });
    Look.make({ animationName: ["none", Cond.hover(pop)] });

    const text = sheet();

    expect(text).toContain(".an{animation-name:k1}");
    expect(text).toContain(".an:where(:hover){animation-name:k1}");
    expect(text.endsWith("@keyframes k1{from{opacity:0;scale:.96}to{opacity:1}}")).toBe(true);
  });
});

describe("values", () => {
  it("writes each constructor as the CSS it stands for, in the fewest bytes", () => {
    const ink = Token.vars("sheetInk", { fg: "#FFFFFF" }).fg;

    Look.make({
      color: Css.mix(ink, 8, "transparent"),
      backgroundColor: Css.lightDark("#AABBCC", Css.rgb(0, 0, 0, 0.5)),
      inlineSize: Css.min("100%", Css.minus("20rem", Css.times("0.5rem", 2))),
      blockSize: Css.max("1px", "0.0625rem"),
      marginBlockStart: Css.times(Css.plus("1rem", "-0.25rem"), 0.5),
      boxShadow: Css.shadows(
        Css.shadow({ inset: true, spread: "1px", color: ink }),
        Css.shadow({ y: "8px", blur: "24px", color: Css.rgb(0, 0, 0) }),
      ),
      transitionProperty: Css.props("backgroundColor", "paddingInline"),
      transitionTimingFunction: Css.cubicBezier(0.2, 0, 0, 1),
      gridTemplateColumns: Css.tracks(["1fr", "auto"]),
      gridTemplateRows: Css.tracks(["2rem"], "auto-fill"),
      userSelect: "none",
    });

    const text = sheet();

    for (const declaration of [
      "color:color-mix(in oklab,var(--t1) 8%,transparent)",
      "background-color:light-dark(#abc,rgb(0 0 0/.5))",
      // An argument of `min()` is a calculation already, so it needs no `calc()` of its own.
      "inline-size:min(100%,20rem - (.5rem*2))",
      "block-size:max(1px,.0625rem)",
      "margin-block-start:calc((1rem + -.25rem)*.5)",
      "box-shadow:inset 0 0 0 1px var(--t1),0 8px 24px 0 rgb(0 0 0)",
      "transition-property:background-color,padding-inline",
      "transition-timing-function:cubic-bezier(.2,0,0,1)",
      "grid-template-columns:1fr auto",
      "grid-template-rows:repeat(auto-fill,2rem)",
      // Safari reads the prefixed name alone.
      "-webkit-user-select:none;user-select:none",
      ":root{--t1:#fff}",
    ]) {
      expect(text, declaration).toContain(declaration);
    }
  });
});

describe("the classes of the sheet", () => {
  it("names each class's property, a theme's by the custom property it sets", () => {
    const tone = Token.vars("sheetTone", { base: "#111111" });

    Look.make({ color: tone.base });
    Look.pseudo("::after", { opacity: 0 });
    Token.theme(tone, { base: "#222222" });

    expect(
      Sheet.atoms()
        .map(({ property, pseudo }) => `${property.replace(/--x[\da-z]{6}/, "--t")}${pseudo}`)
        .sort(),
    ).toEqual(["--t", "color", "opacity::after"]);
  });
});

describe("the values at rest", () => {
  it("share one rule among the classes that declare the same, before any class's steps", () => {
    Look.make({ color: ["#111111", Cond.hover("#222222")] });
    Look.make({ color: ["#111111", Cond.focusVisible("#333333")] });
    Look.make({ color: "#444444" });

    // Each class's steps stand after its value at rest, so the step wins where it applies.
    expect(sheet()).toMatch(
      /^@layer sc\{\.co,\.co\{color:#111\}\.co\{color:#444\}\.co:where\(:[a-z-]+\)\{color:#[23]{3}\}\.co:where\(:[a-z-]+\)\{color:#[23]{3}\}\}$/,
    );
  });

  it("are not shared between an element and a pseudo-element, whose rule an older browser may drop", () => {
    Look.make({ color: "#111111" });
    Look.pseudo("::backdrop", { color: "#111111" });

    expect(sheet()).toBe("@layer sc{.co{color:#111}.coD::backdrop{color:#111}}");
  });
});
