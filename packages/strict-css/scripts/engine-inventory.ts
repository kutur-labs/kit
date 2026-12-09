// What a browser engine reads of the CSS that is no property: its at-rules, its selectors and its
// media and container features, and the function that asks it. scripts/engines.ts sends the
// function to the three engines Playwright pins and writes the answers to `inventory` of
// scripts/engines.json; test/inventory.test.ts holds scripts/inventory.ts to them, and
// test/browser/engines.test.ts asks each engine again.
//
// - An at-rule is read where the engine keeps a rule of it in the CSSOM, written as `atText`
//   writes it; one written inside another, where the outer rule's text has it.
// - A selector is read where `CSS.supports(selector(…))` says so.
// - A media feature is read where a query of it or its negation matches: an engine keeps a
//   feature it does not know as text, and neither matches.
// - A container feature, likewise, where a rule of it or of its negation styles an element of a
//   container. The features of a scroll state are asked in `scroll-state()`, and `fallback` in
//   `anchored()`.
// - A value of a media feature of keywords, where the query of it and of its negation answer
//   apart: each value of `mediaValues`.
// - A form of a query the package writes, beyond the names of the data: a technology and a format
//   of a font where `CSS.supports(font-tech(…))` says so, and each value of a scroll state as a
//   container feature is asked.
//
// The function closes over nothing, since Playwright sends its text.

/** One thing asked: its name in the data, and the text it is asked with. */
export interface Asked {
  readonly id: string;
  readonly kind: "atrule" | "selector" | "media" | "value" | "container" | "query";
  readonly text: string;
}

/**
 * The values of each media feature of keywords, as Media Queries 5 gives them: each is asked by
 * itself, so a value an engine reads is one the inventory writes or says why not.
 */
export const mediaValues = {
  "any-hover": ["none", "hover"],
  "any-pointer": ["none", "coarse", "fine"],
  "color-gamut": ["srgb", "p3", "rec2020"],
  "device-posture": ["continuous", "folded"],
  "display-mode": ["fullscreen", "standalone", "minimal-ui", "browser", "picture-in-picture"],
  "dynamic-range": ["standard", "high"],
  "forced-colors": ["none", "active"],
  hover: ["none", "hover"],
  "inverted-colors": ["none", "inverted"],
  orientation: ["portrait", "landscape"],
  "overflow-block": ["none", "scroll", "paged"],
  "overflow-inline": ["none", "scroll"],
  pointer: ["none", "coarse", "fine"],
  "prefers-color-scheme": ["light", "dark"],
  "prefers-contrast": ["no-preference", "more", "less", "custom"],
  "prefers-reduced-motion": ["no-preference", "reduce"],
  "prefers-reduced-transparency": ["no-preference", "reduce"],
  scan: ["interlace", "progressive"],
  scripting: ["none", "initial-only", "enabled"],
  update: ["none", "slow", "fast"],
  "video-dynamic-range": ["standard", "high"],
} as const satisfies Readonly<Record<string, ReadonlyArray<string>>>;

/**
 * Media features the engines read that the W3C's data lacks: each is asked as the data's are,
 * and the inventory has an entry for it.
 */
export const beyondData = { media: ["device-posture"] } as const;

/** Texts, by the name of what each is asked about. */
interface Texts {
  readonly [name: string]: string;
}

