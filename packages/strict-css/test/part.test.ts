// Contracts and overrides: what `Part.override` compiles to, what a contract's expression lets
// through at runtime, and what `Part` refuses when a style module runs.
import { pipe, Predicate } from "effect";
import { describe, expect, it } from "vitest";

import * as Cond from "../src/Cond.ts";
import * as Css from "../src/Css.ts";
import * as Style from "../src/effect-ui/Style.ts";
import * as Focus from "../src/Focus.ts";
import { keyOfPart } from "../src/internal/part.ts";
import * as Look from "../src/Look.ts";
import * as Motion from "../src/Motion.ts";
import * as Override from "../src/Override.ts";
import * as Part from "../src/Part.ts";
import * as Recipe from "../src/Recipe.ts";
import * as Reveal from "../src/Reveal.ts";
import * as Sheet from "../src/Sheet.ts";
import * as Token from "../src/Token.ts";
import { animated } from "./animated.ts";
import { built, h } from "./h.ts";
import { said, thrown } from "./thrown.ts";
import { classOf, untyped } from "./untyped.ts";

const tone = Token.vars("partTestTone", { base: "#000" });

const other = Token.vars("partTestOther", { base: "#000" });

const facts = Part.facts({ states: { open: true }, writes: ["translate"] });

const ringed = Part.make("ringed", facts, {
  deny: ["boxShadow"],
  tokens: [tone],
  pseudos: ["::before"],
});

const narrow = Part.make("narrow", facts, { allow: ["color", "paddingInline"] });

const recipeOf = <K extends string, R extends Part.Rule>(
  part: Part.Part<K, "open", "translate", R>,
) => Recipe.make(part, { base: Look.make({ color: "#000001", boxShadow: "none" }) });

const override = (part: Part.Any, look: Look.Any): string =>
  String(untyped(Part.override)(part, look));

// An override the types would refuse for this recipe, given as a cast gives it.
const draw = (recipe: Recipe.Any | Look.Any, given: string) =>
  built(untyped(Style.on)(h, "div", recipe, { override: given }));

