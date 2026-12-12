// What a browser engine keeps of an at-rule, and the function that asks it. scripts/engines.ts
// sends the function to the three engines Playwright pins and writes the answers to the
// `descriptors` of scripts/engines.json; test/browser/engines.test.ts runs it in each engine to
// hold the committed answers to the engine, and test/rules-engines.test.ts holds the options of
// `FontFace`, `CounterStyle`, `Page`, `PositionTry`, `FontPalette`, `FontFeatures`,
// `CustomFunction` and `ViewTransition` to the answers.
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

const palette = (descriptor: string, value: string): Form => ({
  id: `@font-palette-values|${descriptor}|${value}`,
  text:
    descriptor === "font-family"
      ? `@font-palette-values --x{font-family:${value}}`
      : `@font-palette-values --x{font-family:x;${descriptor}:${value}}`,
  has: `${descriptor}:`,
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
  // A source's format and technologies are asked by loading it: see `sources`.
  {
    id: '@font-face|src|local("Inter")',
    text: '@font-face{font-family:x;src:local("Inter")}',
    has: "src:",
  },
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
    "1Q",
  ]),
  ...each(page, "margin-top", [
    "1mm",
    "0",
    "-5mm",
    "10%",
    "auto",
    "calc(1mm + 2mm)",
    "10vw",
    "10dvh",
  ]),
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
  // @font-palette-values
  ...each(palette, "font-family", ["x", "x,y", '"x y"', "sans-serif"]),
  ...each(palette, "base-palette", ["light", "dark", "0", "1", "-1", "1.5"]),
  ...each(palette, "override-colors", [
    "0 red",
    "0 red,1 #00f",
    "-1 red",
    "1.5 red",
    "0 transparent",
    "0 currentcolor",
    "0 light-dark(red,blue)",
    "0 rgb(0 0 0/.5)",
    "0 var(--c)",
  ]),
  // @view-transition
  ...each(transition, "navigation", ["auto", "none"]),
  ...each(transition, "types", ["slide", "slide fade", "none"]),
  // @font-feature-values: its family, and a name in each block of alternates with indices.
  ...["x", '"x y"', "x,y", "serif"].map((family): Form => ({
    id: `@font-feature-values|family|${family}`,
    text: `@font-feature-values ${family}{@swash{a:1}}`,
    has: "@swash{a:1",
    exact: true,
  })),
  ...(
    [
      ["swash", ["1", "0", "1 2", "-1", "1.5"]],
      ["stylistic", ["1", "1 2"]],
      ["ornaments", ["1", "1 2"]],
      ["annotation", ["1", "1 2"]],
      ["historical-forms", ["1"]],
      ["styleset", ["1", "1 2 3", "21"]],
      ["character-variant", ["1", "1 2", "1 2 3", "100 1"]],
    ] as const
  ).flatMap(([block, values]) =>
    values.map((value): Form => ({
      id: `@font-feature-values|${block}|${value}`,
      text: `@font-feature-values x{@${block}{a:${value}}}`,
      has: `@${block}{a:${value.replaceAll(" ", "")}`,
      exact: true,
    })),
  ),
  // @function: a parameter of each syntax a token registers that a key takes a value of, and a
  // result of each.
  ...["<color>", "<length-percentage>", "<percentage>", "<number>", "<angle>", "<time>"].flatMap(
    (syntax): ReadonlyArray<Form> => [
      {
        id: `@function|parameter|${syntax}`,
        text: `@function --x(--a ${syntax}){result:var(--a)}`,
        has: `${syntax})`,
        exact: true,
      },
      {
        id: `@function|returns|${syntax}`,
        text: `@function --x() returns ${syntax}{result:var(--a)}`,
        has: `returns${syntax}{`,
        exact: true,
      },
    ],
  ),
  // A parameter's default, which a call that leaves the argument out computes with, and a
  // parameter's syntax written with `type()`.
  {
    id: "@function|default|<length-percentage>: 2px",
    text: "@function --x(--a <length-percentage>: 2px){result:var(--a)}",
    has: "<length-percentage>:2px)",
    exact: true,
  },
  {
    id: "@function|parameter|type(<length>)",
    text: "@function --x(--a type(<length>)){result:var(--a)}",
    has: "type(<length>))",
    exact: true,
  },
  // The descriptors of the rules no module writes yet, each in a rule an engine that reads the
  // rule keeps.
  ...(
    [
      ["@color-profile", "src", "url(x.icc)", "@color-profile --x{src:url(x.icc)}"],
      [
        "@color-profile",
        "rendering-intent",
        "perceptual",
        "@color-profile --x{src:url(x.icc);rendering-intent:perceptual}",
      ],
      [
        "@color-profile",
        "components",
        "a b c",
        "@color-profile --x{src:url(x.icc);components:a b c}",
      ],
      ["@environment-map", "src", "url(x.hdr)", "@environment-map --x{src:url(x.hdr)}"],
      ["@environment-map", "format", "hdr", "@environment-map --x{src:url(x.hdr);format:hdr}"],
      [
        "@font-feature-values",
        "font-display",
        "swap",
        "@font-feature-values x{font-display:swap;@styleset{a:1}}",
      ],
      ["@function", "result", "1px", "@function --x(){result:1px}"],
    ] as const
  ).map(([rule, descriptor, value, text]): Form => ({
    id: `${rule}|${descriptor}|${value}`,
    text,
    has: `${descriptor}:`,
  })),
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

