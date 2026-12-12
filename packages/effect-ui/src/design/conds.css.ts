// A style module: the conditions the looks of this package name, each a value. A look keys a
// branch with one: `{ rest: "none", [focused]: "solid" }`. An app's style modules import them
// from `@kutur-kit/effect-ui/conds`.
import * as Cond from "@kutur-kit/strict-css/Cond";

/** Where motion is welcome. */
export const calm = Cond.not(Cond.reducedMotion);

/** The user asked for less motion. */
export const reduced = Cond.reducedMotion;

/**
 * Under a pointer that can hover. Touch browsers keep `:hover` on the last element tapped, so a
 * hover look is drawn where the device hovers.
 */
export const hover = Cond.and(Cond.hover, Cond.hoverable);

/** The keyboard's focus. */
export const focused = Cond.focusVisible;

/**
 * Pressed with a pointer, where motion is welcome. Space on a focused control also matches
 * `:active`: a look nests `focused` in this to leave the keyboard out.
 */
export const pressed = Cond.and(Cond.active, calm);

/** Forced colors: the palette is system colors, and fills and shadows are dropped. */
export const forced = Cond.forcedColors;

/** The browser draws `corner-shape`. */
export const squircle = Cond.supports("cornerShape", "squircle");

/** A finger: a control is a 44px target at least. */
export const coarse = Cond.coarse;

/** A screen that holds two device pixels in a CSS pixel. */
export const dense = Cond.minResolution("1.5dppx");

/** A page, or a part of one, read right to left. */
export const rtl = Cond.rtl;
