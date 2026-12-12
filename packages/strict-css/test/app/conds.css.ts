// A style module: the conditions the looks of this app name, each a value. A look keys a branch
// with one: `{ rest: "none", [focused]: "solid" }`.
import * as Cond from "../../src/Cond.ts";

/** Where motion is welcome. */
export const calm = Cond.not(Cond.reducedMotion);

/** Under a pointer that can hover: a touch does not leave it stuck. */
export const hover = Cond.and(Cond.hover, Cond.hoverable);

export const focused = Cond.focusVisible;

export const pressed = Cond.and(Cond.active, calm);

export const forced = Cond.forcedColors;

export const squircle = Cond.supports("cornerShape", "squircle");

export const reduced = Cond.reducedMotion;

export const coarse = Cond.coarse;

export const dense = Cond.minResolution("1.5dppx");

export const rtl = Cond.rtl;
