// The browser audit. `audit`, `recordMotion` and `variations` are @kutur-kit/effect-ui-stylex's
// until that package is retired and they move here. `inlineOverrides` is this package's own rule.
//
// Vitest browser mode calls these directly; Playwright sends them to the page as source, through
// `page.evaluate`. Each therefore reaches nothing outside its own body: no import, no module
// constant, no helper of this module.
import type { Finding } from "@kutur-kit/effect-ui-stylex/testing";

export { audit, recordMotion, variations } from "@kutur-kit/effect-ui-stylex/testing";

export type {
  AuditOptions,
  AuditRule,
  Finding,
  Variation,
} from "@kutur-kit/effect-ui-stylex/testing";

export type InlineOptions = Readonly<{
  /** Selector of the subtree to check. Default `body`. */
  root?: string;
  /**
   * Properties a class may declare on the elements a selector matches although their `style`
   * attribute declares them now, because it does so in some states only and the class applies in
   * the others: `{ "[role=listbox]": ["max-height", "overflow-y"] }`. Named as the class declares
   * them.
   */
  sometimes?: Readonly<Record<string, ReadonlyArray<string>>>;
}>;

/**
 * The class declarations that can never apply because the element's `style` attribute declares
 * the same property: @effect/ui-kit places and sizes some parts inline, and an inline declaration
 * beats every class. Each finding names a declaration to take out of a look, and a property to
 * exclude from that element's `style` option. Custom properties and `!important` declarations
 * are left out, and so is a rule for a pseudo-element.
 *
 * A logical property and its physical twin count as one, read in the element's direction and a
 * horizontal writing mode. A rule under a pointer or focus state counts as if the state were on.
 * Call it with every state of the page drawn, since it reads the `style` attributes of now.
 */
export const inlineOverrides = ({
  root = "body",
  sometimes = {},
}: InlineOptions = {}): ReadonlyArray<Finding<"inline">> => {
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

  // A rule for a state the element is not in now still names it.
  const resting = (selector: string) =>
    selector.replaceAll(/:(?:hover|active|focus-visible|focus-within|focus)\b/g, "");

  const names = (element: Element, selector: string) => {
    if (selector.includes("::")) return false;

    try {
      return element.matches(resting(selector));
    } catch {
      return false;
    }
  };

  const twinOf = (element: Element) => {
    const rtl = getComputedStyle(element).direction === "rtl";

    const sides = new Map([
      ["top", "block-start"],
      ["bottom", "block-end"],
      ["left", rtl ? "inline-end" : "inline-start"],
      ["right", rtl ? "inline-start" : "inline-end"],
    ]);

    // The logical property a physical one sets in this element, or the property itself.
    return (property: string) => {
      const inset = sides.get(property);

      if (inset !== undefined) return `inset-${inset}`;

      const side = /^(margin|padding|border)-(top|right|bottom|left)(-.+)?$/.exec(property);

      if (side !== null) {
        return `${side[1] ?? ""}-${sides.get(side[2] ?? "") ?? ""}${side[3] ?? ""}`;
      }

      const dimension = /^(min-|max-)?(width|height)$/.exec(property);

      if (dimension !== null) {
        return `${dimension[1] ?? ""}${dimension[2] === "width" ? "inline" : "block"}-size`;
      }

      const flow = /^overflow-(x|y)$/.exec(property);

      return flow === null ? property : `overflow-${flow[1] === "x" ? "inline" : "block"}`;
    };
  };

  const describe = (element: Element) => {
    const id = element.id === "" ? "" : `#${element.id}`;
    const role = element.getAttribute("role");
    const text = (element.textContent ?? "").trim().replaceAll(/\s+/g, " ").slice(0, 32);

    return `${element.tagName.toLowerCase()}${id}${role === null ? "" : `[role=${role}]`}${text === "" ? "" : ` "${text}"`}`;
  };

  const scope = document.querySelector(root);

  if (scope === null) throw new Error(`inlineOverrides: no element matches root "${root}".`);

  const styled = [scope, ...scope.querySelectorAll("[style]")].filter(
    (element): element is HTMLElement | SVGElement =>
      (element instanceof HTMLElement || element instanceof SVGElement) && element.style.length > 0,
  );

  return styled.flatMap((element) => {
    const twin = twinOf(element);

    const inline = new Map(
      [...element.style].flatMap((property) =>
        property.startsWith("--") ? [] : [[twin(property), property] as const],
      ),
    );

    const allowed = new Set(
      Object.entries(sometimes).flatMap(([selector, properties]) =>
        element.matches(selector) ? properties : [],
      ),
    );

    const found = new Map<string, Finding<"inline">>();

    for (const rule of rules) {
      if (!names(element, rule.selectorText)) continue;

      for (const property of rule.style) {
        const written = inline.get(twin(property));

        if (
          written === undefined ||
          allowed.has(property) ||
          found.has(property) ||
          rule.style.getPropertyPriority(property) === "important"
        ) {
          continue;
        }

        found.set(property, {
          rule: "inline",
          at: describe(element),
          message: `takes ${property} from a class (${rule.selectorText}), and its style attribute declares ${written}, which beats every class, so the class never applies. Take the property out of the element's look and exclude it from its style option, or list it in \`sometimes\` when the attribute declares it in some states only.`,
        });
      }
    }

    return [...found.values()];
  });
};
