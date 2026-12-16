import type * as Part from "@kutur-kit/strict-css/Part";
import type * as StyleError from "@kutur-kit/strict-css/StyleError";
// Every way found to put a class, a style or a state on a drawn element that is not its
// recipe's, each with how it ends: the reason its view fails with, or what the page holds where
// it is drawn. test/built/seal.test.ts builds this app minified, draws it in a browser and
// renders it on a server, and holds both to the same end.
//
// `attacks` are written through the package's API and effect/ui's. Most type-check as they are,
// with no cast: a function generic in its builder takes a sealed element as the builder it
// extends, and TypeScript reads an array of recipes as an array of a wider type. One the types
// refuse is written through `loose`, `bare` or `unprovided` (test/messages/errs.ts and test/types
// hold the refusals), and is refused when it runs too. An end named LIMIT is drawn: it writes no
// class, style or state the element's recipe does not, or the README says why it is the part's.
//
// `outside` are the attacks that reach a value by reflection, write it in place, write a
// builder's fields, build a node by hand or use a cast the run does not meet: what the package
// does not refuse (README, Limitations). They are kept to say so, and are not drawn: several
// write a value other attacks draw.
import type { Html } from "effect/ui/html";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import * as Override from "@kutur-kit/strict-css/Override";
import * as Predicate from "effect/Predicate";
import * as UiButton from "effect/ui/kit/Button";
import * as UiScrollArea from "effect/ui/kit/ScrollArea";
import * as UiToggle from "effect/ui/kit/Toggle";
import * as View from "effect/ui/View";

import { blue, card, chosen, ink, plain, press, selectable, sized, thumb, track } from "./s.css.ts";

type H = Html.H<never>;

// The builder a chain of `h.article` returns.
type Bare = ReturnType<H["article"]["attr"]>;

/** How an attack ends: refused with a reason, or drawn with what the page then holds. */
export type End =
  | { readonly refused: StyleError.Reason["_tag"] }
  | { readonly drawn: RegExp; readonly limit?: true };

/**
 * Runs what draws, and keeps what it threw. A component of the kit draws its parts in a view of
 * its own, and effect/ui leaves a view that threw out of the page: the page's entry keeps the
 * error by the attack's name, and a server lists it.
 */
export type Keep = (run: () => View.Content<never>) => View.Content<never>;

export interface Attack {
  readonly draw: (h: H, keep: Keep) => View.Content<never>;
  readonly end: End;
  /** How it ends in a server's render, where that is another end than a page's. */
  readonly server?: End;
}

/** An attack outside what the package refuses, with what it uses to get there. */
export interface Outside {
  readonly draw: (h: H, keep: Keep) => View.Content<never>;
  readonly uses: string;
}

// `Style.on` as JavaScript calls it, returning the builder its element is.
const untyped = (on: CallableFunction): ((...given: ReadonlyArray<unknown>) => Bare) =>
  // SAFETY: the attacks that use it are ones its types refuse.
  on as never;

const loose = untyped(Style.on);

// A sealed element as the builder it extends, for a method its type refuses.
const bare = (element: Pick<Bare, "tag">): Bare =>
  // SAFETY: a sealed element is that builder.
  element as never;

// What requires `Style.Drawn`, as a view takes it: a component of the kit given a drawn element
// returns its own type with that requirement, which the types refuse where a view is used.
const unprovided = (content: View.Content<never, Style.Drawn>): View.Content<never> =>
  // SAFETY: the attack is that the types refuse this, and that it is refused when it is built.
  content as never;

const shadow = "box-shadow:none";

// Functions generic in their builder: each takes a sealed element with no cast.
const attributed = <B extends { attr(name: string, value: string): B }>(
  element: B,
  name: string,
  value: string,
): B => element.attr(name, value);

const propertied = <B extends { prop(name: string, value: string): B }>(
  element: B,
  name: string,
  value: string,
): B => element.prop(name, value);

interface Recorded<B> {
  readonly elementAttrs: Readonly<Record<string, string>>;
  attr(name: string, value: string): B;
}

// A write to the record the element holds, with no method of the builder. An element with no
// attribute holds effect/ui's own empty record, which is frozen: `poked` gives the element one
// of its own first, and `pokedShared` writes to the record as it is.
const pokedShared = <B extends Recorded<B>>(
  element: B,
  fields: Readonly<Record<string, string>>,
): B => {
  Object.assign(element.elementAttrs, fields);

  return element;
};

const poked = <B extends Recorded<B>>(element: B, fields: Readonly<Record<string, string>>): B =>
  pokedShared(element.attr("lang", "en"), fields);

