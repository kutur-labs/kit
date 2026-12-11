// What the types refuse of the text a constructor is given in each of its slots, and of the
// values a slot holds beyond its kind: every `@ts-expect-error` is a refusal, and an unused one
// is an error. test/slots.test.ts holds the same to the run.
import * as Cond from "../../src/Cond.ts";
import * as Css from "../../src/Css.ts";
import * as CustomFunction from "../../src/CustomFunction.ts";
import * as Look from "../../src/Look.ts";
import * as Surface from "../../src/Surface.ts";
import * as Token from "../../src/Token.ts";
import { animated } from "../animated.ts";

// --- A number as JavaScript prints it, in every slot ---------------------------------------------

// @ts-expect-error -- S1 an exponent in the fallback of env()
Css.env("safe-area-inset-top", "1e3px");

// @ts-expect-error -- S2 a point with no digit before it, in a segment's fallback
Css.viewportSegment("width", 0, 0, ".5px");

// @ts-expect-error -- S3 a plus in a track
Css.tracks(["+1px", "1fr"]);

// @ts-expect-error -- S4 a zero before the number in a bound of minmax()
Css.minmax("01px", "1fr");

// @ts-expect-error -- S5 a zero after the last decimal in an anchor's fallback
Css.anchor("start", { otherwise: "1.50px" });

// @ts-expect-error -- S6 and in a side of an anchor as a percentage
Css.anchor("1e1%");

// @ts-expect-error -- S7 a zero below zero in an anchor size's fallback
Css.anchorSize("inline", { otherwise: "-0px" });

// @ts-expect-error -- S8 an offset from a side of a position
Css.position(["left", "1e3px"], "top");

// @ts-expect-error -- S9 an offset into a range of a view timeline
Css.range("cover", "1e3px");

// @ts-expect-error -- S10 a step of a transform
Css.transform({ translateX: "1e3px" });

// @ts-expect-error -- S11 an angle of a turn
Css.turned("z", "1e2deg");

// @ts-expect-error -- S12 an angle of a ray
Css.ray("1e2deg");

// @ts-expect-error -- S13 where in the time a point of an easing is
Css.linear(0, [0.5, "1e1%"], 1);

// @ts-expect-error -- S14 a hex color of five digits a relative color starts from
Css.from("#12345", "srgb", {});

// @ts-expect-error -- S15 a value of a list
Css.list("1e3s", "1s");

// @ts-expect-error -- S16 a value of a sequence
Css.seq("+1px", "1px");

// @ts-expect-error -- S17 a slant of zero below zero
Css.oblique("-0deg");

Look.merge(
  Look.make({
    insetBlockStart: Css.anchor("25%", { otherwise: "0.5px" }),
    inlineSize: Css.env("safe-area-inset-top", "1.5px"),
    gridTemplateColumns: Css.tracks(["1px", Css.minmax("0.5px", "1fr")]),
    transform: Css.transform({ translateX: "-1px" }, { rotate: "-45deg" }),
    fontStyle: Css.oblique("-10deg"),
  }),
  animated({
    animationDuration: Css.list("0.5s", "1s"),
  }),
);

// --- A length that is no percentage, where a function's grammar has none ------------------------

// @ts-expect-error -- S18 a box's shadow offset by a percentage
Css.shadow({ x: "5%", color: "#000000" });

// @ts-expect-error -- S19 a blur that is a calculation of a percentage
Css.shadow({ blur: Css.max("1%", "2px"), color: "#000000" });

// @ts-expect-error -- S20 a text's shadow
Css.textShadow({ y: "5%", color: "#000000" });

// @ts-expect-error -- S21 a blur of a filter
Css.filter({ blur: "5%" });

// @ts-expect-error -- S22 a drop shadow's offset
Css.filter({ dropShadow: { x: Css.random("1%", "2%"), color: "#000000" } });

// @ts-expect-error -- S23 a translation along z
Css.transform({ translateZ: "5%" });

// @ts-expect-error -- S24 and the third length of translate3d()
Css.transform({ translate3d: ["5%", "5%", "5%"] });

// @ts-expect-error -- S25 a perspective
Css.transform({ perspective: Css.abs("5%") });

Look.make({
  boxShadow: Css.shadow({ x: Css.max("1px", "2px"), color: "#000000" }),
  transform: Css.transform({ translate3d: ["5%", "5%", "5px"] }, { translateX: "5%" }),
});

