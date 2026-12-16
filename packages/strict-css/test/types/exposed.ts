// A key the contract refuses a caller, and the token groups it reads: what the types take. A
// value's type holds the groups made by `Token.vars` that it reads, and `Recipe.make` holds a
// refused key to the groups its contract lists. What it refuses is in test/messages/errs.ts,
// with its sentence; the build holds the same and more (`SC007`, test/recipe.test.ts).
import * as Css from "../../src/Css.ts";
import * as Look from "../../src/Look.ts";
import * as Motion from "../../src/Motion.ts";
import * as Part from "../../src/Part.ts";
import * as Recipe from "../../src/Recipe.ts";
import * as Token from "../../src/Token.ts";
import { animated } from "../animated.ts";

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

const holds = <T extends true>(): T | undefined => undefined;

const open = Token.vars("exposedOpen", { ink: "#000001", size: "1px" });

const own = Token.local("exposedOwn", { ink: "#000002" });

const through = Token.local("exposedThrough", { ink: open.ink });

const follows = Token.vars("exposedFollows", { ink: open.ink });

const page = Token.consts("exposedPage", { ink: "#000004", size: "3px" });

const pageFollows = Token.consts("exposedPageFollows", { ink: open.ink });

// --- What a token's type says reading it reads ---------------------------------------------------

// A token of `Token.vars`: its own group, which an element around can set, and itself by name,
// which a recipe that themes it in the same look follows.
holds<
  Equal<
    typeof open.ink,
    Token.Var<
      "color",
      "exposedOpen",
      "ink",
      "~token:exposedOpen" | "~token:exposedOpen.ink",
      never,
      Token.Group.Identity<typeof open>
    >
  >
>();

holds<Equal<Css.ReadsOf<typeof open.ink>, "~token:exposedOpen" | "~token:exposedOpen.ink">>();

// And what its default reads: the default is written where the token is read.
holds<
  Equal<
    Css.ReadsOf<typeof follows.ink>,
    | "~token:exposedFollows"
    | "~token:exposedFollows.ink"
    | "~token:exposedOpen"
    | "~token:exposedOpen.ink"
  >
>();

// A local token and one of `Token.consts`: no element around sets them, so their defaults, and
// the local token by name, which its own recipe can theme. No theme sets one of Token.consts.
holds<Equal<Css.ReadsOf<typeof own.ink>, "~token:exposedOwn.ink">>();

holds<
  Equal<
    Css.ReadsOf<typeof through.ink>,
    "~token:exposedThrough.ink" | "~token:exposedOpen" | "~token:exposedOpen.ink"
  >
>();

holds<Equal<Css.ReadsOf<typeof page.ink>, never>>();

holds<
  Equal<Css.ReadsOf<typeof pageFollows.ink>, "~token:exposedOpen" | "~token:exposedOpen.ink">
>();

// A composed value reads what its parts read.
const ring = Css.shadow({ spread: "1px", color: Css.mix(open.ink, 50, follows.ink) });

holds<
  Equal<
    Css.ReadsOf<typeof ring>,
    | "~token:exposedFollows"
    | "~token:exposedFollows.ink"
    | "~token:exposedOpen"
    | "~token:exposedOpen.ink"
  >
>();

// A token group is no fact of a part: a look that reads tokens alone is drawn with no recipe.
const inked = Look.make({ color: open.ink, boxShadow: ring });

holds<Equal<Look.Facts<Look.FieldsOf<typeof inked>>, never>>();

export const free: Look.Free = inked;

// --- What a recipe takes -------------------------------------------------------------------------

const shut = Part.make("shut", Part.noFacts, { deny: ["boxShadow"] });

const granted = Part.make("granted", Part.noFacts, { deny: ["boxShadow"], tokens: [open] });

const grantedBoth = Part.make("grantedBoth", Part.noFacts, {
  deny: ["boxShadow"],
  tokens: [open, follows],
});

const strict = Part.make("strict", Part.noFacts, { allow: [] });