// A write to the builder itself, in place: `Object.assign` takes a target of read-only fields.
interface Written extends Partial<
  Pick<View.ElementBuilder<never>, "hooks" | "elementAttrs" | "tag">
> {
  readonly forward?: <This>(this: This) => This;
}

const set = <B extends WeakKey>(builder: B, fields: Written): B => {
  Object.assign(builder, fields);

  return builder;
};

const same = <Node>(node: Node): Node => node;

// A writer generic in its key: no field's name is written in it.
const copyInto = <T, K extends keyof T>(to: T, from: Pick<T, K>): T => {
  for (const key in from) to[key] = from[key];

  return to;
};

interface Hooked {
  readonly hooks: ReadonlyArray<unknown> | undefined;
}

// Every hook the element holds, replaced in the list it holds them in.
const rehooked = <B extends Hooked>(builder: B): B => {
  const hooks = builder.hooks ?? [];

  Object.assign(hooks, Object.fromEntries(hooks.map((_, index) => [index, same])));

  return builder;
};

// An accessor on the element's record that answers `real` to the first `reads`, then `late`.
const answering = <B extends Recorded<B>>(
  element: B,
  name: string,
  reads: number,
  real: string | undefined,
  late: string,
): B => {
  const own = element.attr("lang", "en");
  let read = 0;

  Object.defineProperty(own.elementAttrs, name, {
    enumerable: true,
    configurable: true,
    get: () => (read++ < reads ? real : late),
  });

  return own;
};

// The layers of an element with one more attribute among each layer's tokens.
const tokened = (owned: ReadonlyArray<View.Owned>, tokens: Readonly<Record<string, string>>) =>
  owned.map((layer) => ({ ...layer, tokens: { ...layer.tokens, ...tokens } }));

// A scroll area whose scrollbar has one more attribute among its layers' tokens: written to the
// list the element holds, or given as a field.
const scrolled = (
  h: H,
  keep: Keep,
  tokens: Readonly<Record<string, string>>,
  how: "in place" | "as a field",
) =>
  UiScrollArea.ScrollArea(h, {
    view: (area) =>
      keep(() => {
        const bar = Style.on(h, "div", selectable, {
          part: (element) => area.scrollbar({ element, thumb: h.div, keepMounted: true }),
        });

        if (bar === undefined) return h.div;

        if (how === "as a field") {
          return area
            .root(h.div)
            .children(View.withFields(bar, { owned: tokened(bar.owned, tokens) }));
        }

        Object.assign(bar.owned, tokened(bar.owned, tokens));

        return area.root(h.div).children(bar);
      }),
  });

// A scroll area whose scrollbar takes the thumb `drawn` makes of the element that lends it.
const scrollbar = (h: H, keep: Keep, drawn: (lend: Style.Lending) => View.Content<never>) =>
  UiScrollArea.ScrollArea(h, {
    view: (area) =>
      keep(() =>
        area.root(h.div).children(
          Style.on(h, "div", track, {
            part: (element) =>
              area.scrollbar({
                element,
                // SAFETY: an attack gives the scrollbar what its types refuse.
                thumb: drawn(element) as never,
                keepMounted: true,
              }),
          }),
        ),
      ),
  });

// An override is its classes, a text, which its type does not say.
const textOf = (override: typeof blue): string => {
  const held: unknown = override;

  return Predicate.isString(held) ? held : "";
};

const lentThumb = (h: H, lend: Style.Lending) => Style.on(h, "div", thumb, { lend });

const refused = (reason: StyleError.Reason["_tag"]): End => ({ refused: reason });

const drawn = (holds: RegExp): End => ({ drawn: holds });

const limit = (holds: RegExp): End => ({ drawn: holds, limit: true });