/**
 * What the engines are asked of a font's source: what it says of its file beside the address,
 * `format()` and `tech()`. Every engine keeps any of them as text, so each is asked by loading a
 * face whose one source says it: an engine that reads it asks for the file, and one that does
 * not skips the source.
 */
export const sources: ReadonlyArray<Form> = [
  ...[
    "woff2",
    "woff",
    "opentype",
    "truetype",
    "collection",
    "embedded-opentype",
    "svg",
    "woff2-variations",
    "ttf",
  ].map((format) => `format("${format}")`),
  ...[
    "features-opentype",
    "features-aat",
    "features-graphite",
    "color-COLRv0",
    "color-COLRv1",
    "color-SVG",
    "color-sbix",
    "color-CBDT",
    "variations",
    "palettes",
    "incremental",
    "variations,palettes",
  ].map((tech) => `tech(${tech})`),
  'format("woff2") tech(variations)',
].map((said): Form => ({
  id: `@font-face|src|${said}`,
  text: said,
  has: said.replaceAll(" ", ""),
}));

/**
 * Asks the engine of the page it runs in: the ids of the sources it asks for the file of. The page
 * is served over HTTP, where a file is asked for: a missing one is asked for too.
 */
export const loaded = async (asked: ReadonlyArray<Form>): Promise<ReadonlyArray<string>> => {
  // Each run asks for files of its own, so that a file an earlier run asked for, which the engine
  // may hold, is not read from its cache unasked.
  const run = String(performance.now()).replace(".", "");
  const fileOf = (index: number): string => `/strict-css-source-${run}-${index}.woff2`;
  const sheet = document.createElement("style");

  document.head.append(sheet);
  performance.setResourceTimingBufferSize(asked.length + 1000);
  performance.clearResourceTimings();

  sheet.textContent = asked
    .map(
      (form, index) =>
        `@font-face{font-family:strict-css-source-${index};src:url(${fileOf(index)}) ${form.text}}`,
    )
    .join("");

  await Promise.all(
    asked.map(async (_, index) => {
      // A face whose file is missing fails to load: what is asked is whether the file was.
      await document.fonts.load(`16px strict-css-source-${index}`).catch(() => []);
    }),
  );

  const requested = new Set(
    performance.getEntriesByType("resource").map((entry) => new URL(entry.name).pathname),
  );

  sheet.remove();

  return asked.flatMap((form, index) => (requested.has(fileOf(index)) ? [form.id] : []));
};