// The text a rule of each at-rule is asked with: one an engine that reads the at-rule keeps.
const atText: Texts = {
  "@-webkit-keyframes": "@-webkit-keyframes x{to{opacity:0}}",
  "@annotation": "@font-feature-values x{@annotation{a:1}}",
  "@apply": ".a{@apply --x;}",
  "@character-variant": "@font-feature-values x{@character-variant{a:1}}",
  "@charset": '@charset "utf-8";',
  "@color-profile": "@color-profile --x{src:url(x.icc)}",
  "@container": "@container (min-width:1px){.a{color:red}}",
  "@contents": ".a{@contents;}",
  "@counter-style": '@counter-style x{system:cyclic;symbols:"a"}',
  "@custom-media": "@custom-media --x (min-width:1px);",
  "@custom-selector": "@custom-selector :--x .a;",
  "@else": "@when media(width>1px){.a{color:red}}@else{.a{color:blue}}",
  "@environment-map": "@environment-map x{}",
  "@font-face": "@font-face{font-family:x;src:url(x)}",
  "@font-feature-values": "@font-feature-values x{@styleset{a:1}}",
  "@font-palette-values": "@font-palette-values --x{font-family:x}",
  "@function": "@function --x(){result:1px}",
  "@historical-forms": "@font-feature-values x{@historical-forms{a:1}}",
  "@import": '@import url("x.css")',
  "@keyframes": "@keyframes x{to{opacity:0}}",
  "@layer": "@layer x{.a{color:red}}",
  "@location": "@location x{}",
  "@media": "@media (min-width:1px){.a{color:red}}",
  "@mixin": "@mixin --x(){color:red}",
  "@namespace": '@namespace svg url("http://www.w3.org/2000/svg");',
  "@navigation": "@navigation x{}",
  "@ornaments": "@font-feature-values x{@ornaments{a:1}}",
  "@page": "@page{margin:1px}",
  "@position-try": "@position-try --x{top:0}",
  "@private": "@private{}",
  "@property": "@property --x{syntax:'*';inherits:false}",
  "@scope": "@scope (.a){.b{color:red}}",
  "@starting-style": "@starting-style{.a{color:red}}",
  "@styleset": "@font-feature-values x{@styleset{a:1}}",
  "@stylistic": "@font-feature-values x{@stylistic{a:1}}",
  "@supports": "@supports (color:red){.a{color:red}}",
  "@supports-condition": "@supports-condition --x{color:red}",
  "@swash": "@font-feature-values x{@swash{a:1}}",
  "@view-transition": "@view-transition{navigation:auto}",
  "@when": "@when media(width>1px){.a{color:red}}",
};

// The margin boxes of a page are at-rules inside `@page`.
const boxed = (name: string): string => `@page{${name}{content:"x"}}`;

// What a functional selector is asked with, where `(x)` is none it reads.
const selectorArgs: Texts = {
  "::cue-region()": "::cue-region(#x)",
  "::cue()": "::cue(b)",
  "::highlight()": "::highlight(x)",
  "::nth-fragment()": "::nth-fragment(1)",
  "::part()": "::part(x)",
  "::picker()": "::picker(select)",
  "::scroll-button()": "::scroll-button(up)",
  "::slotted()": "::slotted(b)",
  "::view-transition-group-children()": "::view-transition-group-children(x)",
  "::view-transition-group()": "::view-transition-group(x)",
  "::view-transition-image-pair()": "::view-transition-image-pair(x)",
  "::view-transition-new()": "::view-transition-new(x)",
  "::view-transition-old()": "::view-transition-old(x)",
  ":active-view-transition-type()": ":active-view-transition-type(x)",
  ":current()": ":current(b)",
  ":dir()": ":dir(rtl)",
  ":has()": ":has(b)",
  ":heading()": ":heading(1)",
  ":host-context()": ":host-context(b)",
  ":host()": ":host(.x)",
  ":is()": ":is(b)",
  ":lang()": ":lang(en)",
  ":link-to()": ":link-to(x)",
  ":matches()": ":matches(b)",
  ":not()": ":not(b)",
  ":nth-child()": ":nth-child(2n+1 of .x)",
  ":nth-col()": ":nth-col(1)",
  ":nth-last-child()": ":nth-last-child(1)",
  ":nth-last-col()": ":nth-last-col(1)",
  ":nth-last-of-type()": ":nth-last-of-type(1)",
  ":nth-of-page()": ":nth-of-page(1)",
  ":nth-of-type()": ":nth-of-type(1)",
  ":nth()": ":nth(1)",
  ":state()": ":state(x)",
  ":where()": ":where(b)",
  "&": "&",
  "+": "a+b",
  ">": "a>b",
  "||": "a||b",
  "~": "a~b",
};

// The technologies and formats of a font that CSS Fonts 4 names, and the values of a scroll state
// in the flow's terms: the physical ones are refused as a look's physical keys are.
const fontTechs = [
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
];

const fontFormats = [
  "collection",
  "embedded-opentype",
  "opentype",
  "truetype",
  "svg",
  "woff",
  "woff2",
];

const scrollValues = {
  stuck: ["block-start", "block-end", "inline-start", "inline-end", "block", "inline"],
  snapped: ["block-start", "block-end", "block", "inline"],
  scrollable: ["block-start", "block-end", "inline-start", "inline-end", "block", "inline"],
  scrolled: ["block-start", "block-end", "inline-start", "inline-end", "block", "inline"],
} as const satisfies Readonly<Record<string, ReadonlyArray<string>>>;

/** The forms of a query the package writes that the data names no feature for. */
export const queryForms: ReadonlyArray<string> = [
  ...fontTechs.map((tech) => `font-tech(${tech})`),
  ...fontFormats.map((format) => `font-format(${format})`),
  ...Object.entries(scrollValues).flatMap(([feature, values]) =>
    values.map((value) => `scroll-state(${feature}:${value})`),
  ),
];

