/**
 * The script that runs in a dev page before its compiled style modules. The document links the
 * rules of every compiled style module, and a module that runs adds its own in a
 * `<style data-strict-css>`, which an edit replaces. This takes a module's rules out of the link
 * once the module has added them, before the browser paints: no rule applies twice, and one that an
 * edit removes is gone. The link keeps the rules of the modules that have not run, which draw what
 * the server rendered with them, and leaves the page when it has none.
 *
 * Vite serves this file by itself, so it imports nothing.
 */
const linked = 'link[rel~="stylesheet" i][href*="/@strict-css/sheet.css"]';

// What a link that only reads the stylesheet applies to.
const nothing = "not all";

const rulesOf = (sheet: CSSStyleSheet | null) =>
  Array.from(sheet?.cssRules ?? [], (rule) => rule.cssText);

// Takes the rules that `isKept` refuses out of a link, and the link out of the page when it has
// none left. `@layer sc,so;` always stays: without it a layer of the rules that are left could come
// before one it is declared after.
const prune = (link: HTMLLinkElement, isKept: (rule: string) => boolean) => {
  const { sheet } = link;

  if (sheet === null) return;

  let kept = 0;

  for (let index = sheet.cssRules.length - 1; index >= 0; index -= 1) {
    const rule = sheet.cssRules[index];

    if (rule === undefined || rule instanceof CSSLayerStatementRule) continue;

    if (isKept(rule.cssText)) kept += 1;
    else sheet.deleteRule(index);
  }

  if (kept === 0) link.remove();
};

// Takes out of a link the rules the server has no more: a module edited after the page loaded and
// before the module ran adds other rules than the link has of it.
const refresh = (link: HTMLLinkElement) => {
  const read = document.createElement("link");

  read.rel = "stylesheet";
  read.media = nothing;
  read.nonce = link.nonce;
  read.crossOrigin = link.crossOrigin;
  read.href = `${link.href.replace(/[?#].*$/, "")}?t=${performance.now()}`;
  read.addEventListener("load", () => {
    const served = new Set(rulesOf(read.sheet));

    read.remove();
    prune(link, (rule) => served.has(rule));
  });
  read.addEventListener("error", () => read.remove());
  document.head.append(read);
};

// Whether scripts may read a link's rules: not those of another origin, such as the dev server's in a
// page that another server writes, unless the link asks for them.
const isReadable = ({ sheet }: HTMLLinkElement) => {
  try {
    return sheet?.cssRules !== undefined;
  } catch {
    return false;
  }
};

const replaced = new WeakSet<HTMLLinkElement>();

// Puts a link that asks for its rules in the place of one that does not. The one there stays until
// the other has loaded, and for good where the dev server does not share its files with the page.
const replace = (link: HTMLLinkElement) => {
  if (replaced.has(link)) return;

  const readable = document.createElement("link");

  replaced.add(link);
  readable.rel = link.rel;
  readable.media = link.media;
  readable.nonce = link.nonce;
  readable.crossOrigin = "anonymous";
  readable.href = link.href;
  readable.addEventListener("load", () => link.remove());
  readable.addEventListener("error", () => readable.remove());
  link.after(readable);
};

// The modules' styles that a link was last held against.
const heldAgainst = new WeakMap<HTMLLinkElement, ReadonlySet<HTMLStyleElement>>();

const update = () => {
  const styles = [...document.querySelectorAll<HTMLStyleElement>("style[data-strict-css]")];
  const adopted = new Set(styles.flatMap(({ sheet }) => rulesOf(sheet)));

  for (const link of document.querySelectorAll<HTMLLinkElement>(linked)) {
    // One still loading is read once it has loaded.
    if (link.media === nothing || link.sheet === null) continue;

    if (!isReadable(link)) {
      replace(link);
      continue;
    }

    const before = heldAgainst.get(link);
    const added = styles.filter((style) => before?.has(style) !== true);
    const rules = new Set(rulesOf(link.sheet));

    heldAgainst.set(link, new Set(styles));
    prune(link, (rule) => !adopted.has(rule));

    if (
      link.isConnected &&
      added.some(({ sheet }) => rulesOf(sheet).some((rule) => !rules.has(rule)))
    ) {
      refresh(link);
    }
  }
};

new MutationObserver(update).observe(document.head, { childList: true, subtree: true });

// A stylesheet's load does not bubble.
document.addEventListener("load", update, true);

update();
