// A condition's text as data: the literals of a conjunction, what each is in a stylesheet, and
// the two relations the branches of a property are held to. The types of `Cond` say the same of
// a condition's type; this is what a value behind a cast, or from JavaScript, meets.

import type { Tree } from "./value.ts";

import { InvalidValue } from "./errors.ts";
import { reserved } from "./ident.ts";
import { noted, withdrawn, type Makers } from "./makers.ts";
import { promisedTo } from "./mark.ts";
import { shared } from "./realm.ts";
import { Ref } from "./value.ts";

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
};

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
  "@any-hover": "(any-hover:hover)",
  "@contrast-more": "(prefers-contrast:more)",
  "@contrast-less": "(prefers-contrast:less)",
  "@reduced-transparency": "(prefers-reduced-transparency:reduce)",
  "@inverted-colors": "(inverted-colors:inverted)",
  "@standalone": "(display-mode:standalone)",
  "@gamut-p3": "(color-gamut:p3)",
  "@hdr": "(dynamic-range:high)",
  "@scripting": "(scripting:enabled)",
  "@screen": "screen",
} as const;

const isMedia = (literal: string): literal is keyof typeof media => Object.hasOwn(media, literal);

const pseudoNames = [
  "hover",
  "active",
  "focus",
  "focus-visible",
  "focus-within",
  String.raw`has\(:focus-visible\)`,
  "visited",
  "invalid",
  String.raw`nth-child\((?:odd|even)\)`,
  "disabled",
  "checked",
  "placeholder-shown",
  "first-child",
  "last-child",
  "empty",
  String.raw`dir\((?:rtl|ltr)\)`,
  String.raw`lang\([A-Za-z][\w-]*\)`,
  "target",
  "valid",
  "user-invalid",
  "user-valid",
  "required",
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
  // A name as `cellOf` reads it; `stated` refuses a keyword of CSS.
  String.raw`state\(-?[A-Z_a-z][\w-]*\)`,
  "target-current",
  "target-before",
  "target-after",
  // A step and an offset, each a whole number: what `Cond.nth` and its three fellows write.
  String.raw`nth-(?:last-)?(?:child|of-type)\((?:0|-?[1-9]\d*)n\+(?:0|-?[1-9]\d*)\)`,
];

const pseudo = new RegExp(`^:(?:${pseudoNames.join("|")})$`);

const number = String.raw`(?:0|[1-9]\d*)(?:\.\d*[1-9])?`;

const attribute = /^\[(hidden|(?:aria|data)-[a-z][\da-z]*(?:-[\da-z]+)*)(?:=([\w-]+))?\]$/;

const width = new RegExp(`^@min-(width|height):(${number})(rem|px)$`);

const resolution = new RegExp(`^@min-resolution:(${number})dppx$`);

const supported = /^@supports:[A-Za-z]+:[^&]+$/;

const around = /^~(within|beside|has)\(([a-z][\dA-Za-z]*)([^&]*)\)$/;

// A place among the children that have a mark: `:nth-child(2n+1 of ~row)`.
const countedAmong = new RegExp(
  String.raw`^:(nth-(?:last-)?child)\(((?:0|-?[1-9]\d*)n\+(?:0|-?[1-9]\d*)) of ~([a-z][\dA-Za-z]*)\)$`,
);

// The page in a view transition, of a type or of any: a state of the root.
const transitioning = /^:active-view-transition(?:-type\((-?[A-Z_a-z][\w-]*)\))?$/;

// A name of `:state()` or `:active-view-transition-type()` that is a keyword of CSS.
const keyworded = (literal: string): boolean => {
  const name = /^!?:(?:state|active-view-transition-type)\((.*)\)$/.exec(literal)?.[1];

  return name !== undefined && reserved.some((word) => word === name.toLowerCase());
};

const container = new RegExp(`^~min-inline-size\\(([a-z][\\dA-Za-z]*)\\):(${number})(rem|px)$`);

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

// A selector of the element itself, for a literal that is one.
const ownOf = (literal: string): Tree | undefined => {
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

  const own = pseudo.test(positive) || attribute.test(positive) ? ownOf(positive) : undefined;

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

  return positive === when ? [mark, ...own] : [mark, ":not(", ...own, ")"];
};

