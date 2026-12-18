// A condition's text as data: the literals of a conjunction, what each is in a stylesheet, and
// the two relations the branches of a property are held to. The types of `Cond` say the same of
// a condition's type; this is what a value behind a cast, or from JavaScript, meets.

import type { Kind } from "../Css.ts";
import type { Tree } from "./value.ts";

import * as Predicate from "effect/Predicate";

import { below } from "./baseline.ts";
import { InvalidValue } from "./errors.ts";
import { tokenIdSource } from "./group-id.ts";
import { reserved } from "./ident.ts";
import { noted, withdrawn, type Makers } from "./makers.ts";
import { promisedTo } from "./mark.ts";
import { conditionEngines } from "./properties.ts";
import { shared } from "./realm.ts";
import { madeVariable } from "./registry.ts";
import { statesInArgument } from "./table.ts";
import { asWritten, read, Ref } from "./value.ts";

/** Where a rule applies. */
export interface Where {
  /** The rules around the rule: `@media (...)`, `@supports (...)`, `@container ...`. */
  readonly at: ReadonlyArray<Tree>;
  /** A compound selector the element itself matches. */
  readonly own: Tree;
  /** Selectors that end at the element: what a mark's `within` and `beside` make. */
  readonly around: ReadonlyArray<Tree>;
  /** The states of the pseudo-element the rule draws, written after it. */
  readonly self?: Tree | undefined;
}

/** The states of each pseudo-element that has some of its own, by its key. */
export interface OwnStates {
  readonly [pseudo: string]: ReadonlyArray<string>;
}

/**
 * The states a pseudo-element has of its own, which a branch under it reads of it and not of the
 * element it is drawn from: a scroll marker is the current one or before or after it, and a
 * scroll button is disabled where the scroller cannot scroll further its way. No element a
 * marker is drawn from is a marker, and no scroller a button is drawn from is a form control that
 * can be disabled, so the condition says one thing either way.
 */
export const ownStates: OwnStates = {
  "::scroll-marker": [":target-current", ":target-before", ":target-after"],
  "::scroll-button(block-start)": [":disabled", ":enabled"],
  "::scroll-button(block-end)": [":disabled", ":enabled"],
  "::scroll-button(inline-start)": [":disabled", ":enabled"],
  "::scroll-button(inline-end)": [":disabled", ":enabled"],
  // The part of a caption read now, before it and after it: `::cue(:current)`.
  "::cue": [":past", ":future", ":current"],
};

// The states of a cue, which `::cue` alone has.
const cueStates: ReadonlyArray<string> = ownStates["::cue"] ?? [];

const media = {
  "@reduced-motion": "(prefers-reduced-motion:reduce)",
  "@forced-colors": "(forced-colors:active)",
  "@pointer-coarse": "(pointer:coarse)",
  "@hover": "(hover:hover)",
  "@dark": "(prefers-color-scheme:dark)",
  "@print": "print",
  "@portrait": "(orientation:portrait)",
  "@pointer-fine": "(pointer:fine)",
  "@any-pointer-coarse": "(any-pointer:coarse)",
  "@any-pointer-fine": "(any-pointer:fine)",
  "@any-hover": "(any-hover:hover)",
  "@contrast-more": "(prefers-contrast:more)",
  "@contrast-less": "(prefers-contrast:less)",
  "@contrast-custom": "(prefers-contrast:custom)",
  "@reduced-transparency": "(prefers-reduced-transparency:reduce)",
  "@inverted-colors": "(inverted-colors:inverted)",
  "@gamut-srgb": "(color-gamut:srgb)",
  "@gamut-p3": "(color-gamut:p3)",
  "@gamut-rec2020": "(color-gamut:rec2020)",
  "@hdr": "(dynamic-range:high)",
  "@scripting": "(scripting:enabled)",
  "@scripting-initial-only": "(scripting:initial-only)",
  "@screen": "screen",
  "@grid": "(grid)",
} as const;

// A feature of the page with one value of a few at a time: `@overflow-block=paged`.
const discrete = {
  "overflow-block": ["none", "scroll", "paged"],
  "overflow-inline": ["none", "scroll"],
  scan: ["interlace", "progressive"],
  update: ["none", "slow", "fast"],
  "video-dynamic-range": ["standard", "high"],
  "display-mode": ["fullscreen", "standalone", "minimal-ui", "browser", "picture-in-picture"],
  "device-posture": ["continuous", "folded"],
} as const satisfies Readonly<Record<string, ReadonlyArray<string>>>;

// The values a feature takes, of `discrete` or of `scrollStates`, or `undefined` for none.
const valuesIn = (
  table: Readonly<Record<string, ReadonlyArray<string>>>,
  feature: string,
): ReadonlyArray<string> | undefined =>
  Object.hasOwn(table, feature) ? table[feature] : undefined;

// A count of a feature of the page, which is one number at a time.
const counted = /^@((?:horizontal|vertical)-viewport-segments)=([1-9]\d*)$/;

const valuedMedia = /^@([a-z-]+)=([\w-]+)$/;

/** The technologies and formats of a font `Cond.supportsFontTech` and `Cond.supportsFontFormat` ask of. */
export const fontTechs = [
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
] as const;

export const fontFormats = ["collection", "opentype", "truetype", "woff", "woff2", "svg"] as const;

const isMedia = (literal: string): literal is keyof typeof media => Object.hasOwn(media, literal);

const pseudoNames = [
  "hover",
  "active",
  "focus",
  "focus-visible",
  "focus-within",
  String.raw`has\(:focus-visible\)`,
  "visited",
  "link",
  "invalid",
  String.raw`nth-child\((?:odd|even)\)`,
  "disabled",
  "checked",
  "placeholder-shown",
  "first-child",
  "last-child",
  "empty",
  String.raw`dir\((?:rtl|ltr)\)`,
  // At most 256 characters, as `Cond.lang` takes.
  String.raw`lang\((?=[\w-]{1,256}\))[A-Za-z][\w-]*\)`,
  "target",
  "valid",
  "user-invalid",
  "user-valid",
  "required",
  "optional",
  "read-only",
  "enabled",
  "indeterminate",
  "default",
  "in-range",
  "out-of-range",
  "any-link",
  "popover-open",
  "open",
  "modal",
  "fullscreen",
  "autofill",
  "only-child",
  "first-of-type",
  "last-of-type",
  "only-of-type",
  "defined",
  "playing",
  "paused",
  "seeking",
  "buffering",
  "stalled",
  "muted",
  "volume-locked",
  "picture-in-picture",
  "future",
  "past",
  "current",
  // Levels from 1 to 6, each once and in order: what `Cond.headingLevel` writes.
  String.raw`heading(?:\((?=[1-6][,)])(?:1(?:,(?=[2-6])|(?=\))))?(?:2(?:,(?=[3-6])|(?=\))))?(?:3(?:,(?=[4-6])|(?=\))))?(?:4(?:,(?=[56])|(?=\))))?(?:5(?:,(?=6)|(?=\))))?6?\))?`,
  "interest-source",
  "interest-target",
  "navigation-source",
  "xr-overlay",
  // A name as `cellOf` reads it; `stated` refuses a keyword of CSS.
  String.raw`state\((?=[\w-]{1,256}\))-?[A-Z_a-z][\w-]*\)`,
  "target-current",
  "target-before",
  "target-after",
  // A step and an offset, each a whole number: what `Cond.nth` and its three fellows write.
  String.raw`nth-(?:last-)?(?:child|of-type)\((?:0|-?[1-9]\d*)n\+(?:0|-?[1-9]\d*)\)`,
];

