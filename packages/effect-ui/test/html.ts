// Reads the HTML a server render returns, without a DOM: its elements in document order, each
// with its attributes and the elements around it, and what the stylesheet says of its classes.
import * as Sheet from "@kutur-kit/strict-css/Sheet";

/** An element of rendered HTML. */
export interface Rendered {
  readonly tag: string;
  readonly attributes: ReadonlyMap<string, string>;
  /** The element's class tokens. */
  readonly classes: ReadonlyArray<string>;
  /** The elements around it, the nearest first. */
  readonly ancestors: ReadonlyArray<Rendered>;
  /** The text directly inside it. */
  readonly text: string;
  /**
   * The stylesheet as the page's elements read it: written and parsed at the first read, and
   * kept for the page. A test of a calendar asks for a value of each of its 42 days, about 50
   * reads in all, and 50 writes of the sheet took 65 ms on an idle machine where drawing the
   * calendar took 17 to 19 ms. A class of the page was made by the time the page was drawn,
   * so its rules are in.
   */
  readonly sheet: Read;
}

interface Read {
  readonly rules: () => ReadonlyArray<Rule>;
  readonly classes: () => ReadonlyArray<Sheet.Class>;
}

const voids = new Set(["input", "br", "hr", "img", "meta", "link"]);

type Open = { -readonly [Key in keyof Rendered]: Rendered[Key] };

const once = <A>(make: () => A): (() => A) => {
  let made: { readonly value: A } | undefined;

  return () => (made ??= { value: make() }).value;
};

/** Every element of `html`, in document order. */
export const elements = (html: string): ReadonlyArray<Rendered> => {
  const found: Array<Open> = [];
  const open: Array<Open> = [];
  const sheet: Read = { rules: once(() => rulesIn(Sheet.css())), classes: once(Sheet.classes) };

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
        sheet,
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

/** The elements inside one, in document order. */
export const within = (all: ReadonlyArray<Rendered>, parent: Rendered): ReadonlyArray<Rendered> =>
  all.filter((element) => element.ancestors.includes(parent));

/**
 * The properties an element's classes declare, sorted, as CSS spells them, with the
 * pseudo-element before one that draws one: `opacity`, `::before content`. A token a theme sets
 * is its custom property.
 */
export const properties = (element: Rendered): ReadonlyArray<string> =>
  element.sheet
    .classes()
    .filter(({ className }) => element.classes.includes(className))
    .map(({ property, pseudo }) => (pseudo === "" ? property : `${pseudo} ${property}`))
    .sort();

/** The properties an element's classes declare that another's do not. */
export const added = (element: Rendered, than: Rendered): ReadonlyArray<string> => {
  const theirs = new Set(properties(than));

  return properties(element).filter((property) => !theirs.has(property));
};

/** A rule of the stylesheet that selects one class. */
export interface Rule {
  readonly className: string;
  /**
   * The conditions it holds under, as the stylesheet writes them: the queries around it and what
   * its selector says after the class, such as `@media (hover:hover) :where(:hover)`. `""` where
   * no condition holds.
   */
  readonly when: string;
  /** Its declarations, as `property:value`. */
  readonly declares: ReadonlyArray<string>;
}

// The rules of one block of the stylesheet: a rule for each class of its selector, since
// classes that declare the same share one (`.a,.b{…}`). A cascade layer is no condition.
const rulesOf = (
  prelude: string,
  body: string,
  around: ReadonlyArray<string>,
): ReadonlyArray<Rule> => {
  const queries = around.filter((query) => !query.startsWith("@layer"));
  const declares = body.split(";");

  return prelude.split(",").map((selector) => {
    const [, className = "", after = ""] = /^\.([\w-]+)(.*)$/.exec(selector) ?? [];

    return {
      className,
      when: [...queries, after].filter((part) => part !== "").join(" "),
      declares,
    };
  });
};

// The stylesheet's rules, each with the queries around it.
const rulesIn = (css: string): ReadonlyArray<Rule> => {
  const rules: Array<Rule> = [];
  const around: Array<string> = [];
  let from = 0;

  for (let at = 0; at < css.length; at++) {
    const character = css[at];
    const prelude = css.slice(from, at).trim();

    if (character === "}") around.pop();

    if (character === "{" && prelude.startsWith("@")) around.push(prelude);

    if (character === "{" && !prelude.startsWith("@")) {
      const end = css.indexOf("}", at);

      rules.push(...rulesOf(prelude, css.slice(at + 1, end), around));
      at = end;
    }

    if (character === "}" || character === ";" || character === "{") from = at + 1;
  }

  return rules;
};

/** The rules of an element's classes, with the conditions each holds under. */
export const rules = (element: Rendered): ReadonlyArray<Rule> =>
  element.sheet.rules().filter(({ className }) => element.classes.includes(className));

/**
 * What an element's classes declare where no condition holds: each `property:value` as the
 * stylesheet writes it. A caller's override is among them, and is drawn over the recipe's.
 */
export const atRest = (element: Rendered): ReadonlyArray<string> =>
  rules(element)
    .filter(({ when }) => when === "")
    .flatMap(({ declares }) => declares);

/**
 * The value an element is drawn with for a property where no condition holds, or `undefined`:
 * its recipe's, or its caller's override of it, whose rule is in the layer after.
 */
export const valueOf = (element: Rendered, property: string): string | undefined =>
  atRest(element)
    .filter((declaration) => declaration.startsWith(`${property}:`))
    .at(-1)
    ?.slice(property.length + 1);

/**
 * The values an element is drawn with for a property where a condition of the stylesheet holds,
 * each once: of each rule whose conditions include `when`, such as `(forced-colors:active)` or
 * `:focus-visible`, and not its negation.
 */
export const valuesWhen = (
  element: Rendered,
  property: string,
  when: string,
): ReadonlyArray<string> => [
  ...new Set(
    rules(element)
      .filter((rule) => rule.when.includes(when) && !rule.when.includes(`:not(${when})`))
      .flatMap(({ declares }) => declares)
      .filter((declaration) => declaration.startsWith(`${property}:`))
      .map((declaration) => declaration.slice(property.length + 1)),
  ),
];
