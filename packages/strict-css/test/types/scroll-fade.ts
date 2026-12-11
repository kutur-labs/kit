// A mask that changes is a scroller's fade, which follows its scroll: Surface.scrollFade writes it
// with no statement, and keyframes take no key of a mask. The sentences are held in
// test/messages/errs.ts.
import * as Css from "../../src/Css.ts";
import * as Look from "../../src/Look.ts";
import * as Motion from "../../src/Motion.ts";
import * as Surface from "../../src/Surface.ts";
import * as Token from "../../src/Token.ts";

const space = Token.vars("scrollFadeSpace", { fade: "1.5rem" });

Look.merge(
  Surface.scrollFade({ axis: "inline", size: "1.5rem" }),
  Look.make({ display: "flex", overflowInline: "auto" }),
);

Surface.scrollFade({ axis: "block", size: space.fade });

Surface.scrollFade({ axis: "block", size: Css.plus("1rem", "4px") });

// @ts-expect-error -- an axis is inline or block
Surface.scrollFade({ axis: "x", size: "1rem" });

// @ts-expect-error -- a fade's size is a length
Surface.scrollFade({ axis: "inline", size: "#000" });

// @ts-expect-error -- a size that is no length the checker reads
Surface.scrollFade({ axis: "inline", size: "1.5 rem" });

Motion.keyframes(
  // @ts-expect-error -- a mask that changes at a moment the build does not know
  { from: { maskImage: Css.linearGradient("bottom", "#000000", "transparent") } },
  { reduced: "none" },
);

Motion.keyframes(
  // @ts-expect-error -- any key of a mask
  { from: { maskSize: "cover" }, to: { maskSize: "contain" } },
  { reduced: "none" },
);

// The fade writes the mask's size: a second mask merged with it sets one key twice.
Look.merge(
  Surface.scrollFade({ axis: "inline", size: "1rem" }),
  // @ts-expect-error -- two looks that write the mask's size
  Surface.mask({ because: "a probe of two masks", size: "cover" }),
);
