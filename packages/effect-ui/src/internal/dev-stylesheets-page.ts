/// <reference types="vite/client" />
/**
 * The script that runs in a dev page before its compiled style modules, also where no style module
 * runs. The document links the rules of every compiled style module, each module's after a rule that
 * names it, and a module that runs adds its own in a `<style data-strict-css>`, which an edit
 * replaces. This keeps the link to the modules that have not run in the page, as the server has them
 * now:
 *
 * - The rules of a module that runs leave the link before the browser paints, whatever the module
 *   adds: an edit may have changed them, taken some of them or left none.
 * - The server says when a style module changes or its file is deleted, and the link is read again.
 *   It is read once at the start too, for an edit made while the page loaded.
 *
 * What the server drew before an edit has classes that the edit may have no rule for. While such a
 * module has not run, the rules of the classes in the page stay beside its new ones.
 */
const linked = 'link[rel~="stylesheet" i][href*="/@strict-css/sheet.css"]';

const linksOf = () => document.querySelectorAll<HTMLLinkElement>(linked);

// Whether scripts may read a link's rules: not those of another origin, such as the dev server's in a
// page that another server writes, unless the link asks for them.
const isReadable = ({ sheet }: HTMLLinkElement) => {
  try {
    return sheet?.cssRules !== undefined;
  } catch {
    return false;
  }
};

// A module's rules start with an empty one, whose selector is the `<style>` the module adds.
const isName = (rule: CSSRule): rule is CSSStyleRule =>
  rule instanceof CSSStyleRule && rule.selectorText.startsWith("style[data-strict-css=");

// The name each rule of a stylesheet stands under: none in one that another plugin served.
const namesIn = (sheet: CSSStyleSheet) => {
  let name = "";

  return Array.from(sheet.cssRules, (rule) => (isName(rule) ? (name = rule.selectorText) : name));
};

const discard = (
  from: CSSStyleSheet | CSSGroupingRule,
  isGone: (rule: CSSRule, index: number) => boolean,
) => {
  for (let index = from.cssRules.length - 1; index >= 0; index -= 1) {
    const rule = from.cssRules[index];

    if (rule !== undefined && isGone(rule, index)) from.deleteRule(index);
  }
};

const discardModules = (sheet: CSSStyleSheet, isGone: (name: string) => boolean) => {
  const names = namesIn(sheet);
  const gone = new Set([...new Set(names)].filter(isGone));

  if (gone.size > 0) discard(sheet, (_, index) => gone.has(names[index] ?? ""));
};

// The links another took the place of, which stay in the page for the rules its markup holds. One
// that left the page is held by nothing here, however many edits a page sees.
const superseded = new WeakSet<HTMLLinkElement>();

// The name of every module that ran, with those of a module the page no longer has.
const ran = new Set<string>();

// Never in the page: it has a module's name in turn, for a rule's selector to match.
const probe = document.createElement("style");

const hasRun = (selector: string) =>
  [...ran].some((module) => {
    probe.dataset["strictCss"] = module;

    return probe.matches(selector);
  });

// The last link stays once every module ran, with no rules: an edit reads it again, and may bring
// back a module that has not run.
const release = (link: HTMLLinkElement) => {
  const { sheet } = link;

  if (sheet === null || !isReadable(link)) return;

  discardModules(sheet, (name) => name !== "" && hasRun(name));

  if (superseded.has(link) && sheet.cssRules.length === 0) link.remove();
};

const classesIn = (text: string) =>
  Array.from(text.matchAll(/\.(-?[A-Za-z_][\w-]*)/g), ([, name = ""]) => name);

// Whether a rule is of a class that the page's markup has and `served` has no rule for. One that
// other rules name, such as keyframes, stays beside those.
const isHeld = (rule: CSSRule, served: ReadonlySet<string>): boolean => {
  // First, since a style rule is a grouping one too where a browser nests rules in it.
  if (rule instanceof CSSStyleRule) {
    return classesIn(rule.selectorText).some(
      (name) => !served.has(name) && document.getElementsByClassName(name).length > 0,
    );
  }

  if (rule instanceof CSSGroupingRule) {
    discard(rule, (inner) => !isHeld(inner, served));

    return rule.cssRules.length > 0;
  }

  return "name" in rule || rule instanceof CSSLayerStatementRule;
};