/** What the engines are asked of what is no property, from the names the data has. */
export const askedOf = (data: {
  readonly atrules: ReadonlyArray<string>;
  readonly selectors: ReadonlyArray<string>;
  readonly media: ReadonlyArray<string>;
  readonly container: ReadonlyArray<string>;
}): ReadonlyArray<Asked> => [
  ...data.atrules.map((name): Asked => ({
    id: name,
    kind: "atrule",
    text: atText[name] ?? boxed(name),
  })),
  ...data.selectors.map((name): Asked => ({
    id: name,
    kind: "selector",
    text: selectorArgs[name] ?? (name.endsWith("()") ? `${name.slice(0, -2)}(x)` : name),
  })),
  ...[...data.media, ...beyondData.media].map((name): Asked => ({
    id: name,
    kind: "media",
    text: `(${name})`,
  })),
  ...Object.entries(mediaValues).flatMap(([feature, values]) =>
    values.map((value): Asked => ({
      id: `${feature}:${value}`,
      kind: "value",
      text: `(${feature}:${value})`,
    })),
  ),
  ...data.container.map((name): Asked => ({
    id: name,
    kind: "container",
    text: ["scrollable", "scrolled", "snapped", "stuck"].includes(name)
      ? `scroll-state(${name})`
      : name === "fallback"
        ? `anchored(${name})`
        : `(${name})`,
  })),
  ...queryForms.map((form): Asked => ({ id: form, kind: "query", text: form })),
];

/** Asks the engine of the page it runs in: the ids of what it reads. */
export const read = (asked: ReadonlyArray<Asked>): ReadonlyArray<string> => {
  const sheet = document.createElement("style");

  document.head.append(sheet);

  const kept = (text: string): boolean => {
    // A stylesheet that imports another is not read until that one loads, in Firefox: the rule
    // is inserted into one that is.
    if (text.startsWith("@import")) {
      sheet.textContent = "";

      try {
        sheet.sheet?.insertRule(text);
      } catch {
        return false;
      }

      return sheet.sheet?.cssRules[0] instanceof CSSImportRule;
    }

    sheet.textContent = text;

    const rules = sheet.sheet?.cssRules;

    if (rules === undefined || rules.length === 0) return false;

    // A rule an engine does not read is dropped, or kept as a style rule of no selector.
    return [...rules].some((rule) => !(rule instanceof CSSStyleRule) || rule.cssText.includes("@"));
  };

  const yes = asked.filter((one) => {
    switch (one.kind) {
      // A rule asked inside another (`@swash` in `@font-feature-values`, a margin box in
      // `@page`) is read where the outer rule's text has it: an engine keeps the outer rule
      // and drops a block inside it it does not read.
      case "atrule": {
        return (
          kept(one.text) &&
          (one.text.startsWith(one.id) ||
            [...(sheet.sheet?.cssRules ?? [])].some((rule) =>
              rule.cssText.replaceAll(/\s/g, "").includes(`${one.id}{`),
            ))
        );
      }

      case "selector": {
        return CSS.supports(`selector(${one.text})`);
      }

      case "media": {
        return matchMedia(one.text).matches || matchMedia(`not ${one.text}`).matches;
      }

      // A value is read where the query and its negation answer apart: an engine answers both
      // no for a value it does not know.
      case "value": {
        return matchMedia(one.text).matches !== matchMedia(`not ${one.text}`).matches;
      }

      case "query":
      case "container": {
        // A form of `@supports`, asked as its text.
        if (one.text.startsWith("font-")) return CSS.supports(one.text);

        const host = document.createElement("div");

        // An engine that reads no scroll state drops a `container-type` that names one.
        host.style.cssText = `container-type:${one.text.startsWith("scroll-state") ? "scroll-state" : "size"};inline-size:100px;block-size:100px;overflow:auto`;
        const child = document.createElement("p");

        child.className = "x";
        child.textContent = "x";
        host.append(child);
        document.body.append(host);

        const styled = (query: string): boolean => {
          sheet.textContent = `@container ${query}{.x{outline-style:solid}}`;

          return getComputedStyle(child).outlineStyle === "solid";
        };

        const answer = styled(one.text) || styled(`not ${one.text}`);

        host.remove();

        return answer;
      }
    }
  });

  sheet.remove();

  return yes.map((one) => `${one.kind}|${one.id}`);
};