const queryOf = (literal: string): string | undefined => {
  if (isMedia(literal)) return `@media ${media[literal]}`;

  const wide = width.exec(literal);

  if (wide !== null) return `@media (min-${wide[1] ?? ""}:${wide[2] ?? ""}${wide[3] ?? ""})`;

  const dense = resolution.exec(literal);

  // A density of 0 is held by every screen: `Cond.minResolution` takes one above it.
  if (dense !== null && dense[1] === "0") return refuse(literal, "A density is above 0.");

  if (dense !== null) return `@media (min-resolution:${dense[1] ?? ""}dppx)`;

  if (supported.test(literal)) {
    const declaration = supports().get(literal);

    return declaration === undefined
      ? refuse(literal, "A @supports condition is made by Cond.supports.")
      : `@supports (${declaration})`;
  }

  return undefined;
};

const under = (at: Tree): Where => ({ at: [at], own: [], around: [] });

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

  const sized = container.exec(positive);

  if (sized === null) return undefined;

  promisedBy(literal, sized[1] ?? "");

  const size = `(min-inline-size:${sized[2] ?? ""}${sized[3] ?? ""})`;

  return under([
    "@container ",
    Ref.Mark({ name: sized[1] ?? "" }),
    negated ? ` not ${size}` : ` ${size}`,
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

const one = (literal: string): Where => {
  const negated = literal.startsWith("!");
  const positive = negated ? literal.slice(1) : literal;
  const own = ownOf(positive);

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
  const each = lits.flatMap((literal) => (isOwn(literal) ? [] : [one(literal)]));

  const self = lits.flatMap((literal) => {
    if (!isOwn(literal)) return [];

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

const sizeOf = (
  literal: string,
): { readonly head: string; readonly size: number; readonly unit: string } | undefined => {
  const found = /^(!?(?:@min-width|@min-height|~min-inline-size\([^)]*\))):([\d.]+)(rem|px)$/.exec(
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
} as const satisfies Readonly<Record<string, ReadonlyArray<string>>>;

const above = (literal: string): ReadonlyArray<string> =>
  // A transition of a type is a transition.
  literal.startsWith(":active-view-transition-type(")
    ? [":active-view-transition"]
    : // SAFETY: `literal` is a key of `implied`, as `hasOwn` asked.
      Object.hasOwn(implied, literal)
      ? implied[literal as keyof typeof implied]
      : [];

/**
 * The states of which an element has one at most: the two halves of a list, a control that is
 * valid or invalid, enabled or disabled, in its range or out of it, the two of a query, and a
 * page that is printed or shown on a screen.
 */
export const opposed = [
  [":nth-child(odd)", ":nth-child(even)"],
  [":valid", ":invalid"],
  [":user-valid", ":user-invalid"],
  [":enabled", ":disabled"],
  [":in-range", ":out-of-range"],
  [":dir(ltr)", ":dir(rtl)"],
  [":target-before", ":target-current"],
  [":target-current", ":target-after"],
  [":target-before", ":target-after"],
  ["@pointer-coarse", "@pointer-fine"],
  ["@contrast-more", "@contrast-less"],
  ["@print", "@screen"],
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

// One literal holds wherever the other does: the same literal, one it implies, a larger least
// width, or under a narrower one.
const implies = (a: string, b: string): boolean => {
  if (a === b || above(a).includes(b)) return true;

  // What is not within is not on the element.
  if (a.startsWith("!") && b.startsWith("!") && above(b.slice(1)).includes(a.slice(1))) {
    return true;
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

const valued = (literal: string): readonly [string, string] | undefined => {
  const attr = attribute.exec(literal);

  return attr?.[2] === undefined ? undefined : [attr[1] ?? "", attr[2]];
};

const apart = (a: string, b: string): boolean => {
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
        tongues(own, other)
      );
    }),
  );

/** Why a conjunction of these literals never holds, or `undefined`. */
export const inconsistent = (lits: ReadonlyArray<string>): string | undefined => {
  const twice = lits.find((literal, index) => lits.indexOf(literal) !== index);

  if (twice !== undefined) return `it names ${JSON.stringify(twice)} twice`;

  const negated = lits.find((literal) => lits.includes(negate(literal)));

  if (negated !== undefined) return `it has ${JSON.stringify(negated)} and its negation`;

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

  return lits.some((literal, index) => excludes([literal], lits.slice(index + 1)))
    ? "it has two states of which an element has one at most, or is at least one size and under a smaller one"
    : undefined;
};

/** Refuses a literal this module does not read: what a condition typed behind a cast meets. */
export const known = (literal: string): void => {
  one(literal);
};
