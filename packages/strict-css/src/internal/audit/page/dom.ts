// The page as one run sees it: what is in scope, how an element is named, colors read through a
// canvas, and the elements every rule checks. A rule reads it as the `Dom` service.

import type { Finding } from "../finding.ts";
import type { Options } from "../options.ts";

import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Predicate from "effect/Predicate";

import { hex as hexOf, ratio as ratioOf } from "../../color.ts";
import { AuditError, AuditErrorReason } from "../error.ts";
import { type AuditedPage, type Box, type Observation, Subject } from "../protocol.ts";
import { complexSelectors, parses } from "./selector.ts";

/** A color as `[r, g, b, alpha]`, each from 0 to 1, as the canvas painted it. */
export type Rgba = readonly [number, number, number, number];

/** What a run checks, and the elements it starts from. */
export interface Scoped {
  readonly options: Options;
  /** The roots and the panels their controls name. */
  readonly regions: ReadonlyArray<Element>;
  readonly isExcluded: (element: Element) => boolean;
  readonly isInScope: (element: Element) => boolean;
  /** Whether an event's composed path lies in scope. */
  readonly isScoped: (path: ReadonlyArray<EventTarget>) => boolean;
}

export interface Page extends Scoped {
  readonly isStrict: boolean;
  readonly rgba: (color: string) => Rgba;
  /** The canvas color of the scheme in use, which shows where nothing sets a background. */
  readonly pageCanvas: Rgba;
  /** The visible, enabled elements in scope, less inputs that only hold a form's value. */
  readonly elements: ReadonlyArray<Element>;
  /**
   * The enabled elements in scope that are drawn but for their opacity, or an ancestor's: Tab
   * still focuses them, so the Focus rule reads them with `elements`.
   */
  readonly faded: ReadonlyArray<Element>;
  readonly isLive: (element: Element) => boolean;
  /** Whether WCAG's exception for inactive components covers the element. */
  readonly isDisabled: (element: Element) => boolean;
}

export class Dom extends Context.Service<Dom, Page>()("@kutur-kit/strict-css/Audit/page/Dom") {}

export const style = (element: Element, pseudo?: string): CSSStyleDeclaration =>
  getComputedStyle(element, pseudo);

// The prototypes that hold the members of a node which takes them from what is in it instead.
const shadowing = (node: Node): ReadonlyArray<Node> => {
  if (node instanceof HTMLFormElement)
    return [HTMLElement.prototype, Element.prototype, Node.prototype];

  return node instanceof Document ? [Document.prototype, Node.prototype] : [];
};

/**
 * A node whose members are those of the DOM. A form gives the field `<input name="children">` in
 * place of its own `children`, and the document gives `<form name="body">` in place of its own
 * `body`, and so for every other member.
 */
export const unshadowed = <N extends Node>(node: N): N => {
  const prototypes = shadowing(node);

  if (prototypes.length === 0) return node;

  const memberOf = (key: PropertyKey) =>
    prototypes
      .map((prototype) => Object.getOwnPropertyDescriptor(prototype, key))
      .find((descriptor) => descriptor !== undefined);

  return new Proxy(node, {
    get: (owner, key) => {
      const found = memberOf(key);
      const member: unknown = found?.get ? found.get.call(owner) : found?.value;
      const bound: unknown = Predicate.isFunction(member) ? member.bind(owner) : member;

      return bound;
    },
    set: (owner, key, value) => {
      const found = memberOf(key);

      if (found?.set === undefined) return false;
      found.set.call(owner, value);

      return true;
    },
  });
};

/** The document, with the members that a form named after one of them takes the place of. */
export const doc = (): Document => unshadowed(document);

export const matches = (node: Element, selector: string): boolean =>
  unshadowed(node).matches(selector);

export const rectOf = (node: Element): DOMRect => unshadowed(node).getBoundingClientRect();

export const ancestry = (element: Element): ReadonlyArray<Element> => {
  const { parentElement } = unshadowed(element);

  return parentElement === null ? [element] : [element, ...ancestry(parentElement)];
};

// An element and those around it as the page is drawn, out through slots and shadow hosts.
export const lineage = (node: Element): ReadonlyArray<Element> => {
  const { assignedSlot, parentElement } = unshadowed(node);
  const root = unshadowed(node).getRootNode();
  const parent = assignedSlot ?? parentElement ?? (root instanceof ShadowRoot ? root.host : null);

  return parent === null ? [node] : [node, ...lineage(parent)];
};

