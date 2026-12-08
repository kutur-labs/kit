// What a browser engine keeps of an at-rule, and the function that asks it. scripts/engines.ts
// sends the function to the three engines Playwright pins and writes the answers to the
// `descriptors` of scripts/engines.json; test/browser/engines.test.ts runs it in each engine to
// hold the committed answers to the engine, and test/rules-engines.test.ts holds the options of
// `FontFace`, `CounterStyle`, `Page`, `PositionTry` and `ViewTransition` to the answers.
//
// A form is kept where the engine parses the rule and its text, read back from the CSSOM, has the
// descriptor, the selector or the nested rule the form asks about. Each form is asked in a rule
// that is otherwise one every engine keeps.
//
// The function closes over nothing, since Playwright sends its text.

/** One form: the stylesheet's text, and what its rule's text has where the engine keeps it. */
export interface Form {
  readonly id: string;
  readonly text: string;
  /**
   * What the rule's text has, spaces removed: a descriptor (`font-weight:`) after `{` or `;`, or
   * where `exact`, the text itself (`:blank{`, `@top-center{`).
   */
  readonly has: string;
  readonly exact?: true;
  /** Another name an engine may give the descriptor when it writes the rule back. */
  readonly alias?: string;
}

// An engine that renamed `font-stretch` writes it back as `font-width`.
const face = (descriptor: string, value: string): Form => {
  const form: Form = {
    id: `@font-face|${descriptor}|${value}`,
    text: `@font-face{font-family:x;src:url(/f.woff2);${descriptor}:${value}}`,
    has: `${descriptor}:`,
  };

  return descriptor === "font-stretch" ? { ...form, alias: "font-width:" } : form;
};

const counter = (descriptor: string, value: string): Form => ({
  id: `@counter-style|${descriptor}|${value}`,
  text:
    descriptor === "system" || descriptor === "symbols" || descriptor === "additive-symbols"
      ? `@counter-style x{system:${descriptor === "additive-symbols" ? "additive" : "cyclic"};${descriptor}:${value}}`
      : `@counter-style x{system:cyclic;symbols:"a";${descriptor}:${value}}`,
  has: `${descriptor}:`,
});

// A system with the symbols it needs.
const system = (value: string, symbols: string): Form => ({
  id: `@counter-style|system|${value}`,
  text: `@counter-style x{system:${value};${symbols}}`,
  has: "system:",
});

const page = (descriptor: string, value: string): Form => ({
  id: `@page|${descriptor}|${value}`,
  text: `@page{${descriptor}:${value}}`,
  has: `${descriptor}:`,
});

const tried = (property: string, value: string): Form => ({
  id: `@position-try|${property}|${value}`,
  text: `@position-try --x{${property}:${value}}`,
  has: `${property}:`,
});

const transition = (descriptor: string, value: string): Form => ({
  id: `@view-transition|${descriptor}|${value}`,
  text: `@view-transition{${descriptor}:${value}}`,
  has: `${descriptor}:`,
});

const each = (
  make: (descriptor: string, value: string) => Form,
  descriptor: string,
  values: ReadonlyArray<string>,
): ReadonlyArray<Form> => values.map((value) => make(descriptor, value));

const percents = ["0%", "90%", "110%", "-5%", "normal", "auto"];

/** The margin boxes of a page. */
export const marginBoxes = [
  "top-left-corner",
  "top-left",
  "top-center",
  "top-right",
  "top-right-corner",
  "bottom-left-corner",
  "bottom-left",
  "bottom-center",
  "bottom-right",
  "bottom-right-corner",
  "left-top",
  "left-middle",
  "left-bottom",
  "right-top",
  "right-middle",
  "right-bottom",
] as const;

/** The longhands a fallback of a position may set, as CSS names them. */
export const fallbackLonghands = [
  "inset-block-start",
  "inset-block-end",
  "inset-inline-start",
  "inset-inline-end",
  "top",
  "right",
  "bottom",
  "left",
  "margin-block-start",
  "margin-block-end",
  "margin-inline-start",
  "margin-inline-end",
  "margin-top",
  "margin-right",
  "margin-bottom",
  "margin-left",
  "inline-size",
  "block-size",
  "min-inline-size",
  "min-block-size",
  "max-inline-size",
  "max-block-size",
  "width",
  "height",
  "min-width",
  "min-height",
  "max-width",
  "max-height",
  "align-self",
  "justify-self",
  "position-anchor",
  "position-area",
] as const;