const pseudo = new RegExp(`^:(?:${pseudoNames.join("|")})$`);

const number = String.raw`(?:0|[1-9]\d*)(?:\.\d*[1-9])?`;

const attribute = /^\[(hidden|(?:aria|data)-[a-z][\da-z]*(?:-[\da-z]+)*)(?:=([\w-]+))?\]$/;

/**
 * The `aria-*` states a condition reads, with the values each takes: what `Cond.aria` is typed
 * by. A name or a value that is not here is no condition, typed by hand or not.
 */
export const ariaValues = {
  busy: ["true", "false"],
  checked: ["true", "false", "mixed"],
  current: ["true", "false", "page", "step", "location", "date", "time"],
  disabled: ["true", "false"],
  expanded: ["true", "false"],
  invalid: ["true", "false"],
  pressed: ["true", "false", "mixed"],
  selected: ["true", "false"],
} as const satisfies Readonly<Record<string, ReadonlyArray<string>>>;

// An `aria-*` attribute that is no state of `ariaValues` at one of its values.
const unknownAria = (name: string, value = ""): boolean =>
  name.startsWith("aria-") &&
  !Object.entries(ariaValues).some(
    ([state, values]) => name === `aria-${state}` && values.some((taken) => taken === value),
  );

const width = new RegExp(`^@min-(width|height):(${number})(rem|px)$`);

const resolution = new RegExp(`^@min-resolution:(${number})dppx$`);

const whole = String.raw`[1-9]\d*`;

// A least ratio of width to height, of the viewport or of a container: two whole numbers.
const ratio = new RegExp(`^@min-aspect-ratio:(${whole}):(${whole})$`);

// A least number of bits of a color, of entries of a color table or of bits of a monochrome
// pixel.
const bits = new RegExp(`^@min-(color|color-index|monochrome):(${whole})$`);

// A pseudo-class an engine is asked whether it reads: `@supports selector(:has(a))`.
const selecting = /^@selector\((.+)\)$/;

const teched = /^@font-(tech|format):([\w-]+)$/;

const supported = /^@supports:[A-Za-z]+:[^&]+$/;

const around = /^~(within|beside|has)\(([a-z][\dA-Za-z]*)([^&]*)\)$/;

// A place among the children that have a mark: `:nth-child(2n+1 of ~row)`.
const countedAmong = new RegExp(
  String.raw`^:(nth-(?:last-)?child)\(((?:0|-?[1-9]\d*)n\+(?:0|-?[1-9]\d*)) of ~([a-z][\dA-Za-z]*)\)$`,
);

// The page in a view transition, of a type or of any: a state of the root.
const transitioning =
  /^:active-view-transition(?:-type\(((?=[\w-]{1,256}\))-?[A-Z_a-z][\w-]*)\))?$/;

// A name of `:state()` or `:active-view-transition-type()` that is a keyword of CSS.
const keyworded = (literal: string): boolean => {
  const name = /^!?:(?:state|active-view-transition-type)\((.*)\)$/.exec(literal)?.[1];

  return name !== undefined && reserved.some((word) => word === name.toLowerCase());
};

const markName = "[a-z][\\dA-Za-z]*";

const container = new RegExp(`^~min-(inline|block)-size\\((${markName})\\):(${number})(rem|px)$`);

const boxRatio = new RegExp(`^~min-aspect-ratio\\((${markName})\\):(${whole}):(${whole})$`);

const boxPortrait = new RegExp(`^~portrait\\((${markName})\\)$`);

/** The values of each feature of a scroll state, in the flow's terms: the physical ones are refused. */
export const scrollStates = {
  stuck: ["block-start", "block-end", "inline-start", "inline-end"],
  snapped: ["block", "inline"],
  scrollable: ["block-start", "block-end", "inline-start", "inline-end", "block", "inline"],
  scrolled: ["block-start", "block-end", "inline-start", "inline-end", "block", "inline"],
} as const satisfies Readonly<Record<string, ReadonlyArray<string>>>;

const scrolling = new RegExp(
  `^~(stuck|snapped|scrollable|scrolled)\\((${markName})\\)(?::([a-z-]+))?$`,
);

// A scope: the elements inside a root and not inside a limit inside it.
const scoped = new RegExp(`^~scope\\((${markName}) to (${markName})\\)$`);

// A token of the marked element at one value: a style query.
const styled = new RegExp(`^~style\\((${markName}):--(${tokenIdSource})=([\\w#%+.-]+)\\)$`);

const supportsSlot: unique symbol = Symbol.for("@kutur-kit/strict-css/supports/1");

interface Kept {
  [supportsSlot]?: Map<string, string>;
}

// SAFETY: the slot is this package's own, under a name no other code writes.
const kept = globalThis as typeof globalThis & Kept;

/**
 * The declaration each `Cond.supports` asks for, by the condition's text. A condition is text,
 * so the value it names is held beside it: in the realm, as a module of a dependency runs once.
 */
export const supports = (): Map<string, string> => (kept[supportsSlot] ??= new Map());

const supportsMakers = shared("supports-makers/1", (): Makers => new Map());

/** Holds the declaration a `Cond.supports` asks for, for the module that is running. */
export const putSupports = (made: string, declaration: string): void => {
  supports().set(made, declaration);
  noted(supportsMakers, made);
};

/**
 * Forgets the conditions only `modules` made: one of them, run again after its file changed,
 * may give a name another declaration.
 */
export const withdrawSupports = (modules: ReadonlySet<string>): void => {
  for (const made of withdrawn(supportsMakers, modules)) supports().delete(made);
};

const refuse = (literal: string, takes: string): never => {
  throw new InvalidValue({ where: "a condition", value: JSON.stringify(literal), takes });
};

/** The literals of a condition, in the order written. */
export const literals = (cond: string): ReadonlyArray<string> => cond.split("&");

/** The negation of one literal. */
export const negate = (literal: string): string =>
  literal.startsWith("!") ? literal.slice(1) : `!${literal}`;

// A selector of the element itself, for a literal that is one. `whole` is what a refusal names:
// the literal as written, around a negation or a mark.
const ownOf = (literal: string, whole = literal): Tree | undefined => {
  if (keyworded(literal)) refuse(literal, "A name is no keyword of CSS.");

  // A browser reads `2n-1` and drops `2n+-1`.
  if (pseudo.test(literal)) return [literal.replace("n+-", "n-")];

  const among = countedAmong.exec(literal);

  if (among !== null) {
    promisedBy(literal, among[3] ?? "");

    return [
      `:${among[1] ?? ""}(${(among[2] ?? "").replace("n+-", "n-")} of .`,
      Ref.Mark({ name: among[3] ?? "" }),
      ")",
    ];
  }

  const attr = attribute.exec(literal);

  if (attr !== null) {
    if (unknownAria(attr[1] ?? "", attr[2])) {
      refuse(whole, "An aria state is read by Cond.aria, at a value its name takes.");
    }

    return [attr[2] === undefined ? `[${attr[1] ?? ""}]` : `[${attr[1] ?? ""}="${attr[2]}"]`];
  }

  const has = around.exec(literal);

  if (has !== null && has[1] === "has") {
    return [":has(.", ...marked(literal, has[2] ?? "", has[3] ?? ""), ")"];
  }

  return undefined;
};