/** Whether an element is painted in the top layer, beside what holds it in the document. */
export const isTop = (node: Element): boolean =>
  matches(node, ":modal") || matches(node, ":popover-open");

/**
 * An element and those around it whose styles reach what it paints, of those given from it out: what
 * is in the top layer is painted beside the page.
 */
export const paintedIn = (around: ReadonlyArray<Element>): ReadonlyArray<Element> => {
  const top = around.findIndex(isTop);

  return top < 0 ? around : around.slice(0, top + 1);
};

/**
 * The opacity an element is painted at, from 0 to 1, by it and those `around` it, from the element
 * out. One without a box fades nothing. `checkVisibility` counts such a one in Chromium and WebKit,
 * and in every engine what is around the top layer.
 */
export const opacityOf = (around: ReadonlyArray<Element>): number =>
  paintedIn(around)
    .map((holder) => style(holder))
    .reduce(
      (product, { display, opacity }) =>
        display === "contents" ? product : product * Number(opacity),
      1,
    );

/**
 * Whether the browser gives an element no input, by the `inert` of one of those `around` it, from
 * the element out. A native modal dialog is in use in an inert page: its own attribute counts, and
 * none around it.
 */
export const isInert = (around: ReadonlyArray<Element>): boolean => {
  const inert = around.findIndex((holder) => matches(holder, "[inert]"));

  return inert >= 0 && !around.slice(0, inert).some((holder) => matches(holder, "dialog:modal"));
};

/** The element with the focus, also in an open shadow root, or `null` where only the page has it. */
export const innermost = (): Element | null => {
  const { activeElement, documentElement, body } = doc();
  let node = activeElement;

  for (let next = node; next; next = unshadowed(next).shadowRoot?.activeElement ?? null)
    node = next;

  return node === body || node === documentElement ? null : node;
};

// Linux WebKit applies CSS zoom to client rectangles without exposing
// currentCSSZoom. Each computed zoom covers just one level of the tree.
export const zoomOf = (element: Element) => {
  const { currentCSSZoom } = unshadowed(element);

  if (Number.isFinite(currentCSSZoom)) return currentCSSZoom;

  return ancestry(element).reduce((scale, node) => scale * (parseFloat(style(node).zoom) || 1), 1);
};

/** An element as `button#save "Save"`: its tag, its id or role, and its name. */
export const describe = (node: Element): string => {
  const element = unshadowed(node);
  const role = element.getAttribute("role");
  const tag = element.tagName.toLowerCase();
  const id = element.id === "" ? "" : `#${element.id}`;
  const key = id === "" && role !== null ? `[role=${role}]` : id;
  const text = element instanceof HTMLElement ? element.innerText : element.textContent;

  const name = (element.getAttribute("aria-label") ?? text ?? "")
    .replaceAll(/\s+/g, " ")
    .trim()
    .slice(0, 40);

  return `${tag}${key}${name === "" ? "" : ` "${name}"`}`;
};

const hasUniqueId = (element: Element): boolean => {
  const { id } = unshadowed(element);

  if (id === "") return false;
  const matches = doc().querySelectorAll(`#${CSS.escape(id)}`);

  return matches.length === 1 && matches[0] === element;
};

// An id two elements share finds neither alone. `selectorOf` steps around it, and what names a
// control by its id refuses it.
export const sharesId = (element: Element): boolean =>
  unshadowed(element).id !== "" && !hasUniqueId(element);

// A selector that finds the element again: its id, or the path to it from the nearest ancestor
// with one, or from the body, by each step's tag and place among its siblings.
export const selectorOf = (element: Element): string => {
  const { id, localName, parentElement: parent } = unshadowed(element);

  if (hasUniqueId(element)) return `#${CSS.escape(id)}`;
  const tag = CSS.escape(localName);

  if (parent === null || element === doc().body) return tag;
  const place = [...unshadowed(parent).children].indexOf(element) + 1;

  return `${selectorOf(parent)} > ${tag}:nth-child(${place})`;
};

export const subjectOf = (element: Element): Subject =>
  hasUniqueId(element)
    ? Subject.cases.Id.make({ id: unshadowed(element).id })
    : Subject.cases.Selector.make({ selector: selectorOf(element) });