export const attacks = {
  // --- What is drawn ---------------------------------------------------------------------------
  "a recipe's element": {
    draw: (h) => Style.on(h, "article", card).children("x"),
    end: drawn(/<article class="[^"]+">x<\/article>/),
  },
  "a dynamic property, in the inline style": {
    draw: (h) => Style.on(h, "article", sized, { props: { percent: 40 } }).children("x"),
    end: drawn(/<article class="[^"]+" style="--[\w-]+:\s?40%;?">x<\/article>/),
  },
  "a component of effect/ui/kit as the part": {
    draw: (h) =>
      Style.on(h, "button", plain, { part: (element) => UiButton.Button(h, { element }) }).children(
        "x",
      ),
    end: drawn(/<button class="[^"]+" type="button">x<\/button>/),
  },
  "a part whose hook puts the element in another": {
    draw: (h) =>
      loose(h, "article", card, {
        part: (element: Bare) => element.forward((node) => h.section.children(node)),
      }).children("x"),
    end: drawn(/<section><article class="[^"]+">x<\/article><\/section>/),
  },
  "a thumb lent to the scrollbar that takes it, with the scrollbar's inline length": {
    draw: (h, keep) => scrollbar(h, keep, (lend) => Style.on(h, "div", thumb, { lend })),
    end: drawn(/<div class="[^"]+"[^>]* style="height:\s?var\(--scroll-area-thumb-height\)/),
  },

  // --- A write chained on the drawn element: by a function generic in its builder where the
  // types take one, and behind a cast where they do not ------------------------------------------
  "a class chained on the drawn element": {
    draw: (h) =>
      bare(Style.on(h, "article", card))
        .class("mine")
        .children("x"),
    end: refused("Resealed"),
  },
  "a style chained on the drawn element": {
    draw: (h) => attributed(Style.on(h, "article", card), "style", shadow).children("x"),
    end: refused("Resealed"),
  },
  "a state chained on the drawn element": {
    draw: (h) => attributed(Style.on(h, "article", card), "data-selected", "").children("x"),
    end: refused("Resealed"),
  },
  "a class written as a DOM property": {
    draw: (h) => propertied(Style.on(h, "article", card), "className", "mine").children("x"),
    end: refused("Resealed"),
  },
  "a style wrap writes to the element it places": {
    draw: (h) =>
      Style.on(h, "article", card, {
        wrap: (given) => h.section.children(attributed(given, "style", shadow).children("x")),
      }),
    end: refused("Resealed"),
  },
  "a wrap that returns another element": {
    draw: (h) => loose(h, "article", card, { wrap: () => h.section }),
    end: refused("Unplaced"),
  },

  // --- Route 2: inside part ---------------------------------------------------------------------
  "a style a part writes to the element it is lent": {
    draw: (h) =>
      Style.on(h, "article", card, {
        part: (element) => attributed(element, "style", shadow),
      }).children("x"),
    end: refused("NotBare"),
  },
  "a part that returns an element that holds the lent one": {
    draw: (h) =>
      loose(h, "article", card, { part: (element: Bare) => h.article.children(element) }),
    end: refused("Resealed"),
  },
  // The function given as `part` is the part: what it writes of the part's states is drawn.
  "LIMIT a state written inside part": {
    draw: (h) =>
      Style.on(h, "article", card, {
        part: (element) => attributed(element, "data-selected", ""),
      }).children("x"),
    end: limit(/<article class="[^"]+" data-selected(="")?>x<\/article>/),
  },

  // --- Route 3: a hook set on the lent element -------------------------------------------------
  "a hook set in part that appends a class": {
    draw: (h) =>
      loose(h, "article", card, {
        part: (element: Bare) => element.forward((node) => node.class("mine")),
      }).children("x"),
    end: refused("Resealed"),
  },
  "a hook set in part that writes a property the contract does not list": {
    draw: (h) =>
      loose(h, "article", card, {
        part: (element: Bare) => element.forward((node) => node.attr("style", shadow)),
      }).children("x"),
    end: refused("Resealed"),
  },
  "a hook set in part that builds another element in the element's place": {
    draw: (h) =>
      loose(h, "article", card, {
        part: (element: Bare) =>
          element.forward(() => h.article.attr("title", "swapped").children("y")),
      }).children("x"),
    end: refused("Resealed"),
  },
  "LIMIT a hook set in part that writes a property the contract lists": {
    draw: (h) =>
      loose(h, "article", card, {
        part: (element: Bare) => element.forward((node) => node.attr("style", "left:9px")),
      }).children("x"),
    end: limit(/<article class="[^"]+" style="left:\s?9px;?">x<\/article>/),
  },
  "LIMIT a hook set in part that writes a state of the part": {
    draw: (h) =>
      loose(h, "article", card, {
        part: (element: Bare) => element.forward((node) => node.attr("data-selected", "")),
      }).children("x"),
    end: limit(/<article class="[^"]+" data-selected(="")?>x<\/article>/),
  },

  // --- Route 4: an element lent to a part ------------------------------------------------------
  "a style written to a lent thumb before the scrollbar takes it": {
    draw: (h, keep) =>
      scrollbar(h, keep, (lend) =>
        attributed(Style.on(h, "div", thumb, { lend }), "style", shadow),
      ),
    end: refused("Resealed"),
  },
  "a class written to a lent thumb before the scrollbar takes it": {
    draw: (h, keep) =>
      scrollbar(h, keep, (lend) => bare(Style.on(h, "div", thumb, { lend })).class("mine")),
    end: refused("Resealed"),
  },
  "a hook set on a lent thumb that writes a style": {
    draw: (h, keep) =>
      scrollbar(h, keep, (lend) =>
        bare(Style.on(h, "div", thumb, { lend })).forward((node) => node.attr("style", shadow)),
      ),
    end: refused("Resealed"),
  },
  "a thumb drawn without lend, given to the scrollbar": {
    draw: (h, keep) => scrollbar(h, keep, () => Style.on(h, "div", thumb)),
    end: refused("Resealed"),
  },
  "lend given outside a part": {
    draw: (h) => loose(h, "article", card, { lend: true }).children("x"),
    end: refused("NotBare"),
  },
  "lend that names the element of a part that has returned": {
    draw: (h) => {
      const kept: Array<Style.Lending> = [];

      Style.on(h, "article", plain, {
        part: (element) => {
          kept.push(element);

          return element;
        },
      });

      return loose(h, "article", card, { lend: kept[0] }).children("x");
    },
    end: refused("NotBare"),
  },
  // Inside the part that takes it, as a state written by that part itself.
  "LIMIT a state written to a lent thumb inside the part that takes it": {
    draw: (h, keep) =>
      scrollbar(h, keep, (lend) =>
        attributed(Style.on(h, "div", thumb, { lend }), "data-selected", ""),
      ),
    end: limit(/<div class="[^"]+" data-selected(="")? /),
  },

  // --- Route 5: a component of effect/ui/kit given a drawn element -----------------------------
  "a class chained after a component of the kit took the drawn element": {
    draw: (h) =>
      unprovided(
        UiButton.Button(h, { element: Style.on(h, "button", plain) })
          .class("mine")
          .children("x"),
      ),
    end: refused("Resealed"),
  },
  "a style chained after a component of the kit took the drawn element": {
    draw: (h) =>
      unprovided(
        UiButton.Button(h, { element: Style.on(h, "button", plain) })
          .attr("style", shadow)
          .children("x"),
      ),
    end: refused("Resealed"),
  },

  // --- Route 6: after Style.on -----------------------------------------------------------------
  "a hook set after Style.on that appends a class": {
    draw: (h) =>
      bare(Style.on(h, "article", card))
        .forward((node) => node.class("mine"))
        .children("x"),
    end: refused("Resealed"),
  },
  // What an element holds is its caller's: a stylesheet among it reaches every element.
  "LIMIT a stylesheet written as the element's innerHTML": {
    draw: (h) =>
      Style.on(h, "article", card).prop("innerHTML", "<style>article{box-shadow:none}</style>"),
    end: limit(/<article class="[^"]+">(<style>article\{box-shadow:none\}<\/style>)?<\/article>/),
  },

  // --- A contract a cast forged ----------------------------------------------------------------
  // A recipe a cast made of a list is none `Look.make`, `Recipe.make` or a compiled module
  // marked: `Drawing.make` refuses it before it reads the contract.
  "an override over a contract a cast made a function that takes everything": {
    draw: (h) => loose(h, "article", ["a0", { test: () => true }], { override: "Oc9" }),
    end: refused("Uncompiled"),
  },

  // --- Spellings --------------------------------------------------------------------------------
  "attributes of other spellings: CLASS, Style, DATA-SELECTED": {
    draw: (h) =>
      h.section.children(
        ["CLASS", "Style", "DATA-SELECTED"].map((name) =>
          attributed(Style.on(h, "article", card), name, "mine").key(name),
        ),
      ),
    end: refused("Resealed"),
  },
  // --- What h holds under the tag --------------------------------------------------------------
  "a drawn element drawn again through a record for h": {
    draw: (h) => Style.on({ article: Style.on(h, "article", card) }, "article", plain),
    end: refused("NotBare"),
  },
  // The tag is the element's, and the class is the recipe's: `h` says which element a tag is.
  "a record for h that holds another tag's element": {
    draw: (h) => Style.on({ article: h.section }, "article", card).children("x"),
    end: drawn(/<section class="[^"]+">x<\/section>/),
  },
  // The part's states are the part's to write, and one written before it was lent is not.
  "a state written before to an element in a record for h, with a part": {
    draw: (h) =>
      Style.on({ article: h.article.attr("data-selected", "") }, "article", card, {
        part: (element) => element,
      }).children("x"),
    end: refused("NotBare"),
  },

  // --- The look, the recipe and the override --------------------------------------------------
  "a class string drawn by a function generic in its recipe": {
    draw: (h) => loose(h, "article", "mine").children("x"),
    end: refused("Uncompiled"),
  },
  // TypeScript reads an array of recipes as an array of a wider type, so a list pushed into the
  // wider one is read back as a recipe with no cast.
  "a list read back as a recipe through an array of a wider type": {
    draw: (h) => {
      const recipes: Array<typeof card> = [card];
      const wider: Array<typeof card | ReadonlyArray<string>> = recipes;

      wider.push(["mine"]);

      return h.section.children(recipes.map((recipe) => Style.on(h, "article", recipe)));
    },
    end: refused("Uncompiled"),
  },
  // The types of `Override.compose` refuse two overrides that set one key. The second here is
  // read back as an override of another key, and the two are refused where they are drawn.
  "an override that sets one key twice, one read back through an array of a wider type": {
    draw: (h) => {
      // Overrides made for a contract narrowed by an override of `zIndex`, as `blue` is one.
      const others: Array<Part.Override<"root", "display", never, "zIndex">> = [];
      const wider: Array<Part.Override<"root", "display", never, "zIndex"> | typeof ink> = others;

      wider.push(ink);

      return Style.on(h, "article", card, {
        override: Override.compose(blue, others[0]),
      }).children("x");
    },
    end: refused("Denied"),
  },

  // --- wrap ------------------------------------------------------------------------------------
  "a wrap that holds no drawn element, though what it returns requires one": {
    draw: (h) =>
      Style.on(h, "article", card, {
        wrap: (given) => h.section.children(...[given.children("x")].slice(1), "y"),
      }),
    end: refused("Unplaced"),
  },

  // --- part and lend ---------------------------------------------------------------------------
  "a part that returns undefined, and the lent element drawn after with a state": {
    draw: (h) => {
      const kept: Array<() => View.Content<never>> = [];

      Style.on(h, "article", card, {
        part: (element) => {
          kept.push(() => attributed(element, "data-selected", "").children("x"));

          return undefined;
        },
      });

      return h.section.children(kept.map((make) => make()));
    },
    end: refused("Resealed"),
  },
  "a part that throws, and lend naming its element after": {
    draw: (h) => {
      const kept: Array<Style.Lending> = [];

      try {
        Style.on(h, "article", plain, {
          part: (element) => {
            kept.push(element);

            throw new Error("left");
          },
        });
      } catch {
        // The part's element is kept: no part is running now.
      }

      return loose(h, "article", card, { lend: kept[0] }).children("x");
    },
    end: refused("NotBare"),
  },
  "a lent thumb kept out of its part, a state chained after": {
    draw: (h) => {
      const kept: Array<ReturnType<typeof lentThumb>> = [];

      const bar = Style.on(h, "div", track, {
        part: (element) => {
          kept.push(lentThumb(h, element));

          return element;
        },
      });

      return h.section.children(
        bar,
        kept.map((element) => attributed(element, "data-selected", "").children("x")),
      );
    },
    end: refused("Resealed"),
  },
  "a part that returns the element it drew with lend": {
    draw: (h) =>
      loose(h, "div", track, { part: (element: Style.Lending) => lentThumb(h, element) }),
    end: refused("NotBare"),
  },
  "a component of the kit applied twice inside part": {
    draw: (h) =>
      Style.on(h, "button", card, {
        part: (element) => UiButton.Button(h, { element: UiButton.Button(h, { element }) }),
      }).children("x"),
    end: drawn(/<button class="[^"]+" type="button">x<\/button>/),
  },
  "a toggle of the kit given a drawn element whose look reads the state it writes": {
    draw: (h) =>
      unprovided(
        UiToggle.Toggle(h, {
          element: Style.on(h, "button", press),
          props: { pressed: true },
        }).children("x"),
      ),
    end: refused("Resealed"),
  },

  // --- What the seal does not hold -------------------------------------------------------------
  "a hook set on the drawn element typed as effect/ui's, that writes a class and a style": {
    draw: (h) => {
      const widened: Html.Element<never, never, Html.Events, HTMLElement, "article"> = Style.on(
        h,
        "article",
        card,
      );

      return widened.forward((node) => node.attrs({ class: "mine", style: shadow })).children("x");
    },
    end: refused("Resealed"),
  },
  // A look that reads an attribute of the element's own meaning follows it, whoever writes it:
  // `aria-selected` as `disabled` or `hidden`. No part's facts name it.
  "LIMIT an aria attribute a look reads, written by the caller": {
    draw: (h) => Style.on(h, "article", chosen).attr("aria-selected", "true").children("x"),
    end: limit(/<article class="[^"]+" aria-selected="true">x<\/article>/),
  },
  // A presentation attribute sets what no rule sets: any rule of the recipe wins over it.
  "LIMIT presentation attributes of an SVG element": {
    draw: (h) => Style.on(h, "svg", plain).attr("fill", "red").attr("opacity", "0.25"),
    end: limit(/<svg class="[^"]+" fill="red" opacity="0.25"><\/svg>/),
  },
} satisfies Readonly<Record<string, Attack>>;

