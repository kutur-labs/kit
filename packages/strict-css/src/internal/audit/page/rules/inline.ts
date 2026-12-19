// The class declarations that can never apply because the element's `style` attribute declares
// the same property: an inline declaration beats every class. A renderer that places and sizes
// some parts inline, as effect/ui/kit does, leaves such a declaration dead in a look. Custom
// properties, `!important` declarations, rules for a pseudo-element and the selectors of a list
// whose subject names no class, such as `button` or `a[href$=".pdf"]`, are left out.
//
// A logical property and its physical twin count as one, read in the element's direction and a
// horizontal writing mode. A rule under a pointer or focus state counts as if the state were on,
// and the `style` attributes are read as they are now.
import * as Effect from "effect/Effect";

import { Inline, InlineReason } from "../../finding.ts";
import { observe, describe, Dom } from "../dom.ts";
import { complexSelectors, namesClass, subjectOf } from "../selector.ts";

const rulesOf = (): ReadonlyArray<CSSStyleRule> => {
  const rules: Array<CSSStyleRule> = [];

  const collect = (list: CSSRuleList) => {
    for (const rule of list) {
      if (rule instanceof CSSStyleRule) rules.push(rule);

      if (rule instanceof CSSGroupingRule || rule instanceof CSSStyleRule) collect(rule.cssRules);
    }
  };

  for (const sheet of [...document.styleSheets, ...document.adoptedStyleSheets]) {
    try {
      collect(sheet.cssRules);
    } catch {
      // A stylesheet of another origin, whose rules a script may not read.
    }
  }

  return rules;
};

// A rule for a state the element is not in now still names it, and so does one for an element
// out of that state. A stylesheet that writes each condition in `:where()`, as strict-css does,
// is left with an empty one, which no selector takes.
const resting = (selector: string) =>
  selector
    .replaceAll(/:(?:hover|active|focus-visible|focus-within|focus)\b/g, "")
    .replaceAll(/:not\(\)/g, "")
    .replaceAll(/:(?:where|is)\(\)/g, "");

// Whether a selector of the list that names a class in its subject matches the element.
const names = (element: Element, selector: string) =>
  !selector.includes("::") &&
  complexSelectors(selector).some((complex) => {
    if (!namesClass(subjectOf(complex))) return false;

    try {
      return element.matches(resting(complex));
    } catch {
      return false;
    }
  });

// The declarations of a style attribute as its author wrote them, each with the longhands it
// sets: `padding: 8px` is one, which sets four. A later declaration of a longhand wins.
const authored = (element: HTMLElement | SVGElement): ReadonlyMap<string, string> => {
  const scratch = document.createElement("div").style;
  const text = element.getAttribute("style") ?? "";
  const longhands = new Map<string, string>();
  let start = 0;
  let depth = 0;
  let quote: string | undefined;

  const declaration = (end: number) => {
    const written = text.slice(start, end);
    const colon = written.indexOf(":");
    const name = written.slice(0, colon).trim().toLowerCase();

    if (colon < 0 || name === "" || name.startsWith("--")) return;
    scratch.cssText = written;

    for (const longhand of scratch) longhands.set(longhand, name);
  };

  // By UTF-16 unit, as `slice` counts: every delimiter is one.
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];

    if (quote !== undefined) {
      if (character === quote && text[index - 1] !== "\\") quote = undefined;
    } else if (character === '"' || character === "'") {
      quote = character;
    } else if (character === "(") {
      depth += 1;
    } else if (character === ")") {
      depth = Math.max(0, depth - 1);
    } else if (character === ";" && depth === 0) {
      declaration(index);
      start = index + 1;
    }
  }

  declaration(text.length);

  return longhands;
};

// The logical property a physical one sets in this element, or the property itself.
const twinOf = (element: Element) => {
  const rtl = getComputedStyle(element).direction === "rtl";

  const sides = new Map([
    ["top", "block-start"],
    ["bottom", "block-end"],
    ["left", rtl ? "inline-end" : "inline-start"],
    ["right", rtl ? "inline-start" : "inline-end"],
  ]);

  return (property: string) => {
    const inset = sides.get(property);

    if (inset !== undefined) return `inset-${inset}`;

    const side = /^(margin|padding|border)-(top|right|bottom|left)(-.+)?$/.exec(property);

    if (side !== null) return `${side[1] ?? ""}-${sides.get(side[2] ?? "") ?? ""}${side[3] ?? ""}`;

    const dimension = /^(min-|max-)?(width|height)$/.exec(property);

    if (dimension !== null) {
      return `${dimension[1] ?? ""}${dimension[2] === "width" ? "inline" : "block"}-size`;
    }

    const flow = /^overflow-(x|y)$/.exec(property);

    return flow === null ? property : `overflow-${flow[1] === "x" ? "inline" : "block"}`;
  };
};

export const inline = Effect.fn("Audit.rule.Inline")(function* () {
  const page = yield* Dom;
  const rules = rulesOf();
  const sometimes = page.options.inline?.sometimes ?? {};

  // Hidden elements too: a popup drawn closed keeps the look it opens with.
  const styled = [
    ...new Set(page.regions.flatMap((region) => [region, ...region.querySelectorAll("[style]")])),
  ].filter(
    (element): element is HTMLElement | SVGElement =>
      (element instanceof HTMLElement || element instanceof SVGElement) &&
      element.style.length > 0 &&
      !page.isExcluded(element),
  );

  return styled.flatMap((element) => {
    const twin = twinOf(element);
    const wrote = authored(element);

    // Each longhand the attribute sets, by its logical name, with the declaration that set it.
    const declared = new Map(
      [...element.style].flatMap((property) =>
        property.startsWith("--")
          ? []
          : [[twin(property), wrote.get(property) ?? property] as const],
      ),
    );

    const allowed = new Set(
      Object.entries(sometimes).flatMap(([selector, properties]) =>
        element.matches(selector) ? properties : [],
      ),
    );

    // One finding for each class rule and declaration of the attribute that shadows it.
    const shadowed = new Map<
      string,
      { rule: string; written: string; properties: Array<string> }
    >();

    const seen = new Set<string>();

    for (const rule of rules) {
      if (!names(element, rule.selectorText)) continue;

      for (const property of rule.style) {
        const written = declared.get(twin(property));

        if (
          written === undefined ||
          allowed.has(property) ||
          seen.has(property) ||
          rule.style.getPropertyPriority(property) === "important"
        ) {
          continue;
        }

        seen.add(property);
        const key = `${rule.selectorText}\n${written}`;
        const group = shadowed.get(key) ?? { rule: rule.selectorText, written, properties: [] };
        group.properties.push(property);
        shadowed.set(key, group);
      }
    }

    const at = describe(element);

    return [...shadowed.values()].map(({ rule, written, properties }) =>
      observe(
        element,
        new Inline({
          at,
          pseudo: null,
          wcag: [],
          properties,
          rule,
          declared: written,
          reason: InlineReason.cases.Shadowed.make({}),
          message: `${at} takes ${properties.join(", ")} from a class (${rule}), and its style attribute declares ${written}, which beats every class, so the class never applies. Take the ${properties.length === 1 ? "property" : "properties"} out of the element's look and exclude ${properties.length === 1 ? "it" : "them"} from its style option, or list ${properties.length === 1 ? "it" : "them"} in inline.sometimes when the attribute declares ${written} in some states only.`,
        }),
      ),
    );
  });
});
