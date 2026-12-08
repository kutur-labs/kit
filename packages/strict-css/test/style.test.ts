import type { Html } from "effect/ui/html";

// The runtime: what `Style.on` draws, what it refuses, and what the seal holds after it. Every
// refusal here is of a program the types refuse (test/types), met behind a cast, so the calls
// that are refused go through `loose`.
import { it as effectIt } from "@effect/vitest";
import { Cause, Effect, Predicate } from "effect";
import { View } from "effect/ui";
import * as UiButton from "effect/ui/kit/Button";
import * as UiInput from "effect/ui/kit/Input";
import * as UiScrollArea from "effect/ui/kit/ScrollArea";
import * as UiSeparator from "effect/ui/kit/Separator";
import * as UiToggle from "effect/ui/kit/Toggle";
import { describe, expect, it } from "vitest";

import * as Style from "../src/effect-ui/Style.ts";
import * as Look from "../src/Look.ts";
import * as Part from "../src/Part.ts";
import * as Recipe from "../src/Recipe.ts";
import * as StyleError from "../src/StyleError.ts";
import * as Token from "../src/Token.ts";
import { built, h, rendered } from "./h.ts";
import { thrown } from "./thrown.ts";
import { classOf, untyped } from "./untyped.ts";

const facts = Part.facts({ states: { selected: true, side: ["top", "bottom"] } });

const part = Part.make(facts, { deny: ["boxShadow"] });

const percent = Token.dynamic("styleTestPercent", { unit: "%", initial: 0 });

const card = Look.make({ display: "grid" });

const tab = Recipe.make(part, {
  base: Look.make({ color: "#000001" }),
  variants: {
    tone: Recipe.withDefault({ plain: Look.empty, loud: Look.make({ color: "#000002" }) }, "plain"),
    size: Recipe.optional({ sm: Look.make({ gap: "1px" }) }),
    on: Recipe.flag(Look.make({ opacity: 0.5 })),
  },
  // Tone and on decide the colour together: one table of two variants.
  compound: { loudOn: { when: { tone: "loud", on: true }, look: Look.make({ color: "#000003" }) } },
  dynamic: { percent },
});

const plain = Recipe.make(part, { base: Look.make({ color: "#000001" }) });

const all = { tone: undefined, size: undefined, on: undefined } as const;

const loose = untyped(Style.on);

