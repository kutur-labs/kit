// The class declarations that can never apply because the element's `style` attribute declares
// the same property: an inline declaration beats every class. A renderer that places and sizes
// some parts inline, as effect/ui/kit does, leaves such a declaration dead in a look. Custom
// properties, `!important` declarations, rules for a pseudo-element and rules that name no class
// are left out.
//
// A logical property and its physical twin count as one, read in the element's direction and a
// horizontal writing mode. A rule under a pointer or focus state counts as if the state were on,
// and the `style` attributes are read as they are now.
import * as Effect from "effect/Effect";

import { Inline, InlineReason } from "../../finding.ts";
import { describe, Dom } from "../dom.ts";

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

const names = (element: Element, selector: string) => {
  if (selector.includes("::") || !selector.includes(".")) return false;

  try {
    return element.matches(resting(selector));
  } catch {
    return false;
  }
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

    const declared = new Map(
      [...element.style].flatMap((property) =>
        property.startsWith("--") ? [] : [[twin(property), property] as const],
      ),
    );

    const allowed = new Set(
      Object.entries(sometimes).flatMap(([selector, properties]) =>
        element.matches(selector) ? properties : [],
      ),
    );

    const found = new Map<string, Inline>();
    const at = describe(element);

    for (const rule of rules) {
      if (!names(element, rule.selectorText)) continue;

      for (const property of rule.style) {
        const written = declared.get(twin(property));

        if (
          written === undefined ||
          allowed.has(property) ||
          found.has(property) ||
          rule.style.getPropertyPriority(property) === "important"
        ) {
          continue;
        }

        found.set(
          property,
          new Inline({
            at,
            pseudo: null,
            wcag: [],
            property,
            rule: rule.selectorText,
            declared: written,
            reason: InlineReason.cases.Shadowed.make({}),
            message: `${at} takes ${property} from a class (${rule.selectorText}), and its style attribute declares ${written}, which beats every class, so the class never applies. Take the property out of the element's look and exclude it from its style option, or list it in inline.sometimes when the attribute declares it in some states only.`,
          }),
        );
      }
    }

    return [...found.values()];
  });
});
