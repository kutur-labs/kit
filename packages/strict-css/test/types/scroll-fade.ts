// A mask that changes is a scroller's fade, which follows its scroll: Surface.scrollFade writes it
// with no statement, and keyframes take no key of a mask. The sentences are held in
// test/messages/errs.ts.
import * as Css from "../../src/Css.ts";
import * as Focus from "../../src/Focus.ts";
import * as Look from "../../src/Look.ts";
import * as Motion from "../../src/Motion.ts";
import * as Surface from "../../src/Surface.ts";
import * as Token from "../../src/Token.ts";

const space = Token.vars("scrollFadeSpace", { fade: "1.5rem" });

Look.merge(Surface.scrollFade({ axis: "inline", size: "1.5rem" }), Look.make({ display: "flex" }));

Surface.scrollFade({ axis: "block", size: "4rem" });

Surface.scrollFade({ axis: "block", size: "4em" });

Surface.scrollFade({ axis: "block", size: "64px" });

Surface.scrollFade({ axis: "block", size: "0.5rem" });

// Round leftovers1: a fade of half the box, or of 12rem on a box of 20rem, drew most of its text
// under 4.5:1 at every middle scroll. The size is a length literal of at most 4rem, 4em or 64px.
// @ts-expect-error -- a percentage of the box
Surface.scrollFade({ axis: "inline", size: "50%" });

// @ts-expect-error -- longer than 4rem
Surface.scrollFade({ axis: "inline", size: "12rem" });

// @ts-expect-error -- longer than 64px
Surface.scrollFade({ axis: "inline", size: "65px" });

// @ts-expect-error -- a length of the viewport
Surface.scrollFade({ axis: "inline", size: "2vw" });

// @ts-expect-error -- a number as JavaScript does not print it
Surface.scrollFade({ axis: "inline", size: ".5rem" });

// @ts-expect-error -- a token: its value under a theme is not known where the fade is written
Surface.scrollFade({ axis: "block", size: space.fade });

// @ts-expect-error -- a calculation
Surface.scrollFade({ axis: "block", size: Css.plus("1rem", "4px") });

// Round leftovers1: on a box the reader could not scroll, the end edge stayed faded. The fade
// writes the overflow on its axis, so a look that writes another is refused.
Look.merge(
  Surface.scrollFade({ axis: "inline", size: "1rem" }),
  // @ts-expect-error -- the fade writes overflowInline: "auto"
  Look.make({ overflowInline: "hidden" }),
);

Look.merge(
  Surface.scrollFade({ axis: "block", size: "1rem" }),
  // @ts-expect-error -- the fade writes overflowBlock: "auto"
  Look.make({ overflowBlock: "clip" }),
);

// The other axis is the author's.
Look.merge(
  Surface.scrollFade({ axis: "inline", size: "1rem" }),
  Look.make({ overflowBlock: "hidden" }),
);

// Round leftovers1: the mask cut a ring outside the box on its faded sides in Chromium and
// Firefox, and the whole ring in WebKit. A look that holds the fade draws no ring of its own.
const ring = Focus.ring({ color: "#1d4ed8", width: "3px", gap: "2px" });

Look.merge(
  Surface.scrollFade({ axis: "inline", size: "1.5rem" }),
  // @ts-expect-error -- a ring outside the box
  ring,
);

Look.merge(
  Surface.scrollFade({ axis: "inline", size: "1.5rem" }),
  // @ts-expect-error -- a ring inside the box, which WebKit's clip and the fade cut too
  Focus.inside({ color: "#1d4ed8", width: "2px" }),
);

Look.merge(
  // @ts-expect-error -- a ring on the scroller while focus is inside it: of three looks, the
  // compiler gives the sentence at the first
  Surface.scrollFade({ axis: "block", size: "1.5rem" }),
  Look.make({ display: "grid" }),
  Focus.within({ color: "#1d4ed8", width: "2px", gap: "2px", when: "focus-visible" }),
);

// The scroller removes its ring, and a container around it draws one.
Look.merge(Surface.scrollFade({ axis: "inline", size: "1.5rem" }), Focus.delegated);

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
