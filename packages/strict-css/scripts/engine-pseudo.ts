// What a browser engine draws of a declaration on a pseudo-element, and the function that asks
// it. scripts/engines.ts sends the function to the three engines Playwright pins, and
// test/browser/engines.test.ts runs it in each to hold the committed answers to the engine.
//
// A key applies to a pseudo-element where a declaration of it changes the style the engine
// computes for the pseudo-element. The same is asked of a plain element: a key that changes no
// computed style there cannot be measured this way, and is not held against a pseudo-element.
// An engine that reads a pseudo-element and computes no style of its own for it (Chromium's and
// WebKit's `::cue` and `::-webkit-slider-thumb`) answers that no key applies. Where a computed
// style is no proof, scripts/engine-drawn.ts draws each key: a slider's thumb and track and a
// scrollbar's parts in Chromium and WebKit, and a line's pseudo-elements in all three. On `::cue`
// the keys taken are those the engine that computes one applies.
//
// A pseudo-element the stylesheet writes under each engine's own name (`::slider-thumb` is
// `::-webkit-slider-thumb` and `::-moz-range-thumb`) is asked under each, and a key applies where
// one of them changes. One with an argument (`::highlight()`) is asked with an argument of its
// own.
//
// The function closes over nothing, since Playwright sends its text.

import { written } from "../src/internal/table.ts";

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
  /** The key of a look, and of the answers: `::slider-thumb`, `::highlight()`. */
  readonly pseudo: string;
  /** The texts it is asked by, where they are not `pseudo`: each engine's, or one argument. */
  readonly asked?: ReadonlyArray<string>;
  /** Asked of the document's root, whose pseudo-element it is. */
  readonly root?: boolean;
  /** Asked of the element `::part(sc)` names in the shadow tree of the marked one. */
  readonly shadow?: boolean;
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
  /** The pseudo-elements the engine reads under one of the texts each is asked by. */
  readonly reads: ReadonlyArray<string>;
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
  {
    pseudo: "::picker(select)",
    markup: {
      tag: "select",
      attributes: { "data-x": "" },
      children: [{ tag: "option", text: "a" }],
    },
    element: "appearance:base-select",
    base: "appearance:base-select",
  },
  { pseudo: "::view-transition", root: true, markup: { tag: "div" } },
  ...(["group", "group-children", "image-pair", "old", "new"] as const).map((part): Stage => ({
    pseudo: `::view-transition-${part}()`,
    asked: [`::view-transition-${part}(sc)`],
    root: true,
    markup: { tag: "div" },
  })),
  {
    pseudo: "::scroll-marker",
    markup: { tag: "div", attributes: { "data-s": "" }, children: [marked("div")] },
    element: "overflow:auto;scroll-marker-group:after",
    base: 'content:"x"',
  },
  {
    pseudo: "::scroll-marker-group",
    markup: marked("div"),
    element: "overflow:auto;scroll-marker-group:after",
  },
  ...(["block-start", "block-end", "inline-start", "inline-end"] as const).map(
    (direction): Stage => ({
      pseudo: `::scroll-button(${direction})`,
      markup: marked("div"),
      element: "overflow:auto",
      base: 'content:"x"',
    }),
  ),
  {
    pseudo: "::column",
    markup: marked("div", {}, "text text text text"),
    element: "columns:2;overflow:auto;block-size:2em",
  },
  { pseudo: "::search-text", markup: marked("p") },
  // The button an engine draws after a link that shows interest in another element.
  {
    pseudo: "::interest-button",
    markup: {
      tag: "div",
      children: [
        marked("a", { href: "#", interestfor: "sc-interest" }),
        { tag: "div", attributes: { id: "sc-interest", popover: "" } },
      ],
    },
  },
  // WebKit draws the text a select shows by it, and no field's of an input.
  {
    pseudo: "::field-content",
    markup: {
      tag: "select",
      attributes: { "data-x": "" },
      children: [{ tag: "option", text: "a" }],
    },
  },
  { pseudo: "::highlight()", asked: ["::highlight(sc)"], markup: marked("p") },
  { pseudo: "::part()", asked: ["::part(sc)"], shadow: true, markup: marked("div", {}, "") },
  // Asked under each name the stylesheet writes them as.
  ...Object.entries(written).map(([pseudo, asked]): Stage =>
    pseudo.startsWith("::slider-")
      ? {
          pseudo,
          asked,
          markup: marked("input", { type: "range" }, ""),
          element: "appearance:none",
        }
      : {
          pseudo,
          asked,
          markup: marked("div", {}, "text"),
          element: "overflow:scroll;resize:both;block-size:2em;inline-size:2em",
        },
  ),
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

  const reads = new Set<string>();

  // The keys one text of a pseudo-element changes, or `undefined` where the engine does not
  // read the text.
  const measureOne = (
    stage: Stage | undefined,
    pseudo: string,
  ): ReadonlyArray<string> | undefined => {
    if (pseudo !== "" && !CSS.supports(`selector(a${pseudo})`)) return undefined;

    host.replaceChildren(
      build(stage?.markup ?? { tag: "div", attributes: { "data-x": "" }, text: "text" }),
    );

    const root = document.documentElement;

    if (stage?.root === true) root.setAttribute("data-x", "");

    const element = stage?.root === true ? root : host.querySelector("[data-x]");

    if (element === null) return undefined;

    // `::part(sc)` is computed as the element it names in the shadow tree.
    const named =
      stage?.shadow === true
        ? (() => {
            const shadow = element.shadowRoot ?? element.attachShadow({ mode: "open" });
            const part = document.createElement("span");

            part.setAttribute("part", "sc");
            part.textContent = "text";
            shadow.replaceChildren(part);

            return part;
          })()
        : element;

    if (named === null) return undefined;

    // A highlight is drawn where a script registered a range under its name.
    if (pseudo.startsWith("::highlight(")) {
      const range = document.createRange();

      range.selectNodeContents(element);
      CSS.highlights.set("sc", new Highlight(range));
    }

    if (element instanceof HTMLDialogElement) element.showModal();

    const selector = `[data-x]${pseudo}`;
    const before = `[data-x],[data-s]{${stage?.element ?? ""}}`;
    const base = [lines, stage?.base ?? ""].filter((text) => text !== "").join(";");
    const own = stage?.shadow === true || pseudo === "" ? undefined : pseudo;

    const read = (declarations: string, names: ReadonlyArray<string>): string => {
      sheet.textContent = `${before}${selector}{${base};${declarations}}`;

      const style = getComputedStyle(named, own);

      return names.map((name) => style.getPropertyValue(name)).join("|");
    };

    const yes = asked.keys
      .filter((key) => {
        const control = read("", key.reads);

        return key.declarations.some((declarations) => read(declarations, key.reads) !== control);
      })
      .map((key) => key.name);

    if (element instanceof HTMLDialogElement) element.close();

    if (stage?.root === true) root.removeAttribute("data-x");

    CSS.highlights.clear();

    return yes;
  };

  const measure = (stage: Stage | undefined): ReadonlyArray<string> => {
    if (stage === undefined) return measureOne(undefined, "") ?? [];

    const each = (stage.asked ?? [stage.pseudo]).flatMap((pseudo) => {
      const yes = measureOne(stage, pseudo);

      if (yes === undefined) return [];

      reads.add(stage.pseudo);

      return yes;
    });

    return [...new Set(each)];
  };

  const plain = measure(undefined);

  const applies = Object.fromEntries(
    asked.stages.map((stage) => [stage.pseudo, measure(stage)] as const),
  );

  sheet.remove();
  host.remove();

  return { plain, reads: [...reads], applies };
};
