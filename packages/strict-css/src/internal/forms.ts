// The forms of the at-rules some engines keep and others drop. Apart from internal/rule.ts, which
// writes the rules, so that internal/functions.ts holds a value made of one (a call of a custom
// function) to the key it is set on without reading the rules' writer.

/** By the id of a form of an at-rule, the engines that keep it. */
export interface ReadBy {
  readonly [form: string]: string;
}

/**
 * The forms of an at-rule that some engines keep and others drop, as scripts/engines.json has
 * them under `descriptors`, with the engines that keep each: what the build's `engines` holds a
 * rule to. A form every engine keeps is not here. test/rules-engines.test.ts holds this to the
 * file.
 */
export const readBy: ReadBy = {
  "@font-face|font-weight|auto": "Chromium",
  "@font-face|font-weight|bold 900": "Firefox",
  "@font-face|font-style|auto": "Chromium",
  "@font-face|font-stretch|auto": "Chromium",
  "@font-face|font-stretch|condensed expanded": "Firefox",
  '@font-face|font-variation-settings|"wght" 400': "Chromium and Firefox",
  "@font-face|font-variation-settings|normal": "Chromium and Firefox",
  "@font-face|font-language-override|normal": "Firefox",
  '@font-face|font-language-override|"TRK"': "Firefox",
  "@counter-style|speak-as|auto": "Chromium and Firefox",
  "@counter-style|speak-as|bullets": "Chromium and Firefox",
  "@counter-style|speak-as|numbers": "Chromium and Firefox",
  "@counter-style|speak-as|words": "Chromium and Firefox",
  "@counter-style|speak-as|spell-out": "Chromium",
  "@counter-style|speak-as|decimal": "Chromium and Firefox",
  '@font-face|src|format("collection")': "Chromium",
  '@font-face|src|format("svg")': "WebKit",
  "@font-face|src|tech(features-graphite)": "Firefox",
  "@font-face|src|tech(color-COLRv1)": "Chromium and Firefox",
  "@font-face|src|tech(color-SVG)": "Firefox and WebKit",
  "@font-face|src|tech(color-sbix)": "Chromium and WebKit",
  "@font-face|src|tech(color-CBDT)": "Chromium",
  "@page|size|10vw 20vh": "Chromium and WebKit",
  "@page|margin-top|10vw": "Chromium and WebKit",
  "@page|page-orientation|upright": "Chromium and Firefox",
  "@page|page-orientation|rotate-left": "Chromium and Firefox",
  "@page|page-orientation|rotate-right": "Chromium and Firefox",
  "@page|page-margin-safety|none": "Chromium",
  "@page|page-margin-safety|clamp": "Chromium",
  "@page|page-margin-safety|add": "Chromium",
  "@page|selector|:blank": "Firefox",
  "@page|box|top-left-corner": "Chromium",
  "@page|box|top-left": "Chromium",
  "@page|box|top-center": "Chromium",
  "@page|box|top-right": "Chromium",
  "@page|box|top-right-corner": "Chromium",
  "@page|box|bottom-left-corner": "Chromium",
  "@page|box|bottom-left": "Chromium",
  "@page|box|bottom-center": "Chromium",
  "@page|box|bottom-right": "Chromium",
  "@page|box|bottom-right-corner": "Chromium",
  "@page|box|left-top": "Chromium",
  "@page|box|left-middle": "Chromium",
  "@page|box|left-bottom": "Chromium",
  "@page|box|right-top": "Chromium",
  "@page|box|right-middle": "Chromium",
  "@page|box|right-bottom": "Chromium",
  "@view-transition|navigation|auto": "Chromium and WebKit",
  "@view-transition|navigation|none": "Chromium and WebKit",
  "@view-transition|types|slide": "Chromium and WebKit",
  "@function|result|1px": "Chromium and WebKit",
  "@function|parameter|<color>": "Chromium and WebKit",
  "@function|returns|<color>": "Chromium and WebKit",
  "@function|parameter|<length-percentage>": "Chromium and WebKit",
  "@function|returns|<length-percentage>": "Chromium and WebKit",
  "@function|parameter|<percentage>": "Chromium and WebKit",
  "@function|returns|<percentage>": "Chromium and WebKit",
  "@function|parameter|<number>": "Chromium and WebKit",
  "@function|returns|<number>": "Chromium and WebKit",
  "@function|parameter|<angle>": "Chromium and WebKit",
  "@function|returns|<angle>": "Chromium and WebKit",
  "@function|parameter|<time>": "Chromium and WebKit",
  "@function|returns|<time>": "Chromium and WebKit",
  "@function|default|<length-percentage>: 2px": "Chromium and WebKit",
  // A call given to another's argument: Chromium reads `--f(--f(1px))` and computes nothing of
  // it. test/browser/functions.test.ts asks each engine.
  "@function|argument|a call": "WebKit",
};