// The facts of a mark that was made, or a refusal: a name typed by hand is no mark.
const promisedBy = (literal: string, name: string): ReadonlyArray<string> =>
  promisedTo(name) ??
  refuse(
    literal,
    `No mark is named ${JSON.stringify(name)}: a condition that reads a mark is made from the mark, by Cond.within, Cond.beside, Cond.has or Cond.minInlineSize.`,
  );

// The marked element in the state it is read in: one literal of the element itself, or its
// negation, and a state its part has.
const marked = (literal: string, name: string, when: string): Tree => {
  const promised = promisedBy(literal, name);
  const mark = Ref.Mark({ name });

  if (when === "") return [mark];

  const positive = when.startsWith("!") ? when.slice(1) : when;

  if (positive.startsWith(":has(")) {
    return refuse(literal, "A mark is not read by it: a browser reads no :has() inside another.");
  }

  const own =
    pseudo.test(positive) || attribute.test(positive) ? ownOf(positive, literal) : undefined;

  if (own === undefined) {
    return refuse(literal, "A mark is read in one literal of the marked element: a state of it.");
  }

  const lacking = factsOf([positive]).filter((fact) => !promised.includes(fact));

  if (lacking.length > 0) {
    return refuse(
      literal,
      `The marked element has no state ${lacking.map((fact) => JSON.stringify(fact)).join(", ")}: give its facts to Cond.mark.`,
    );
  }

  // A state the marked part promises shadows the pseudo-class of its name there, as on the part's
  // own element (`shadowIn`): `Cond.within` takes the state.
  const states = promised.flatMap((fact) =>
    /^(?:--|~)/.test(fact) ? [] : [fact.replace(/=.*$/, "")],
  );

  const shadow = shadowedBy(positive).find((state) => states.includes(state));

  if (shadow !== undefined) {
    return refuse(literal, markShadowSentence(shadow));
  }

  return positive === when ? [mark, ...own] : [mark, ":not(", ...own, ")"];
};

// A selector an engine is asked whether it reads: a pseudo-class of the element, with no mark.
const selectorOf = (literal: string, inner: string): string => {
  if (transitioning.test(inner) && !keyworded(inner)) return inner;

  const own = pseudo.test(inner) ? ownOf(inner) : undefined;

  return own?.every(Predicate.isString) === true
    ? own.join("")
    : refuse(
        literal,
        "Cond.supportsSelector takes a pseudo-class of the element Cond makes, with no mark.",
      );
};

// A feature of the page, as `@media` asks it.
const mediaOf = (literal: string): string | undefined => {
  if (isMedia(literal)) return media[literal];

  // The range syntax every engine reads: one spelling of a least size, and of the ones below.
  const wide = width.exec(literal);

  // A size of 0 is held by every viewport and container, as the types say.
  if (wide?.[2] === "0") return refuse(literal, "A size is above 0.");

  if (wide !== null) return `(${wide[1] ?? ""}>=${wide[2] ?? ""}${wide[3] ?? ""})`;

  const dense = resolution.exec(literal);

  // A density of 0 is held by every screen: `Cond.minResolution` takes one above it.
  if (dense?.[1] === "0") return refuse(literal, "A density is above 0.");

  if (dense !== null) return `(resolution>=${dense[1] ?? ""}dppx)`;

  const proportion = ratio.exec(literal);

  if (proportion !== null) {
    return `(aspect-ratio>=${proportion[1] ?? ""}/${proportion[2] ?? ""})`;
  }

  const deep = bits.exec(literal) ?? counted.exec(literal);

  if (deep !== null) {
    return deep[0].includes("=")
      ? `(${deep[1] ?? ""}:${deep[2] ?? ""})`
      : `(${deep[1] ?? ""}>=${deep[2] ?? ""})`;
  }

  const valued = valuedMedia.exec(literal);
  const values = valued === null ? undefined : valuesIn(discrete, valued[1] ?? "");

  if (valued === null || values === undefined) return undefined;

  return values.includes(valued[2] ?? "")
    ? `(${valued[1] ?? ""}:${valued[2] ?? ""})`
    : refuse(literal, `${valued[1] ?? ""} is one of ${values.join(", ")}.`);
};

// What the browser is asked to read, as `@supports` asks it.
const supportedOf = (literal: string): string | undefined => {
  const selector = selecting.exec(literal);

  if (selector !== null) return `selector(${selectorOf(literal, selector[1] ?? "")})`;

  const font = teched.exec(literal);

  if (font !== null) {
    const known: ReadonlyArray<string> = font[1] === "tech" ? fontTechs : fontFormats;

    return known.includes(font[2] ?? "")
      ? `font-${font[1] ?? ""}(${font[2] ?? ""})`
      : refuse(literal, `A font's ${font[1] ?? ""} is one of ${known.join(", ")}.`);
  }

  if (!supported.test(literal)) return undefined;

  const declaration = supports().get(literal);

  return declaration === undefined
    ? refuse(literal, "A @supports condition is made by Cond.supports.")
    : `(${declaration})`;
};

const queryOf = (literal: string): string | undefined => {
  const feature = mediaOf(literal);

  if (feature !== undefined) return `@media ${feature}`;

  const asked = supportedOf(literal);

  return asked === undefined ? undefined : `@supports ${asked}`;
};

const under = (at: Tree): Where => ({ at: [at], own: [], around: [] });

// A query of a container: the marked element, and its feature.
const ofContainer = (literal: string, name: string, feature: string, negated: boolean): Where => {
  promisedBy(literal, name);

  return under(["@container ", Ref.Mark({ name }), negated ? ` not ${feature}` : ` ${feature}`]);
};

// What a container is asked: its least size along an axis, its least ratio, its orientation, a
// state of its scrolling, or a token's value.
const containerFeature = (
  literal: string,
  positive: string,
): { readonly name: string; readonly feature: string } | undefined => {
  const sized = container.exec(positive);

  if (sized?.[3] === "0") return refuse(literal, "A size is above 0.");

  if (sized !== null) {
    return {
      name: sized[2] ?? "",
      feature: `(${sized[1] ?? ""}-size>=${sized[3] ?? ""}${sized[4] ?? ""})`,
    };
  }

  const proportion = boxRatio.exec(positive);

  if (proportion !== null) {
    return {
      name: proportion[1] ?? "",
      feature: `(aspect-ratio>=${proportion[2] ?? ""}/${proportion[3] ?? ""})`,
    };
  }

  const tall = boxPortrait.exec(positive);

  if (tall !== null) return { name: tall[1] ?? "", feature: "(orientation:portrait)" };

  const scroll = scrolling.exec(positive);

  if (scroll !== null) {
    const values = valuesIn(scrollStates, scroll[1] ?? "") ?? [];
    const value = scroll[3];

    if (value !== undefined && !values.includes(value)) {
      return refuse(literal, `${scroll[1] ?? ""} is one of ${values.join(", ")}, or none of them.`);
    }

    return {
      name: scroll[2] ?? "",
      feature: `scroll-state(${scroll[1] ?? ""}${value === undefined ? "" : `:${value}`})`,
    };
  }

  return undefined;
};