// --- Nothing below 0 where a size or a radius is ------------------------------------------------

// @ts-expect-error -- S26 a blur of a box's shadow
Css.shadow({ blur: "-1px", color: "#000000" });

// @ts-expect-error -- S27 a blur of a text's shadow
Css.textShadow({ blur: "-1px", color: "#000000" });

// @ts-expect-error -- S28 a blur of a filter
Css.filter({ blur: "-1px" });

// @ts-expect-error -- S29 and of its drop shadow
Css.filter({ dropShadow: { blur: "-1px", color: "#000000" } });

// @ts-expect-error -- S30 a perspective
Css.transform({ perspective: "-1px" });

// @ts-expect-error -- S31 a width of xywh()
Css.xywh("1px", "1px", "-1px", "1px");

// @ts-expect-error -- S32 and a height
Css.xywh("1px", "1px", "1px", "-5%");

// @ts-expect-error -- S33 a radius of an ellipse
Css.ellipse("-1px", "1px");

// @ts-expect-error -- S34 and of a circle
Css.circle("-1px");

// @ts-expect-error -- S35 a limit of fit-content()
Css.fitContent("-1px");

Look.make({ clipPath: Css.xywh("-1px", "-1px", "1px", "1px") });

Look.make({ clipPath: Css.rect("-1px", "1px", "1px", "-1px") });

// --- A track is no length -----------------------------------------------------------------------

// @ts-expect-error -- S36 fit-content() is read in a grid's tracks alone
Look.make({ inlineSize: Css.fitContent("5px") });

Look.make({
  gridTemplateColumns: Css.tracks([Css.fitContent("5px"), "1fr"]),
  gridAutoRows: Css.fitContent("20rem"),
});

// --- A token whose default is a percentage ------------------------------------------------------

const share = Token.vars("slotShare", { part: "5%", edge: "5px" });

// @ts-expect-error -- S37 is a length that may be a percentage
Look.make({ borderBlockStartWidth: share.part });

// @ts-expect-error -- S38 in a calculation
Look.make({ outlineWidth: Css.plus(share.part, "1px") });

// @ts-expect-error -- S39 in a constructor's slot
Css.shadow({ x: share.part, color: "#000000" });

const lengthOf = CustomFunction.make({ l: "length" }, "length", (p) => p.l);

// @ts-expect-error -- S40 and as the argument of a custom function
Look.make({ columnRuleWidth: CustomFunction.call(lengthOf, { l: share.part }) });

// @ts-expect-error -- S41 a theme gives a percentage to a token whose default is none
Token.theme(share, { edge: "5%" });

Look.merge(
  Look.make({ inlineSize: share.part, borderBlockStartWidth: share.edge }),
  Token.theme(share, { part: "5px", edge: "2px" }),
);

const drag = Token.dynamic("slotDrag", { unit: "%", initial: 0 });

// @ts-expect-error -- S42 a dynamic property of percentages is a percentage
Look.make({ borderBlockStartWidth: drag });

Look.make({ insetInlineStart: drag });

// --- Values one of which is the value -----------------------------------------------------------

Look.make({ fontStretch: Css.randomItem("60%", "70%") });

Surface.decor({ opacity: Css.when([[Cond.dark, "10%"]], "20%") });

// @ts-expect-error -- S43 a value of if() of a length and a percentage is a length
Look.make({ opacity: Css.when([[Cond.dark, "10px"]], "20%") });

// @ts-expect-error -- S44 and one of percentages is no length that is no percentage
Look.make({ borderBlockStartWidth: Css.when([[Cond.dark, "10%"]], "1px") });

// --- What else the types refuse as the run does ------------------------------------------------

// @ts-expect-error -- S45 a token is one value: a list is the key's to read
Token.vars("slotList", { v: Css.list("1px", "2px") });

// @ts-expect-error -- S46 a query of @supports names a keyword: a length is none
Cond.supports("inlineSize", "1px");

// @ts-expect-error -- S47 a heading of no level
Cond.headingLevel();

// @ts-expect-error -- S48 a curve widened to number, NaN among them
Css.superellipse(Number.NaN);

const own = Token.local("slotOwn", { tone: Css.ident("quiet") });

// @ts-expect-error -- S49 a local token has no value where no element sets it: never its default
Css.when([[Cond.ownToken(own.tone, Css.ident("quiet")), "1px"]], "2px");

Css.when([[Cond.ownToken(own.tone, Css.ident("loud")), "1px"]], "2px");
