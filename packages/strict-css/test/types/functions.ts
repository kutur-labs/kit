// What the types refuse of the functions test/functions.ts writes: every `@ts-expect-error` is a
// refusal, and an unused one is an error. test/functions.test.ts holds the same to the run.
import * as Cond from "../../src/Cond.ts";
import * as Css from "../../src/Css.ts";
import * as CustomFunction from "../../src/CustomFunction.ts";
import * as Look from "../../src/Look.ts";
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

Look.make({ zIndex: Css.siblingIndex, opacity: Css.progress(Css.siblingIndex, 1, 10) });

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
Look.make({ color: Css.when([[Cond.dark, "#12345"]], "#000000") });

// @ts-expect-error -- F35 a calculation of percentages where the key's lengths are none
Look.make({ borderBlockStartWidth: Css.random("1%", "9%") });

// @ts-expect-error -- F36 and a least of them
Look.make({ outlineOffset: Css.max("5%", "5px") });

// @ts-expect-error -- F37 and a mix of them
Look.make({ columnWidth: Css.calcMix("1%", 50, "9%") });

Look.make({ inlineSize: Css.random("1%", "9%"), borderBlockStartWidth: Css.max("5px", "1rem") });

// @ts-expect-error -- F38 a bare 0 is a number, and a length after it is of another kind
Css.random(0, "9px");

// @ts-expect-error -- F39 so in a least of them too
Css.max(0, "1px");

Css.max("1px", 0);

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
