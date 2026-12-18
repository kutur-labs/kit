// What the types refuse of the functions test/functions.ts writes: every `@ts-expect-error` is a
// refusal, and an unused one is an error. test/functions.test.ts holds the same to the run.
import * as Cond from "../../src/Cond.ts";
import * as Css from "../../src/Css.ts";
import * as CustomFunction from "../../src/CustomFunction.ts";
import * as Geometry from "../../src/Geometry.ts";
import * as Look from "../../src/Look.ts";
import * as Surface from "../../src/Surface.ts";
import * as Token from "../../src/Token.ts";
import { probe } from "../functions.ts";

// @ts-expect-error -- F1 an alpha is from 0 to 1
Css.alpha("#102030", 2);

// @ts-expect-error -- F2 if() tests no state of the element
Css.when([[Cond.hover, "1px"]], "2px");

// @ts-expect-error -- F3 nor a type of media
Css.when([[Cond.print, "1px"]], "2px");

// @ts-expect-error -- F4 nor the start of a transition
Css.when([[Cond.starting, "1px"]], "2px");

// @ts-expect-error -- F5 the values of if() are of one kind
Css.when([[Cond.dark, "#000000"]], "2px");

// @ts-expect-error -- F6 and none is a keyword
Css.when([[Cond.dark, "1px"]], "auto");

Css.when([[Cond.and(Cond.dark, Cond.not(Cond.hoverable)), "1px"]], "2px");

Look.make({
  // @ts-expect-error -- F7 a query of the element's own token is no branch of a look
  color: { rest: "#000000", [Cond.ownToken(probe.tone, Css.ident("loud"))]: "#ffffff" },
});

// @ts-expect-error -- F8 the token is an ident: the value is one
Cond.ownToken(probe.tone, "#102030");

// @ts-expect-error -- F9 a size of auto where the key takes no auto
Look.make({ maxInlineSize: Css.calcSize("auto", (size) => size) });

// @ts-expect-error -- F10 a size is no length
Look.make({ paddingInlineStart: Css.calcSize("max-content", (size) => size) });

Look.make({
  inlineSize: Css.calcSize("auto", (size) => size),
  maxBlockSize: Css.calcSize("stretch", (size) => Css.minus(size, "1rem")),
});

// @ts-expect-error -- F11 a size of any has no size to compute with
Css.calcSize("any", (size) => size);

Look.make({
  inlineSize: Css.calcSize("any", () => "10px"),
  maxInlineSize: Css.calcSize("10px", (size) => Css.times(size, 2)),
  blockSize: Css.calcSize(
    Css.calcSize("auto", (size) => size),
    (size) => size,
  ),
  minBlockSize: Css.calcSize("50%", (size) => size),
});

const autoSized = Css.calcSize("auto", (size) => size);

// @ts-expect-error -- F11b a size computed from one of auto is of auto
Look.make({ maxInlineSize: Css.calcSize(autoSized, (size) => size) });

// @ts-expect-error -- F12 an image a request fetches is no address of a filter
Look.make({ filter: Css.urlWith("/a.svg", { crossOrigin: "anonymous" }) });

// @ts-expect-error -- F13 a hash is sha256, sha384 or sha512
Css.urlWith("/a.png", { integrity: "md5-AbC" });

// @ts-expect-error -- F14 the type of a file is in lower case
Css.imageSet([Css.url("/a.png"), "1x", "Image/png"]);

// @ts-expect-error -- F15 and is a type and a subtype
Css.imageSet([Css.url("/a.png"), "1x", "png"]);

// @ts-expect-error -- F16 the three of progress() are of one kind
Css.progress("1px", "0s", "1s");

// @ts-expect-error -- F17 and so are the three of random()
Css.random("1px", "2deg");

// @ts-expect-error -- F18 and the values of random-item()
Css.randomItem("7px", "#000000");

// @ts-expect-error -- F19 random-item() picks from two values or more
Css.randomItem("7px");

// @ts-expect-error -- F20 a share is from 0 to 100
Css.paletteMix("light", 101, "dark");

// @ts-expect-error -- F21 and so is the share of a limit
Css.dynamicRangeLimitMix("standard", -1, "no-limit");

// @ts-expect-error -- F22 the name of an attribute is in lower case
Css.attrAs("data-Size", "length");

// @ts-expect-error -- F23 a kind attr() reads no value of
Css.attrAs("data-size", "string");

// @ts-expect-error -- F24 the fallback is of the kind read
Css.attrAs("data-size", "length", "#102030");

