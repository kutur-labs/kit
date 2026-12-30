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
// `outside` was deleted; keep only `attacks` which test/built/seal.test.ts draws.
import type { Html } from "effect/ui/html";
import type * as View from "effect/ui/View";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import * as Override from "@kutur-kit/strict-css/Override";
import * as UiButton from "effect/ui/kit/Button";
import * as UiScrollArea from "effect/ui/kit/ScrollArea";
import * as UiToggle from "effect/ui/kit/Toggle";

import { blue, card, chosen, ink, plain, press, sized, thumb, track } from "./s.css.ts";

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
