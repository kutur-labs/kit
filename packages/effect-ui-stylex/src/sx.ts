import * as stylex from "@stylexjs/stylex";

import { remember } from "./internal/class-list.ts";

// Matches no real style. It is here so that a dynamic style's compile error names the fix.
type DynamicStyle = readonly [
  Readonly<{ [key: string]: stylex.StyleXClassNameFor<unknown, unknown> | null | void }>,
  Readonly<{
    "Pass static styles only. For a runtime value, set a custom property with .style({ '--x': value }) on the element and read it with var(--x) in a static style.": never;
  }>,
];

/** Static StyleX styles: `stylex.create` entries, markers, themes and falsy conditions. */
export type SxStyles = stylex.StyleXArray<
  null | undefined | boolean | stylex.CompiledStyles | DynamicStyle
>;

/**
 * The class names of all the StyleX styles of one element, for its builder's `.class(...)`: later
 * arguments win property by property. `""` when no style applies, which `.class` writes as no
 * attribute. Pass every style of the element in one call: a second `.class(...)` replaces the
 * first. On an element a styled part also gets, the part resolves these styles with its own, and
 * these win.
 */
export const sx = (...styles: ReadonlyArray<SxStyles>): string => {
  const className = stylex.props(...styles).className ?? "";

  remember(className, styles);

  return className;
};
