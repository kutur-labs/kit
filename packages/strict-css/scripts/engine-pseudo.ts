// What a browser engine draws of a declaration on a pseudo-element, and the function that asks
// it. scripts/engines.ts sends the function to the three engines Playwright pins, and
// test/browser/engines.test.ts runs it in each to hold the committed answers to the engine.
//
// A key applies to a pseudo-element where a declaration of it changes the style the engine
// computes for the pseudo-element. The same is asked of a plain element: a key that changes no
// computed style there cannot be measured this way, and is not held against a pseudo-element.
//
// The function closes over nothing, since Playwright sends its text.

/** One key: the properties its declarations are read back by, and declarations to try. */
export interface Tried {
  readonly name: string;
  /** The names the computed style has the key's value under. */
  readonly reads: ReadonlyArray<string>;
  /** Declarations as the stylesheet would have them, one value each. */
  readonly declarations: ReadonlyArray<string>;
}

/** An element to build: its tag, attributes, text and children. */
export interface Markup {
  readonly tag: string;
  readonly attributes?: Readonly<Record<string, string>>;
  readonly text?: string;
  readonly children?: ReadonlyArray<Markup>;
}

/** One pseudo-element: the markup that has it, on the element marked `data-x`. */
export interface Stage {
  readonly pseudo: string;
  readonly markup: Markup;
  /** Declarations the element itself needs for the pseudo-element to be there. */
  readonly element?: string;
  /** Declarations the pseudo-element has before the one that is tried. */
  readonly base?: string;
}

export interface PseudoAsked {
  readonly stages: ReadonlyArray<Stage>;
  readonly keys: ReadonlyArray<Tried>;
}

export interface PseudoAnswered {
  /** The keys whose declaration changes the computed style of a plain element. */
  readonly plain: ReadonlyArray<string>;
  /** By the pseudo-element, the keys whose declaration changes its computed style. */
  readonly applies: Readonly<Record<string, ReadonlyArray<string>>>;
}

// The element the key is tried on, marked `data-x`.
const marked = (
  tag: string,
  attributes: Readonly<Record<string, string>> = {},
  text = "text",
): Markup => ({ tag, attributes: { "data-x": "", ...attributes }, text });

/** The markup each pseudo-element of a look is asked on. */
export const stages: ReadonlyArray<Stage> = [
  { pseudo: "::before", markup: marked("div"), base: 'content:"x"' },
  { pseudo: "::after", markup: marked("div"), base: 'content:"x"' },
  { pseudo: "::placeholder", markup: marked("input", { placeholder: "text" }, "") },
  { pseudo: "::backdrop", markup: marked("dialog") },
  { pseudo: "::selection", markup: marked("p") },
  { pseudo: "::marker", markup: { tag: "ul", children: [marked("li")] } },
  { pseudo: "::first-line", markup: marked("p", {}, "text text") },
  { pseudo: "::first-letter", markup: marked("p", {}, "text text") },
  { pseudo: "::file-selector-button", markup: marked("input", { type: "file" }, "") },
  {
    pseudo: "::details-content",
    markup: {
      tag: "details",
      attributes: { "data-x": "", open: "" },
      text: "text",
      children: [{ tag: "summary", text: "s" }],
    },
  },
  { pseudo: "::target-text", markup: marked("p") },
  { pseudo: "::spelling-error", markup: marked("p") },
  { pseudo: "::grammar-error", markup: marked("p") },
  { pseudo: "::cue", markup: marked("video", {}, "") },
  {
    pseudo: "::checkmark",
    markup: {
      tag: "select",
      attributes: { "data-s": "" },
      children: [marked("option", { selected: "" }, "a")],
    },
    element: "appearance:base-select",
  },
  {
    pseudo: "::picker-icon",
    markup: {
      tag: "select",
      attributes: { "data-x": "" },
      children: [{ tag: "option", text: "a" }],
    },
    element: "appearance:base-select",
  },
];

/** Asks the engine of the page it runs in. */
export const applied = (asked: PseudoAsked): PseudoAnswered => {
  const sheet = document.createElement("style");
  const host = document.createElement("div");

  document.head.append(sheet);
  document.body.append(host);

  const build = (markup: Markup): Element => {
    const element = document.createElement(markup.tag);

    for (const [name, value] of Object.entries(markup.attributes ?? {})) {
      element.setAttribute(name, value);
    }

    element.append(...(markup.children ?? []).map(build));

    if (markup.text !== undefined && markup.text !== "") element.append(markup.text);

    return element;
  };

  // A width is computed for a border that is drawn, so each line has a style throughout.
  const lines = "border-style:solid;outline-style:solid;column-rule-style:solid";

  const measure = (stage: Stage | undefined): ReadonlyArray<string> => {
    host.replaceChildren(
      build(stage?.markup ?? { tag: "div", attributes: { "data-x": "" }, text: "text" }),
    );

    const element = host.querySelector("[data-x]");

    if (element === null) return [];

    if (element instanceof HTMLDialogElement) element.showModal();

    const selector = `[data-x]${stage?.pseudo ?? ""}`;
    const before = `[data-x],[data-s]{${stage?.element ?? ""}}`;
    const base = [lines, stage?.base ?? ""].filter((text) => text !== "").join(";");

    const read = (declarations: string, names: ReadonlyArray<string>): string => {
      sheet.textContent = `${before}${selector}{${base};${declarations}}`;

      const style = getComputedStyle(element, stage?.pseudo);

      return names.map((name) => style.getPropertyValue(name)).join("|");
    };

    const yes = asked.keys
      .filter((key) => {
        const control = read("", key.reads);

        return key.declarations.some((declarations) => read(declarations, key.reads) !== control);
      })
      .map((key) => key.name);

    if (element instanceof HTMLDialogElement) element.close();

    return yes;
  };

  const plain = measure(undefined);

  const applies = Object.fromEntries(
    asked.stages.map((stage) => [stage.pseudo, measure(stage)] as const),
  );

  sheet.remove();
  host.remove();

  return { plain, applies };
};
