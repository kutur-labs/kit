// First, so the compile guard runs before the constant is defined.
import "./compiled.ts";
import * as stylex from "@stylexjs/stylex";

/**
 * How a closing part looks, for base.closed and for a part whose closing attribute a mount writes
 * in the browser, which a condition key styles in place of a state.
 */
export const closing = stylex.defineConsts({ scale: "0.97" });