// @ts-expect-error -- F25 inherit() reads a token
Css.inherit("7px");

// @ts-expect-error -- F26 the fallback of inherit() is of the token's kind
Css.inherit(probe.width, "#102030");

// @ts-expect-error -- F27 a command ends at a point or by an offset, not both
Css.shape([0, 0], [{ line: { to: [0, 0], by: [0, 0] } }]);

// @ts-expect-error -- F28 a shape has a command
Css.shape([0, 0], []);

// @ts-expect-error -- F29 a mix of limits is no size
Look.make({ inlineSize: Css.dynamicRangeLimitMix("standard", 50, "no-limit") });

// @ts-expect-error -- F30 sibling-index() is a number, no length
Look.make({ inlineSize: Css.siblingIndex });

Look.make({ zIndex: Css.siblingIndex });

Surface.decor({ opacity: Css.progress(Css.siblingIndex, 1, 10) });

// --- Round 1 of verification ---------------------------------------------------------------------

const own = Token.vars("functionsTypes", { n: 1 });

// @ts-expect-error -- F31 each value if() chooses among is held to the key's range
Look.make({ zIndex: Css.when([[Cond.dark, 1]], 0.4) });

// @ts-expect-error -- F32 and each random-item() picks from
Look.make({ paddingInlineStart: Css.randomItem("-2px", "1px") });

// @ts-expect-error -- F33 and the fallback of inherit()
Look.make({ paddingInlineStart: Css.inherit(probe.width, "-1px") });

Look.make({ paddingInlineStart: Css.inherit(probe.width, "1px") });

// @ts-expect-error -- F34 and a hex color among them
Look.make({ color: Css.when([[Cond.minWidth("48rem"), "#12345"]], "#000000") });

// @ts-expect-error -- F35 a calculation of percentages where the key's lengths are none
Look.make({ borderBlockStartWidth: Css.random("1%", "9%") });

// @ts-expect-error -- F36 and a least of them
Look.make({ columnRuleWidth: Css.max("5%", "5px") });

// @ts-expect-error -- F37 and a mix of them
Look.make({ columnWidth: Css.calcMix("1%", 50, "9%") });

Look.make({ inlineSize: Css.random("1%", "9%"), borderBlockStartWidth: Css.max("5px", "1rem") });

// @ts-expect-error -- F38 a bare 0 is a number, and a length after it is of another kind
Css.random(0, "9px");

// @ts-expect-error -- F39 so in a least of them too
Css.max(0, "1px");

// @ts-expect-error -- F39b a bare 0 after a length is a number, which no engine reads there
Css.max("1px", 0);

// @ts-expect-error -- F39c so in a sum, and in the size calc-size() computes
Css.calcSize("auto", (size) => Css.plus(size, 0));

// @ts-expect-error -- F39d and in a clamp
Css.clamp("0px", "1px", 0);

Css.max("1px", "0px");

// @ts-expect-error -- F40 a test of the element's own token is the one Cond.ownToken makes
Css.when([["style(--functionsTypes.n=2)", "1px"]], "2px");

Css.when([[Cond.ownToken(own.n, 2), "1px"]], "2px");

// @ts-expect-error -- F41 a request of nothing is Css.url
Css.urlWith("/a.png", {});

// @ts-expect-error -- F42 a hash is base64, with two = at most
Css.urlWith("/a.png", { integrity: "sha256-AAAA===" });

// @ts-expect-error -- F43 and is one hash
Css.urlWith("/a.png", { integrity: "sha256-AA sha384-BB" });

// @ts-expect-error -- F44 the name of an attribute starts with a letter
Css.attr("-x");

// @ts-expect-error -- F45 and has no underscore
Css.attrAs("data_x", "length");

// @ts-expect-error -- F46 a type of a file names no pattern
Css.imageSet([Css.url("/a.png"), "1x", "image/*"]);

// @ts-expect-error -- F47 nor a parameter
Css.imageSet([Css.url("/a.png"), "1x", "image/png;q=1"]);

// @ts-expect-error -- F48 a command of a shape is one key
Css.shape([0, 0], [{ move: { to: [0, 0] }, line: { to: [0, 0] } }]);

const threePoints = [
  [0, 0],
  [0, 0],
  [0, 0],
] as const;

// @ts-expect-error -- F49 a curve has two control points at most
Css.shape([0, 0], [{ curve: { to: [0, 0], with: threePoints } }]);

