// What a browser engine draws of a declaration on a pseudo-element, by the picture: the step
// that scripts/engines.ts runs beside the computed styles of scripts/engine-pseudo.ts.
//
// A computed style is no proof everywhere. WebKit computes on `::first-line` and
// `::first-letter` every value it is given, whether it draws it or not, and Chromium computes on
// `::first-line` an `opacity` it does not draw. Chromium and WebKit compute no style of their own
// for a slider's thumb and track, nor WebKit for the text a select shows, and Chromium computes on
// the parts of a scrollbar what it does not draw. So on these pseudo-elements each key is drawn, by each engine this module names for
// the pseudo-element, against the same page without the key.
//
// Every picture is of a page built again: Chromium draws an `initial-letter` set by an edit of
// a stylesheet in place only after the paragraph is laid out again.
//
// On a line's pseudo-elements a key the engine does not draw there is one it does not apply,
// where the setup can show the key at all: the same declaration on the paragraph itself changes
// the picture. A key that changes no picture of the paragraph either (`cursor`, a hyphen's
// character with no word to break) keeps what the engine computes. On a slider's and a
// scrollbar's parts what an engine draws is what it applies.

import type { Engine } from "./engines-data.ts";

/** An element to build: its tag, attributes, text and children. */
export interface Built {
  readonly tag: string;
  readonly attributes?: Readonly<Record<string, string>>;
  readonly text?: string;
  readonly children?: ReadonlyArray<Built>;
}

/** One pseudo-element drawn: the page it is drawn on and the engines it is drawn in. */
export interface DrawStage {
  /** The key of a look: `::first-line`, `::scrollbar-thumb`. */
  readonly pseudo: string;
  /** The engines whose answer is the picture. */
  readonly engines: ReadonlyArray<Engine>;
  /** The text the engine reads it by, after the marked element. */
  readonly selector: string;
  readonly viewport: Readonly<{ width: number; height: number }>;
  /** The page's content, with the element marked `data-x`. */
  readonly markup: Built;
  /** Rules the page has before the pseudo-element's own. */
  readonly around: string;
  /** What the pseudo-element is drawn with before the key: a backdrop the key changes. */
  readonly base: string;
  /** Whether a key it does not draw is first drawn on the marked element itself. */
  readonly plain: boolean;
}

// A border, an outline, a stroke, an emphasis and a line under the text, so that a key that
// colors, rounds or places one of them changes the picture.
const lines = [
  "border-style:solid",
  "border-color:#00f",
  "border-radius:6px",
  "outline-style:solid",
  "column-rule-style:solid",
  "-webkit-text-stroke-width:1px",
  "text-emphasis-style:dot",
  "text-decoration-line:underline",
].join(";");

// A part of a control: a color, a border and an outline to change.
const part = "background-color:#00f;border-style:solid;border-color:#0a0;outline-style:solid";

// A paragraph of several lines in a proportional font: a first letter that sinks into the lines
// after it moves the second glyph, which a line in monospace with one line after it hid. Its own
// rule is by its tag, so that a declaration on the paragraph itself replaces it.
const paragraph: Built = {
  tag: "p",
  attributes: { "data-x": "" },
  text: "Fixed lines of text that wrap onto a second line and a third one below.",
};

const lineStage = (pseudo: string): DrawStage => ({
  pseudo,
  engines: ["chromium", "firefox", "webkit"],
  selector: pseudo,
  viewport: { width: 400, height: 200 },
  markup: paragraph,
  around: "p{margin:24px;inline-size:260px;font:20px/1.5 serif;background-color:#eee}",
  base: lines,
  plain: true,
});

const sliderStage = (pseudo: string, selector: string, base: string): DrawStage => ({
  pseudo,
  engines: ["chromium", "webkit"],
  selector,
  viewport: { width: 320, height: 100 },
  markup: { tag: "input", attributes: { "data-x": "", type: "range", value: "30" } },
  around:
    "[data-x]{appearance:none;-webkit-appearance:none;inline-size:240px;block-size:40px;margin:20px;background-color:#ddd}",
  base,
  plain: false,
});

const scrolled: Built = {
  tag: "div",
  attributes: { "data-x": "" },
  children: [{ tag: "div", attributes: { style: "inline-size:600px;block-size:800px" } }],
};

// The box scrolls both ways and can be resized, so every part of its scrollbars is there.
const box = "[data-x]{inline-size:200px;block-size:150px;overflow:scroll;resize:both;margin:10px}";

// A scrollbar is drawn by the page's rules only where it has a rule of its own.
const bar = "[data-x]::-webkit-scrollbar{inline-size:24px;block-size:24px;background-color:#ddd}";

const scrollbarStage = (pseudo: string, base: string): DrawStage => ({
  pseudo,
  engines: ["chromium", "webkit"],
  selector: `::-webkit-${pseudo.slice(2)}`,
  viewport: { width: 260, height: 200 },
  markup: scrolled,
  around: pseudo === "::scrollbar" ? box : `${box}${bar}`,
  base,
  plain: false,
});

