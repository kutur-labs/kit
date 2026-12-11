// What the engines decided, in the types: every `@ts-expect-error` is a refusal, and an unused
// one is an error. test/engines.test.ts holds the same to the run.
import * as Css from "../../src/Css.ts";
import * as Look from "../../src/Look.ts";
import * as Surface from "../../src/Surface.ts";
import { animated } from "../animated.ts";

// A value of a list is held to the key's range as one value is.
// @ts-expect-error -- E1 no dash is below 0
Look.make({ strokeDasharray: Css.list("-1px", "2px") });

Look.make({ strokeDasharray: Css.list("1px", "2px") });

// @ts-expect-error -- E2 an integer of 1e21 is written with an exponent, which no engine reads
Look.make({ zIndex: 1e21 });

Look.make({ zIndex: 999999999 });

// @ts-expect-error -- E3 a feature is set to a whole number
Css.feature("liga", 1.5);

// @ts-expect-error -- E4 and to none below 0
Css.feature("liga", -1);

Look.make({
  fontFeatureSettings: Css.feature("liga", 2),
  fontVariationSettings: Css.axis("wght", 1.5),
});

// @ts-expect-error -- E5 an axis is no feature
Look.make({ fontFeatureSettings: Css.axis("wght", 1.5) });

// @ts-expect-error -- E6 a lightness is from 0 to 1
Css.oklch(2, 0.1, 40);

// @ts-expect-error -- E7 a channel is from 0 to 255
Css.rgb(300, 0, 0);

// @ts-expect-error -- E8 255.5 is above 255
Css.rgb(255.5, 0, 0);

Css.rgb(255, 254.5, 0);

Css.oklch(1, 0.4, 40, 0.5);

// @ts-expect-error -- E9 the two dashes are Css.dashed's
Css.dashed("--a");

// @ts-expect-error -- E10 a keyword of CSS is one in any case
Css.ident("None");

// @ts-expect-error -- E11 and so is the newest of the keywords every property takes
Css.ident("revert-rule");

// One stop, a corner either way about, a share as text, a percentage of a scale.
Look.merge(
  Surface.decor({ image: Css.linearGradient("left top", "#102030") }),
  Look.merge(
    Look.make({
      gridAutoColumns: "1fr",
      gridTemplateColumns: "2fr",
      scale: "50%",
      positionVisibility: "anchors-visible",
      positionTryFallbacks: "block-start",
      willChange: Css.props("scroll-position", "opacity"),
      inlineSize: Css.viewportSegment("width", 0, 0, "100vw"),
      alignmentBaseline: "central",
      baselineShift: "sub",
      baselineSource: "first",
      tapHighlightColor: "#102030",
      textSecurity: "disc",
    }),
    animated({
      animationTrigger: "none",
    }),
  ),
);

// @ts-expect-error -- E12 Firefox alone reads first under vertical-align: baselineSource has it
Look.make({ verticalAlign: "first" });

// @ts-expect-error -- E13 no engine reads a size of an anchor as a flex basis
Look.make({ flexBasis: Css.anchorSize("inline") });

// @ts-expect-error -- E14 every engine expands background-position into the two
Look.make({ backgroundPositionX: "1px" });

// @ts-expect-error -- E15 a segment is counted from 0
Css.viewportSegment("width", -1, 0);

// A pseudo-element takes what an engine applies to it.
Look.make({
  "::marker": {
    lineHeight: 2,
    letterSpacing: "1px",
    textTransform: "uppercase",
    cursor: "pointer",
  },
  "::placeholder": {
    textAlign: "center",
    cursor: "text",
    caretColor: "#102030",
    visibility: "hidden",
  },
  "::first-line": { visibility: "hidden" },
});

// @ts-expect-error -- E16 no engine dashes the stroke of a selection
Look.make({ "::selection": { strokeDasharray: "2px" } });

// @ts-expect-error -- E17 no engine gives a marker a width
Look.make({ "::marker": { inlineSize: "1px" } });

// @ts-expect-error -- E18 nor a selection a padding, by the group
Look.make({ "::selection": { paddingBlock: "1px" } });