// A literal of the page or of a container: a rule around the rule.
const queried = (literal: string, positive: string, negated: boolean): Where | undefined => {
  const query = queryOf(positive);

  if (query !== undefined) return under([negated ? query.replace(/^(@\w+) /, "$1 not ") : query]);

  if (positive === "@starting-style") {
    return negated
      ? refuse(
          literal,
          "@starting-style has no negation: it is the value a transition starts from.",
        )
      : under(["@starting-style"]);
  }

  const asked = containerFeature(literal, positive);

  if (asked !== undefined) return ofContainer(literal, asked.name, asked.feature, negated);

  const token = styled.exec(positive);

  if (token !== null) {
    promisedBy(literal, token[1] ?? "");

    const query: Tree = [
      " style(",
      Ref.Var({ id: token[2] ?? "", bare: true }),
      `:${asWritten(token[3] ?? "")})`,
    ];

    return under([
      "@container ",
      Ref.Mark({ name: token[1] ?? "" }),
      ...(negated ? [" not", ...query] : query),
    ]);
  }

  const scope = scoped.exec(positive);

  if (scope === null) return undefined;

  if (negated) {
    return refuse(literal, "A scope has no negation: Cond.not(Cond.within(limit)) is outside one.");
  }

  if (scope[1] === scope[2])
    return refuse(literal, "A scope's limit is another mark than its root.");

  promisedBy(literal, scope[1] ?? "");
  promisedBy(literal, scope[2] ?? "");

  return under([
    "@scope (.",
    Ref.Mark({ name: scope[1] ?? "" }),
    ") to (.",
    Ref.Mark({ name: scope[2] ?? "" }),
    ")",
  ]);
};

// A literal that reads a mark from outside it: a selector that ends at the element.
const near = (literal: string, positive: string, negated: boolean): Where | undefined => {
  const found = around.exec(positive);

  if (found === null) return undefined;

  const element: Tree = [".", ...marked(literal, found[2] ?? "", found[3] ?? "")];

  // Beside: after it, or before it, which is what `:has()` with a sibling inside says.
  const selector: Tree =
    found[1] === "within" ? [...element, " *"] : [...element, "~*,:has(~", ...element, ")"];

  return negated
    ? { at: [], own: [":not(", ...selector, ")"], around: [] }
    : { at: [], own: [], around: [selector] };
};

// The page in a view transition: the root, or an element inside it.
const rooted = (literal: string, positive: string, negated: boolean): Where | undefined => {
  if (!transitioning.test(positive)) return undefined;

  if (keyworded(literal)) refuse(literal, "A name is no keyword of CSS.");

  const selector: Tree = [`${positive},${positive} *`];

  return negated
    ? { at: [], own: [":not(", ...selector, ")"], around: [] }
    : { at: [], own: [], around: [selector] };
};