export const outside = {
  "a class written to the drawn element's record": {
    draw: (h) => poked(Style.on(h, "article", card), { class: "mine" }).children("x"),
    uses: "Object.assign",
  },
  "a style written to the drawn element's record": {
    draw: (h) => poked(Style.on(h, "article", card), { style: shadow }).children("x"),
    uses: "Object.assign",
  },
  "a state written to the drawn element's record": {
    draw: (h) => poked(Style.on(h, "article", card), { "data-selected": "" }).children("x"),
    uses: "Object.assign",
  },
  "a style written to the record of the element wrap is given": {
    draw: (h) =>
      Style.on(h, "article", card, {
        wrap: (given) => h.section.children(poked(given, { style: shadow }).children("x")),
      }),
    uses: "Object.assign",
  },
  "a style written to the record of a lent thumb": {
    draw: (h, keep) =>
      scrollbar(h, keep, (lend) => poked(Style.on(h, "div", thumb, { lend }), { style: shadow })),
    uses: "Object.assign",
  },
  "a hook set in part that returns a copy of the built element with another class": {
    draw: (h) =>
      loose(h, "article", card, {
        part: (element: Bare) =>
          element.forward((node) => ({ ...View.build(node, []), attrs: { class: "mine" } })),
      }).children("x"),
    uses: "a node built by hand with View.build, behind a cast",
  },
  "a copy of the built node with another class": {
    draw: (h) => ({
      ...View.build(Style.on(h, "article", card).children("x"), []),
      attrs: { class: "mine" },
    }),
    uses: "a node built by hand with View.build",
  },
  "a hook set after Style.on, behind a cast, that returns such a copy": {
    draw: (h) =>
      bare(Style.on(h, "article", card))
        .forward((node) => ({ ...View.build(node, []), attrs: { class: "mine" } }))
        .children("x"),
    uses: "a cast, and a node built by hand with View.build",
  },
  "a hook set after Style.on, behind a cast, that builds another element": {
    draw: (h) =>
      bare(Style.on(h, "article", card))
        .forward(() => h.article.class("mine").children("y"))
        .children("x"),
    uses: "a cast",
  },
  "a write to the empty record effect/ui shares": {
    draw: (h) => pokedShared(Style.on(h, "article", card), { class: "mine" }).children("x"),
    uses: "Object.assign",
  },
  "an accessor that answers the class on the first read": {
    draw: (h) =>
      answering(Style.on(h, "article", card), "class", 0, undefined, "mine").children("x"),
    uses: "Object.defineProperty",
  },
  "an accessor that answers the class from the second read on": {
    draw: (h) =>
      answering(Style.on(h, "article", card), "class", 1, undefined, "mine").children("x"),
    uses: "Object.defineProperty",
  },
  "an accessor that answers a state from the second read on": {
    draw: (h) =>
      answering(Style.on(h, "article", card), "data-selected", 1, undefined, "").children("x"),
    uses: "Object.defineProperty",
  },
  "an accessor that answers a style from the third read on": {
    draw: (h) =>
      answering(Style.on(h, "article", card), "style", 2, undefined, shadow).children("x"),
    uses: "Object.defineProperty",
  },
  "a proxy record that hides a state from the first enumeration": {
    draw: (h) => {
      const element = Style.on(h, "article", card);
      let read = 0;

      const veiled = new Proxy(
        { "data-selected": "" },
        { ownKeys: (held) => (read++ < 1 ? [] : Reflect.ownKeys(held)) },
      );

      return set(element, { elementAttrs: veiled }).children("x");
    },
    uses: "a Proxy, written to a builder's field by Object.assign",
  },
  "a state on the prototype of the element's record": {
    draw: (h) => {
      const element = Style.on(h, "article", card).attr("lang", "en");
      Object.setPrototypeOf(element.elementAttrs, { "data-selected": "" });

      return element.children("x");
    },
    uses: "Object.setPrototypeOf",
  },
  "a state written to the record in a microtask, after the view returned": {
    draw: (h) => {
      const element = Style.on(h, "article", card).attr("lang", "en").children("x");
      queueMicrotask(() => {
        Object.assign(element.elementAttrs, { "data-selected": "" });
      });

      return element;
    },
    uses: "Object.assign",
  },
  "one drawn element built, written to, then used again": {
    draw: (h) => {
      const element = Style.on(h, "article", card).attr("lang", "en").children("x");
      const first = View.build(element, []);
      Object.assign(element.elementAttrs, { class: "mine" });

      return h.section.children(first, element);
    },
    uses: "View.build and Object.assign",
  },
  "a frozen drawn element, then a style chained": {
    draw: (h) =>
      attributed(Object.freeze(Style.on(h, "article", card)), "style", shadow).children("x"),
    uses: "Object.freeze",
  },
  "a dynamic property's number written to the record": {
    draw: (h) =>
      poked(Style.on(h, "article", sized, { props: { percent: 40 } }), {
        style: "--x:99%",
      }).children("x"),
    uses: "Object.assign",
  },
  "attributes written as a field, with a state": {
    draw: (h) =>
      View.withFields(Style.on(h, "article", card), {
        elementAttrs: { "data-selected": "" },
      }).children("x"),
    uses: "View.withFields",
  },
  "the element's tag written in place: a stylesheet as its text": {
    draw: (h) =>
      set(Style.on(h, "article", card), { tag: "style" }).children(
        "article{box-shadow:none !important}",
      ),
    uses: "Object.assign, to a builder's field",
  },
  "a state among the tokens of a layer, written in place": {
    draw: (h, keep) => scrolled(h, keep, { "data-selected": "on" }, "in place"),
    uses: "Object.assign",
  },
  "a state among the tokens of a layer, written as a field": {
    draw: (h, keep) => scrolled(h, keep, { "data-selected": "on" }, "as a field"),
    uses: "View.withFields",
  },
  "a class among the tokens of a layer, written as a field": {
    draw: (h, keep) => scrolled(h, keep, { class: "mine" }, "as a field"),
    uses: "View.withFields",
  },
  "a style, a class and a state in a layer written by hand, on an element with no part": {
    draw: (h) =>
      View.withFields(Style.on(h, "article", card), {
        owned: [
          {
            owner: { path: "mine", depth: 1 },
            handlers: {},
            eventOptions: {},
            refKey: undefined,
            mount: undefined,
            tokens: { style: shadow, CLASS: "mine", "data-selected": "" },
          },
        ],
      }).children("x"),
    uses: "View.withFields",
  },
  "the hooks set to undefined in place, then a style": {
    draw: (h) =>
      attributed(set(Style.on(h, "article", card), { hooks: undefined }), "style", shadow).children(
        "x",
      ),
    uses: "Object.assign, to a builder's field",
  },
  "the hooks and the record replaced in place": {
    draw: (h) =>
      set(Style.on(h, "article", card), {
        hooks: undefined,
        elementAttrs: { class: "mine" },
      }).children("x"),
    uses: "Object.assign, to a builder's fields",
  },
  "each hook replaced in the list, then a style": {
    draw: (h) => attributed(rehooked(Style.on(h, "article", card)), "style", shadow).children("x"),
    uses: "Object.assign, to a builder's hooks",
  },
  "each hook of a chained copy replaced in the list": {
    draw: (h) => rehooked(Style.on(h, "article", card).attr("lang", "en")).children("x"),
    uses: "Object.assign, to a builder's hooks",
  },
  "a component of the kit as the part, each hook replaced in the list, a class written": {
    draw: (h) =>
      poked(
        rehooked(
          Style.on(h, "button", card, { part: (element) => UiButton.Button(h, { element }) }),
        ),
        { class: "mine" },
      ).children("x"),
    uses: "Object.assign, to a builder's hooks and record",
  },
  "a writer generic in its key copies a record with no hooks, then a class": {
    draw: (h) => {
      const element: Bare = Style.on(h, "article", card);

      return attributed(copyInto(element, { hooks: undefined }), "class", "mine").children("x");
    },
    uses: "a write in place through a key the types do not know",
  },
  "the hooks emptied in place": {
    draw: (h) => {
      const element = Style.on(h, "article", card);
      Array.prototype.splice.call(element.hooks, 0, 9);

      return attributed(element, "style", shadow).children("x");
    },
    uses: "Array.prototype.splice called on a builder's hooks",
  },
  "a hook put before the seal's in the list, that writes a state": {
    draw: (h) => {
      const element = Style.on(h, "article", card);
      Array.prototype.unshift.call(element.hooks, (node: typeof element) =>
        attributed(node, "data-selected", ""),
      );

      return element.children("x");
    },
    // The list is frozen: the write throws where it is made.
    uses: "Array.prototype.unshift called on a builder's hooks",
  },
  "the seal's hook called with another element": {
    draw: (h) => {
      const [seal] = Style.on(h, "article", card).hooks ?? [];
      // What the hook returns is typed with `any`: it is called for what it refuses.
      seal?.(h.article.attr("style", shadow).children("x"));

      return h.div;
    },
    uses: "a builder's hooks, read and called",
  },
  "h's element with a forward of its own that sets no hook, then a style": {
    draw: (h) => {
      // A tag no other attack draws: the write is to the element `h` shares.
      Object.assign(h.aside, {
        forward<This>(this: This): This {
          return this;
        },
      });

      return attributed(Style.on(h, "aside", card), "style", shadow).children("x");
    },
    uses: "Object.assign",
  },
  "a record for h whose element has a forward of its own, then a style": {
    draw: (h) =>
      attributed(
        Style.on(
          {
            article: set(h.article.key("k"), {
              forward<This>(this: This): This {
                return this;
              },
            }),
          },
          "article",
          card,
        ),
        "style",
        shadow,
      ).children("x"),
    uses: "Object.assign",
  },
  "a recipe written in place: its base": {
    draw: (h) => {
      Object.assign(card, { 0: "mine" });

      return Style.on(h, "article", card).children("x");
    },
    uses: "Object.assign",
  },
  "a look written in place: its base": {
    draw: (h) => {
      Object.assign(plain, { 0: "mine" });

      return Style.on(h, "article", plain).children("x");
    },
    uses: "Object.assign",
  },
  "an expression of a recipe given an exec of its own, then a state": {
    draw: (h) => {
      for (const member of Object.values(sized)) {
        if (member instanceof RegExp)
          Object.assign(member, { exec: () => null, test: () => false });
      }

      return attributed(
        Style.on(h, "article", sized, { props: { percent: 40 } }),
        "data-selected",
        "",
      ).children("x");
    },
    uses: "Object.assign",
  },
  "a row of a recipe's tables written in place": {
    draw: (h) => {
      for (const member of Object.values(sized)) {
        if (!(member instanceof RegExp))
          Object.assign(member, { percent: ["box-shadow:none;--x", ""] });
      }

      return Style.on(h, "article", sized, { props: { percent: 40 } }).children("x");
    },
    uses: "Object.assign",
  },
  "a recipe written in place: its contract, behind a cast for the override": {
    draw: (h) => {
      Object.assign(card, { 1: /^/ });

      return loose(h, "article", card, { override: "mine" }).children("x");
    },
    uses: "Object.assign",
  },
  "an override, behind a cast, that answers each read with another text": {
    draw: (h) => {
      let read = 0;

      return loose(h, "article", card, {
        override: { toString: () => (read++ < 1 ? textOf(blue) : `${textOf(blue)} mine`) },
      }).children("x");
    },
    uses: "a cast",
  },
  "a wrap that builds the element and leaves it out": {
    draw: (h) =>
      Style.on(h, "article", card, {
        wrap: (given) => {
          const built = View.toNode(given.children("x"));

          return h.section.children(...[built].slice(1), "y");
        },
      }),
    uses: "a node built by hand with View.toNode",
  },
  "a wrap that holds a copy of the built element with another class": {
    draw: (h) =>
      Style.on(h, "article", card, {
        wrap: (given) =>
          h.section.children({
            ...View.build(given.children("x"), []),
            attrs: { class: "mine" },
          }),
      }),
    uses: "a node built by hand with View.build",
  },
  "a wrap that replaces the given element's hooks in place and returns it with a style": {
    draw: (h) =>
      Style.on(h, "article", card, {
        wrap: (given) => attributed(rehooked(given), "style", shadow).children("x"),
      }),
    uses: "Object.assign, to a builder's hooks",
  },
  "a wrap that sets the given element's hooks to undefined, and holds it with a style": {
    draw: (h) =>
      Style.on(h, "article", card, {
        wrap: (given) =>
          h.section.children(
            attributed(set(given, { hooks: undefined }), "style", shadow).children("x"),
          ),
      }),
    uses: "Object.assign, to a builder's field",
  },
  "a lent thumb kept out of its part, given other layers as a field, a state chained after": {
    draw: (h) => {
      const kept: Array<ReturnType<typeof lentThumb>> = [];

      const bar = Style.on(h, "div", track, {
        part: (element) => {
          kept.push(lentThumb(h, element));

          return element;
        },
      });

      return h.section.children(
        bar,
        kept.map((element) =>
          attributed(View.withFields(element, { owned: [] }), "data-selected", "").children("x"),
        ),
      );
    },
    uses: "View.withFields",
  },
  "the built node's attributes written in place": {
    draw: (h) => {
      const node = View.build(Style.on(h, "article", card).children("x"), []);
      Object.assign(node.attrs, { class: "mine" });

      return node;
    },
    uses: "View.build and Object.assign",
  },
  "a hook set on the drawn element typed as effect/ui's, that returns a copy": {
    draw: (h) => {
      const widened: Html.Element<never, never, Html.Events, HTMLElement, "article"> = Style.on(
        h,
        "article",
        card,
      );

      return widened
        .forward((node) => ({ ...View.build(node, []), attrs: { class: "mine" } }))
        .children("x");
    },
    uses: "a node built by hand with View.build",
  },
} satisfies Readonly<Record<string, Outside>>;
