// `Drawing`'s types for a binding: one signature that draws with options and with none, the
// record of the inline declarations, and what a part writes inline. Every `@ts-expect-error`
// here is a rejection that holds; tsrs reports an unused one.
import * as Drawing from "../../src/Drawing.ts";
import * as Look from "../../src/Look.ts";
import * as Part from "../../src/Part.ts";
import * as Recipe from "../../src/Recipe.ts";
import * as Token from "../../src/Token.ts";

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

const holds = <T extends true>(): T | undefined => undefined;

const share = Token.dynamic("typesDrawingShare", { unit: "%", initial: 0 });

const facts = Part.facts({
  states: { selected: true },
  writes: ["insetInlineStart", "inlineSize"],
  sometimes: ["transform"],
  vars: { thumbLength: "length" },
});

const thumb = Recipe.make(Part.make("thumb", facts, {}), {
  base: Look.make({ color: "#000022" }),
  variants: { large: Recipe.flag(Look.make({ gap: "3px" })) },
  dynamic: { share },
});

const plain = Recipe.make(Part.make("plain", Part.noFacts, {}), {
  base: Look.empty,
  variants: {
    tone: Recipe.withDefault({ quiet: Look.empty, loud: Look.make({ gap: "1px" }) }, "quiet"),
  },
});

const card = Look.make({ display: "grid" });

// What the part writes: the longhands as a look spells them and its custom property. The
// facts' `sometimes` is text and no type.
holds<Equal<Drawing.Writes<typeof thumb>, "insetInlineStart" | "inlineSize" | "--thumb-length">>();

holds<Equal<Drawing.Writes<typeof plain>, never>>();

holds<Equal<Drawing.Writes<typeof card>, never>>();

// A binding's one function, as a renderer whose inline style is a record writes it: both forms
// are given on with no cast.
const draw = <R, const P extends Drawing.Props<R> = Drawing.Props<R>>(
  target: Drawing.Drawable<R>,
  ...options: Drawing.Arguments<
    R,
    P,
    { readonly part?: { readonly [K in Drawing.Writes<R>]?: string } | undefined }
  >
) => {
  const [given]: readonly [{ readonly part?: object | undefined }?] = options;

  return {
    className: Drawing.make<R, P>(target, ...options)[0],
    style: { ...Drawing.declarations<R, P>(target, ...options), ...given?.part },
  };
};

export const drawn = [
  draw(card),
  draw(plain),
  draw(plain, { props: { tone: "loud" } }),
  draw(thumb, { props: { large: undefined, share: 40 }, part: { insetInlineStart: "4px" } }),
  draw(thumb, { props: { large: true, share: 40 }, part: { "--thumb-length": "4px" } }),
] as const;

// @ts-expect-error -- a recipe with a prop that has no default, drawn with no options
draw(thumb);

// @ts-expect-error -- the same of the core's own function
Drawing.make(thumb);

// @ts-expect-error -- and of the record
Drawing.declarations(thumb);

// @ts-expect-error -- a prop left out beside one given
draw(thumb, { props: { share: 40 } });

// @ts-expect-error -- a case the variant does not have
draw(plain, { props: { tone: "louder" } });

// @ts-expect-error -- a look takes no props
draw(card, { props: { tone: "loud" } });

// @ts-expect-error -- an option that is none
Drawing.make(plain, { props: { tone: "loud" }, overide: undefined });

// @ts-expect-error -- a property the part does not write
draw(thumb, { props: { large: true, share: 40 }, part: { blockSize: "4px" } });

declare const maybe: { readonly props: { readonly large: true; readonly share: 40 } } | undefined;

// @ts-expect-error -- options that may be absent are none for a recipe that needs its props
draw(thumb, maybe);

// The record is custom properties by name.
holds<Equal<ReturnType<typeof Drawing.declarations>, Drawing.Inline>>();

// @ts-expect-error -- and holds no other property
export const other: Drawing.Inline = { color: "red" };