/** The pseudo-elements drawn, and the engines each is drawn in. */
export const drawStages: ReadonlyArray<DrawStage> = [
  lineStage("::first-line"),
  lineStage("::first-letter"),
  sliderStage(
    "::slider-thumb",
    "::-webkit-slider-thumb",
    `appearance:none;-webkit-appearance:none;inline-size:24px;block-size:24px;${part}`,
  ),
  sliderStage("::slider-track", "::-webkit-slider-runnable-track", `block-size:12px;${part}`),
  scrollbarStage(
    "::scrollbar",
    "inline-size:24px;block-size:24px;background-color:#ddd;border-style:solid;border-color:#0a0",
  ),
  scrollbarStage("::scrollbar-thumb", part),
  scrollbarStage("::scrollbar-track", part),
  scrollbarStage("::scrollbar-track-piece", part),
  scrollbarStage("::scrollbar-button", `display:block;inline-size:24px;block-size:24px;${part}`),
  scrollbarStage("::scrollbar-corner", part),
  scrollbarStage("::resizer", part),
  // WebKit computes no style of its own for the text a select shows, and draws it.
  {
    pseudo: "::field-content",
    engines: ["webkit"],
    selector: "::field-content",
    viewport: { width: 320, height: 100 },
    markup: {
      tag: "select",
      attributes: { "data-x": "" },
      children: [{ tag: "option", text: "Fixed text" }],
    },
    around: "[data-x]{inline-size:240px;block-size:40px;margin:20px;font:20px serif}",
    base: part,
    plain: false,
  },
];

/** A key to draw on a pseudo-element, with the declarations to try. */
export interface Drawing {
  readonly pseudo: string;
  readonly key: string;
  readonly declarations: ReadonlyArray<string>;
}

/** What one engine draws: `pseudo|key` of each key drawn, and of each its setup cannot show. */
export interface Drawn {
  readonly drawn: ReadonlyArray<string>;
  readonly unshown: ReadonlyArray<string>;
}

/** The page an engine draws: a picture of its content built again under the rules given. */
export interface Camera {
  readonly view: (viewport: Readonly<{ width: number; height: number }>) => Promise<void>;
  readonly shot: (rules: string, markup: Built) => Promise<string>;
}

/** Puts a page's content in place: the rules, then the content, each made anew. */
export const staged = ([rules, markup]: readonly [string, Built]): void => {
  const build = (built: Built): Element => {
    const element = document.createElement(built.tag);

    for (const [name, value] of Object.entries(built.attributes ?? {})) {
      element.setAttribute(name, value);
    }

    element.append(...(built.children ?? []).map(build));

    if (built.text !== undefined) element.append(built.text);

    return element;
  };

  const sheet = document.createElement("style");

  sheet.textContent = rules;
  document.head.replaceChildren(sheet);
  document.body.replaceChildren(build(markup));
};

/** The keys of `asked` an engine draws on each pseudo-element, against the page without them. */
export const drawnOn = async (camera: Camera, asked: ReadonlyArray<Drawing>): Promise<Drawn> => {
  const drawn: Array<string> = [];
  const unshown: Array<string> = [];

  for (const stage of drawStages) {
    const keys = asked.filter((one) => one.pseudo === stage.pseudo);

    if (keys.length === 0) continue;

    await camera.view(stage.viewport);

    const on = (declarations: string) =>
      camera.shot(
        `${stage.around}[data-x]${stage.selector}{${stage.base};${declarations}}`,
        stage.markup,
      );

    const itself = (declarations: string) =>
      camera.shot(`${stage.around}[data-x]{${stage.base};${declarations}}`, stage.markup);

    // The pictures of each page without the key. Chromium draws a page's first build of some
    // content a pixel apart from every later build of it, and after some declarations (an
    // oblique font) alternates between two pictures of one page. So the page without the key
    // is drawn several times, and a picture with the key that is none of those is drawn again
    // with the page without it: a change is a picture none of them is.
    const controls = new Map<typeof on, Set<string>>();

    const unkeyed = async (draw: typeof on): Promise<ReadonlySet<string>> => {
      const seen = controls.get(draw) ?? new Set<string>();

      for (let index = 0; index < 3; index++) seen.add(await draw(""));

      controls.set(draw, seen);

      return seen;
    };

    const changes = async (draw: typeof on, declarations: ReadonlyArray<string>) => {
      for (const declaration of declarations) {
        if ((controls.get(draw) ?? (await unkeyed(draw))).has(await draw(declaration))) continue;

        const seen = await unkeyed(draw);

        if (!seen.has(await draw(declaration))) return true;
      }

      return false;
    };

    for (const { key, declarations } of keys) {
      if (await changes(on, declarations)) drawn.push(`${stage.pseudo}|${key}`);
      else if (stage.plain && !(await changes(itself, declarations))) {
        unshown.push(`${stage.pseudo}|${key}`);
      }
    }
  }

  return { drawn, unshown };
};