export const taken = [
  // A refused key that reads a token of a group the contract lists.
  Recipe.make(granted, { base: Look.make({ boxShadow: Css.shadow({ color: open.ink }) }) }),
  // One that reads it through the default of another listed group.
  Recipe.make(grantedBoth, { base: Look.make({ boxShadow: Css.shadow({ color: follows.ink }) }) }),
  // A refused key that reads a local token, and one of Token.consts under the strictest contract.
  Recipe.make(shut, { base: Look.make({ boxShadow: Css.shadow({ color: own.ink }) }) }),
  Recipe.make(strict, { base: Look.make({ color: page.ink, rowGap: page.size }) }),
  // A key the contract leaves a caller, which a caller sets anyway.
  Recipe.make(shut, { base: Look.make({ color: open.ink, rowGap: open.size }) }),
  // A theme of a listed group, in the recipe's own base.
  Recipe.make(granted, { base: Token.theme(open, { ink: "#000005" }) }),
  // A refused key that reads a token the look themes, to a value that reads a listed group or
  // none; and keyframes that read a listed group.
  Recipe.make(granted, {
    base: Look.merge(
      Token.theme(open, { ink: page.ink }),
      Look.make({ boxShadow: Css.shadow({ color: open.ink }) }),
    ),
  }),
  Recipe.make(shut, {
    base: Look.merge(
      Token.theme(own, { ink: "#000006" }),
      Look.make({ boxShadow: Css.shadow({ color: own.ink }) }),
    ),
  }),
  Recipe.make(granted, {
    base: animated({
      animationName: Motion.keyframes({ from: { color: open.ink }, to: { color: page.ink } }),
    }),
  }),
];

// A helper typed `Css.Value<kind>` takes any token and names no group, so the types say nothing
// of what it returns: the build reads the value itself.
const shadowOf = (color: Css.Value<"color">) => Css.shadow({ spread: "1px", color });

export const helped = Recipe.make(shut, { base: Look.make({ boxShadow: shadowOf(own.ink) }) });

// --- Two groups of one label --------------------------------------------------------------------

// A theme of a group whose value reads a token of another group of its label reads no token of
// its own group, and is taken (round tokens1: it was "reads itself"). The types tell the two
// apart by `Token.Group.Identity`: their tokens and the types of their defaults.
const sameLabel = Token.vars("exposedOpen", { ink: "#000009", size: "1px" });

export const followsOther = Token.theme(sameLabel, { ink: open.ink });

holds<
  Equal<
    Look.FieldsOf<typeof followsOther>,
    {
      readonly "--exposedOpen.ink": Token.Assigned<
        "exposedOpen",
        typeof open.ink,
        Token.Group.Identity<typeof sameLabel>
      >;
    }
  >
>();

// @ts-expect-error -- a token whose theme reads itself is still refused
Token.theme(sameLabel, { ink: sameLabel.ink });

// --- Two groups of one label, round tokens2 -------------------------------------------------------

// A token typed with no identity (`Token.Var` of five parameters, through a helper) may be the
// group's own: a theme of the group refuses it where it reads itself (it escaped the check).
const pickedPalette = Token.vars("exposedPicked", { fg: "#000010", bg: "#ffffff" });

const picked = (
  back: boolean,
): Token.Var<"color", "exposedPicked", "fg" | "bg", Css.TokenRead<"exposedPicked">, never> =>
  back ? pickedPalette.bg : pickedPalette.fg;

// @ts-expect-error -- "fg" reads itself, through a helper that drops the identity
Token.theme(pickedPalette, { fg: picked(false) });

// `Token.Var` of three parameters takes a token of the group and name, of any group of the label.
const edged = (token: Token.Var<"color", "exposedPicked", "fg">) =>
  Look.make({ borderColor: token });

export const edgedOwn = edged(pickedPalette.fg);

// A library's tone that reads its palette, and an app's of the same shape that reads the app's
// palette: two groups, as each identity holds the identity of the palette it reads.
const libPalette = Token.vars("exposedShape", { fg: "#000011", bg: "#ffffff" });