// Keep the owner until focus and scrolling have been restored. Looking up its selector
// again can find a different element after the app handles focus.
export interface LocatedObservation extends Observation {
  readonly element: Element | null;
}

export const boxOf = (element: Element): Box | null => {
  if (!unshadowed(element).isConnected) return null;
  const { left, top, right, bottom } = rectOf(element);
  const x = Math.max(0, left);
  const y = Math.max(0, top);
  const width = Math.min(window.innerWidth, right) - x;
  const height = Math.min(window.innerHeight, bottom) - y;

  return width > 0 && height > 0 ? { x, y, width, height } : null;
};

export const observe = (element: Element, finding: Finding): LocatedObservation => ({
  element,
  subject: subjectOf(element),
  finding,
});

// An element as `describe` gives it where that names it alone, by an id, a role or text, or
// else with the selector that finds it, as `span at #app > div:nth-child(2) > span:nth-child(1)`.
export const located = (element: Element): string => {
  const described = describe(element);

  return described === unshadowed(element).tagName.toLowerCase()
    ? `${described} at ${selectorOf(element)}`
    : described;
};

// A box a finding names as what lies behind an element: its tag with its id, or with the
// selector that finds it. Not by its text, which is the text of all it holds, the element's own
// among it.
export const backdropName = (element: Element): string => {
  const { id, tagName } = unshadowed(element);

  return id === ""
    ? `${tagName.toLowerCase()} at ${selectorOf(element)}`
    : `${tagName.toLowerCase()}#${id}`;
};

// Which way to move a color so it stands apart from `fixed`: toward black where `fixed` stands
// further from black than from white, else toward white. A border dark on a dark backdrop is
// lightened, not darkened.
export const toward = (fixed: Rgba): "darken" | "lighten" =>
  ratioOf(fixed, [0, 0, 0, 1]) >= ratioOf(fixed, [1, 1, 1, 1]) ? "darken" : "lighten";

/** `toward`, with a capital, to open a sentence. */
export const towardAtStart = (fixed: Rgba): "Darken" | "Lighten" =>
  toward(fixed) === "darken" ? "Darken" : "Lighten";

export const hex = (color: Rgba): string => hexOf(color);

/** WCAG 2.2's contrast ratio of two colors, each taken as opaque. */
export const ratio = (first: Rgba, second: Rgba): number => ratioOf(first, second);

/** Rounded down, so a ratio just under its bar never reads as the bar. */
export const shown = (value: number): string => `${Math.floor(value * 100) / 100}:1`;

export const over = (top: Rgba, bottom: Rgba): Rgba => {
  const alpha = top[3] + bottom[3] * (1 - top[3]);

  const channel = (index: 0 | 1 | 2) =>
    alpha === 0 ? 0 : (top[index] * top[3] + bottom[index] * bottom[3] * (1 - top[3])) / alpha;

  return [channel(0), channel(1), channel(2), alpha];
};

export const faded = ([r, g, b, a]: Rgba, alpha: number): Rgba => [r, g, b, a * alpha];

export const nextFrame: Effect.Effect<void> = Effect.callback<void>((resume) => {
  const id = requestAnimationFrame(() => {
    resume(Effect.void);
  });

  return Effect.sync(() => {
    cancelAnimationFrame(id);
  });
});

// The panels an element's controls name, which an app may draw elsewhere in the page, as a
// dialog opened by a detached trigger is.
export const named = (element: Element): ReadonlyArray<Element> =>
  ["aria-controls", "aria-owns"]
    .flatMap((attribute) => (unshadowed(element).getAttribute(attribute) ?? "").split(/\s+/))
    .flatMap((id) => {
      const panel = id === "" ? null : doc().getElementById(id);

      return panel === null ? [] : [panel];
    });

const withPanels = (
  found: ReadonlySet<Element>,
  added: ReadonlyArray<Element>,
): ReadonlySet<Element> => {
  const panels = added
    .flatMap((element) => [
      element,
      ...unshadowed(element).querySelectorAll("[aria-controls], [aria-owns]"),
    ])
    .flatMap(named)
    .filter((panel) => !found.has(panel));

  return panels.length === 0 ? found : withPanels(new Set([...found, ...panels]), panels);
};

