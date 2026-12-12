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

const shut = Part.make(Part.noFacts, { deny: ["boxShadow"] });

const granted = Part.make(Part.noFacts, { deny: ["boxShadow"], tokens: [open] });

const grantedBoth = Part.make(Part.noFacts, { deny: ["boxShadow"], tokens: [open, follows] });

const strict = Part.make(Part.noFacts, { allow: [] });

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