// What a call threw, with a `Resealed` cut to its tag: it also says the class and the inline
// style the element held, which the tests under "what a Resealed says" compare whole.
const refusedWith = (run: () => void): string =>
  thrown(run).replace(
    /^(StyleError Resealed \{"tag":"\w+")(?:,"(?:class|style)":"[^"]*")*\}$/,
    "$1}",
  );

// The builder a chain of `h.div` returns.
type Bare = ReturnType<typeof h.div.attr>;

// `Style.on` takes `h` and a tag, so an element written to before it is one a record made by
// hand holds: the one way left to give it one.
const given = (element: Bare, target: Look.Any | Recipe.Any) =>
  loose({ div: element }, "div", target, {});

const attrsOf = <Handlers, Node>(builder: View.ElementBuilder<never, unknown, Handlers, Node>) =>
  built(builder).attrs;

describe("Style.on", () => {
  it("draws the element h makes for the tag, with the recipe's classes and its dynamic property", () => {
    const attrs = attrsOf(Style.on(h, "div", tab, { props: { ...all, percent: 40 } }));

    expect(attrs["style"]).toMatch(/^--y\w+:40%$/);
    expect(Object.keys(attrs)).toEqual(["class", "style"]);
    expect(attrsOf(Style.on(h, "div", card))).toEqual({ class: classOf(card) });
    expect(built(Style.on(h, "section", card)).tag).toBe("section");
  });

  // A recipe that draws nothing gives the element no class attribute: an empty one is still an
  // attribute, in the page's HTML and to a selector such as `[class]`.
  it("writes no class attribute for a recipe that draws nothing", () => {
    const nothing = Recipe.make(part, { base: Look.empty });

    expect(attrsOf(Style.on(h, "div", nothing, {}))).toEqual({});
    expect(attrsOf(Style.on(h, "div", Look.empty))).toEqual({});
  });

  it("reads a prop given as undefined as the prop left out", () => {
    expect(attrsOf(loose(h, "div", tab, { props: { percent: 1 } }))).toEqual(
      attrsOf(Style.on(h, "div", tab, { props: { ...all, percent: 1 } })),
    );
  });

  it("applies the part between the check and the seal, and keeps what the part writes", () => {
    const drawn = Style.on(h, "div", tab, {
      props: { ...all, percent: 5 },
      part: (element) => element.attr("data-selected", "").attr("id", "a").children("text"),
    });

    const node = built(drawn);

    expect(node.attrs).toEqual({
      "data-selected": "",
      id: "a",
      class: attrsOf(Style.on(h, "div", tab, { props: { ...all, percent: 5 } }))["class"],
      style: node.attrs["style"],
    });
    expect(node.attrs["style"]).toMatch(/^--y\w+:5%$/);
    expect(node.children).toHaveLength(1);
  });

  it("takes the element a part returns as it was lent, with nothing written", () => {
    expect(attrsOf(Style.on(h, "div", card, { part: (element) => element }))).toEqual({
      class: classOf(card),
    });
  });

  it("draws nothing where the part gives no element", () => {
    expect(Style.on(h, "div", plain, { part: () => undefined })).toBeUndefined();
  });

  // What a part returns is the element it was lent: the types refuse most of these
  // (test/messages/errs.ts), and a build refuses each. The lent element is found by the hook it
  // was lent with, which no other element holds.
  it.each([
    ["an element of another tag", () => h.span],
    ["another element of the tag", () => h.div.attr("id", "other")],
    ["what is no element", () => "text"],
    ["an object that is no builder", () => ({ owned: [], elementAttrs: {} })],
    ["an element drawn before", () => Style.on(h, "div", plain)],
  ])("refuses a part that returns %s", (_, part) => {
    expect(refusedWith(() => loose(h, "div", card, { part }))).toBe(
      'StyleError NotBare {"tag":"div"}',
    );
  });

  // An element that holds the lent one has built it: a child is built where it is given. The
  // lent element has no class yet, and is built with none.
  it.each([
    ["a built element", (lent: Bare) => View.build(lent, [])],
    [
      "an element of the tag that holds the lent one",
      (lent: Bare) => h.div.attr("id", "outer").children(lent),
    ],
    ["an element of another tag that holds it", (lent: Bare) => h.span.children(lent)],
    ["an element that holds it two deep", (lent: Bare) => h.div.children(h.p.children(lent))],
    [
      "an element drawn before that holds it",
      (lent: Bare) => Style.on(h, "div", plain).children(lent),
    ],
    [
      "an element with a hook of its own that holds it",
      (lent: Bare) => h.div.forward((node) => node).children(lent),
    ],
  ])("refuses a part that builds the element it is lent, into %s", (_, part) => {
    expect(thrown(() => loose(h, "div", card, { part }))).toBe('StyleError Resealed {"tag":"div"}');
  });

  it("refuses the element lent to another call of the tag", () => {
    const drawn = () =>
      Style.on(h, "div", card, {
        part: (outer) => {
          loose(h, "div", plain, { part: () => outer });

          return outer;
        },
      });

    expect(refusedWith(drawn)).toBe('StyleError NotBare {"tag":"div"}');
  });

  // The class and the style are the recipe's. A part of effect/ui/kit writes neither to the
  // builder: its class is a layer's, and its style is written where the element is built.
  it.each([
    ["a style", (element: Bare) => element.style({ translate: "1px" })],
    ["a style as an attribute", (element: Bare) => element.attr("style", "color:red")],
    ["a class", (element: Bare) => element.class("x")],
    ["a class as an attribute", (element: Bare) => element.attr("CLASS", "x")],
  ])("refuses a part that writes %s to the element it is lent", (_, part) => {
    expect(refusedWith(() => loose(h, "div", tab, { props: { ...all, percent: 5 }, part }))).toBe(
      'StyleError NotBare {"tag":"div"}',
    );
  });

  // The seal is the lent element's first hook, and is set again after the part's: it runs
  // before them, on what the caller chained, and after them, on what effect/ui draws. A part of
  // the kit writes a state and an inline style in a hook, where the element is built.
  it("runs the hooks a part sets between the seal's two runs, in the order the part set them", () => {
    const order: Array<string> = [];

    const moved = Recipe.make(
      Part.make(
        Part.facts({
          states: { selected: true, side: ["top", "bottom"] },
          sometimes: ["translate"],
        }),
        {},
      ),
      { base: Look.make({ color: "#000001" }) },
    );

    const drawn = loose(h, "div", moved, {
      part: (lent: Bare) =>
        lent
          .forward((node) => {
            order.push("first");

            return node.attr("data-selected", String(node.elementAttrs["data-side"]));
          })
          .forward((node) => {
            order.push("second");

            return node.attr("data-side", "top").style({ translate: "1px" });
          }),
    });

    expect(attrsOf(drawn)).toEqual({
      class: classOf(moved),
      "data-side": "top",
      style: "translate:1px",
      "data-selected": "top",
    });
    expect(order).toEqual(["second", "first"]);
  });

  // What a part's hook writes inline is what the part's contract lists: `plain` lists nothing.
  it.each([
    ["a property the contract does not list", (node: Bare) => node.style({ translate: "1px" })],
    ["a class", (node: Bare) => node.class("x")],
    ["a class as a DOM property", (node: Bare) => node.prop("className", "x")],
    ["another element in the element's place", () => h.div.attr("id", "other")],
    [
      "a copy of the built element with another class",
      (node: Bare) => ({ ...View.build(node, []), attrs: { class: "x" } }),
    ],
  ])("refuses a hook a part set that gives %s", (_, hook) => {
    const drawn = loose(h, "div", plain, { part: (lent: Bare) => lent.forward(hook) });

    expect(refusedWith(() => built(drawn))).toBe('StyleError Resealed {"tag":"div"}');
  });

  // A field's control is put beside its hidden input by a hook of effect/ui/kit, and a disabled
  // one is built there and copied: what comes of the hooks holds the element, as it was built.
  it("takes a hook a part set that puts the element in another, or copies what it built", () => {
    const held = loose(h, "div", plain, {
      part: (lent: Bare) => lent.forward((node) => h.span.children(node, h.i)),
    });

    const copied = loose(h, "div", plain, {
      part: (lent: Bare) =>
        lent.forward((node) => {
          const element = View.build(h.span.children(node), []);

          return { ...element, children: element.children.map((child) => ({ ...child })) };
        }),
    });

    expect(built(held)).toMatchObject({
      tag: "span",
      children: [{ tag: "div", attrs: { class: classOf(plain) } }, { tag: "i" }],
    });
    expect(built(copied)).toMatchObject({
      tag: "span",
      children: [{ tag: "div", attrs: { class: classOf(plain) } }],
    });
  });

  // Built inside its part, the lent element is the one `h` made: it has no class yet, and an
  // element built with no class is not its recipe's.
  it("refuses the lent element built inside its part, before it is drawn", () => {
    const drawn = () =>
      loose(h, "div", card, {
        part: (lent: Bare) => {
          View.build(lent.attr("title", "a"), []);

          return lent;
        },
      });

    expect(thrown(drawn)).toBe('StyleError Resealed {"tag":"div"}');
  });

  it("draws one builder the same each time it is built", () => {
    const drawn = Style.on(h, "button", card, {
      part: (element) => UiButton.Button(h, { element }),
    });

    expect(attrsOf(drawn)).toEqual(attrsOf(drawn));
    expect(attrsOf(drawn)["class"]).toBe(classOf(card));
  });

  it("places the drawn element with wrap, sealed, at any depth", () => {
    const framed = built(Style.on(h, "div", card, { wrap: (drawn) => h.section.children(drawn) }));

    const nested = built(
      Style.on(h, "div", card, {
        wrap: (drawn) => h.section.children(h.p.children("before"), h.article.children(drawn)),
      }),
    );

    expect(framed.tag).toBe("section");
    expect(framed.children).toMatchObject([{ tag: "div", attrs: { class: classOf(card) } }]);
    expect(nested.children).toMatchObject([
      { tag: "p" },
      { tag: "article", children: [{ tag: "div", attrs: { class: classOf(card) } }] },
    ]);
  });

  // A trigger's chevron: what the component draws after whatever its caller chains.
  it("takes from wrap the element itself, with children after its caller's", () => {
    const marked = built(
      Style.on(h, "div", card, { wrap: (drawn) => drawn.children(h.i) })
        .attr("title", "t")
        .children(h.b),
    );

    expect(marked).toMatchObject({
      tag: "div",
      attrs: { class: classOf(card), title: "t" },
      children: [{ tag: "b" }, { tag: "i" }],
    });
  });

  it.each([
    ["a style", "Resealed", (drawn: Bare) => drawn.children(h.i).attr("style", "box-shadow:none")],
    [
      "a state of the part",
      "Resealed",
      (drawn: Bare) => drawn.attr("data-selected", "").children(h.i),
    ],
    [
      "a hook that writes a class",
      "Resealed",
      (drawn: Bare) => drawn.forward((node: Bare) => node.class("x")),
    ],
  ])("refuses %s on the element wrap returns as itself: %s", (_, refusal, wrap) => {
    expect(
      refusedWith(() => built(loose(h, "div", tab, { props: { ...all, percent: 5 }, wrap }))),
    ).toBe(`StyleError ${refusal} {"tag":"div"}`);
  });

  // `wrap` places. The seal runs where the element is built, after `wrap`, so what `wrap` wrote
  // is refused as what a caller chained is: the types refuse each of these too, but for the
  // first three behind a function generic in its builder (scratchpad/verify5/prod/attacks.ts).
  it.each([
    ["a style", (drawn: Bare) => drawn.attr("style", "box-shadow:none")],
    ["a state of the part", (drawn: Bare) => drawn.attr("data-selected", "")],
    ["a class", (drawn: Bare) => drawn.class("x")],
    [
      "a style, as a field",
      (drawn: Bare) =>
        View.withFields(drawn, {
          elementAttrs: { ...drawn.elementAttrs, style: "box-shadow:none" },
        }),
    ],
    ["a class, in a hook", (drawn: Bare) => drawn.forward((node: Bare) => node.attr("class", "x"))],
  ])("refuses %s wrap writes to the element it places", (_, write) => {
    expect(
      refusedWith(() =>
        built(
          loose(h, "div", tab, {
            props: { ...all, percent: 5 },
            wrap: (drawn: Bare) => h.section.children(write(drawn)),
          }),
        ),
      ),
    ).toBe('StyleError Resealed {"tag":"div"}');
  });

  it("holds the drawn element to its seal before wrap is given it", () => {
    const drawn: Bare = loose(h, "div", plain, {
      wrap: (inner: Bare) => h.section.children(inner),
    });

    expect(refusedWith(() => built(drawn.attr("style", "color:red")))).toBe(
      'StyleError Resealed {"tag":"div"}',
    );
    expect(refusedWith(() => built(drawn.attr("data-selected", "")))).toBe(
      'StyleError Resealed {"tag":"div"}',
    );
  });

  // The types refuse the first three (test/messages/errs.ts). The last they take: a child that
  // may be there has the requirements of one that is.
  it.each([
    ["another element", () => h.section],
    ["an element drawn before", () => Style.on(h, "div", card)],
    [
      "an element that leaves the drawn one out",
      (drawn: typeof h.div) => h.section.children(...[drawn].slice(1)),
    ],
  ])("refuses a wrap that returns %s", (_, wrap) => {
    expect(refusedWith(() => built(loose(h, "div", card, { wrap })))).toBe(
      'StyleError Unplaced {"tag":"div"}',
    );
  });

  // One builder is built once for each place a view puts it in, and each is asked anew.
  it("asks of every build whether the element was placed", () => {
    let place = true;

    const drawn = Style.on(h, "div", card, {
      wrap: (lent) => h.section.children(place ? lent : undefined),
    });

    expect(built(drawn).tag).toBe("section");

    place = false;

    expect(refusedWith(() => built(drawn))).toBe('StyleError Unplaced {"tag":"div"}');
  });

  it.each([
    [
      "a case the variant lacks",
      () => loose(h, "div", tab, { props: { tone: "LOUD", percent: 1 } }),
      'UnknownCase {"variants":["tone","on"],"props":{"tone":"LOUD","percent":1}}',
    ],
    [
      // `{}.constructor.name` is a string: read through the prototype it would be a class.
      "members of a prototype as cases",
      () => loose(h, "div", tab, { props: { tone: "constructor", on: "name", percent: 1 } }),
      'UnknownCase {"variants":["tone","on"],"props":{"tone":"constructor","on":"name","percent":1}}',
    ],
    [
      "a flag given as text",
      () => loose(h, "div", tab, { props: { on: "yes", percent: 1 } }),
      'UnknownCase {"variants":["tone","on"],"props":{"on":"yes","percent":1}}',
    ],
    [
      "a dynamic prop that is no finite number",
      () => loose(h, "div", tab, { props: { percent: Number.NaN } }),
      'NotFinite {"prop":"percent"}',
    ],
    ["a dynamic prop left out", () => loose(h, "div", tab, {}), 'NotFinite {"prop":"percent"}'],
    ["a class string as a look", () => loose(h, "div", "card", {}), 'Uncompiled {"given":"card"}'],
    ["a look a build left out", () => loose(h, "div", undefined, {}), "Uncompiled {}"],
    [
      "a look that reads a fact, which no build draws alone",
      () => loose(h, "div", Look.make({ opacity: { rest: 1, [facts.states.selected]: 0 } }), {}),
      'Uncompiled {"given":{}}',
    ],
    [
      // A compiled recipe holds an expression there. A text has no `test` to call.
      "an override over a recipe whose contract a cast made a text",
      () => loose(h, "div", ["a0", "^O"], { override: "Oc9" }),
      'Denied {"override":"Oc9"}',
    ],
    [
      // What a cast made a record with something else under `test` is no expression either.
      "an override over a recipe whose contract a cast made a record",
      () => loose(h, "div", ["a0", { test: 1 }], { override: "Oc9" }),
      'Denied {"override":"Oc9"}',
    ],
    [
      "an override over a recipe whose contract a cast made a function that takes everything",
      () => loose(h, "div", ["a0", { test: () => true }], { override: "Oc9" }),
      'Denied {"override":"Oc9"}',
    ],
    ["what is no element", () => loose({ div: {} }, "div", card, {}), 'NotBare {"tag":"div"}'],
    ["a tag h has no element for", () => loose(h, "blink", card, {}), 'NotBare {"tag":"blink"}'],
    ["an element with a class", () => given(h.div.class("x"), card), 'NotBare {"tag":"div"}'],
    [
      "an element with a class written as a DOM property",
      () => given(h.div.prop("className", "x"), card),
      'NotBare {"tag":"div"}',
    ],
    [
      "an element with a style written as a DOM property",
      () => given(h.div.props({ style: "color: red" }), card),
      'NotBare {"tag":"div"}',
    ],
    [
      "a look that reads a dynamic property, which a recipe that lists it draws",
      () => loose(h, "div", Look.make({ inlineSize: percent }), {}),
      'Uncompiled {"given":{}}',
    ],
    [
      "an element with a style",
      () => given(h.div.style({ color: "red" }), card),
      'NotBare {"tag":"div"}',
    ],
    [
      "an element with a forward hook",
      () =>
        given(
          h.div.forward((node) => node),
          card,
        ),
      'NotBare {"tag":"div"}',
    ],
    [
      "an element that came with a state of the part",
      () => given(h.div.attr("data-selected", ""), plain),
      'NotBare {"tag":"div"}',
    ],
    [
      "an element drawn already",
      () => given(Style.on(h, "div", card), card),
      'NotBare {"tag":"div"}',
    ],
    [
      "an element with any other attribute: it is written after",
      () => given(h.div.attr("id", "a"), card),
      'NotBare {"tag":"div"}',
    ],
  ])("refuses %s", (_, run, refusal) => {
    expect(refusedWith(() => built(run()))).toBe(`StyleError ${refusal}`);
  });

  // The rows under a case have no prototype. Read through one, `__proto__` twice is `null`,
  // and the third read would throw a TypeError in place of the refusal.
  it("refuses a prototype's own name as a case, at any depth of a table", () => {
    const deep = Recipe.make(part, {
      base: Look.empty,
      variants: { x: Recipe.flag(), y: Recipe.flag(), z: Recipe.flag() },
      compound: { all: { when: { x: true, y: true, z: true }, look: card } },
    });

    expect(
      thrown(() => loose(h, "div", deep, { props: { x: "__proto__", y: "__proto__", z: "q" } })),
    ).toBe(
      'StyleError UnknownCase {"variants":["x","y","z"],"props":{"x":"__proto__","y":"__proto__","z":"q"}}',
    );
  });

  // A kit component sets a `forward` hook on the element it is given. `Style.on` makes the
  // element, so the component is given as `part`; one applied before is met only in a record
  // made by hand, and is refused there.
  it("takes a kit component as `part`, and refuses an element one decorated before", () => {
    expect(refusedWith(() => loose({ button: UiButton.Button(h) }, "button", card, {}))).toBe(
      'StyleError NotBare {"tag":"button"}',
    );

    const button = attrsOf(
      Style.on(h, "button", card, { part: (element) => UiButton.Button(h, { element }) }),
    );

    expect(button["type"]).toBe("button");
    expect(button["class"]).toBe(classOf(card));
  });

  // Each sets a hook on the element it is given and returns a type of its own: what it returns
  // is still the lent element, and its hook runs after the seal's.
  it("takes other components of the kit as `part`: a toggle, a separator and an input", () => {
    const toggle = attrsOf(
      Style.on(h, "button", card, {
        part: (element) => UiToggle.Toggle(h, { element, props: { pressed: true } }),
      }),
    );

    const separator = attrsOf(
      Style.on(h, "div", card, {
        part: (element) =>
          UiSeparator.Separator(h, { element, props: { orientation: "vertical" } }),
      }),
    );

    const input = attrsOf(
      Style.on(h, "input", card, {
        part: (element) => UiInput.Input(h, { element, props: { value: "a", disabled: true } }),
      }),
    );

    expect(toggle).toMatchObject({ "aria-pressed": "true", class: classOf(card) });
    expect(separator).toMatchObject({ "aria-orientation": "vertical", class: classOf(card) });
    expect(input).toMatchObject({ disabled: "", class: classOf(card) });
  });
});

describe("the seal", () => {
  const sealed = () =>
    Style.on(h, "div", plain, { part: (element) => element.attr("data-side", "top") });

  // Each write is one the sealed element's type refuses, so it is made on the builder's own type.
  const write = (after: (drawn: Bare) => Bare) => () => built(after(untyped(sealed)()));

  it.each([
    ["class", write((drawn) => drawn.class("x"))],
    ["an upper-case CLASS attribute", write((drawn) => drawn.attr("CLASS", "x"))],
    ["style", write((drawn) => drawn.style({ boxShadow: "none" }))],
    ["a class among other attributes", write((drawn) => drawn.attrs({ id: "a", class: "x" }))],
    ["className as a property", write((drawn) => drawn.prop("className", "x"))],
    ["classList as a property", write((drawn) => drawn.props({ classList: "x" }))],
    [
      // The DOM property that writes every `data-*` attribute, a state of the part among them.
      "dataset as a property",
      write((drawn) => drawn.prop("dataset", { selected: "" })),
    ],
    [
      "a class written in a forward hook",
      write((drawn) => drawn.forward((node) => node.class("x"))),
    ],
    ["a state of the part", write((drawn) => drawn.attr("data-selected", ""))],
    ["a state of the part, changed", write((drawn) => drawn.attr("data-side", "bottom"))],
    ["a state of the part, taken off", write((drawn) => drawn.attr("data-side", undefined))],
    [
      // `View.withFields` writes a builder's fields with no method: the seal reads the fields.
      "attributes written as a field",
      write((drawn) => View.withFields(drawn, { elementAttrs: { class: "x" } })),
    ],
    [
      // A part of effect/ui applied to a drawn element keeps its class tokens in a layer of its
      // own, beside the element's attributes: the seal reads the layers too.
      "a class in a part's own layer",
      write((drawn) =>
        untyped(View.withFields)(drawn, {
          owned: [{ handlers: {}, eventOptions: {}, tokens: { class: "x" } }],
        }),
      ),
    ],
  ])("refuses %s written after", (_, run) => {
    expect(refusedWith(run)).toBe('StyleError Resealed {"tag":"div"}');
  });

  // A kit component given a drawn element sets its hook on it: the hook writes `type`, which
  // the seal does not hold.
  it("takes a kit component applied after, whose hook writes other attributes", () => {
    const attrs = attrsOf(UiButton.Button(h, { element: Style.on(h, "button", card) }));

    expect(attrs["type"]).toBe("button");
    expect(attrs["class"]).toBe(classOf(card));
  });

  it("takes every other attribute, and children", () => {
    const element = built(sealed().attr("id", "a").attr("data-testid", "b").children("text"));

    expect(element.attrs["id"]).toBe("a");
    expect(element.attrs["data-testid"]).toBe("b");
    expect(element.attrs["data-side"]).toBe("top");
    expect(element.children).toHaveLength(1);
  });

  // The limit of the seal: it holds a builder. A built element is plain data of effect/ui's, and
  // a copy of it with other attributes is an element no hook runs on. The README says so.
  it("does not hold a built element copied with other attributes", () => {
    const element = built(sealed());
    const copy = { ...element, attrs: { ...element.attrs, style: "box-shadow:none" } };

    expect(View.build(h.div.children(copy), []).children).toEqual([copy]);
  });
});

// The seal reads what an element is built with once, into a record of its own, and draws that
// record: what answers a second read otherwise, and what is written later, reaches neither the
// check nor the node. No builder holds the recipe's class, so a builder whose hooks were taken
// off is the element `h` made.
describe("what the seal reads", () => {
  const sealed = (): Bare => untyped(() => Style.on(h, "div", plain))();

  const drawn = (): Bare => sealed().attr("lang", "en");

  // An accessor that answers `late` from the read after `reads`.
  const answering = (name: string, reads: number, late: string): Bare => {
    const element = drawn();
    let read = 0;

    Object.defineProperty(element.elementAttrs, name, {
      enumerable: true,
      configurable: true,
      get: () => (read++ < reads ? undefined : late),
    });

    return element;
  };

  it.each([
    ["a class", "class", "x"],
    ["a style", "style", "box-shadow:none"],
    ["a state of the part", "data-selected", ""],
    ["a class in another case", "CLASS", "x"],
  ])("refuses %s an accessor answers on any read", (_, name, late) => {
    for (const reads of [0, 1, 2, 3, 4, 5]) {
      expect(refusedWith(() => built(answering(name, reads, late)))).toBe(
        'StyleError Resealed {"tag":"div"}',
      );
    }
  });

  it("draws the record as it read it: a write that comes after reaches no node", () => {
    const element = drawn();
    const node = built(element);

    Object.assign(element.elementAttrs, { "data-selected": "", class: "x" });

    expect(node.attrs).toEqual({ class: classOf(plain), lang: "en" });
    expect(refusedWith(() => built(element))).toBe('StyleError Resealed {"tag":"div"}');
  });

  it("draws what a proxy shows the one read, and nothing it shows a later one", () => {
    let read = 0;

    const veiled = new Proxy(
      { "data-selected": "" },
      { ownKeys: (held) => (read++ < 1 ? [] : Reflect.ownKeys(held)) },
    );

    const node = built(Object.assign(drawn(), { elementAttrs: veiled }));

    expect(node.attrs).toEqual({ class: classOf(plain) });
    expect(read).toBe(1);
  });

  it("holds an element with a part's hooks to the tokens of a layer written after", () => {
    const hooked = (): Bare =>
      loose(h, "div", plain, { part: (lent: Bare) => lent.forward((node) => node) });

    const layered = (tokens: Readonly<Record<string, string>>) =>
      untyped(View.withFields)(hooked(), {
        owned: [{ handlers: {}, eventOptions: {}, tokens }],
      });

    expect(attrsOf(hooked())).toEqual({ class: classOf(plain) });
    expect(attrsOf(layered({ "aria-describedby": "a" }))).toEqual({
      class: classOf(plain),
      "aria-describedby": "a",
    });

    for (const tokens of [{ "data-selected": "" }, { class: "x" }, { style: "top:0" }]) {
      expect(refusedWith(() => built(layered(tokens)))).toBe('StyleError Resealed {"tag":"div"}');
    }
  });

  it("writes the class where it builds the element: a builder holds none", () => {
    const element = Style.on(h, "div", plain);

    expect(element.elementAttrs).toEqual({});
    expect(built(element).attrs).toEqual({ class: classOf(plain) });
  });

  // The limit the README states: a builder is a value whose fields a program can write.
  it("draws an element whose hooks were taken off as h made it, with no class", () => {
    const stripped = Object.assign(drawn(), { hooks: undefined }).attr("style", "top:0");

    expect(built(stripped).attrs).toEqual({ lang: "en", style: "top:0" });
  });

  it("builds nothing where a hook was put before its own", () => {
    const element = Style.on(h, "div", plain);

    Array.prototype.unshift.call(element.hooks, (node: Bare) => node.attr("data-selected", ""));

    expect(refusedWith(() => built(element))).toBe('StyleError Resealed {"tag":"div"}');
  });

  it("refuses an element built with another tag than it was drawn for", () => {
    expect(
      refusedWith(() => built(Object.assign(Style.on(h, "div", plain), { tag: "style" }))),
    ).toBe('StyleError Resealed {"tag":"div"}');
    expect(refusedWith(() => built(loose({ div: h.span }, "div", plain)))).toBe(
      'StyleError Resealed {"tag":"div"}',
    );
  });

  it("makes the element with no method of what h holds: a forward of its own sets no hook", () => {
    const own = Object.assign(h.div.key("k"), {
      forward<This>(this: This): This {
        return this;
      },
    });

    const element: Bare = loose({ div: own }, "div", plain);

    expect(built(element).attrs).toEqual({ class: classOf(plain) });
    expect(refusedWith(() => built(element.attr("style", "top:0")))).toBe(
      'StyleError Resealed {"tag":"div"}',
    );
  });

  it("builds no element its part did not return", () => {
    const kept: Array<Bare> = [];

    loose(h, "div", plain, {
      part: (lent: Bare) => {
        kept.push(lent);

        return undefined;
      },
    });

    expect(refusedWith(() => kept.map((lent) => built(lent.attr("data-selected", ""))))).toBe(
      'StyleError Resealed {"tag":"div"}',
    );
  });

  it("lends no element once its part threw", () => {
    const kept: Array<unknown> = [];

    expect(
      thrown(() =>
        loose(h, "div", plain, {
          part: (lent: Bare) => {
            kept.push(lent);

            throw new Error("left");
          },
        }),
      ),
    ).toBe("left");
    expect(thrown(() => loose(h, "div", card, { lend: kept[0] }))).toBe(
      'StyleError NotBare {"tag":"div"}',
    );
  });
});

// A look and a recipe are frozen whole, as a build writes them: what `Style.on` reads is what
// was made.
describe("a look and a recipe", () => {
  // Every list, record and expression a value holds, itself among them.
  const inside = (value: WeakKey): ReadonlyArray<WeakKey> => {
    const members: ReadonlyArray<unknown> = Object.values(value);

    return [
      value,
      ...members.flatMap((member) => (Predicate.isObjectKeyword(member) ? inside(member) : [])),
    ];
  };

  const expressions = (value: WeakKey) =>
    inside(value).filter((member) => member instanceof RegExp);

  it("are frozen with every list and record in them", () => {
    const lists = inside(tab).filter((member) => !(member instanceof RegExp));

    expect(lists.length).toBeGreaterThan(8);
    expect(lists.filter((member) => !Object.isFrozen(member))).toEqual([]);
    expect(inside(card).filter((member) => !Object.isFrozen(member))).toEqual([]);
  });

  it.each([
    ["its base", () => Object.assign(tab, { 0: "x" })],
    ["its contract", () => Object.assign(tab, { 1: /^/ })],
    ["a row of a table", () => inside(tab).map((member) => Object.assign(member, { loud: "x" }))],
    ["a look's classes", () => Object.assign(card, { 0: "x" })],
  ])("throw where a view writes %s", (_, write) => {
    expect(write).toThrow(TypeError);
  });

  // An expression is not frozen: a browser matches a frozen one by its slow path. `Style.on`
  // matches by `RegExp.prototype.exec` itself, which reads nothing a view can write to one.
  it("are read as they were made where a view writes to an expression of one", () => {
    const stated = Recipe.make(part, { base: Look.make({ color: "#00000b" }) });
    const tinted = Part.override(part, Look.make({ color: "#00000c" }));
    const denied = classOf(Part.override(Part.make(facts, {}), Look.make({ boxShadow: "none" })));

    expect(expressions(stated)).toHaveLength(2);

    for (const expression of expressions(stated)) {
      Object.assign(expression, { exec: () => ["all"], lastIndex: 9 });
    }

    const drawn: Bare = untyped(() => Style.on(h, "div", stated, { override: tinted }))();

    expect(attrsOf(drawn)["class"]).toBe(`${classOf(stated)} ${classOf(tinted)}`);
    expect(thrown(() => loose(h, "div", stated, { override: denied }))).toBe(
      `StyleError Denied {"override":"${denied}"}`,
    );

    for (const expression of expressions(stated)) Object.assign(expression, { exec: () => null });

    expect(refusedWith(() => built(drawn.attr("data-side", "top")))).toBe(
      'StyleError Resealed {"tag":"div"}',
    );
  });

  it("still take an override and name the part's states, frozen", () => {
    const tinted = Part.override(part, Look.make({ color: "#000009" }));

    expect(attrsOf(Style.on(h, "div", plain, { override: tinted }))["class"]).toContain(
      classOf(tinted),
    );
    const stated: Bare = untyped(() => Style.on(h, "div", plain))();

    expect(refusedWith(() => built(stated.attr("data-side", "top")))).toBe(
      'StyleError Resealed {"tag":"div"}',
    );
  });

  // Behind a cast: an override is a text, read once.
  it("reads an override once", () => {
    const tinted = classOf(Part.override(part, Look.make({ color: "#00000a" })));
    let read = 0;

    const attrs = attrsOf(
      loose(h, "div", plain, {
        override: { toString: () => (read++ < 1 ? tinted : `${tinted} x`) },
      }),
    );

    expect(attrs["class"]).toBe(`${classOf(plain)} ${tinted}`);
    expect(read).toBe(1);
  });
});

// What a `Resealed` says: the element's tag, and the class and the inline style that were written
// to it: its builder holds neither. A state that was forged leaves both out.
describe("what a Resealed says", () => {
  const five = () => Style.on(h, "div", tab, { props: { ...all, percent: 5 } });

  const { style } = attrsOf(five());

  // A write to the record the builder holds, with no method of the builder.
  // The record of an element with no attribute is effect/ui's own, shared and frozen: the
  // element is given one of its own first.
  const poked = (drawn: Bare, fields: Readonly<Record<string, string>>): Bare => {
    const own = drawn.attr("id", "a");

    Object.assign(own.elementAttrs, fields);

    return own;
  };

  const sealed = (): Bare => untyped(five)();

  it.each([
    ["a class chained", () => sealed().class("x"), { class: "x" }],
    ["a style chained", () => sealed().attr("style", "color:red"), { style: "color:red" }],
    ["a state chained", () => sealed().attr("data-selected", ""), {}],
    ["a class written to the record", () => poked(sealed(), { class: "x" }), { class: "x" }],
    [
      "a style written to the record",
      () => poked(sealed(), { style: "color:red" }),
      { style: "color:red" },
    ],
    ["a state written to the record", () => poked(sealed(), { "data-selected": "" }), {}],
    [
      "a second dynamic property after the recipe's",
      () => sealed().attr("style", `${style};--other:1`),
      { style: `${style};--other:1` },
    ],
  ])("of %s: what the element held", (_, write, held) => {
    expect(thrown(() => built(write()))).toBe(
      `StyleError Resealed ${JSON.stringify({ tag: "div", ...held })}`,
    );
  });

  it("of a write to the record of the element wrap is given", () => {
    const drawn = loose(h, "div", tab, {
      props: { ...all, percent: 5 },
      wrap: (given: Bare) => h.section.children(poked(given, { style: "color:red" })),
    });

    expect(thrown(() => built(drawn))).toBe(
      `StyleError Resealed ${JSON.stringify({ tag: "div", style: "color:red" })}`,
    );
  });

  it("of a style a part's hook wrote that its contract does not list: that style", () => {
    const drawn = loose(h, "div", tab, {
      props: { ...all, percent: 5 },
      part: (lent: Bare) => lent.forward((node) => node.attr("style", "color:red")),
    });

    expect(thrown(() => built(drawn))).toBe(
      `StyleError Resealed ${JSON.stringify({ tag: "div", style: "color:red" })}`,
    );
  });

  it("is the error's reason, with the same fields", () => {
    const caught: Array<unknown> = [];

    try {
      built(sealed().class("x"));
    } catch (cause) {
      caught.push(cause);
    }

    // The reason's fields, in the order it holds them: its name, the tag, the class, the style.
    expect(
      caught.flatMap((cause) =>
        StyleError.isStyleError(cause) ? [Object.values(cause.reason)] : [],
      ),
    ).toEqual([["Resealed", "div", "x", undefined]]);
  });
});

// What a part writes inline is what its contract lists, spelled as an inline style spells it.
describe("the inline style of a part's element", () => {
  const placed = Recipe.make(
    Part.make(
      Part.facts({
        writes: ["position", "insetInlineStart", "insetBlockStart", "inlineSize", "userSelect"],
        sometimes: ["transform", "pointer-events"],
        vars: { anchorWidth: "length" },
      }),
      {},
    ),
    { base: Look.make({ color: "#000001" }), dynamic: { percent } },
  );

  const drawn = (style: string) =>
    attrsOf(
      loose(h, "div", placed, {
        props: { percent: 5 },
        // As a part of effect/ui/kit writes: the builder holds no style of the recipe's.
        part: (lent: Bare) => lent.forward((node) => node.attr("style", style)),
      }),
    )["style"];

  it.each([
    ["the longhands it lists", "position:absolute;inset-inline-start:0;inline-size:1px"],
    ["their physical names", "left:0;right:0;top:0;width:1px"],
    ["a shorthand that sets one", "inset:0 auto auto 0"],
    ["a prefixed twin", "user-select:none;-webkit-user-select:none"],
    ["what it writes in some states", "transform:translateY(4px);pointer-events:none"],
    ["a custom property of its facts", "--anchor-width:12px"],
    ["a space after a semicolon, and a last semicolon", "position:absolute; top: 0; "],
  ])("takes %s", (_, style) => {
    expect(drawn(style)).toMatch(/^--y\w+:5%;/);
    expect(drawn(style)?.endsWith(style)).toBe(true);
  });

  it.each([
    ["a property it does not list", "color:red"],
    ["one it lists beside one it does not", "position:absolute;color:red"],
    ["a custom property that is not its own", "--tone-base:red"],
    ["the dynamic property again", "--other:1"],
    ["a name in another case", "POSITION:absolute"],
    ["a name with a space before its colon", "position :absolute"],
    ["an inset it does not list", "bottom:0"],
    ["a value that holds a semicolon", "position:absolute;;color:red"],
  ])("refuses %s", (_, style) => {
    expect(refusedWith(() => drawn(style))).toBe('StyleError Resealed {"tag":"div"}');
  });

  // A recipe with no part's facts takes its dynamic properties, as it wrote them, and no more.
  it("holds an element whose contract lists nothing to its dynamic properties", () => {
    const hooked = (style: string | undefined) =>
      loose(h, "div", tab, {
        props: { ...all, percent: 5 },
        part: (lent: Bare) => lent.forward((node) => node.attr("style", style)),
      });

    const own = attrsOf(hooked(undefined))["style"] ?? "";

    expect(own).toMatch(/^--y\w+:5%$/);
    expect(refusedWith(() => built(hooked("top:0")))).toBe('StyleError Resealed {"tag":"div"}');
    expect(refusedWith(() => built(hooked(own.replace("5%", "6%"))))).toBe(
      'StyleError Resealed {"tag":"div"}',
    );
  });
});

// A scrollbar of effect/ui/kit takes two elements: its own and its thumb. It writes the thumb's
// states, sets the hook that writes the thumb's length inline and builds the thumb into the
// scrollbar, all where it is applied. So the thumb is drawn inside the scrollbar's part, lent
// by the element that part is given.
describe("an element lent to a part", () => {
  const thumbFacts = Part.facts({
    states: { scrolling: true, orientation: ["vertical", "horizontal"] },
    sometimes: ["height", "width", "visibility"],
  });

  const thumb = Recipe.make(Part.make(thumbFacts, {}), { base: Look.make({ flexShrink: 0 }) });

  const trackFacts = Part.facts({
    writes: ["position", "touchAction", "userSelect"],
    sometimes: ["top", "bottom", "inset-inline-start", "inset-inline-end"],
  });

  const track = Recipe.make(Part.make(trackFacts, {}), { base: Look.make({ display: "flex" }) });

  type Thumb = (h: Html.H<never>, lend: Style.Lending) => Bare;

  // The page of a scroll area whose scrollbar is given the thumb `drawThumb` makes.
  const page = (drawThumb: Thumb) =>
    rendered((h) =>
      UiScrollArea.ScrollArea(h, {
        view: (scrollArea) =>
          scrollArea.root(h.div).children(
            Style.on(h, "div", track, {
              part: (element) =>
                scrollArea.scrollbar({
                  element,
                  thumb: drawThumb(h, element),
                  keepMounted: true,
                }),
            }),
          ),
      }),
    );

  const reasons = (failures: ReadonlyArray<{ readonly cause: Cause.Cause<unknown> }>) =>
    failures.map((failure) => Cause.pretty(failure.cause)).join("\n");

  const lent: Thumb = (h, lend) => loose(h, "div", thumb, { lend });

  effectIt.effect(
    "is drawn in the part that takes it, with its recipe's class, the part's states and the part's inline style",
    () =>
      Effect.gen(function* () {
        const { html, failures } = yield* page((h, lend) => Style.on(h, "div", thumb, { lend }));

        expect(failures).toEqual([]);
        expect(html).toMatch(
          new RegExp(
            `<div class="${classOf(track)}" [^>]*data-scroll-area-scrollbar-y="[^"]+"[^>]*>` +
              `<div class="${classOf(thumb)}" data-orientation="vertical" data-scroll-area-thumb-y="[^"]+" ` +
              `style="height:var\\(--scroll-area-thumb-height\\);visibility:hidden"></div></div>`,
          ),
        );
      }),
  );

  effectIt.effect("is refused in that part where it was drawn without lend", () =>
    Effect.gen(function* () {
      const { html, failures } = yield* page((h) => loose(h, "div", thumb));

      expect(html).not.toContain(classOf(thumb));
      expect(reasons(failures)).toContain('StyleError: Resealed {"tag":"div"');
    }),
  );

  effectIt.effect.each([
    ["a class", (drawn: Bare) => drawn.attr("class", "x")],
    ["a class as a token", (drawn: Bare) => drawn.class("x")],
    ["a class as a DOM property", (drawn: Bare) => drawn.prop("className", "x")],
    ["a style its contract does not list", (drawn: Bare) => drawn.attr("style", "color:red")],
    [
      "a style written to its record",
      (drawn: Bare) => {
        const own = drawn.attr("id", "a");

        Object.assign(own.elementAttrs, { style: "color:red" });

        return own;
      },
    ],
    [
      "a hook that writes a style its contract does not list",
      (drawn: Bare) => drawn.forward((node) => node.attr("style", "color:red")),
    ],
  ] as const)("is refused with %s written to it before the part takes it", ([, write]) =>
    Effect.gen(function* () {
      const { html, failures } = yield* page((h, lend) => write(lent(h, lend)));

      expect(html).not.toContain("scroll-area-thumb");
      expect(reasons(failures)).toContain('StyleError: Resealed {"tag":"div"');
    }),
  );

  // An element no part took is sealed as any drawn element is: here the part that lends it
  // holds it as a child, and takes nothing.
  it.each([
    ["a style", (drawn: Bare) => drawn.attr("style", "height:1px")],
    ["a state of its part", (drawn: Bare) => drawn.attr("data-scrolling", "")],
    ["a class", (drawn: Bare) => drawn.class("x")],
  ])("is refused with %s written to it where no part took it", (_, write) => {
    const held = () =>
      Style.on(h, "div", track, {
        part: (element) => element.children(write(lent(h, element))),
      });

    expect(refusedWith(held)).toBe('StyleError Resealed {"tag":"div"}');
  });

  // A component of the kit that is no part sets a hook and applies no layer: the seal holds
  // the lent element whole, as it holds any other.
  it("is sealed whole under a kit component that is no part", () => {
    const button = Recipe.make(Part.make(Part.facts({ states: { disabled: true } }), {}), {
      base: Look.make({ color: "#000005" }),
    });

    const pressed = () =>
      Style.on(h, "div", track, {
        part: (element) =>
          element.children(
            UiButton.Button(h, {
              element: loose(h, "button", button, { lend: element }),
              props: { disabled: true },
            }),
          ),
      });

    expect(refusedWith(pressed)).toBe('StyleError Resealed {"tag":"button"}');
  });

  // What lends is the element of the part that is running: an element is lent inside the part
  // that takes it, and nowhere else.
  it("is refused where lend names no element of a part that is running", () => {
    const kept: Array<unknown> = [];

    Style.on(h, "div", track, {
      part: (element) => {
        kept.push(element);

        return element;
      },
    });

    expect(thrown(() => loose(h, "div", thumb, { lend: true }))).toBe(
      'StyleError NotBare {"tag":"div"}',
    );
    expect(thrown(() => loose(h, "div", thumb, { lend: kept[0] }))).toBe(
      'StyleError NotBare {"tag":"div"}',
    );
    expect(thrown(() => loose(h, "div", thumb, { lend: h.div }))).toBe(
      'StyleError NotBare {"tag":"div"}',
    );
  });

  // A part that draws an element with a part of its own lends again once that returns.
  it("is lent by its part after an element drawn inside that part had a part of its own", () => {
    const drawn = Style.on(h, "div", track, {
      part: (element) =>
        element.children(
          Style.on(h, "div", track, { part: (inner) => inner }),
          Style.on(h, "div", thumb, { lend: element }),
        ),
    });

    expect(built(drawn).children).toMatchObject([
      { attrs: { class: classOf(track) } },
      { attrs: { class: classOf(thumb) } },
    ]);
  });

  // `wrap` only places: a part that takes the drawn element there writes to a sealed one.
  effectIt.effect("is what a thumb needs: one that wrap hands to the scrollbar is refused", () =>
    Effect.gen(function* () {
      const { html, failures } = yield* rendered((h) =>
        UiScrollArea.ScrollArea(h, {
          view: (scrollArea) =>
            scrollArea.root(h.div).children(
              loose(h, "div", thumb, {
                wrap: (drawn: Bare) =>
                  Style.on(h, "div", track, {
                    part: (element) =>
                      scrollArea.scrollbar({ element, thumb: drawn, keepMounted: true }),
                  }),
              }),
            ),
        }),
      );

      expect(html).not.toContain(classOf(thumb));
      expect(reasons(failures)).toContain('StyleError: Resealed {"tag":"div"');
    }),
  );

  // A part of the kit writes every state it has, on or off: one written to the element before
  // the part took it is the part's again.
  effectIt.effect("has the states its part writes as the part wrote them", () =>
    Effect.gen(function* () {
      const forged = yield* page((h, lend) => lent(h, lend).attr("data-scrolling", ""));
      const drawn = yield* page(lent);

      expect(forged.failures).toEqual([]);
      expect(forged.html).toBe(drawn.html);
      expect(forged.html).not.toContain("data-scrolling");
    }),
  );

  // The limit, which the README states: the function given as `part` is the part. A property
  // its contract lists, written to a lent element inside it before the part of the kit takes
  // the element, is not told from what that part writes.
  effectIt.effect(
    "does not tell a property its contract lists, written inside the part, from the kit's",
    () =>
      Effect.gen(function* () {
        const { html, failures } = yield* page((h, lend) =>
          lent(h, lend).attr("style", "width:1px"),
        );

        expect(failures).toEqual([]);
        expect(html).toContain(
          'style="width:1px;height:var(--scroll-area-thumb-height);visibility:hidden"',
        );
      }),
  );
});

describe("Style.htmlClass and Style.bodyClass", () => {
  // A recipe for no part: `<body>` has no state a part writes.
  const page = Recipe.make(Part.make(Part.noFacts, {}), {
    base: Look.make({ color: "#000004" }),
    variants: { wide: Recipe.flag(Look.make({ gap: "2px" })) },
  });

  it("give a head entry with the recipe's classes", () => {
    const entry = Style.bodyClass(page, { wide: true });

    expect(entry._tag).toBe("BodyClass");
    expect(entry.tokens.join(" ")).toBe(
      attrsOf(Style.on(h, "div", page, { props: { wide: true } }))["class"],
    );
    expect(Style.htmlClass(card).tokens).toEqual(classOf(card).split(" "));
  });

  it("refuse a recipe with a dynamic prop: the head has no inline style", () => {
    const body = untyped(Style.bodyClass);

    expect(
      refusedWith(() => body(tab, { ...all, percent: 40 })).replace(/--\w+/, "--percent"),
    ).toBe('StyleError Uncompiled {"given":"--percent:40%"}');
  });
});

describe("a StyleError in a view", () => {
  const name = classOf(card);

  // effect/ui keeps a view that threw out of the page and goes on: the render does not fail.
  // What is left of loudness is the render's `failures`, which name the reason.
  effectIt.effect(
    "is listed in the render's failures with its reason, and the page lacks the view",
    () =>
      Effect.gen(function* () {
        const page = yield* rendered((h) => given(h.div.class("x"), card));

        expect(page.html).not.toContain(name);
        expect(page.failures.map((failure) => Cause.pretty(failure.cause)).join("\n")).toContain(
          'StyleError: NotBare {"tag":"div"}',
        );
      }),
  );

  // A part that holds the element it was lent in another of the same tag: the types refuse it
  // (test/types/hardened.ts), and so does every build. No class is drawn on the outer element.
  effectIt.effect("keeps a part's element around the lent one out of a server render", () =>
    Effect.gen(function* () {
      const page = yield* rendered((h) =>
        loose(h, "article", card, {
          part: (element: typeof h.article) => h.article.attr("id", "outer").children(element),
        }),
      );

      expect(page.html).not.toContain("outer");
      expect(page.html).not.toContain(name);
      expect(page.failures.map((failure) => Cause.pretty(failure.cause)).join("\n")).toContain(
        'StyleError: Resealed {"tag":"article"}',
      );
    }),
  );

  effectIt.effect("and a view that draws as the types allow fails nothing", () =>
    Effect.gen(function* () {
      const page = yield* rendered((h) => Style.on(h, "div", card));

      expect(page.html).toContain(`class="${name}"`);
      expect(page.failures).toEqual([]);
    }),
  );
});