// The forms of a literal the engines were asked of by name (scripts/engine-inventory.ts): a
// pseudo-class, the features of a media query, a container's feature or a scroll state. A query
// of `@supports` is read by every engine, whether its answer is yes or no, and is no form here.
const formsOf = (positive: string): ReadonlyArray<string> => {
  if (positive.startsWith(":")) {
    const [, name = "", open = ""] = /^(:[a-z-]+)(\()?/.exec(positive) ?? [];

    return [`selector|${name}${open === "" ? "" : "()"}`];
  }

  const scroll = scrolling.exec(positive);

  if (scroll !== null) {
    return [
      scroll[3] === undefined
        ? `container|${scroll[1] ?? ""}`
        : `query|scroll-state(${scroll[1] ?? ""}:${scroll[3]})`,
    ];
  }

  // A feature, and the value it is asked of where it has one: `(display-mode:fullscreen)`.
  return [...(mediaOf(positive) ?? "").matchAll(/\(([a-z-]+)(?::([a-z-]+)\))?/g)].flatMap(
    ([, feature = "", value]) => [
      `media|${feature}`,
      ...(value === undefined ? [] : [`value|${feature}:${value}`]),
    ],
  );
};

// A literal fewer engines read than the build's `engines` asks for is refused, as a key is.
const heldToBaseline = (literal: string, positive: string): void => {
  for (const form of formsOf(positive)) {
    const few = below(conditionEngines[form]);

    if (few !== undefined) refuse(literal, few);
  }
};

// The element's own token at one value, which `Cond.ownToken` makes: a test of `if()` alone.
const ownStyled = new RegExp(String.raw`^style\(--(${tokenIdSource})=([\w#%+.-]+)\)$`);

// A literal as `if()` tests it, with no negation: a feature of the page, what the browser
// reads, or the element's own token.
const testOf = (literal: string, positive: string): Tree => {
  const own = ownStyled.exec(positive);

  if (own !== null) {
    const id = own[1] ?? "";
    const given = own[2] ?? "";

    ownValue(literal, id, given);

    return ["style(", Ref.Var({ id, bare: true }), `:${asWritten(given)})`];
  }

  if (!positive.startsWith("@") || positive === "@starting-style") {
    return refuse(
      literal,
      "if() tests a condition of the page, what the browser reads, or the element's own token (Cond.ownToken): a state of the element is a branch of the look.",
    );
  }

  heldToBaseline(literal, positive);

  const feature = mediaOf(positive);

  // `media()` takes a feature, and no type of media: `media(print)` asks of a feature no
  // engine knows, and never holds.
  if (feature !== undefined) {
    return feature.startsWith("(")
      ? [`media(${feature.slice(1, -1)})`]
      : refuse(literal, "if() asks of a feature of the page: a type of media is asked by @media.");
  }

  const asked = supportedOf(positive);

  if (asked === undefined) {
    return refuse(literal, "It is no condition of Cond: a condition is made by that module.");
  }

  return [`supports(${asked.startsWith("(") ? asked.slice(1, -1) : asked})`];
};

// The token `Cond.ownToken` asks of, made by `Token.vars` or `Token.local`, and a value of its
// kind as the query writes it: what the types hold `Cond.ownToken` to, held again for a text
// spelt by hand.
const ownValue = (literal: string, id: string, given: string): void => {
  const variable = madeVariable(id);

  if (variable === undefined) {
    refuse(
      literal,
      `No token ${id} was made: Cond.ownToken takes a token of Token.vars or Token.local.`,
    );
  }

  const kind = variable?.kind;

  if (!ofKind(kind, given)) {
    refuse(literal, `The token ${id} is of the kind ${kind ?? ""}: the value is one of that kind.`);
  }
};

// Whether a value as a query writes it is of a token's kind: a name, a number, or a value as a
// look reads it, where a length of 0 is written with no unit, as the number 0 a look takes.
const ofKind = (kind: Kind | undefined, given: string): boolean => {
  if (kind === undefined) return false;

  if (kind === "ident") return /^(?!-?\d)[\w-]+$/.test(given) && given !== "-";

  if (kind === "number") return String(Number(given)) === given;

  return (kind === "length" && given === "0") || readsAs(kind, given);
};

// Whether a text is a value of a kind as a look reads it.
const readsAs = (kind: Kind, given: string): boolean => {
  try {
    read("a condition", { kinds: [kind], words: [] }, given);

    return true;
  } catch (error) {
    if (error instanceof InvalidValue) return false;

    throw error;
  }
};

/**
 * A condition as a test of `if()`: its literals joined by `and`, each negated by `not`. A
 * literal of the element (a state, a mark) is refused: it is a branch of the look. The element's
 * own token is a test alone: `Css.when` nested in a branch asks it with another, and with the
 * branches' values swapped asks its negation.
 */
export const ifTestOf = (cond: string): Tree => {
  const all = literals(cond);
  const broken = inconsistent(all);

  if (broken !== undefined) refuse(cond, `This conjunction never holds: ${broken}.`);

  const owned = all.find((literal) => ownStyled.test(literal.replace(/^!/, "")));

  if (owned !== undefined && (all.length > 1 || owned.startsWith("!"))) {
    refuse(
      cond,
      "The element's own token is a test alone: Css.when in a branch's value asks it with another condition, and the values swapped ask its negation.",
    );
  }

  return all.flatMap((literal, index) => {
    const negated = literal.startsWith("!");
    const positive = negated ? literal.slice(1) : literal;

    if (positive.startsWith("!")) {
      refuse(literal, "A literal is negated once: Cond.not(Cond.not(c)) is c.");
    }

    const test = testOf(literal, positive);

    // `not` stands alone or in brackets: `media(a) and not media(b)` is no condition.
    const negation: Tree = all.length === 1 ? ["not ", ...test] : ["(not ", ...test, ")"];

    return [...(index === 0 ? [] : [" and "]), ...(negated ? negation : test)];
  });
};

const one = (literal: string): Where => {
  const negated = literal.startsWith("!");
  const positive = negated ? literal.slice(1) : literal;

  // `Cond.not` of a negation takes the negation off.
  if (positive.startsWith("!"))
    refuse(literal, "A literal is negated once: Cond.not(Cond.not(c)) is c.");

  heldToBaseline(literal, positive);

  const own = ownOf(positive, literal);

  if (own !== undefined) {
    return { at: [], own: negated ? [":not(", ...own, ")"] : own, around: [] };
  }

  const root = rooted(literal, positive, negated);

  if (root !== undefined) return root;

  return (
    queried(literal, positive, negated) ??
    near(literal, positive, negated) ??
    refuse(literal, "It is no condition of Cond: a condition is made by that module.")
  );
};

/**
 * Where the literals of a branch apply, as one rule's selector and the rules around it. Under a
 * pseudo-element, a state it has of its own is written after it.
 */
export const whereOf = (lits: ReadonlyArray<string>, pseudo = ""): Where => {
  const states = ownStates[pseudo] ?? [];
  const isOwn = (literal: string): boolean => states.includes(literal.replace(/^!/, ""));

  // A state of a cue is no element's: outside `::cue` the branch never holds, or holds always.
  for (const literal of lits) {
    if (pseudo !== "::cue" && cueStates.includes(literal.replace(/^!/, ""))) {
      refuse(
        literal,
        'Cond.past, Cond.future and Cond.current are states of a caption\'s cue: a branch under "::cue" asks them, and no element outside it is in one.',
      );
    }
  }

  const each = lits.flatMap((literal) => (isOwn(literal) ? [] : [one(literal)]));

  const self = lits.flatMap((literal) => {
    if (!isOwn(literal)) return [];

    heldToBaseline(literal, literal.replace(/^!/, ""));

    // A state in the argument of a pseudo-element is read where the argument is.
    if (statesInArgument.includes(pseudo)) {
      const few = below(conditionEngines[`selector|${pseudo}()`]);

      if (few !== undefined) refuse(literal, few);
    }

    return literal.startsWith("!") ? [`:not(${literal.slice(1)})`] : [literal];
  });

  const where: Where = {
    at: each.flatMap((found) => found.at),
    own: each.flatMap((found) => found.own),
    around: each.flatMap((found) => found.around),
  };

  return self.length === 0 ? where : { ...where, self };
};

/** The facts of a part a literal reads: a state as `name` or `name=value`. */
export const factsOf = (lits: ReadonlyArray<string>): ReadonlyArray<string> =>
  lits.flatMap((literal) => {
    const attr = attribute.exec(literal.replace(/^!/, ""));
    const name = attr?.[1];

    if (name === undefined || !name.startsWith("data-")) return [];

    return [attr?.[2] === undefined ? name.slice(5) : `${name.slice(5)}=${attr[2]}`];
  });

/** Whether every literal is a condition of the page: the only kind a token's default takes. */
export const isPage = (lits: ReadonlyArray<string>): boolean =>
  lits.every((literal) => /^!?@/.test(literal) && !literal.endsWith("@starting-style"));

// A ratio can have two spellings. Cross products retain exact order even at large counts.
const ratioOrder = (a: string, b: string) => {
  const pattern = /^(!?(?:@min-aspect-ratio|~min-aspect-ratio\([^)]*\))):(\d+):(\d+)$/;
  const first = pattern.exec(a);
  const second = pattern.exec(b);

  if (!first || !second || first[1] !== second[1]) return undefined;

  return (
    BigInt(first[2] ?? "0") * BigInt(second[3] ?? "0") -
    BigInt(second[2] ?? "0") * BigInt(first[3] ?? "0")
  );
};

const sizeOf = (
  literal: string,
): { readonly head: string; readonly size: number; readonly unit: string } | undefined => {
  // A least width, height or size, and the least count of bits, of colors and of a density: each
  // is ordered by its number, so a larger least of one says more and a smaller "not" is apart.
  const found =
    /^(!?(?:@min-(?:width|height|color|color-index|monochrome|resolution)|~min-(?:inline|block)-size\([^)]*\))):([\d.]+)(rem|px|dppx|)$/.exec(
      literal,
    );

  return found === null
    ? undefined
    : { head: found[1] ?? "", size: Number(found[2]), unit: found[3] ?? "" };
};

/**
 * What holds wherever a literal does, besides itself: an element with a focus ring has the
 * focus, one that has the focus has it within, a control out of its range is invalid, and the
 * first child is an odd one. The table is closed: what an entry's list implies is in the list.
 * The types of `Cond` read this table and `opposed`, so that a conjunction the types refuse is
 * one the run refuses.
 */
export const implied = {
  ":focus-visible": [":focus", ":focus-within"],
  ":focus": [":focus-within"],
  ":has(:focus-visible)": [":focus-within"],
  ":user-invalid": [":invalid"],
  ":user-valid": [":valid"],
  ":out-of-range": [":invalid"],
  ":only-child": [":first-child", ":last-child", ":nth-child(odd)"],
  ":first-child": [":nth-child(odd)"],
  ":only-of-type": [":first-of-type", ":last-of-type"],
  ":visited": [":any-link"],
  ":link": [":any-link"],
  // A screen of a wider gamut shows the colors of each narrower one.
  "@gamut-rec2020": ["@gamut-p3", "@gamut-srgb"],
  "@gamut-p3": ["@gamut-srgb"],
} as const satisfies Readonly<Record<string, ReadonlyArray<string>>>;