// Where the page is, and what the browser emulates, for a failure a reader reproduces: `where`
// as the host gives it, or the page's URL.
export const audited = (where?: string): AuditedPage => ({
  where: where ?? location.href,
  scheme: matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light",
  reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
  forcedColors: matchMedia("(forced-colors: active)").matches,
  pointer: matchMedia("(pointer: coarse)").matches
    ? "coarse"
    : matchMedia("(pointer: fine)").matches
      ? "fine"
      : "none",
  width: window.innerWidth,
  height: window.innerHeight,
});

const invalid = (option: string, value: string, expected: string) =>
  new AuditError({
    reason: AuditErrorReason.cases.InvalidOption.make({ option, value, expected }),
  });

// The options this engine cannot parse as selectors, the first one.
const unparsed = (options: Options): AuditError | undefined => {
  const selectors: ReadonlyArray<readonly [string, string | undefined]> = [
    ["root", options.root],
    ["exclude", options.exclude],
    ["hairline", options.hairline],
    ["disabled", options.disabled],
    ...Object.keys(options.inline?.sometimes ?? {}).map(
      (selector) => ["inline.sometimes", selector] as const,
    ),
    ...Object.keys(options.checkedByEye ?? {}).map(
      (selector) => ["checkedByEye", selector] as const,
    ),
  ];

  const [option, value] = selectors.find(
    ([, selector]) => selector !== undefined && !parses(selector),
  ) ?? ["", undefined];

  return value === undefined
    ? undefined
    : invalid(option, JSON.stringify(value), "a selector this browser parses");
};

// An element and every element under it, through open shadow roots: an app may draw all it has
// in one, out of the flow, so that its host's box has no area.
export const flatTree = (element: Element): ReadonlyArray<Element> => [
  element,
  ...childrenOf(element).flatMap(flatTree),
];

export const childrenOf = (element: Element): ReadonlyArray<Element> => {
  const { children, shadowRoot } = unshadowed(element);

  return [...children, ...(shadowRoot?.children ?? [])];
};

/** An element and every element under it, short of shadow roots. */
export const allIn = (element: Element): ReadonlyArray<Element> => [
  element,
  ...unshadowed(element).querySelectorAll("*"),
];

// What draws itself with no element inside: a field, a picture, a frame.
export const drawsItself =
  "input, textarea, select, button, img, svg, canvas, video, iframe, object, embed, progress, meter";

const showsText = (element: Element) =>
  [...unshadowed(element).childNodes].some(
    (node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? "").trim() !== "",
  );

// Whether anything the run checks has a box with an area, or shows text: an element under a
// region, or a region that draws itself and holds no element. A container's box with nothing in
// it is no page, and neither is a body with no element, whose box an engine may stretch over the
// window; what `exclude` leaves out is not checked, so it renders nothing the run reads.
const isRendered = (scoped: Scoped) =>
  scoped.regions.some((region) =>
    flatTree(region).some((element) => {
      const { width, height } = rectOf(element);

      return (
        !scoped.isExcluded(element) &&
        unshadowed(element).checkVisibility({ visibilityProperty: true }) &&
        (showsText(element) ||
          (width > 0 &&
            height > 0 &&
            (element !== region ||
              (unshadowed(region).childElementCount === 0 && matches(region, drawsItself)))))
      );
    }),
  );

/** Fails with `NothingRendered` where nothing in scope has a box, once the page settled. */
export const rendered = (scoped: Scoped): Effect.Effect<void, AuditError> =>
  Effect.suspend(() =>
    isRendered(scoped)
      ? Effect.void
      : Effect.fail(
          new AuditError({
            reason: AuditErrorReason.cases.NothingRendered.make({
              root: scoped.options.root ?? "body",
            }),
          }),
        ),
  );

/** The selectors of a call's own options, each of which must match. */
export interface Own {
  readonly exclude: string | null;
  readonly checkedByEye: ReadonlyArray<string>;
}

const noneOwn: Own = { exclude: null, checkedByEye: [] };