describe("Part.override", () => {
  it("is one class a longhand, in the layer above every recipe's", () => {
    const corner = Part.override(ringed, Look.make({ paddingInline: "1px", color: "#000002" }));

    expect(classOf(corner)).toMatch(/^Oco\w+ Opde\w+ Opds\w+$/);
    expect(Sheet.css(corner)).toMatch(
      /^@layer sc,so;@layer so\{\.Oco\w+\{color:#000002\}\.Opde\w+\{padding-inline-end:1px\}\.Opds\w+\{padding-inline-start:1px\}\}$/,
    );
  });

  it("gives, piped, the override its data-first form gives, and refuses what that refuses", () => {
    const look = Look.make({ color: "#000002" });

    expect(pipe(look, Part.override(ringed))).toBe(Part.override(ringed, look));
    expect(
      thrown(() => pipe(Look.make({ boxShadow: "none" }), untyped(Part.override)(ringed))),
    ).toBe(
      "InvalidValue Part.override: a look that sets boxShadow is not taken. This contract refuses these keys.",
    );
    // A look given as `undefined` is no look left out: the piped form is the call with one argument.
    expect(thrown(() => untyped(Part.override)(ringed, undefined))).toBe(
      "InvalidValue Part.override: undefined is not taken. It takes a look made while styles are built: by Look.make, Look.merge, Look.replace or Token.theme. A compiled look is its classes alone.",
    );
  });

  it("goes after the recipe's classes on the element it is given to", () => {
    const recipe = recipeOf(ringed);
    const corner = Part.override(ringed, Look.make({ color: "#000002" }));

    const classes = (
      built(Style.on(h, "div", recipe, { override: corner })).attrs["class"] ?? ""
    ).split(" ");

    expect(classes.at(-1)).toBe(classOf(corner));
    expect(classes).toHaveLength(3);
  });

  it.each([
    [
      "a key the contract denies",
      ringed,
      () => Look.make({ boxShadow: "none" }),
      "InvalidValue Part.override: a look that sets boxShadow is not taken. This contract refuses these keys.",
    ],
    [
      "a key the part writes inline",
      ringed,
      () => Look.make({ translate: "1px" }),
      "InvalidValue Part.override: a look that sets translate is not taken. This contract refuses these keys.",
    ],
    [
      "keyframes",
      ringed,
      () => animated({ animationName: Motion.keyframes({ from: { opacity: 0 } }) }),
      "InvalidValue Part.override: a look that sets animationName is not taken. This contract refuses these keys.",
    ],
    [
      "a pseudo-element the contract does not list",
      ringed,
      () => Look.make({ "::after": { content: Css.str("") } }),
      "InvalidValue Part.override: a look that sets ::after.content is not taken. This contract refuses these keys.",
    ],
    [
      "a listed pseudo-element's keyframes",
      ringed,
      () =>
        Look.make({
          "::before": Motion.animations(
            Motion.animate(Motion.keyframes({ to: { opacity: 0 } }), { duration: "1s" }),
          ),
        }),
      "InvalidValue Part.override: a look that sets ::before.animationName is not taken. This contract refuses these keys.",
    ],
    [
      "a token group the contract does not list",
      ringed,
      () => Token.theme(other, { base: "#111" }),
      "InvalidValue Part.override: a look that sets --partTestOther.base is not taken. This contract refuses these keys.",
    ],
    [
      "a key an allow list leaves out",
      narrow,
      () => Look.make({ display: "grid" }),
      "InvalidValue Part.override: a look that sets display is not taken. This contract refuses these keys.",
    ],
    [
      "a state the part lacks",
      ringed,
      () => Look.make({ opacity: { rest: 1, "[data-closed]": 0 } }),
      "InvalidValue Part.override: a look that reads closed is not taken. This part does not have these facts.",
    ],
  ])("refuses %s", (_, part, look, refusal) => {
    expect(thrown(() => override(part, look()))).toBe(refusal);
  });

  it("takes what the contract leaves: a listed group's theme, a listed pseudo-element, a state of the part", () => {
    expect(
      thrown(() =>
        Part.override(
          ringed,
          Look.merge(
            Token.theme(tone, { base: "#111" }),
            Look.make({ "::before": { content: Css.str(""), boxShadow: "none" } }),
            Look.make({ opacity: { rest: 1, [facts.states.open]: 0 } }),
          ),
        ),
      ),
    ).toBe("nothing");
    expect(
      thrown(() => Part.override(narrow, Look.make({ paddingInlineStart: 0, color: "#111" }))),
    ).toBe("nothing");
  });
});

describe("Part.make with no options", () => {
  // Neither `deny` nor `allow` is every key, and no group: the options object adds nothing.
  it("is the contract of an empty options object", () => {
    const bare = Part.make("bare", facts);
    const empty = Part.make("empty", facts, {});
    const ink = Look.make({ color: "#000004", boxShadow: "none" });

    expect(String(override(bare, ink))).toBe(String(override(empty, ink)));
  });
});

describe("a contract's key", () => {
  // Round contracts1 R3: the run takes a key of 256 characters, the most it takes.
  it("is taken of 1 and of 256 characters, and kept", () => {
    const longest = untyped(Part.make)("k".repeat(256), facts);

    expect(Part.isPart(Part.make("k", facts))).toBe(true);
    expect(keyOfPart(longest)).toBe("k".repeat(256));
  });

  // `Part.also` writes no key: it makes another contract of the key of the one it is given.
  it("is the key of the contract Part.also is given, whatever facts and grant it takes", () => {
    const block = Part.make("app/Arrow", facts, { deny: ["display"] });

    expect(keyOfPart(Part.also(block, Part.noFacts, { allow: ["color"] }))).toBe("app/Arrow");
    expect(said(() => untyped(Part.also)({}, facts))).toBe(
      "Part.also: an object of no key is not taken. It takes a contract made while styles are built: Part.make or Part.narrow.",
    );
  });
});

describe("a contract at runtime", () => {
  // An override made for a looser contract, given to a stricter one: what a cast lets through
  // the types, and what a library compiled by another build could hold.
  const loose = Part.make("loose", facts, {});
  const shadow = override(loose, Look.make({ boxShadow: "none" }));
  const ink = override(loose, Look.make({ color: "#000003" }));

  it("refuses an override that sets a denied key, and takes one that does not", () => {
    expect(thrown(() => draw(recipeOf(ringed), shadow))).toBe(
      `StyleError Denied {"override":"${shadow}"}`,
    );
    expect(thrown(() => draw(recipeOf(ringed), `${ink} ${shadow}`))).toBe(
      `StyleError Denied {"override":"${ink} ${shadow}"}`,
    );
    expect(draw(recipeOf(ringed), ink).attrs["class"]).toContain(ink);
  });

  it("refuses, under an allow list, every key not listed", () => {
    expect(thrown(() => draw(recipeOf(narrow), shadow))).toContain("StyleError Denied");
    expect(draw(recipeOf(narrow), ink).attrs["class"]).toContain(ink);
  });

  it("refuses a class of a recipe given as an override", () => {
    // `opacity`'s class starts with the letters `op`: no class of a recipe starts as an
    // override's does.
    const recipeClass = classOf(Look.make({ opacity: 0.5 }));

    expect(recipeClass).toMatch(/^op\d/);
    expect(thrown(() => draw(recipeOf(ringed), recipeClass))).toContain("StyleError Denied");
  });

  it.each([
    ["a trailing space", (name: string) => `${name} `],
    ["text after the class", (name: string) => `${name} card`],
  ])("refuses %s", (_, from) => {
    expect(thrown(() => draw(recipeOf(ringed), from(ink)))).toContain("StyleError Denied");
  });

  it("refuses an override that reads a dynamic property: no recipe gives its number", () => {
    const wide = Token.dynamic("partTestWide", { unit: "px", initial: 0 });

    expect(said(() => override(ringed, Look.make({ inlineSize: wide })))).toBe(
      "Part.override: a look that reads the dynamic partTestWide is not taken. An override reads no dynamic property: its number is the recipe's to give.",
    );
  });

  it("refuses every override on a look, which has no contract", () => {
    expect(thrown(() => draw(Look.make({ display: "grid" }), ink))).toContain("StyleError Denied");
  });
});

describe("Part.narrow and Override.compose", () => {
  const own = Part.override(ringed, Look.make({ position: "absolute" }));
  const narrowed = Part.narrow(ringed, own);
  const recipe = recipeOf(ringed);

  it("joins a wrapper's override and its caller's", () => {
    const given = Part.override(narrowed, Look.make({ color: "#000005" }));

    expect(
      built(Style.on(h, "div", recipe, { override: Override.compose(own, given) })).attrs["class"],
    ).toContain(`${classOf(own)} ${classOf(given)}`);
    expect(Override.compose(own, undefined)).toBe(own);
  });

  // The types of `Override.compose` refuse two overrides that set one key. Where they were
  // widened, `Drawing.make` refuses the joined override where it is drawn.
  it("refuses, where it is drawn, an override that sets one key twice", () => {
    // Made for the narrowed contract, as a caller's override `Override.compose` takes is.
    const faint = Part.override(narrowed, Look.make({ opacity: 0.5 }));
    const fainter = Part.override(ringed, Look.make({ opacity: 0.25 }));
    const before = Part.override(ringed, Look.make({ "::before": { opacity: 0.25 } }));
    const compose = untyped(Override.compose);
    const twice = String(compose(faint, fainter));

    expect(thrown(() => draw(recipe, twice))).toBe(`StyleError Denied {"override":"${twice}"}`);
    expect(
      thrown(() => draw(recipe, String(compose(Override.compose(own, faint), fainter)))),
    ).toContain("StyleError Denied");
    // Opacity under `::before` is another key, and opacity of the element with position is two.
    expect(draw(recipe, String(compose(faint, before))).attrs["class"]).toContain(
      `${classOf(faint)} ${classOf(before)}`,
    );
    expect(draw(recipe, classOf(Override.compose(own, faint))).attrs["class"]).toContain(
      `${classOf(own)} ${classOf(faint)}`,
    );
  });

  it("refuses, for the narrowed contract, the keys the wrapper sets", () => {
    expect(thrown(() => override(narrowed, Look.make({ position: "relative" })))).toBe(
      "InvalidValue Part.override: a look that sets position is not taken. This contract refuses these keys.",
    );
    expect(thrown(() => override(narrowed, Look.make({ boxShadow: "none" })))).toBe(
      "InvalidValue Part.override: a look that sets boxShadow is not taken. This contract refuses these keys.",
    );
  });

  it("refuses what is no override", () => {
    expect(thrown(() => untyped(Part.narrow)(ringed, "card"))).toBe(
      'InvalidValue Part.narrow: "card" is not taken. It takes an override made by Part.override.',
    );
  });
});

describe("Part.make and Part.facts refuse", () => {
  const make = untyped(Part.make);

  it.each([
    [
      "both deny and allow",
      () => make("k", facts, { deny: ["color"], allow: ["color"] }),
      "InvalidValue Part.make: deny and allow is not taken. A contract is made with one of the two.",
    ],
    [
      "a group in deny",
      () => make("k", facts, { deny: ["paddingInline"] }),
      'InvalidValue Part.make: "paddingInline" is not taken. It takes longhands: the keys a look sets, groups left out.',
    ],
    [
      "a key the part writes, in allow",
      () => make("k", facts, { allow: ["translate"] }),
      'InvalidValue Part.make: "translate" is not taken. The part writes translate inline, so no class can set it.',
    ],
    [
      "animationName in allow",
      () => make("k", facts, { allow: ["animationName"] }),
      'InvalidValue Part.make: "animationName" is not taken. A contract allows no animationName: an animation beats every declaration.',
    ],
    [
      "a token group given by name",
      () => make("k", facts, { tokens: ["partTestTone"] }),
      'InvalidValue Part.make: "partTestTone" is not taken. tokens takes the groups themselves, as Token.vars made them.',
    ],
    [
      "what is no facts",
      () => make("k", {}, {}),
      "InvalidValue Part.make: an object of no key is not taken. It takes the facts of a part: Part.facts({...}) or Part.noFacts.",
    ],
    // The key holds an override to its component: one left out, empty or past 256 characters is
    // what a cast gives where the types ask for a literal.
    [
      "a contract with no key",
      () => make(facts, {}),
      `InvalidValue Part.make: an object with the keys ~strict-css/Part/Facts, vars, states is not taken. Its first argument is the contract's key, a string of 1 to 256 characters that names the component's element: Part.make("app/Button", facts, options).`,
    ],
    [
      "an empty key",
      () => make("", facts, {}),
      `InvalidValue Part.make: "" is not taken. Its first argument is the contract's key, a string of 1 to 256 characters that names the component's element: Part.make("app/Button", facts, options).`,
    ],
    [
      "a key of 257 characters",
      () => make("k".repeat(257), facts, {}),
      `InvalidValue Part.make: "${"k".repeat(257)}" is not taken. Its first argument is the contract's key, a string of 1 to 256 characters that names the component's element: Part.make("app/Button", facts, options).`,
    ],
  ])("%s", (_, run, refusal) => {
    expect(thrown(run)).toBe(refusal);
  });

  it("a state that is no data-* name, and a write that is no longhand", () => {
    const of = untyped(Part.facts);

    expect(thrown(() => of({ states: { "Is Open": true } }))).toBe(
      'InvalidValue Part.facts: "Is Open" is not taken. A state is named as its data-* attribute is, in at most 256 characters.',
    );
    expect(thrown(() => of({ writes: ["paddingInline"] }))).toBe(
      'InvalidValue Part.facts: "paddingInline" is not taken. A part writes longhands: the keys a look sets, groups left out.',
    );
  });
});

// A part's state named like a condition of Cond (test/types/shadowed.ts refuses the same in the
// types): what a look behind a cast meets when the style module runs.
describe("a part's state that shadows a condition", () => {
  const stepperFacts = Part.facts({ states: { disabled: true } });
  const stepper = Part.make("stepper", stepperFacts);
  const make = untyped(Recipe.make);

  // A browser draws only a color on a visited link, so a look reads :visited by its color.
  const reading = (cond: string) =>
    cond === Cond.visited
      ? untyped(Look.make)({ color: { rest: "#000000", [cond]: "#000001" } })
      : untyped(Look.make)({ cursor: { rest: "pointer", [cond]: "default" } });

  it("refuses a recipe's look that reads the built-in condition, with the part's state named", () => {
    expect(thrown(() => make(stepper, { base: reading(Cond.disabled) }))).toBe(
      'InvalidValue Recipe.make: base: a look that reads :disabled is not taken. This part marks "disabled" itself as facts.states.disabled (data-disabled), which also holds of a focusable disabled element (aria-disabled), where :disabled never does: read that. A condition of Cond is what CSS knows of any element; a state is what this part writes.',
    );
  });

  it("refuses the opposite condition, a negation, a conjunction and a pseudo-element's branch", () => {
    for (const look of [
      reading(Cond.enabled),
      reading(Cond.not(Cond.disabled)),
      reading(Cond.and(Cond.hover, Cond.disabled)),
      untyped(Look.make)({
        "::before": { cursor: { rest: "pointer", [Cond.disabled]: "default" } },
      }),
    ]) {
      expect(said(() => make(stepper, { base: look }))).toContain(
        'This part marks "disabled" itself as facts.states.disabled (data-disabled)',
      );
    }
  });

  it("refuses an override that reads it", () => {
    expect(said(() => override(stepper, reading(Cond.disabled)))).toContain(
      'This part marks "disabled" itself as facts.states.disabled (data-disabled)',
    );
  });

  it("takes the part's state, another condition, a scroll button's own state and a part without the state", () => {
    expect(thrown(() => make(stepper, { base: reading(stepperFacts.states.disabled) }))).toBe(
      "nothing",
    );
    expect(thrown(() => make(stepper, { base: reading(Cond.hover) }))).toBe("nothing");
    expect(
      thrown(() =>
        make(stepper, {
          base: untyped(Look.make)({
            "::scroll-button(inline-end)": {
              cursor: { rest: "pointer", [Cond.disabled]: "default" },
            },
          }),
        }),
      ),
    ).toBe("nothing");
    expect(
      thrown(() =>
        make(Part.make("part", Part.facts({ states: { selected: true } })), {
          base: reading(Cond.disabled),
        }),
      ),
    ).toBe("nothing");
    expect(thrown(() => override(stepper, reading(stepperFacts.states.disabled)))).toBe("nothing");
  });

  it("spells a state in kebab case as a key in brackets", () => {
    const field = Part.make("field", Part.facts({ states: { "read-only": true } }));

    expect(thrown(() => make(field, { base: reading(Cond.readOnly) }))).toBe(
      'InvalidValue Recipe.make: base: a look that reads :read-only is not taken. This part marks "read-only" itself as facts.states["read-only"] (data-read-only), which holds where the part makes the value read only (aria-readonly), where :read-only holds of every element that cannot be edited, a div among them: read that. A condition of Cond is what CSS knows of any element; a state is what this part writes.',
    );
  });

  // effect/ui/kit writes data-readonly (NumberField, Select) and data-closed beside data-open.
  it("refuses a condition by the spelling a headless kit writes: readonly, closed", () => {
    const readonly = Part.make("readonly", Part.facts({ states: { readonly: true } }));
    const closed = Part.make("closed", Part.facts({ states: { closed: true } }));

    expect(said(() => make(readonly, { base: reading(Cond.readOnly) }))).toContain(
      'This part marks "readonly" itself as facts.states.readonly (data-readonly), which holds where the part makes the value read only',
    );
    expect(said(() => make(closed, { base: reading(Cond.not(Cond.open)) }))).toContain(
      'This part marks "closed" itself as facts.states.closed (data-closed)',
    );
  });

  // A mark's element is another, whose part the mark's facts name: a state they promise shadows
  // the condition of its name there too, and a mark drawn on a part promises such a state.
  describe("of a marked element", () => {
    const rowFacts = Part.facts({ states: { disabled: true, selected: true } });
    const row = Cond.mark("shadowRunRow", rowFacts);
    const plainRow = Cond.mark("shadowRunPlainRow");
    const disabledRow = Part.make("disabledRow", rowFacts);
    // A condition is text: the types hold its arguments, and the run holds the text again.
    const within = untyped(Cond.within);
    const has = untyped(Cond.has);

    const cursorBy = (cond: string) =>
      thrown(() => untyped(Look.make)({ cursor: { rest: "pointer", [cond]: "default" } }));

    it("refuses a condition of the mark that a state it promises shadows", () => {
      expect(cursorBy(within(row, Cond.disabled))).toBe(
        'InvalidValue a condition: "~within(shadowRunRow:disabled)" is not taken. The marked part marks "disabled" itself as facts.states.disabled (data-disabled), which also holds of a focusable disabled element (aria-disabled), where :disabled never does: read that of the mark. A condition of Cond is what CSS knows of any element; a state is what the part writes.',
      );
      expect(cursorBy(has(row, Cond.not(Cond.enabled)))).toContain(
        'The marked part marks "disabled" itself as facts.states.disabled (data-disabled)',
      );
    });

    it("takes the promised state, a state of interaction and a mark of no facts", () => {
      expect(cursorBy(Cond.within(row, rowFacts.states.disabled))).toBe("nothing");
      expect(cursorBy(Cond.within(row, Cond.hover))).toBe("nothing");
      expect(cursorBy(Cond.within(plainRow, Cond.disabled))).toBe("nothing");
    });

    it("refuses a mark drawn on a part whose shadowing states it does not promise", () => {
      expect(
        thrown(() => make(disabledRow, { base: untyped(Look.make)({ mark: plainRow }) })),
      ).toBe(
        'InvalidValue Recipe.make: base: the mark "shadowRunPlainRow" is not taken. This part marks "disabled" itself, which a condition of Cond of the same name does not read: give the part\'s facts to Cond.mark, so that a look that reads the mark reads the state. A mark drawn on two parts is made with the states of both.',
      );
      expect(
        said(() =>
          make(disabledRow, {
            base: Look.empty,
            variants: { marked: Recipe.flag(untyped(Look.make)({ mark: plainRow })) },
          }),
        ),
      ).toContain('the mark "shadowRunPlainRow" is not taken. This part marks "disabled" itself');
    });

    it("takes a mark that promises them, and a mark of no facts on a part they do not shadow", () => {
      expect(thrown(() => make(disabledRow, { base: Look.make({ mark: row }) }))).toBe("nothing");
      expect(
        thrown(() =>
          make(Part.make("part", Part.facts({ states: { selected: true, active: true } })), {
            base: Look.make({ mark: plainRow }),
          }),
        ),
      ).toBe("nothing");
    });

    // Round leftovers1: a text field part (disabled, readonly) and a select part (disabled, open)
    // drew one mark, which had to promise each part's shadowing states exactly. It promises the
    // states of both, and its readers are refused each condition they shadow.
    it("takes one mark of the states of two parts on each, and holds its readers to all", () => {
      const field = Part.make("field", Part.facts({ states: { disabled: true, readonly: true } }));
      const select = Part.make("select", Part.facts({ states: { disabled: true, open: true } }));

      const control = Cond.mark(
        "shadowRunControl",
        Part.facts({ states: { disabled: true, readonly: true, open: true } }),
      );

      expect(thrown(() => make(field, { base: Look.make({ mark: control }) }))).toBe("nothing");
      expect(thrown(() => make(select, { base: Look.make({ mark: control }) }))).toBe("nothing");
      expect(cursorBy(Cond.has(control, Cond.hover))).toBe("nothing");
      expect(cursorBy(has(control, Cond.open))).toContain(
        'The marked part marks "open" itself as facts.states.open (data-open)',
      );
      expect(cursorBy(within(control, Cond.readOnly))).toContain(
        'The marked part marks "readonly" itself as facts.states.readonly (data-readonly)',
      );

      // A mark of one part's facts does not promise the other's.
      expect(
        said(() =>
          make(select, {
            base: untyped(Look.make)({
              mark: Cond.mark(
                "shadowRunFieldControl",
                Part.facts({ states: { disabled: true, readonly: true } }),
              ),
            }),
          }),
        ),
      ).toContain('This part marks "open" itself');
    });

    // Of a state that shadows no condition, the mark promises what the part writes: the sentence
    // names the mark.
    it("refuses a mark that promises a fact the part does not write, by the mark", () => {
      expect(
        thrown(() =>
          make(Part.make("part", Part.facts({ states: { selected: true } })), {
            base: untyped(Look.make)({
              mark: Cond.mark(
                "shadowRunOption",
                Part.facts({ states: { selected: true, highlighted: true, disabled: true } }),
              ),
            }),
          }),
        ),
      ).toBe(
        'InvalidValue Recipe.make: base: the mark "shadowRunOption", which promises highlighted, is not taken. The mark promises these facts, which this part does not write: make the mark with this part\'s facts. Of the states that shadow a condition it may promise more, for another part it is drawn on.',
      );
    });
  });

  // Round clash1: the conditions an author gives Motion are read as a look's own branches.
  it("refuses animations and transitions by a condition the part's state shadows", () => {
    const panel = Part.make("panel", Part.facts({ states: { open: true } }));
    const fade = Motion.keyframes({ from: { opacity: 0 } });

    for (const look of [
      Motion.animations({
        rest: [],
        [Cond.open]: [Motion.animate(fade, { duration: "200ms" })],
      }),
      Motion.animations(
        Motion.animate(fade, { duration: { rest: "200ms", [Cond.open]: "100ms" } }),
      ),
      Motion.transitions({
        rest: [Motion.fade("opacity", "200ms")],
        [Cond.open]: [Motion.fade("opacity", "100ms")],
      }),
    ]) {
      expect(said(() => make(panel, { base: look }))).toContain(
        'a look that reads :open is not taken. This part marks "open" itself as facts.states.open (data-open)',
      );
    }
  });

  // Round clash1: a kit's `active` is the selected tab (effect/ui/kit Tabs) or the current page,
  // where :active is the pointer held down; its `focus-visible` and `hover` follow the keyboard
  // and the pointer as the pseudo-classes do, so the constructors that draw by them are taken.
  it("takes a state of interaction beside the pseudo-class of its name", () => {
    const tab = Part.make("tab", Part.facts({ states: { active: true }, focusable: true }));

    expect(thrown(() => make(tab, { base: reading(Cond.active) }))).toBe("nothing");
    expect(
      thrown(() =>
        make(
          Part.make("part", Part.facts({ states: { "focus-visible": true }, focusable: true })),
          {
            base: Focus.ring({ color: "#0058c4", width: "2px", gap: "2px" }),
          },
        ),
      ),
    ).toBe("nothing");
    expect(
      thrown(() =>
        make(Part.make("part", Part.facts({ states: { hover: true } })), {
          base: Reveal.onHover(Look.make({ opacity: 0 }), {
            focus: Cond.focusWithin,
            touch: "shown",
          }),
        }),
      ),
    ).toBe("nothing");
  });

  // Every pseudo-class Cond has, fixed or made by a function, against a part's state of its
  // name: the states a part writes as an ARIA attribute says them shadow the pseudo-class, and
  // no other does. A new condition is held here to the rule the types share.
  const exported: ReadonlyArray<unknown> = Object.values(Cond);

  const pseudoClasses: ReadonlyArray<string> = [
    ...exported
      .filter(Predicate.isString)
      .filter((value) => value.startsWith(":") || value === "[hidden]"),
    Cond.headingLevel(2),
    Cond.lang("en"),
    Cond.nth(3, 1),
    Cond.activeViewTransitionType("slide"),
    Cond.state("busy"),
  ];

  const meant = new Set<string>([
    Cond.disabled,
    Cond.enabled,
    Cond.checked,
    Cond.indeterminate,
    Cond.required,
    Cond.optional,
    Cond.readOnly,
    Cond.invalid,
    Cond.valid,
    Cond.open,
    Cond.hidden,
  ]);

  // A state of a cue or a scroll marker is the pseudo-element's own: refused elsewhere.
  const owned = new Set<string>([
    Cond.future,
    Cond.past,
    Cond.current,
    Cond.targetCurrent,
    Cond.targetBefore,
    Cond.targetAfter,
  ]);

  const named = (cond: string): string =>
    cond === "[hidden]" ? "hidden" : (/^:([a-z-]+)/.exec(cond)?.[1] ?? "");

  it.each([...meant])("a state named like %s shadows it", (cond) => {
    const part = Part.make("part", untyped(Part.facts)({ states: { [named(cond)]: true } }));

    expect(said(() => make(part, { base: reading(cond) }))).toContain(
      `This part marks "${named(cond)}" itself as`,
    );
  });

  it.each(pseudoClasses.filter((cond) => !meant.has(cond) && !owned.has(cond)))(
    "a state named like %s leaves it to the element",
    (cond) => {
      const part = Part.make("part", untyped(Part.facts)({ states: { [named(cond)]: true } }));

      expect(thrown(() => make(part, { base: reading(cond) }))).toBe("nothing");
    },
  );
});