const above = (literal: string): ReadonlyArray<string> => {
  // A transition of a type is a transition.
  if (literal.startsWith(":active-view-transition-type(")) return [":active-view-transition"];

  // A scroll state at an edge is the state along its axis, and the state at all.
  const scroll =
    /^(~(?:stuck|snapped|scrollable|scrolled)\([^)]*\)):((block|inline)(?:-start|-end)?)$/.exec(
      literal,
    );

  if (scroll !== null) {
    const [, state = "", value = "", axis = ""] = scroll;

    return value === axis || state.startsWith("~stuck(") ? [state] : [`${state}:${axis}`, state];
  }

  // An element in a scope is inside its root.
  const scope = /^~scope\((\S*) to /.exec(literal);

  if (scope !== null) return [`~within(${scope[1] ?? ""})`];

  // SAFETY: `literal` is a key of `implied`, as `hasOwn` asked.
  return Object.hasOwn(implied, literal) ? implied[literal as keyof typeof implied] : [];
};

/**
 * The states of which an element has one at most: the two halves of a list, a control that is
 * valid or invalid, enabled or disabled, in its range or out of it, the two of a query, and a
 * page that is printed or shown on a screen.
 */
export const opposed = [
  [":nth-child(odd)", ":nth-child(even)"],
  [":valid", ":invalid"],
  [":required", ":optional"],
  [":user-valid", ":user-invalid"],
  [":enabled", ":disabled"],
  [":in-range", ":out-of-range"],
  [":dir(ltr)", ":dir(rtl)"],
  [":target-before", ":target-current"],
  [":target-current", ":target-after"],
  [":target-before", ":target-after"],
  ["@pointer-coarse", "@pointer-fine"],
  ["@contrast-more", "@contrast-less"],
  ["@contrast-more", "@contrast-custom"],
  ["@contrast-less", "@contrast-custom"],
  ["@scripting", "@scripting-initial-only"],
  ["@print", "@screen"],
  [":playing", ":paused"],
  [":future", ":past"],
  [":current", ":future"],
  [":current", ":past"],
  [":link", ":visited"],
] as const satisfies ReadonlyArray<readonly [string, string]>;

// --- Places among the children -------------------------------------------------------------------

// The places a literal names among the children it counts: a finite list of them, or every
// `step` from `start`. Places are counted from 1.
interface Places {
  /** What is counted: `nth-child`, `nth-last-child`, `nth-of-type` or `nth-last-of-type`. */
  readonly counted: string;
  readonly finite?: ReadonlyArray<number>;
  readonly start: number;
  readonly step: number;
}

const stepped = (counted: string, step: number, offset: number): Places => {
  if (step > 0) {
    const start = offset >= 1 ? offset : offset + step * Math.ceil((1 - offset) / step);

    return { counted, start, step };
  }

  const finite: Array<number> = [];

  // No step is the one place; a step back is the places from the offset down to 1.
  for (let place = offset; place >= 1; place += step) {
    finite.push(place);

    if (step === 0) break;
  }

  return { counted, finite, start: 0, step: 0 };
};

interface NamedPlaces {
  readonly [literal: string]: Places;
}

const named: NamedPlaces = {
  ":nth-child(odd)": stepped("nth-child", 2, 1),
  ":nth-child(even)": stepped("nth-child", 2, 0),
  ":first-child": stepped("nth-child", 0, 1),
  ":only-child": stepped("nth-child", 0, 1),
  ":last-child": stepped("nth-last-child", 0, 1),
  ":first-of-type": stepped("nth-of-type", 0, 1),
  ":only-of-type": stepped("nth-of-type", 0, 1),
  ":last-of-type": stepped("nth-last-of-type", 0, 1),
};

const placesOf = (literal: string): Places | undefined => {
  const found =
    /^:(nth-(?:last-)?(?:child|of-type))\((-?\d+)n\+(-?\d+)(?: of ~([a-z][\dA-Za-z]*))?\)$/.exec(
      literal,
    );

  // Places among the marked children are counted apart from places among all of them.
  return found === null
    ? named[literal]
    : stepped(
        found[4] === undefined ? (found[1] ?? "") : `${found[1] ?? ""} of ${found[4]}`,
        Number(found[2]),
        Number(found[3]),
      );
};

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

const holds = (places: Places, place: number): boolean =>
  places.finite === undefined
    ? place >= places.start && (place - places.start) % places.step === 0
    : places.finite.includes(place);

/**
 * Whether no child is at a place of both: exact. Two endless runs of places meet where their
 * starts differ by a multiple of the greatest step that divides both steps; a finite one is
 * tried place by place. Places counted in two ways (from the first and from the last) meet in
 * a list of some length.
 */
const placedApart = (a: string, b: string): boolean => {
  const first = placesOf(a);
  const second = placesOf(b);

  if (first === undefined || second === undefined || first.counted !== second.counted) return false;

  if (far(a, b)) return false;

  if (first.finite !== undefined) return !first.finite.some((place) => holds(second, place));

  if (second.finite !== undefined) return !second.finite.some((place) => holds(first, place));

  return (first.start - second.start) % gcd(first.step, second.step) !== 0;
};

// The types compare two places of one count exactly while each step and offset is from -999
// to 999: past that the arithmetic of a type costs more than a check is worth. A conjunction of
// two such places with a number past it is refused here too, so the run and the types agree.
const placeBound = 999;

const pastBound = (literal: string): boolean => {
  const found = /\((-?\d+)n\+(-?\d+)(?: of ~[a-z][\dA-Za-z]*)?\)$/.exec(literal);

  return (
    found !== null &&
    (Math.abs(Number(found[1])) > placeBound || Math.abs(Number(found[2])) > placeBound)
  );
};

/** Two literals of places counted one way, with a step or an offset the types do not compare. */
const far = (a: string, b: string): boolean =>
  a !== b &&
  placesOf(a)?.counted !== undefined &&
  placesOf(a)?.counted === placesOf(b)?.counted &&
  (pastBound(a) || pastBound(b));

/** Whether a literal names places no child is at: `Cond.nth(0, 0)`, `Cond.nth(-2, 0)`. */
const placeless = (literal: string): boolean => placesOf(literal)?.finite?.length === 0;

// One literal, or what it implies, is the opposite of the other or of what that implies.
const opposes = (a: string, b: string): boolean =>
  opposed.some(([one, other]) =>
    [
      [one, other],
      [other, one],
    ].some(([x = "", y = ""]) => [a, ...above(a)].includes(x) && [b, ...above(b)].includes(y)),
  );

// The levels of a heading a literal holds of: every level for `:heading`, those it lists for
// `:heading(1,3)`, and `undefined` for any other literal.
const levelsOf = (literal: string): ReadonlyArray<string> | undefined => {
  if (literal === ":heading") return ["1", "2", "3", "4", "5", "6"];

  const found = /^:heading\(([\d,]+)\)$/.exec(literal);

  return found === null ? undefined : (found[1] ?? "").split(",");
};

// Every level of one heading literal is a level of the other.
const levelsWithin = (a: string, b: string): boolean => {
  const own = levelsOf(a);
  const other = levelsOf(b);

  return own !== undefined && other !== undefined && own.every((level) => other.includes(level));
};