// The scope of a run. Fails with `InvalidOption` where a selector does not parse, `RootNotFound`
// where `root` matches nothing, and `MatchesNothing` where a selector of the call's own `exclude`
// or `checkedByEye` matches nothing in scope or around it.
export const scope = (options: Options, own: Own = noneOwn): Effect.Effect<Scoped, AuditError> =>
  Effect.suspend(() => {
    const refused = unparsed(options);

    if (refused !== undefined) return Effect.fail(refused);
    const root = options.root ?? "body";
    const roots = [...doc().querySelectorAll(root)];

    if (roots.length === 0) {
      return Effect.fail(
        new AuditError({ reason: AuditErrorReason.cases.RootNotFound.make({ root }) }),
      );
    }

    const { exclude } = options;
    const regions = [...withPanels(new Set(roots), roots)];

    const isMatching = (selector: string) =>
      regions
        .map(unshadowed)
        .some(
          (region) => region.closest(selector) !== null || region.querySelector(selector) !== null,
        );

    const unmatched = [
      ...complexSelectors(own.exclude ?? "").map((selector) => ["exclude", selector] as const),
      ...own.checkedByEye.map((selector) => ["checkedByEye", selector] as const),
    ].find(([, selector]) => !isMatching(selector));

    if (unmatched !== undefined) {
      const [option, selector] = unmatched;

      return Effect.fail(
        new AuditError({
          reason: AuditErrorReason.cases.MatchesNothing.make({ option, selector }),
        }),
      );
    }

    const isExcluded = (element: Element) =>
      exclude !== undefined && unshadowed(element).closest(exclude) !== null;

    return Effect.succeed({
      options,
      regions,
      isExcluded,
      isInScope: (element) =>
        regions.some((region) => unshadowed(region).contains(element)) && !isExcluded(element),
      isScoped: (path) =>
        path.some((target) => target instanceof Element && regions.includes(target)) &&
        !path.some(
          (target) =>
            target instanceof Element && exclude !== undefined && matches(target, exclude),
        ),
    });
  });

// The engine, as the user agent names it.
const engineOf = () => {
  const agent = navigator.userAgent;

  return agent.includes("Firefox/")
    ? "Firefox"
    : agent.includes("Chrome/")
      ? "Chromium"
      : agent.includes("AppleWebKit/")
        ? "WebKit"
        : agent;
};

// An input clipped to a pixel that is out of the tab order and hidden from screen readers holds
// a form's value and nothing else: nobody sees it, tabs to it or hears of it.
const isFormValue = (element: Element) => {
  const { width, height } = rectOf(element);

  return (
    element instanceof HTMLInputElement &&
    width <= 1 &&
    height <= 1 &&
    element.tabIndex < 0 &&
    element.closest('[aria-hidden="true"]') !== null
  );
};

// The roles of ARIA 1.3 that an element may have, but for those of its modules, which start with
// `doc-` and `graphics-`.
const roles = new Set(
  "alert alertdialog application article banner blockquote button caption cell checkbox code columnheader combobox comment complementary contentinfo definition deletion dialog directory document emphasis feed figure form generic grid gridcell group heading image img insertion link list listbox listitem log main mark marquee math menu menubar menuitem menuitemcheckbox menuitemradio meter navigation none note option paragraph presentation progressbar radio radiogroup region row rowgroup rowheader scrollbar search searchbox separator slider spinbutton status strong subscript suggestion superscript switch tab table tablist tabpanel term textbox time timer toolbar tooltip tree treegrid treeitem".split(
    " ",
  ),
);

// The roles that fields have by their type, of those a rule asks for (HTML-AAM). One of another type
// has another role or none.
const fieldRoles = new Map([
  ["text", "textbox"],
  ["email", "textbox"],
  ["tel", "textbox"],
  ["url", "textbox"],
  ["search", "searchbox"],
  ["radio", "radio"],
]);

// The role of an element without the attribute, of those a rule asks for.
const nativeRoleOf = (element: Element) => {
  if (element instanceof HTMLTextAreaElement) return "textbox";

  if (element instanceof HTMLDialogElement) return "dialog";

  return element instanceof HTMLInputElement ? fieldRoles.get(element.type) : undefined;
};

/**
 * The role of an element: the first of its attribute that ARIA has, in any case of letters. What takes
 * the focus cannot give up the role it has by itself.
 */
export const roleOf = (element: Element) => {
  const role = (unshadowed(element).getAttribute("role") ?? "")
    .toLowerCase()
    .split(/\s+/)
    .find((name) => roles.has(name) || /^(?:doc|graphics)-/.test(name));

  return role === undefined || role === "none" || role === "presentation"
    ? nativeRoleOf(element)
    : role;
};

