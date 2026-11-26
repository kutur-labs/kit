import type { SxStyles } from "../sx.ts";
import type * as stylex from "@stylexjs/stylex";

import * as Predicate from "effect/Predicate";

// What each class list `sx` returned holds, as one compiled style: the classes StyleX kept, each
// under the key that a later style replaces it by. A builder's class is a string, so this is how a
// part's hook gets back the styles of the StyleX classes already on its element and resolves them
// with its own in one call. Styles are static, so an app has a fixed set of lists and this stops
// growing once each was rendered.
const lists = new Map<string, stylex.CompiledStyles>();

// Every compiled style in `styles`, in order: a `stylex.create` entry, a marker or a theme. The
// rest of `SxStyles` is lists of them and falsy conditions.
const compiledIn = (styles: SxStyles): ReadonlyArray<stylex.CompiledStyles> => {
  if (Predicate.isIterable(styles)) return Array.from(styles, compiledIn).flat();

  return Predicate.isObject(styles) ? [styles] : [];
};

// The style that resolves to the same classes as `styles` do together. As StyleX does, it keeps
// each key's last value; unlike a list, it holds no key set to null. Two lists with the same
// classes then read the same whichever was recorded, where one with `color: null` would also
// remove a part's color and what a page renders would follow what was rendered before it.
const resolved = (styles: ReadonlyArray<SxStyles>): stylex.CompiledStyles => {
  const last = new Map(compiledIn(styles).flatMap((style) => Object.entries(style)));

  return Object.fromEntries([...last].filter(([, value]) => Predicate.isNotNullish(value)));
};

/** Records what `className` holds. `sx` calls it for every list it returns. */
export const remember = (className: string, styles: ReadonlyArray<SxStyles>): void => {
  if (!lists.has(className)) lists.set(className, resolved(styles));
};

/** An element's class, split by `stylesOn`. */
export type ClassList = Readonly<{
  /** The `sx` lists in the class, each as one style, in the order they appear. */
  styles: ReadonlyArray<SxStyles>;
  /** Its other tokens, as the app wrote them. */
  rest: string;
}>;

// The longest list `sx` returned that starts at `start`, with the number of its tokens. A class
// of one call can hold another's as its first tokens, so the longest is the call that made it.
const listAt = (tokens: ReadonlyArray<string>, start: number) => {
  for (let end = tokens.length; end > start; end -= 1) {
    const style = lists.get(tokens.slice(start, end).join(" "));

    if (style !== undefined) return { style, length: end - start };
  }

  return undefined;
};

/**
 * Splits an element's class into the lists `sx` made part of it from and the rest. A class made
 * by `stylex.props` directly is not known here and stays in the rest.
 */
export const stylesOn = (className = ""): ClassList => {
  const tokens = className.split(" ").filter((token) => token !== "");
  const styles: Array<SxStyles> = [];
  const rest: Array<string> = [];

  for (let start = 0; start < tokens.length;) {
    const list = listAt(tokens, start);

    if (list === undefined) rest.push(...tokens.slice(start, start + 1));
    else styles.push(list.style);

    start += list?.length ?? 1;
  }

  return { styles, rest: rest.join(" ") };
};
