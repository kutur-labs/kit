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

/** One pseudo-element: the markup that has it, on the element marked `data-x`. */
export interface Stage {
  readonly pseudo: string;
  readonly html: string;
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

/** The markup each pseudo-element of a look is asked on. */
export const stages: ReadonlyArray<Stage> = [
  { pseudo: "::before", html: "<div data-x>text</div>", base: 'content:"x"' },
  { pseudo: "::after", html: "<div data-x>text</div>", base: 'content:"x"' },
  { pseudo: "::placeholder", html: '<input data-x placeholder="text">' },
  { pseudo: "::backdrop", html: "<dialog data-x>text</dialog>" },
  { pseudo: "::selection", html: "<p data-x>text</p>" },
  { pseudo: "::marker", html: "<ul><li data-x>text</li></ul>" },
  { pseudo: "::first-line", html: "<p data-x>text text</p>" },
  { pseudo: "::first-letter", html: "<p data-x>text text</p>" },
  { pseudo: "::file-selector-button", html: '<input data-x type="file">' },
  { pseudo: "::details-content", html: "<details data-x open><summary>s</summary>text</details>" },
  { pseudo: "::target-text", html: "<p data-x>text</p>" },
  { pseudo: "::spelling-error", html: "<p data-x>text</p>" },
  { pseudo: "::grammar-error", html: "<p data-x>text</p>" },
  { pseudo: "::cue", html: "<video data-x></video>" },
  {
    pseudo: "::checkmark",
    html: "<select data-s><option data-x selected>a</option></select>",
    element: "appearance:base-select",
  },
  {
    pseudo: "::picker-icon",
    html: "<select data-x><option>a</option></select>",
    element: "appearance:base-select",
  },
];

/** Asks the engine of the page it runs in. */
export const applied = (asked: PseudoAsked): PseudoAnswered => {
  const sheet = document.createElement("style");
  const host = document.createElement("div");

  document.head.append(sheet);
  document.body.append(host);

  // A width is computed for a border that is drawn, so each line has a style throughout.
  const lines = "border-style:solid;outline-style:solid;column-rule-style:solid";

  const measure = (stage: Stage | undefined): ReadonlyArray<string> => {
    host.innerHTML = stage?.html ?? "<div data-x>text</div>";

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