// @ts-expect-error -- F50 a share is 100 at most, and no decimal above it
Css.calcMix("1px", 100.0000001, "2px");

// @ts-expect-error -- F51 a rectangle is the one shape object-view-box takes
Look.make({ objectViewBox: Css.circle("10px") });

Look.make({ objectViewBox: Css.inset("10px") });

const below = CustomFunction.make({}, "length", () => "-2px");

// @ts-expect-error -- F52 a custom function's result is held to the key a call is set on
Look.make({ paddingInlineStart: CustomFunction.call(below, {}) });

Look.make({ marginInlineStart: CustomFunction.call(below, {}) });

// @ts-expect-error -- F53 a hex color of five digits is none, as a key says
Css.alpha("#12345", 0.5);

// @ts-expect-error -- F54 nor are digits that are no hex digits
Css.contrastColor("#ggg");

// @ts-expect-error -- F55 an image of one color holds it the same
Css.image("#12345");

// @ts-expect-error -- F56 a number with an exponent is no number as JavaScript prints it
Css.random("1e3px", "1px");

// @ts-expect-error -- F57 among the values random-item() picks from too
Css.randomItem("1px", "1e3px");

// @ts-expect-error -- F58 and in progress()
Css.progress("1e3px", "0px", "9px");

// @ts-expect-error -- F59 and in calc-mix()
Css.calcMix("1px", 50, "1e3px");

// @ts-expect-error -- F60 and in a least of values
Css.max("1e3px", "1px");

// @ts-expect-error -- F61 and in a branch of if()
Css.when([[Cond.dark, "1e3px"]], "2px");

Css.alpha("#123456", 0.5);

Css.random("1000px", "1px");

// @ts-expect-error -- F62 a request has the three fields and no other
Css.urlWith("/a.png", { crossOrigin: "anonymous", extra: 1 });

// --- Round 2 of verification ---------------------------------------------------------------------

// @ts-expect-error -- F63 a point of a shape is spelt as a key spells it
Css.shape(["1e3px", "0px"], ["close"]);

// @ts-expect-error -- F64 and so is the radius of an arc
Css.shape(["0px", "0px"], [{ arc: { to: ["1px", "1px"], of: "1.50px" } }]);

// @ts-expect-error -- F65 the basis of a size computed from it
Css.calcSize("1e3px", (size) => size);

// @ts-expect-error -- F66 and what it computes
Css.calcSize("auto", () => ".5px");

// @ts-expect-error -- F67 the fallback of attr()
Css.attrAs("data-size", "color", "#12");

// @ts-expect-error -- F68 and of inherit()
Css.inherit(probe.width, "01px");

// @ts-expect-error -- F69 the result of a custom function
CustomFunction.make({}, "length", () => "1e1px");

const spaced = CustomFunction.make({ size: "length" }, "length", (p) => p.size);

// @ts-expect-error -- F70 and an argument of a call
CustomFunction.call(spaced, { size: "+1px" });

// @ts-expect-error -- F71 a color mixed is a hex color of 3, 4, 6 or 8 digits
Css.mix("#12", 50, "#000000");

// @ts-expect-error -- F72 and so are a light one and a dark one
Css.lightDark("#12", "#000000");

// @ts-expect-error -- F73 the color of a shadow
Css.shadow({ blur: "2px", color: "#12" });

// @ts-expect-error -- F74 and its lengths
Css.shadow({ blur: "1e1px", color: "#000000" });

// @ts-expect-error -- F75 a stop of a gradient
Css.linearGradient("right", "#12", "#000000");

// @ts-expect-error -- F76 a layer of a text's shadow
Css.textShadow({ y: "1px", color: "#12" });

// @ts-expect-error -- F77 the shadow of a filter
Css.filter({ dropShadow: { color: "#12" } });

// @ts-expect-error -- F78 a value clamp() holds between two
Css.clamp("1rem", "1e1vw", "3rem");

// @ts-expect-error -- F79 an operand of a product
Css.times("4e1ms", Css.siblingIndex);

// @ts-expect-error -- F80 two lengths across and down
Css.xy("1e1px", "0px");

// @ts-expect-error -- F81 an edge of a rectangle
Css.rect("1px", "auto", "1e1px", "auto");

// @ts-expect-error -- F82 the radius of a circle
Css.circle("0.0px");

// @ts-expect-error -- F83 a zero has no sign, as JavaScript prints none
Css.max("-0px", "1px");