// Two literals of a heading with no level in common.
const levelsApart = (a: string, b: string): boolean => {
  const own = levelsOf(a);
  const other = levelsOf(b);

  return own !== undefined && other !== undefined && !own.some((level) => other.includes(level));
};

// One literal holds wherever the other does: the same literal, one it implies, a larger least
// width, under a narrower one, or a heading of levels the other's are among.
const implies = (a: string, b: string): boolean => {
  if (a === b || above(a).includes(b) || levelsWithin(a, b)) return true;

  // What is not within is not on the element.
  if (
    a.startsWith("!") &&
    b.startsWith("!") &&
    (above(b.slice(1)).includes(a.slice(1)) || levelsWithin(b.slice(1), a.slice(1)))
  ) {
    return true;
  }

  if (a.includes("aspect-ratio")) {
    const order = ratioOrder(a, b);

    if (order !== undefined) return a.startsWith("!") ? order <= 0n : order >= 0n;
  }

  const sizeA = sizeOf(a);
  const sizeB = sizeOf(b);

  if (sizeA === undefined || sizeB === undefined) return false;

  if (sizeA.head !== sizeB.head || sizeA.unit !== sizeB.unit) return false;

  return sizeA.head.startsWith("!") ? sizeA.size < sizeB.size : sizeA.size > sizeB.size;
};

/** `a` says at least what `b` says: each literal of `b` is implied by one of `a`. */
export const says = (a: ReadonlyArray<string>, b: ReadonlyArray<string>): boolean =>
  b.every((literal) => a.some((own) => implies(own, literal)));

// A state, a feature of the page or a token, and its one value: two values of one never hold.
const valued = (literal: string): readonly [string, string] | undefined => {
  const attr = attribute.exec(literal);

  if (attr?.[2] !== undefined) return [attr[1] ?? "", attr[2]];

  const one = /^(@[a-z-]+|~style\([^=]*)=(.*?)\)?$/.exec(literal);

  return one === null ? undefined : [one[1] ?? "", one[2] ?? ""];
};

const apart = (a: string, b: string): boolean => {
  if (a.includes("aspect-ratio") && b.startsWith("!") && !a.startsWith("!"))
    return (ratioOrder(a, b.slice(1)) ?? -1n) >= 0n;
  const least = sizeOf(a);
  const under = sizeOf(b);

  return (
    least !== undefined &&
    under !== undefined &&
    !least.head.startsWith("!") &&
    under.head === `!${least.head}` &&
    least.unit === under.unit &&
    least.size >= under.size
  );
};

// The language of a tag: its first subtag, in lower case, read up to a `-` or a `_`.
const tongue = (literal: string): string | undefined =>
  /^:lang\(([^-_)]*)/.exec(literal)?.[1]?.toLowerCase();

/**
 * Whether two literals are in two languages. An element is in one, and every engine matches a
 * tag only where the element's language is the tag's: `en` and `en-GB` can both hold, `en` and
 * `fr` cannot.
 */
const tongues = (a: string, b: string): boolean => {
  const first = tongue(a);
  const second = tongue(b);

  return first !== undefined && second !== undefined && first !== second;
};

/** The two never hold at once: a literal and its negation, two values of one state, two widths. */
export const excludes = (a: ReadonlyArray<string>, b: ReadonlyArray<string>): boolean =>
  a.some((own) =>
    b.some((other) => {
      const [first, second] = [valued(own), valued(other)];

      return (
        implies(own, negate(other)) ||
        implies(other, negate(own)) ||
        opposes(own, other) ||
        (first !== undefined &&
          second !== undefined &&
          first[0] === second[0] &&
          first[1] !== second[1]) ||
        apart(own, other) ||
        apart(other, own) ||
        placedApart(own, other) ||
        tongues(own, other) ||
        levelsApart(own, other)
      );
    }),
  );

/**
 * Why a test of `if()` decides nothing where the literals `around` hold, or `undefined`: it never
 * holds with them, so its value is never the one, or it holds wherever they do, so the value
 * where it does not is never the one. `around` is the branch of a look a value is in, or the
 * test of the branch of `Css.when` a value of another is.
 */