// The roles whose aria-disabled holds of what they hold too: ARIA 1.2 lets it disable an element
// "and all focusable descendants" where the role supports it, and a generic box supports none.
const disablesWithin = new Set([
  "application",
  "button",
  "combobox",
  "grid",
  "gridcell",
  "group",
  "link",
  "listbox",
  "menu",
  "menubar",
  "menuitem",
  "menuitemcheckbox",
  "menuitemradio",
  "option",
  "radiogroup",
  "row",
  "rowgroup",
  "tab",
  "tablist",
  "toolbar",
  "tree",
  "treegrid",
  "treeitem",
]);

// Elements whose implicit role supports aria-disabled.
const supportsDisabled =
  "button, fieldset, a[href], input, select, textarea, summary, option, optgroup, details";

// Whether an element, or one around it, says that it is disabled and has a role that supports that.
const isSaidDisabled = (element: Element): boolean => {
  const holder = unshadowed(element).closest('[aria-disabled="true"]');

  if (holder === null) return false;

  if (matches(holder, supportsDisabled) || disablesWithin.has(roleOf(holder) ?? "")) return true;
  const { parentElement } = unshadowed(holder);

  return parentElement !== null && isSaidDisabled(parentElement);
};

// The form controls `:disabled` speaks for, whose state is their own.
const formControl = "button, input, select, textarea, fieldset, optgroup, option";

/**
 * The modal surfaces on top of the page. A dialog opened from another hides it, so the one below
 * is not among them.
 */
export const openModals = (): ReadonlyArray<Element> =>
  [...doc().querySelectorAll('[aria-modal="true"]')].filter(
    (modal) =>
      unshadowed(modal).closest('[aria-hidden="true"], [inert]') === null &&
      unshadowed(modal).checkVisibility({ visibilityProperty: true }),
  );

/**
 * Whether an open modal surface hides an element behind it with `aria-hidden`, as
 * effect/ui/kit's Dialog hides the page. The attributes do not say that the keyboard stays out:
 * Focus asks the page whether focus is taken back (`trapped` in rules/focus.ts).
 */
export const isBehindModal = (element: Element): boolean =>
  unshadowed(element).closest('[aria-hidden="true"]') !== null &&
  openModals().some((modal) => !unshadowed(modal).contains(element));

/**
 * What WCAG's exception for inactive components covers: a control the platform disables, by its
 * own `disabled` or a disabled fieldset's, and what such a control holds; an element whose role
 * supports aria-disabled="true", and what it holds; an inert subtree, which takes no input, short of
 * a native modal opened from it; and what the `disabled` option names. A `disabled` attribute or aria-disabled on a generic box
 * disables nothing: a control inside it stays enabled.
 */
export const isDisabled = (options: Options, element: Element): boolean => {
  const node = unshadowed(element);

  return (
    (node.matches(formControl) ? node.matches(":disabled") : node.closest(":disabled") !== null) ||
    isSaidDisabled(element) ||
    isInert(lineage(element)) ||
    (options.disabled !== undefined && node.closest(options.disabled) !== null)
  );
};

// WebKit can match the media query without actually replacing author colors.
export const unsupportedPalette = () => {
  if (!matchMedia("(forced-colors: active)").matches) return undefined;
  const probe = doc().body.appendChild(doc().createElement("div"));

  try {
    probe.style.cssText =
      "background-color:rgb(1,2,3)!important;forced-color-adjust:auto!important";

    return style(probe).backgroundColor === "rgb(1, 2, 3)" ? engineOf() : undefined;
  } finally {
    probe.remove();
  }
};

export const colorReader = () => {
  // Colors, read through a canvas, which parses every syntax a computed style may hold.
  const canvas = doc().createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true });

  if (!context) return undefined;

  return (color: string): Rgba => {
    context.clearRect(0, 0, 1, 1);
    // A color the canvas cannot parse leaves the previous fill in place.
    context.fillStyle = "transparent";
    context.fillStyle = color;
    context.fillRect(0, 0, 1, 1);
    const [r = 0, g = 0, b = 0, a = 0] = context.getImageData(0, 0, 1, 1).data;

    return [r / 255, g / 255, b / 255, a / 255];
  };
};

