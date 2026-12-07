// Every way found to put a class, a style or a state on a drawn element that is not its
// recipe's, each with how it ends: the reason its view fails with, or what the page holds where
// it is drawn. test/built/seal.test.ts builds this app minified, draws it in a browser and
// renders it on a server, and holds both to the same end.
//
// An attack the types refuse is written through `loose` or `bare`: test/messages/errs.ts and
// test/types hold the refusals. The rest type-check as they are: a function generic in its
// builder takes a sealed element as the builder it extends.
//
// An end named LIMIT is drawn: the seal does not reach it, and the README says why.
import type { Html } from "effect/ui/html";

import * as Style from "@kutur-kit/strict-css/Style";
import * as UiButton from "effect/ui/kit/Button";
import * as UiScrollArea from "effect/ui/kit/ScrollArea";
import * as View from "effect/ui/View";

import { card, plain, sized, thumb, track } from "./s.css.ts";

type H = Html.H<never>;

// The builder a chain of `h.article` returns.
type Bare = ReturnType<H["article"]["attr"]>;

/** How an attack ends: refused with a reason, or drawn with what the page then holds. */
export type End =
  | { readonly refused: Style.Reason["_tag"] }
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

// A write to the record the element holds, with no method of the builder.
const poked = <B extends { readonly elementAttrs: Readonly<Record<string, string>> }>(
  element: B,
  fields: Readonly<Record<string, string>>,
): B => {
  Object.assign(element.elementAttrs, fields);

  return element;
};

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

const refused = (reason: Style.Reason["_tag"]): End => ({ refused: reason });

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

  // --- Route 1: a write to the record the element holds ----------------------------------------
  "a class written to the drawn element's record": {
    draw: (h) => poked(Style.on(h, "article", card), { class: "mine" }).children("x"),
    end: refused("Resealed"),
  },
  "a style written to the drawn element's record": {
    draw: (h) => poked(Style.on(h, "article", card), { style: shadow }).children("x"),
    end: refused("Resealed"),
  },
  "a state written to the drawn element's record": {
    draw: (h) => poked(Style.on(h, "article", card), { "data-selected": "" }).children("x"),
    end: refused("Resealed"),
  },
  "a style written to the record of the element wrap is given": {
    draw: (h) =>
      Style.on(h, "article", card, {
        wrap: (given) => h.section.children(poked(given, { style: shadow }).children("x")),
      }),
    end: refused("Resealed"),
  },
  "a style written to the record of a lent thumb": {
    draw: (h, keep) =>
      scrollbar(h, keep, (lend) => poked(Style.on(h, "div", thumb, { lend }), { style: shadow })),
    end: refused("Resealed"),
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
    end: limit(/<article data-selected(="")? class="[^"]+">x<\/article>/),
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
  "a hook set in part that returns a copy of the built element with another class": {
    draw: (h) =>
      loose(h, "article", card, {
        part: (element: Bare) =>
          element.forward((node) => ({ ...View.build(node, []), attrs: { class: "mine" } })),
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
  // A built node is plain data of effect/ui's: a copy with other attributes is another element.
  "LIMIT a copy of the built node with another class": {
    draw: (h) => ({
      ...View.build(Style.on(h, "article", card).children("x"), []),
      attrs: { class: "mine" },
    }),
    end: limit(/<article class="mine">x<\/article>/),
  },
  // The types refuse a hook on a sealed element. Behind a cast, a hook set after the seal's
  // runs before it and has the last word on what effect/ui draws.
  "LIMIT a hook set after Style.on, behind a cast, that returns such a copy": {
    draw: (h) =>
      bare(Style.on(h, "article", card))
        .forward((node) => ({ ...View.build(node, []), attrs: { class: "mine" } }))
        .children("x"),
    end: limit(/<article class="mine">x<\/article>/),
  },
  "LIMIT a hook set after Style.on, behind a cast, that builds another element": {
    draw: (h) =>
      bare(Style.on(h, "article", card))
        .forward(() => h.article.class("mine").children("y"))
        .children("x"),
    end: limit(/<article class="mine">y<\/article>/),
  },
  // What an element holds is its caller's: a stylesheet among it reaches every element.
  "LIMIT a stylesheet written as the element's innerHTML": {
    draw: (h) =>
      Style.on(h, "article", card).prop("innerHTML", "<style>article{box-shadow:none}</style>"),
    end: limit(/<article class="[^"]+">(<style>article\{box-shadow:none\}<\/style>)?<\/article>/),
  },

  // --- A contract a cast forged ----------------------------------------------------------------
  "an override over a contract a cast made a function that takes everything": {
    draw: (h) => loose(h, "article", ["a0", { test: () => true }], { override: "Oc9" }),
    end: refused("Denied"),
  },
} satisfies Readonly<Record<string, Attack>>;
