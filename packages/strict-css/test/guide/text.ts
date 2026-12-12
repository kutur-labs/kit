// A binding for another renderer: it draws an element as HTML text. It imports `Drawing` and
// `StyleError` and nothing of effect/ui: what `Drawing.make` gives is all it draws with and all
// it holds the element to.
import * as Drawing from "@kutur-kit/strict-css/Drawing";
import * as StyleError from "@kutur-kit/strict-css/StyleError";

/** Attributes by name. One that holds an empty text is written as its name alone. */
export interface Attributes {
  readonly [name: string]: string;
}

/** What an element has beside its recipe. */
export interface Element {
  /** What the caller writes: any attribute but the class, the style and a state of the part. */
  readonly attributes?: Attributes | undefined;
  /**
   * What the element's part writes: its states, and under `style` its share of the inline
   * style. A headless component of this renderer would be given the element and write these.
   */
  readonly part?: Attributes | undefined;
  readonly children?: string | undefined;
}

const escaped = (text: string): string => text.replaceAll("&", "&amp;").replaceAll('"', "&quot;");

const written = (attributes: Attributes): string =>
  Object.entries(attributes)
    .map(([name, value]) => (value === "" ? ` ${name}` : ` ${name}="${escaped(value)}"`))
    .join("");

// The class and the style: one that holds nothing is no attribute at all.
const drawn = (name: string, value: string): string =>
  value === "" ? "" : ` ${name}="${escaped(value)}"`;

/**
 * An element as HTML text, drawn with a recipe or a look. Its signature is `Drawing`'s own
 * types, so it refuses what `Style.on` refuses of a recipe, its props and its override. With no
 * options it draws a look, or a recipe whose every variant may be left out.
 */
export const draw = <R, const P extends Drawing.Props<R> = Drawing.Props<R>>(
  tag: string,
  target: Drawing.Drawable<R>,
  ...given: Drawing.Arguments<R, P, Element>
): string => {
  const [classes, style, states, writes] = Drawing.make<R, P>(target, ...given);
  const [options = {}]: readonly [Element?] = given;
  const { attributes = {}, part: { style: partStyle = "", ...partAttributes } = {} } = options;

  const resealed = (given: Attributes): never =>
    StyleError.fail("Resealed", { tag, class: given["class"], style: given["style"] });

  // The class and the style are the recipe's, and a state is the part's: no caller writes one.
  for (const name of Object.keys(attributes)) {
    if (/^(class|style)$/i.test(name) || Drawing.matches(states, name)) resealed(attributes);
  }

  // The part writes no class, and of the inline style what its contract lists.
  if ("class" in partAttributes || (partStyle !== "" && !Drawing.matches(writes, partStyle))) {
    resealed({ ...partAttributes, style: partStyle });
  }

  const inline = [style, partStyle].filter((declarations) => declarations !== "").join(";");

  return `<${tag}${drawn("class", classes)}${drawn("style", inline)}${written({
    ...attributes,
    ...partAttributes,
  })}>${options.children ?? ""}</${tag}>`;
};
