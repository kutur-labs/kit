// Reads the HTML a server render returns, without a DOM: its elements in document order, each
// with its attributes and the elements around it.
import * as stylex from "@stylexjs/stylex";

/** An element of rendered HTML. */
export type Rendered = Readonly<{
  tag: string;
  attributes: ReadonlyMap<string, string>;
  /** The element's class tokens. */
  classes: ReadonlyArray<string>;
  /** The elements around it, the nearest first. */
  ancestors: ReadonlyArray<Rendered>;
  /** The text directly inside it. */
  text: string;
}>;

const voids = new Set(["input", "br", "hr", "img", "meta", "link"]);

type Open = { -readonly [Key in keyof Rendered]: Rendered[Key] };

/** Every element of `html`, in document order. */
export const elements = (html: string): ReadonlyArray<Rendered> => {
  const found: Array<Open> = [];
  const open: Array<Open> = [];

  for (const [, closing, tag = "", rest = "", text = ""] of html.matchAll(
    /<(\/?)([\w-]+)((?:"[^"]*"|[^>"])*)>([^<]*)/g,
  )) {
    if (closing === "/") {
      open.pop();
    } else {
      const attributes = new Map(
        Array.from(rest.matchAll(/([\w:-]+)(?:="([^"]*)")?/g), ([, name = "", value = ""]) => [
          name,
          value,
        ]),
      );

      const element: Open = {
        tag,
        attributes,
        classes: (attributes.get("class") ?? "").split(" ").filter((token) => token !== ""),
        ancestors: [...open].reverse(),
        text: "",
      };

      found.push(element);

      if (!voids.has(tag)) open.push(element);
    }

    const around = open.at(-1);

    if (around !== undefined) around.text += text;
  }

  return found;
};

/** The first element with an attribute, at a value when one is given. */
export const withAttribute = (
  all: ReadonlyArray<Rendered>,
  name: string,
  value?: string,
): Rendered => {
  const found = all.find(
    (element) =>
      element.attributes.has(name) &&
      (value === undefined || element.attributes.get(name) === value),
  );

  if (found === undefined) throw new Error(`No element has ${name}${value ? `="${value}"` : ""}.`);

  return found;
};

/** The first element with a text directly inside it. */
export const withText = (all: ReadonlyArray<Rendered>, text: string): Rendered => {
  const found = all.find((element) => element.text.trim() === text);

  if (found === undefined) throw new Error(`No element holds the text "${text}".`);

  return found;
};

/** A style's class tokens, as `stylex.attrs` returns them. */
export const tokens = (attributes: Readonly<{ class?: string }>): ReadonlyArray<string> =>
  (attributes.class ?? "").split(" ").filter((token) => token !== "");

/**
 * Whether an element carries every class of a look: the look is on it, and no later style has
 * replaced a property of it. Assert it both ways for a state: on with the state, off without.
 */
export const has = (element: Rendered | undefined, look: stylex.StyleXStyles): boolean =>
  element !== undefined &&
  tokens(stylex.attrs(look)).every((token) => element.classes.includes(token));