/** The page a run measures: fails with `NoCanvas` where colors cannot be read. */
export const measure = (scoped: Scoped): Effect.Effect<Page, AuditError> =>
  Effect.suspend(() => {
    const rgba = colorReader();

    if (!rgba)
      return Effect.fail(new AuditError({ reason: AuditErrorReason.cases.NoCanvas.make({}) }));

    const probe = doc().body.appendChild(doc().createElement("div"));
    probe.style.backgroundColor = "Canvas";
    const pageCanvas = rgba(style(probe).backgroundColor);

    probe.remove();
    const engine = unsupportedPalette();

    if (engine)
      return Effect.fail(
        new AuditError({ reason: AuditErrorReason.cases.ForcedColorsUnemulated.make({ engine }) }),
      );

    // Few elements are at opacity 0, so only for these are all those around them read.
    const isLive = (element: Element) =>
      unshadowed(element).checkVisibility({ visibilityProperty: true }) &&
      (unshadowed(element).checkVisibility({ opacityProperty: true }) ||
        opacityOf(lineage(element)) > 0) &&
      !isDisabled(scoped.options, element);

    const elements = [...new Set(scoped.regions.flatMap(allIn))].filter(
      (element) => !scoped.isExcluded(element) && isLive(element) && !isFormValue(element),
    );

    const live = new Set(elements);

    const faded = [...new Set(scoped.regions.flatMap(allIn))].filter(
      (element) =>
        !live.has(element) &&
        !scoped.isExcluded(element) &&
        unshadowed(element).checkVisibility({ visibilityProperty: true }) &&
        !isDisabled(scoped.options, element) &&
        !isFormValue(element),
    );

    return Effect.succeed({
      ...scoped,
      isStrict: (scoped.options.level ?? "strict") === "strict",
      rgba,
      pageCanvas,
      elements,
      faded,
      isLive,
      isDisabled: (element) => isDisabled(scoped.options, element),
    });
  });

// Scroll ranges round to CSS pixels. At the final stop Chromium can leave
// 0.375px of a fractional tab beyond the edge with no way to scroll further.
// Only the terminal edge gets this allowance, independently of spacing tolerance.
export const scrollport = (root: Element, axis: "x" | "y" | "both" | undefined) => {
  const rounding = 0.499;
  const box = rectOf(root);

  const {
    clientLeft,
    clientTop,
    clientWidth,
    clientHeight,
    scrollLeft,
    scrollTop,
    scrollWidth,
    scrollHeight,
  } = unshadowed(root);

  const left = box.left + clientLeft;
  const top = box.top + clientTop;
  const css = style(root);

  const endX =
    (axis === "x" || axis === "both") &&
    ["auto", "scroll"].includes(css.overflowX) &&
    Math.abs(scrollLeft) === scrollWidth - clientWidth;

  const endY =
    (axis === "y" || axis === "both") &&
    scrollTop > 0 &&
    ["auto", "scroll"].includes(css.overflowY) &&
    scrollTop === scrollHeight - clientHeight;

  return {
    left: left - (endX && scrollLeft < 0 ? rounding : 0),
    right: left + clientWidth + (endX && scrollLeft > 0 ? rounding : 0),
    top,
    bottom: top + clientHeight + (endY ? rounding : 0),
  };
};

// How far past its padding box a box clips what it holds: its overflow-clip-margin, where it
// clips by `overflow: clip` on an axis or by paint containment, as `content-visibility` sets it
// too, and 0 where it scrolls or hides. An engine without the property clips at the padding box.
export const clipMarginOf = (clipper: Element): number => {
  const { overflowX, overflowY, contain, contentVisibility } = style(clipper);
  const margin = style(clipper).getPropertyValue("overflow-clip-margin");

  const isClip =
    ((overflowX === "clip" || overflowX === "visible") &&
      (overflowY === "clip" || overflowY === "visible") &&
      (overflowX === "clip" || overflowY === "clip")) ||
    (overflowX === "visible" &&
      overflowY === "visible" &&
      (contentVisibility !== "visible" || /\b(?:paint|strict|content)\b/.test(contain)));

  return isClip ? Math.max(0, Number.parseFloat(/-?[\d.]+px/.exec(margin)?.[0] ?? "0")) : 0;
};