const libTone = Token.vars("exposedShapeTone", { base: libPalette.fg, on: libPalette.bg });

const appPalette = Token.vars("exposedShape", { fg: "#000012", bg: "#ffffff" });

const appTone = Token.vars("exposedShapeTone", { base: appPalette.fg, on: appPalette.bg });

export const toneFromApp = Token.theme(libTone, { base: appTone.base, on: appTone.on });

// A token of another group whose default reads the token themed reads it where it is read: the
// build writes `var(--app, var(--lib))` for it.
const derived = Token.vars("exposedShape", { fg: libPalette.fg, bg: "#fafafa" });

// @ts-expect-error -- "fg" reads itself, through the default of the token it is set to
Token.theme(libPalette, { fg: derived.fg });

// Two palettes of `Css.lightDark` pairs under one label: the pairs are in the types.
const uiInk = Token.vars("exposedInk", { fg: Css.lightDark("#171717", "#ededed") });

const brandInk = Token.vars("exposedInk", { fg: Css.lightDark("#3b0764", "#e9d5ff") });

export const inkFromBrand = Token.theme(uiInk, { fg: brandInk.fg });

// What made a group is part of its identity: an element's own padding set from a page-wide one
// of the label and default.
const padPage = Token.vars("exposedPad", { x: "4px" });

const padOwn = Token.local("exposedPad", { x: "4px" });

export const padFromPage = Token.theme(padOwn, { x: padPage.x });

// A contract that lists the library's palette, and the app's palette of the label: a read of the
// app's in a refused key and a theme of it in an override are refused, as the build refuses them
// (SC007 and Part.override, test/recipe.test.ts). A read of the library's is taken.
const listsLib = Part.make("listsLib", Part.noFacts, { deny: ["color"], tokens: [libPalette] });

export const readsLib = Recipe.make(listsLib, { base: Look.make({ color: libPalette.fg }) });

export const themesLib = Part.override(listsLib, Token.theme(libPalette, { fg: "#000013" }));

// @ts-expect-error -- a refused key reads another group of the label the contract lists
Recipe.make(listsLib, { base: Look.make({ color: appPalette.fg }) });

// @ts-expect-error -- an override themes another group of the label the contract lists
Part.override(listsLib, Token.theme(appPalette, { fg: "#000014" }));

// A recipe whose look themes the app's palette and reads the library's: the read is not followed
// to the app's theme. The theme is a key the contract refuses a caller, which reads `exposedPage`
// (made by Token.consts), so it is taken; the build takes it too (test/recipe.test.ts).
export const themesOtherReadsLib = Recipe.make(listsLib, {
  base: Look.merge(Token.theme(appPalette, { fg: page.ink }), Look.make({ color: libPalette.fg })),
});

// Its theme set to a group the contract does not list reads that group in a refused key, as the
// build says (test/recipe.test.ts "refuses a theme of another group of a listed label ...").
const secret = Token.vars("exposedSecret", { x: "#000017" });

Recipe.make(listsLib, {
  // @ts-expect-error -- the theme of the app's palette is a refused key that reads exposedSecret
  base: Look.merge(Token.theme(appPalette, { fg: secret.x }), Look.make({ color: libPalette.fg })),
});

// The same with a theme of the library's palette: the read follows it to `appPalette`, which the
// contract does not list.
Recipe.make(listsLib, {
  // @ts-expect-error -- the color reads appPalette.fg through the recipe's own theme of the palette
  base: Look.merge(
    Token.theme(libPalette, { fg: appPalette.fg }),
    Look.make({ color: libPalette.fg }),
  ),
});

// A replacement of a theme of one group by a theme of another of its label: the build reads two
// keys, and the look replaced sets neither.
Look.replace(
  Token.theme(libPalette, { fg: "#000015" }),
  // @ts-expect-error -- these keys theme two token groups that share a label
  Token.theme(appPalette, { fg: "#000016" }),
);