// @ts-expect-error -- F84 xywh() takes no auto: its edges are a corner and a size
Css.xywh("1px", "auto", "9px", "9px");

Look.make({ clipPath: Css.rect("1px", "auto", "9px", "auto") });

// @ts-expect-error -- F85 a parameter with a default is { kind, otherwise } and no other field
CustomFunction.make({ a: { kind: "length", otherwise: "1px", other: 1 } }, "length", (p) => p.a);

const defaulted = CustomFunction.make(
  { a: { kind: "length", otherwise: "3px" }, b: "number" },
  "length",
  (p) => Css.times(p.a, p.b),
);

// @ts-expect-error -- F86 an argument left out takes the default: undefined is a second spelling
CustomFunction.call(defaulted, { a: undefined, b: 2 });

const lengthOf = CustomFunction.make({ size: "length" }, "length", (p) => Css.times(p.size, 2));

// @ts-expect-error -- F87 a percentage given to a length parameter, where the key takes none
Look.make({ borderBlockStartWidth: CustomFunction.call(lengthOf, { size: "5%" }) });

const percentLeft = CustomFunction.make(
  { size: { kind: "length", otherwise: "5%" } },
  "length",
  (p) => p.size,
);

// @ts-expect-error -- F88 and a default of one that the call leaves out
Look.make({ columnRuleWidth: CustomFunction.call(percentLeft, {}) });

Look.make({
  borderBlockStartWidth: CustomFunction.call(lengthOf, { size: "5px" }),
  inlineSize: CustomFunction.call(lengthOf, { size: "5%" }),
  columnRuleWidth: CustomFunction.call(percentLeft, { size: "1px" }),
});

// @ts-expect-error -- F89 a curve is a number written out: one widened to number is read by none
Css.superellipse(Number("2"));

Look.make({ cornerStartStartShape: Css.superellipse(-1) });

Look.make({ cornerStartStartShape: Css.superellipse("-infinity") });

// @ts-expect-error -- F90 a percentage attr() reads, where the key's lengths are none
Look.make({ borderBlockStartWidth: Css.attrAs("data-size", "percentage") });

Look.make({
  inlineSize: Css.attrAs("data-size", "percentage", "10%"),
  fontStretch: Css.max("50%", "60%"),
  paddingInlineStart: Css.plus(Css.max("10%", "20%"), "1px"),
});

// @ts-expect-error -- F91 a calculation of percentages and a length is a length
Look.make({ fontStretch: Css.plus("50%", "1px") });

// @ts-expect-error -- F92 a branch of if() under a test that never holds with its own
Css.when([[Cond.dark, Css.when([[Cond.not(Cond.dark), "1px"]], "3px")]], "2px");

// @ts-expect-error -- F93 or under one that holds wherever it does
Css.when([[Cond.dark, Css.when([[Cond.dark, "1px"]], "3px")]], "2px");

const twice = [
  [Cond.dark, "1px"],
  [Cond.dark, "3px"],
] as const;

// @ts-expect-error -- F94 a test two branches ask: the second is never taken
Css.when(twice, "2px");

// @ts-expect-error -- F95 the element's own token, asked for another value inside
Css.when([[Cond.ownToken(own.n, 2), Css.when([[Cond.ownToken(own.n, 3), "1px"]], "3px")]], "2px");

Look.make({
  // @ts-expect-error -- F96 and a value of if() in a look's branch that decides it already
  inlineSize: { rest: "1px", [Cond.dark]: Css.when([[Cond.not(Cond.dark), "2px"]], "3px") },
});

Css.when([[Cond.dark, Css.when([[Cond.minWidth("48rem"), "1px"]], "3px")]], "2px");

Look.make({
  inlineSize: { rest: "1px", [Cond.dark]: Css.when([[Cond.minWidth("48rem"), "2px"]], "3px") },
});

// @ts-expect-error -- A percentage resolves against a different box.
Css.innerRadius("50%", "4px");

// @ts-expect-error -- An inset cannot be negative.
Css.innerRadius("9px", "-1px");

// @ts-expect-error -- A duration is not a radius.
Css.innerRadius("1s", "4px");

const group = {
  axis: "row",
  corners: "concentric",
  gap: "2px",
  inset: "4px",
  radius: "9px",
} as const;

// @ts-expect-error -- A negative gap cannot separate controls.
Geometry.group({ ...group, gap: "-1px" });

// @ts-expect-error -- A percentage does not resolve against the same box.
Geometry.group({ ...group, inset: "15%" });
