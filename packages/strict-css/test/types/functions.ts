// What the types refuse of the functions test/functions.ts writes: every `@ts-expect-error` is a
// refusal, and an unused one is an error. test/functions.test.ts holds the same to the run.
import * as Cond from "../../src/Cond.ts";
import * as Css from "../../src/Css.ts";
import * as Look from "../../src/Look.ts";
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

// @ts-expect-error -- F11 a basis calc-size() has not
Css.calcSize("any", (size) => size);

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
Css.trace([0, 0], [{ line: { to: [0, 0], by: [0, 0] } }]);

// @ts-expect-error -- F28 a shape has a command
Css.trace([0, 0], []);

// @ts-expect-error -- F29 a mix of limits is no size
Look.make({ inlineSize: Css.dynamicRangeLimitMix("standard", 50, "no-limit") });

// @ts-expect-error -- F30 sibling-index() is a number, no length
Look.make({ inlineSize: Css.siblingIndex });

Look.make({ zIndex: Css.siblingIndex, opacity: Css.progress(Css.siblingIndex, 1, 10) });