export const undecided = (around: ReadonlyArray<string>, test: string): string | undefined => {
  const own = literals(test);

  if (own.every((literal) => around.includes(literal))) {
    return `${JSON.stringify(test)} holds wherever ${JSON.stringify(around.join("&"))} does: the value where it does not is never the one`;
  }

  const all = [...new Set([...around, ...own])];

  // The element's own token has one value: `style(--t=2)` and `style(--t=3)` never hold at once.
  const tokens = all.flatMap((literal) => /^style\((.+?)=/.exec(literal)?.[1] ?? []);
  const twice = tokens.find((name, index) => tokens.indexOf(name) !== index);

  const broken =
    inconsistent(all) ??
    (twice === undefined ? undefined : `the token ${twice} has two values, and an element one`);

  return broken === undefined
    ? undefined
    : `${JSON.stringify(test)} never holds where ${JSON.stringify(around.join("&"))} does: ${broken}`;
};

/** Why a conjunction of these literals never holds, or `undefined`. */
export const inconsistent = (lits: ReadonlyArray<string>): string | undefined => {
  const twice = lits.find((literal, index) => lits.indexOf(literal) !== index);

  if (twice !== undefined) return `it names ${JSON.stringify(twice)} twice`;

  const negated = lits.find((literal) => lits.includes(negate(literal)));

  if (negated !== undefined) return `it has ${JSON.stringify(negated)} and its negation`;

  // Two scopes are nested in an order, the inner root inside the outer scope, and a conjunction
  // has no order.
  if (lits.filter((literal) => literal.startsWith("~scope(")).length > 1) {
    return "it is in two scopes: a branch is in one, and Cond.within reads another mark around it";
  }

  const nowhere = lits.find((literal) => placeless(literal));

  if (nowhere !== undefined) return `${JSON.stringify(nowhere)} names no place among the children`;

  if (lits.some((literal, index) => lits.slice(index + 1).some((other) => far(literal, other)))) {
    return "it has two places among the children counted one way, with a step or an offset past 999: a type compares them from -999 to 999";
  }

  const apartAt = lits.find((literal, index) =>
    lits.slice(index + 1).some((other) => placedApart(literal, other)),
  );

  if (apartAt !== undefined) {
    return "it has two places among the children that no child is at both of";
  }

  if (
    lits.some((literal, index) => lits.slice(index + 1).some((other) => tongues(literal, other)))
  ) {
    return "it is in two languages, and an element is in one";
  }

  const levels = lits.filter((literal) => levelsOf(literal.replace(/^!/, "")) !== undefined);

  if (levels.some((literal, index) => excludes([literal], levels.slice(index + 1)))) {
    return "no heading is at every level it names";
  }

  return lits.some((literal, index) => excludes([literal], lits.slice(index + 1)))
    ? "it has two states of which an element has one at most, or is at least one size and under a smaller one"
    : undefined;
};

/** Refuses a literal this module does not read: what a condition typed behind a cast meets. */
export const known = (literal: string): void => {
  one(literal);
};

// --- A part's state that shadows a condition ------------------------------------------------------

/**
 * The pseudo-classes a part's state shadows, by name, each with the names of the states that mean
 * it: the part writes the attribute where its element holds the state, as an ARIA attribute says
 * it, and the pseudo-class reads only native elements. `readonly` is the spelling headless kits
 * write (effect/ui/kit's data-readonly), and `closed` the state they write where `open` does not
 * hold. An interaction state is no member: a kit's `active` is a selected tab or the current page,
 * where `:active` is a pointer held down, and its `hover` or `focus-visible` follows the pointer or
 * the keyboard as the pseudo-class does. The types of `Cond` read this table.
 */
export const shadowStates = {
  disabled: ["disabled"],
  enabled: ["enabled"],
  checked: ["checked"],
  indeterminate: ["indeterminate"],
  required: ["required"],
  optional: ["optional"],
  "read-only": ["read-only", "readonly"],
  invalid: ["invalid"],
  valid: ["valid"],
  open: ["open", "closed"],
  hidden: ["hidden"],
} as const satisfies Readonly<Record<string, ReadonlyArray<string>>>;

const readOnlyNote =
  ", which holds where the part makes the value read only (aria-readonly), where :read-only holds of every element that cannot be edited, a div among them";

/**
 * What a part's state says that the pseudo-class it shadows does not: each note follows the
 * part's attribute in a refusal. A key for each state `shadowStates` names.
 */
export const shadowNotes = {
  disabled:
    ", which also holds of a focusable disabled element (aria-disabled), where :disabled never does",
  enabled:
    ", which follows the part's own disabled state (aria-disabled too), where :enabled reads form controls only",
  checked:
    ", which also holds of an element that is no input (aria-checked), where :checked never does",
  indeterminate:
    ", which also holds of an element that is no input (aria-checked=mixed), where :indeterminate never does",
  required:
    ", which also holds of an element that is no form control (aria-required), where :required never does",
  optional:
    ", which follows the part's own required state (aria-required too), where :optional reads form controls only",
  "read-only": readOnlyNote,
  readonly: readOnlyNote,
  invalid:
    ", which also holds of an element that is no form control (aria-invalid), where :invalid never does",
  valid:
    ", which follows the part's own invalid state (aria-invalid too), where :valid reads form controls only",
  open: ", which also holds of a disclosure the part opens, where :open holds of details, dialog and select only",
  closed:
    ", which holds where the part closes a disclosure, where :open holds of details, dialog and select only",
  hidden:
    ", which holds where the part hides the element, where [hidden] reads the attribute, which the part may not set",
} as const satisfies Readonly<
  Record<(typeof shadowStates)[keyof typeof shadowStates][number], string>
>;

const shadowing = new Map<string, ReadonlyArray<string>>(Object.entries(shadowStates));

const pseudoNameOf = (literal: string): string | undefined =>
  literal === "[hidden]" ? "hidden" : /^:([a-z]+(?:-[a-z]+)*)$/.exec(literal)?.[1];

/**
 * The names of a part's states that would shadow a literal: the states that mean its
 * pseudo-class, and the one opposed to it (`disabled` shadows `:enabled` too), negated or not.
 */
export const shadowedBy = (literal: string): ReadonlyArray<string> => {
  const own = literal.replace(/^!/, "");

  const opposite = opposed.flatMap(([one, other]) =>
    one === own ? [other] : other === own ? [one] : [],
  );

  return [
    ...new Set([own, ...opposite].flatMap((each) => shadowing.get(pseudoNameOf(each) ?? "") ?? [])),
  ];
};

/** How a condition that reads a part's state is spelt where a look is written. */
export const stateAccess = (state: string): string =>
  /^[a-z][\da-z]*$/.test(state) ? `facts.states.${state}` : `facts.states["${state}"]`;

/** The sentence of a refusal of a condition a part's state shadows, after its literals. */
export const shadowSentence = (state: string): string => {
  const note = new Map<string, string>(Object.entries(shadowNotes)).get(state) ?? "";

  return `This part marks "${state}" itself as ${stateAccess(state)} (data-${state})${note}: read that. A condition of Cond is what CSS knows of any element; a state is what this part writes.`;
};

/** The sentence of a refusal of a mark read in a condition a state its part promises shadows. */
export const markShadowSentence = (state: string): string => {
  const note = new Map<string, string>(Object.entries(shadowNotes)).get(state) ?? "";

  return `The marked part marks "${state}" itself as ${stateAccess(state)} (data-${state})${note}: read that of the mark. A condition of Cond is what CSS knows of any element; a state is what the part writes.`;
};

/**
 * The states of the table a part has that a mark drawn on it does not promise: a reader of the
 * mark reads the state through the mark's facts, where a condition of its name is refused.
 */
export const unpromisedOn = (
  states: ReadonlyArray<string>,
  promised: ReadonlyArray<string>,
): ReadonlyArray<string> =>
  states.filter(
    (state) =>
      [...shadowing.values()].some((names) => names.includes(state)) &&
      !promised.some((fact) => fact.replace(/=.*$/, "") === state),
  );

/** The sentence of a refusal of a mark drawn on a part with states it does not promise. */
export const markOnPartSentence = (states: ReadonlyArray<string>): string =>
  `This part marks ${states.map((state) => JSON.stringify(state)).join(", ")} itself, which a condition of Cond of the same name does not read: give the part's facts to Cond.mark, so that a look that reads the mark reads the state. A mark drawn on two parts is made with the states of both.`;

/**
 * Whether a fact is a state that shadows a condition: of those a mark may promise more than a
 * part it is drawn on writes, for another part it is drawn on (`Look.MarkFacts`).
 */
export const isShadowing = (fact: string): boolean =>
  !/^(?:--|~)/.test(fact) &&
  [...shadowing.values()].some((names) => names.includes(fact.replace(/=.*$/, "")));

/** The sentence of a refusal of a mark that promises facts a part it is drawn on lacks. */
export const markFactsSentence =
  "The mark promises these facts, which this part does not write: make the mark with this part's facts. Of the states that shadow a condition it may promise more, for another part it is drawn on.";

/**
 * The first state of a part some branches read through a condition of the same name, with the
 * literals that read it, or `undefined`. A state a pseudo-element has of its own (`:disabled`
 * under `::scroll-button(…)`) is the pseudo-element's, and no part's.
 */
export const shadowIn = (
  states: ReadonlyArray<string>,
  fields: Iterable<{
    readonly pseudo: string;
    readonly field: { readonly branches: ReadonlyArray<{ readonly lits: ReadonlyArray<string> }> };
  }>,
): { readonly state: string; readonly literals: ReadonlyArray<string> } | undefined => {
  if (states.length === 0) return undefined;

  const found = new Map<string, Set<string>>();

  // Each literal a branch reads of the element, with the part's states that shadow it.
  const read = [...fields].flatMap(({ pseudo, field }) =>
    field.branches
      .flatMap((branch) => branch.lits)
      .filter((literal) => !(ownStates[pseudo] ?? []).includes(literal.replace(/^!/, "")))
      .map(
        (literal) =>
          [literal, shadowedBy(literal).filter((state) => states.includes(state))] as const,
      ),
  );

  for (const [literal, shadowing] of read) {
    for (const state of shadowing) found.set(state, (found.get(state) ?? new Set()).add(literal));
  }

  const [first] = found;

  return first === undefined ? undefined : { state: first[0], literals: [...first[1]].sort() };
};