/** What the engines are asked of the at-rules. */
export const forms: ReadonlyArray<Form> = [
  // @font-face
  ...each(face, "font-weight", [
    "auto",
    "normal",
    "bold",
    "bolder",
    "1",
    "400",
    "1000",
    "0",
    "1001",
    "400.5",
    "100 900",
    "900 100",
    "bold 900",
    "normal bold",
  ]),
  ...each(face, "font-style", [
    "auto",
    "normal",
    "italic",
    "oblique",
    "oblique 10deg",
    "oblique -10deg 10deg",
    "oblique 10deg -10deg",
    "oblique 90deg",
    "oblique 91deg",
    "italic 10deg",
  ]),
  ...each(face, "font-stretch", [
    "auto",
    "normal",
    "ultra-condensed",
    "condensed",
    "semi-expanded",
    "ultra-expanded",
    "0%",
    "50%",
    "-10%",
    "75% 125%",
    "125% 75%",
    "condensed expanded",
  ]),
  ...each(face, "font-width", ["condensed", "50%"]),
  ...each(face, "font-display", ["auto", "block", "swap", "fallback", "optional", "none"]),
  ...each(face, "unicode-range", [
    "U+0131",
    "u+26",
    "U+0000-00FF",
    "U+0-10FFFF",
    "U+4??",
    "U+10????",
    "U+0000-00FF,U+0131",
    "U+110000",
    "U+00FF-0000",
    "U+??????",
    "U+0-FFFFFF",
    "U+4?-5F",
    "U+1234567",
  ]),
  ...each(face, "size-adjust", percents),
  ...each(face, "ascent-override", [...percents, "90% 80%"]),
  ...each(face, "descent-override", percents),
  ...each(face, "line-gap-override", percents),
  ...each(face, "font-feature-settings", ['"liga"', '"liga" 0', "normal"]),
  ...each(face, "font-variation-settings", ['"wght" 400', "normal"]),
  ...each(face, "font-named-instance", ["auto", '"Bold"']),
  ...each(face, "font-size", ["auto", "12", "10 20"]),
  ...each(face, "font-style", ["left", "right"]),
  ...each(face, "subscript-position-override", ["normal", "from-font", "10%"]),
  ...each(face, "subscript-size-override", ["normal", "from-font", "10%"]),
  ...each(face, "superscript-position-override", ["normal", "from-font", "10%"]),
  ...each(face, "superscript-size-override", ["normal", "from-font", "10%"]),
  ...each(face, "font-language-override", ["normal", '"TRK"']),
  ...each(face, "src", [
    'url(/f.woff2) format("woff2")',
    "url(/f.woff2) format(woff2)",
    'url(/f.woff2) format("woff2") tech(variations)',
    "url(/f.woff2) tech(color-colrv1)",
    "url(/f.woff2) tech(color-COLRv0)",
    "url(/f.woff2) tech(color-SVG)",
    "url(/f.woff2) tech(color-sbix)",
    "url(/f.woff2) tech(color-CBDT)",
    "url(/f.woff2) tech(features-opentype)",
    "url(/f.woff2) tech(features-aat)",
    "url(/f.woff2) tech(features-graphite)",
    "url(/f.woff2) tech(palettes)",
    "url(/f.woff2) tech(incremental)",
    "url(/f.woff2) tech(variations,palettes)",
    'url(/f.woff2) format("woff2-variations")',
    "url(/f.woff2) format(collection)",
    'url(/f.woff2) format("ttf")',
    'local("Inter")',
  ]),
  // @counter-style
  system("cyclic", 'symbols:"a"'),
  system("symbolic", 'symbols:"a"'),
  system("numeric", 'symbols:"0" "1"'),
  system("alphabetic", 'symbols:"a" "b"'),
  system("fixed", 'symbols:"a"'),
  system("fixed 3", 'symbols:"a"'),
  system("fixed -2", 'symbols:"a"'),
  system("fixed 1.5", 'symbols:"a"'),
  system("additive", 'additive-symbols:1 "I"'),
  system("extends decimal", ""),
  ...each(counter, "symbols", ['"a"', '""', '"a" "b"', "a", "url(/a.png)", '"a" url(/a.png)']),
  ...each(counter, "additive-symbols", [
    '1 "I"',
    '5 "V",1 "I"',
    '1 "I",5 "V"',
    '5 "V",5 "v"',
    '0 "z"',
    '-1 "I"',
    '1.5 "I"',
    "url(/a.png) 1",
  ]),
  ...each(counter, "negative", ['"-"', '"(" ")"', '""']),
  ...each(counter, "prefix", ['"("', '""', "url(/a.png)"]),
  ...each(counter, "suffix", ['") "', '""', "url(/a.png)"]),
  ...each(counter, "range", [
    "auto",
    "1 10",
    "10 1",
    "1 1",
    "infinite 5",
    "7 infinite",
    "1 10,20 30",
    "1.5 3",
  ]),
  ...each(counter, "pad", ['3 "0"', '0 "0"', '-1 "0"', '1.5 "0"', '"0" 3']),
  ...each(counter, "fallback", ["decimal", "lower-roman", "x"]),
  ...each(counter, "speak-as", ["auto", "bullets", "numbers", "words", "spell-out", "decimal"]),
  // @page
  ...each(page, "size", [
    "auto",
    "a4",
    "a2",
    "a6",
    "b6",
    "jis-b5",
    "letter",
    "ledger",
    "portrait",
    "landscape",
    "a4 landscape",
    "landscape a4",
    "210mm",
    "210mm 297mm",
    "0px 0px",
    "-1mm 10mm",
    "50% 50%",
    "10em 20em",
    "10vw 20vh",
  ]),
  ...each(page, "margin-top", ["1mm", "0", "-5mm", "10%", "auto", "calc(1mm + 2mm)"]),
  ...each(page, "page-orientation", ["upright", "rotate-left", "rotate-right", "sideways"]),
  ...each(page, "marks", ["none", "crop", "cross"]),
  ...each(page, "bleed", ["auto", "1mm"]),
  ...each(page, "page-margin-safety", ["none", "clamp", "add"]),
  ...[":first", ":left", ":right", ":blank", "x:first", ":nth(2)", "x"].map((selector): Form => ({
    id: `@page|selector|${selector}`,
    text: `@page ${selector}{margin-top:1px}`,
    has: `${selector}{`,
    exact: true,
  })),
  ...marginBoxes.map((box): Form => ({
    id: `@page|box|${box}`,
    text: `@page{@${box}{content:"x"}}`,
    has: `@${box}{`,
    exact: true,
  })),
  // @position-try
  ...fallbackLonghands.map((property) =>
    tried(property, property.startsWith("max-") || property === "position-area" ? "none" : "auto"),
  ),
  ...each(tried, "align-self", ["anchor-center", "center"]),
  ...each(tried, "justify-self", ["anchor-center", "center"]),
  ...each(tried, "position-anchor", ["--a"]),
  ...each(tried, "position-area", ["top", "span-all"]),
  ...each(tried, "inset-inline-start", ["anchor(bottom)", "anchor(start)"]),
  ...each(tried, "inline-size", ["anchor-size(width)", "-1px"]),
  ...each(tried, "margin-block-start", ["-4px"]),
  ...["margin", "inset", "inset-block", "place-self", "gap", "color", "position-try-order"].map(
    (property) => tried(property, property === "color" ? "red" : "auto"),
  ),
  // @view-transition
  ...each(transition, "navigation", ["auto", "none"]),
  ...each(transition, "types", ["slide", "slide fade", "none"]),
];

/** Asks the engine of the page it runs in: the ids of the forms it keeps. */
export const kept = (asked: ReadonlyArray<Form>): ReadonlyArray<string> => {
  const sheet = document.createElement("style");

  document.head.append(sheet);

  const yes = asked.flatMap((form) => {
    sheet.textContent = form.text;

    const rule = sheet.sheet?.cssRules[0];

    const text = rule?.cssText.replaceAll(/\s/g, "") ?? "";

    const has =
      form.exact === true
        ? text.includes(form.has)
        : [form.has, form.alias ?? form.has].some(
            (has) => text.includes(`{${has}`) || text.includes(`;${has}`),
          );

    return has ? [form.id] : [];
  });

  sheet.remove();

  return yes;
};
