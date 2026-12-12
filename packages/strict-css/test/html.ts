// Reads the HTML a server render returns, without a DOM: each element's tag and attributes.

/** An element of rendered HTML. */
export interface Rendered {
  readonly tag: string;
  readonly attributes: ReadonlyMap<string, string>;
  /** The element's class tokens. */
  readonly classes: ReadonlyArray<string>;
  /** The text directly after its opening tag. */
  readonly text: string;
}

/** Every element of `html`, in document order. */
export const elements = (html: string): ReadonlyArray<Rendered> =>
  Array.from(
    html.matchAll(/<([\w-]+)((?:"[^"]*"|[^>"])*)>([^<]*)/g),
    ([, tag = "", rest = "", text = ""]) => {
      const attributes = new Map(
        Array.from(rest.matchAll(/([\w:-]+)(?:="([^"]*)")?/g), ([, name = "", value = ""]) => [
          name,
          value,
        ]),
      );

      return {
        tag,
        attributes,
        classes: (attributes.get("class") ?? "").split(" ").filter((token) => token !== ""),
        text: text.trim(),
      };
    },
  );

/** The first element with a text directly inside it. */
export const withText = (all: ReadonlyArray<Rendered>, text: string): Rendered => {
  const found = all.find((element) => element.text === text);

  if (found === undefined) throw new Error(`No element holds the text "${text}".`);

  return found;
};

/** The first element with an attribute. */
export const withAttribute = (all: ReadonlyArray<Rendered>, name: string): Rendered => {
  const found = all.find((element) => element.attributes.has(name));

  if (found === undefined) throw new Error(`No element has the attribute ${name}.`);

  return found;
};