// Takes out of a link what `served`, read since, has in its place: all but the rules of the classes
// that the markup of a module still has. A link with none leaves the page.
const supersede = (link: HTMLLinkElement, served: CSSStyleSheet) => {
  const { sheet } = link;

  if (sheet === null || !isReadable(link)) {
    link.remove();

    return;
  }

  const current = new Set(namesIn(served));
  const classes = new Set([...served.cssRules].flatMap(({ cssText }) => classesIn(cssText)));

  discardModules(sheet, (name) => name === "" || !current.has(name));
  discard(sheet, (rule) => !isName(rule) && !isHeld(rule, classes));

  const names = namesIn(sheet);

  const drawn = new Set(
    names.filter((_, index) => {
      const rule = sheet.cssRules[index];

      return (
        rule !== undefined &&
        !isName(rule) &&
        (rule instanceof CSSStyleRule || rule instanceof CSSGroupingRule)
      );
    }),
  );

  discardModules(sheet, (name) => !drawn.has(name));

  if (sheet.cssRules.length === 0) link.remove();
};

const textOf = (link: HTMLLinkElement) =>
  isReadable(link)
    ? Array.from(link.sheet?.cssRules ?? [], ({ cssText }) => cssText).join("\n")
    : undefined;

// The link each read is for, by the link that reads. A read applies to nothing until it takes the
// link's place. One that an edit asked for may end after a later one's, which takes it out of here.
const reads = new Map<HTMLLinkElement, HTMLLinkElement>();

const settle = (next: HTMLLinkElement, link: HTMLLinkElement) => {
  const { sheet } = next;

  release(next);

  if (!link.isConnected || sheet === null || !isReadable(next) || textOf(next) === textOf(link)) {
    next.remove();

    return;
  }

  // Of the stylesheet, not the element: a browser may load a link again whose attribute changes.
  sheet.media.mediaText = link.sheet?.media.mediaText ?? link.media;
  superseded.add(link);

  for (const each of linksOf()) {
    if (superseded.has(each)) supersede(each, sheet);
  }
};

// Outside `read`, since a listener made there would hold `link` for as long as the page has `next`,
// and through it every link before.
const settled = ({ type, currentTarget: next }: Event) => {
  if (!(next instanceof HTMLLinkElement)) return;

  const link = reads.get(next);
  reads.delete(next);

  if (link === undefined || type === "error") next.remove();
  else settle(next, link);
};

const read = (link: HTMLLinkElement) => {
  const next = document.createElement("link");

  for (const { name, value } of link.attributes) next.setAttribute(name, value);

  for (const [earlier, of] of reads) {
    if (of === link) {
      reads.delete(earlier);
      earlier.remove();
    }
  }

  reads.set(next, link);
  next.media = "not all";
  next.nonce = link.nonce;
  // Scripts may then read it, where the dev server shares its files with a page of another origin.
  next.crossOrigin = link.crossOrigin ?? "anonymous";
  next.href = `${link.href.replace(/[?#].*$/, "")}?t=${performance.now()}`;
  next.addEventListener("load", settled);
  next.addEventListener("error", settled);
  link.after(next);
};

// Reads the server's stylesheet again, and draws with it in place of what the page links.
const refresh = () => {
  // Listed before the first read, which takes an earlier read of its link out of `reads`.
  const current = Array.from(linksOf()).filter(
    (link) => !link.disabled && !superseded.has(link) && !reads.has(link),
  );

  for (const link of current) read(link);
};

const update = () => {
  for (const style of document.querySelectorAll<HTMLStyleElement>("style[data-strict-css]")) {
    ran.add(style.dataset["strictCss"] ?? "");
  }

  for (const link of linksOf()) release(link);
};

new MutationObserver(update).observe(document.head, { childList: true, subtree: true });

// A stylesheet's load does not bubble.
document.addEventListener("load", update, true);

import.meta.hot?.on("@kutur-kit/ui:compiled-styles", refresh);

update();

refresh();
