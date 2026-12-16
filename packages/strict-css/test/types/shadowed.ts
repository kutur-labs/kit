// A part's state named like a condition of Cond: a look drawn on the part that reads the built-in
// condition is refused where the recipe or the override is written, and the look that reads the
// part's state compiles. The sentences are held in test/messages/errs.ts.
import * as Cond from "../../src/Cond.ts";
import * as Focus from "../../src/Focus.ts";
import * as Look from "../../src/Look.ts";
import * as Motion from "../../src/Motion.ts";
import * as Part from "../../src/Part.ts";
import * as Recipe from "../../src/Recipe.ts";
import * as Reveal from "../../src/Reveal.ts";

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

const holds = <T extends true>(): T | undefined => undefined;

const stepperFacts = Part.facts({ states: { disabled: true } });

const stepper = Part.make("stepper", stepperFacts);

// A recipe's base, a case, a flag and an override each meet it.

Recipe.make(stepper, {
  // @ts-expect-error -- :disabled never holds of a stepper the part disables with aria-disabled
  base: Look.make({ cursor: { rest: "pointer", [Cond.disabled]: "not-allowed" } }),
});

Recipe.make(stepper, {
  base: Look.make({ cursor: { rest: "pointer", [stepperFacts.states.disabled]: "not-allowed" } }),
});

Recipe.make(stepper, {
  base: Look.empty,
  variants: {
    // @ts-expect-error -- :enabled is the opposite of :disabled, and the part says which holds
    tone: { plain: Look.make({ cursor: { rest: "default", [Cond.enabled]: "pointer" } }) },
  },
});

Recipe.make(stepper, {
  base: Look.empty,
  variants: {
    // @ts-expect-error -- a flag's look is drawn on the part too
    held: Recipe.flag(
      Look.make({ cursor: { rest: "pointer", [Cond.not(Cond.disabled)]: "default" } }),
    ),
  },
});

// @ts-expect-error -- a caller's override is drawn on the part as well
Part.override(stepper, Look.make({ cursor: { rest: "pointer", [Cond.disabled]: "not-allowed" } }));

Part.override(
  stepper,
  Look.make({ cursor: { rest: "pointer", [stepperFacts.states.disabled]: "not-allowed" } }),
);

// A condition joined to another, nested, or on a pseudo-element drawn from the element.

Recipe.make(stepper, {
  // @ts-expect-error -- Cond.and reads :disabled as well
  base: Look.make({
    cursor: { rest: "pointer", [Cond.and(Cond.hover, Cond.disabled)]: "not-allowed" },
  }),
});

Recipe.make(stepper, {
  // @ts-expect-error -- a branch nested under another reads it too
  base: Look.make({
    cursor: { rest: "pointer", [Cond.hover]: { rest: "pointer", [Cond.disabled]: "not-allowed" } },
  }),
});

Recipe.make(stepper, {
  // @ts-expect-error -- ::before is drawn from the element, which is in the part's state
  base: Look.make({ "::before": { cursor: { rest: "pointer", [Cond.disabled]: "not-allowed" } } }),
});

// A state a pseudo-element has of its own is the pseudo-element's: a scroll button is disabled
// where its scroller cannot scroll further, whatever the part says of the element.
Recipe.make(stepper, {
  base: Look.make({
    "::scroll-button(inline-end)": { cursor: { rest: "pointer", [Cond.disabled]: "not-allowed" } },
  }),
});

// A condition of another name, and a part with no state of a condition's name, are not touched.

Recipe.make(stepper, {
  base: Look.make({ cursor: { rest: "pointer", [Cond.hover]: "not-allowed" } }),
});

Recipe.make(Part.make("part", Part.facts({ states: { selected: true } })), {
  base: Look.make({ cursor: { rest: "pointer", [Cond.disabled]: "not-allowed" } }),
});

Recipe.make(Part.make("part", Part.noFacts), {
  base: Look.make({ cursor: { rest: "pointer", [Cond.checked]: "not-allowed" } }),
});

// A state with values shadows too: the part says whether the element is open.
const disclosure = Part.facts({ states: { open: ["true", "false"] } });

Recipe.make(Part.make("part", disclosure), {
  // @ts-expect-error -- :open holds of details, dialog and select, and the part opens a disclosure
  base: Look.make({ rotate: { rest: "0deg", [Cond.open]: "90deg" } }),
});

Recipe.make(Part.make("part", disclosure), {
  base: Look.make({ rotate: { rest: "0deg", [disclosure.states.open.true]: "90deg" } }),
});

// A state spelt in kebab case shadows the pseudo-class of that name.
Recipe.make(Part.make("part", Part.facts({ states: { "read-only": true } })), {
  // @ts-expect-error -- :read-only holds of every element that cannot be edited
  base: Look.make({ cursor: { rest: "pointer", [Cond.readOnly]: "not-allowed" } }),
});

// effect/ui/kit spells it `readonly` (data-readonly), and writes `closed` where `open` does not hold.
Recipe.make(Part.make("part", Part.facts({ states: { readonly: true } })), {
  // @ts-expect-error -- the kit's spelling of the state means :read-only as well
  base: Look.make({ cursor: { rest: "text", [Cond.readOnly]: "default" } }),
});

Recipe.make(Part.make("part", Part.facts({ states: { closed: true } })), {
  // @ts-expect-error -- a part that marks closed says whether :open would hold
  base: Look.make({ rotate: { rest: "0deg", [Cond.not(Cond.open)]: "90deg" } }),
});

// Round clash1: a constructor that writes the conditions an author gives it carries them in its
// type, so a recipe of a part meets them as it meets a look's own branches.
const fade = Motion.keyframes({ from: { opacity: 0 } });

const panelFacts = Part.facts({ states: { open: true } });

const panel = Part.make("panel", panelFacts);

Recipe.make(panel, {
  // @ts-expect-error -- lists of animations by condition read :open
  base: Motion.animations({ rest: [], [Cond.open]: [Motion.animate(fade, { duration: "200ms" })] }),
});

Recipe.make(panel, {
  // @ts-expect-error -- an option by condition of one animation reads :open
  base: Motion.animations(
    Motion.animate(fade, { duration: { rest: "200ms", [Cond.open]: "100ms" } }),
  ),
});

Recipe.make(panel, {
  // @ts-expect-error -- lists of transitions by condition read :open
  base: Motion.transitions({
    rest: [Motion.fade("opacity", "200ms")],
    [Cond.open]: [Motion.fade("opacity", "100ms")],
  }),
});

Recipe.make(panel, {
  base: Motion.animations({
    rest: [],
    [panelFacts.states.open]: [Motion.animate(fade, { duration: "200ms" })],
  }),
});

Recipe.make(panel, {
  base: Motion.transitions({
    rest: [Motion.fade("opacity", "200ms")],
    [panelFacts.states.open]: [Motion.fade("opacity", "100ms")],
  }),
});

// What the conditions carry is read for the facts of a part too: a state the part lacks.
Recipe.make(Part.make("part", Part.noFacts), {
  // @ts-expect-error -- the part has no state open
  base: Motion.transitions({
    rest: [Motion.fade("opacity", "200ms")],
    [panelFacts.states.open]: [Motion.fade("opacity", "100ms")],
  }),
});

// A state of interaction means what the part says (round clash1): effect/ui/kit's `active` is
// the selected tab or the current page, where :active is a pointer held down, and a part that
// writes focus-visible or hover takes the constructors that draw by them.
const tabFacts = Part.facts({ states: { active: true }, focusable: true });

Recipe.make(Part.make("part", tabFacts), {
  base: Look.make({
    fontWeight: { rest: 400, [tabFacts.states.active]: 600 },
    cursor: { rest: "pointer", [Cond.and(Cond.active, Cond.hover)]: "grabbing" },
  }),
});

Recipe.make(Part.make("part", Part.facts({ states: { "focus-visible": true }, focusable: true })), {
  base: Focus.ring({ color: "#0058c4", width: "2px", gap: "2px" }),
});

Recipe.make(Part.make("part", Part.facts({ states: { "focus-within": true } })), {
  base: Focus.within({ color: "#0058c4", width: "2px", gap: "2px", when: "focus-within" }),
});

Recipe.make(Part.make("part", Part.facts({ states: { hover: true } })), {
  base: Reveal.onHover(Look.make({ opacity: 0 }), { focus: Cond.focusWithin, touch: "shown" }),
});

// The names each literal is shadowed by: its own, and the one opposed to it.
holds<Equal<Cond.ShadowedBy<":disabled">, "disabled" | "enabled">>();

holds<Equal<Cond.ShadowedBy<"!:invalid">, "invalid" | "valid">>();

holds<Equal<Cond.ShadowedBy<":checked">, "checked">>();

holds<Equal<Cond.ShadowedBy<"[hidden]">, "hidden">>();

holds<Equal<Cond.ShadowedBy<":has(:focus-visible)">, never>>();

holds<Equal<Cond.ShadowedBy<":state(busy)">, never>>();

holds<Equal<Cond.ShadowedBy<"[data-disabled]">, never>>();

holds<Equal<Cond.ShadowedBy<":read-only">, "read-only" | "readonly">>();

holds<Equal<Cond.ShadowedBy<"!:open">, "open" | "closed">>();

holds<Equal<Cond.ShadowedBy<":active">, never>>();

holds<Equal<Cond.ShadowedBy<":hover">, never>>();

holds<Equal<Cond.ShadowedBy<":focus-visible">, never>>();

holds<Equal<Cond.ShadowedBy<":any-link">, never>>();

// A mark read through a condition its part's state shadows: the marked element is another, and
// the state the mark promises holds there where the condition may not.

const rowFacts = Part.facts({ states: { disabled: true, selected: true } });

const row = Cond.mark("shadowedRow", rowFacts);

// @ts-expect-error -- :disabled never holds of a row the part disables with aria-disabled
Look.make({ cursor: { rest: "pointer", [Cond.within(row, Cond.disabled)]: "not-allowed" } });

// @ts-expect-error -- :enabled is the opposite, and the part says which holds
Look.make({ cursor: { rest: "default", [Cond.has(row, Cond.enabled)]: "pointer" } });

// @ts-expect-error -- negated too
Look.make({ cursor: { rest: "default", [Cond.beside(row, Cond.not(Cond.disabled))]: "pointer" } });

Look.make({
  cursor: { rest: "pointer", [Cond.within(row, rowFacts.states.disabled)]: "not-allowed" },
});

// A state of interaction, and a state the table does not name, shadow nothing.
Look.make({ cursor: { rest: "default", [Cond.within(row, Cond.hover)]: "pointer" } });

// A mark with no facts promises no state, and is read as written.
const plainRow = Cond.mark("shadowedPlainRow");

Look.make({ cursor: { rest: "pointer", [Cond.within(plainRow, Cond.disabled)]: "not-allowed" } });

// A mark drawn on a part that marks such a state promises it, so its readers meet the state.

const disabledRow = Part.make(
  "disabledRow",
  Part.facts({ states: { disabled: true, selected: true } }),
);

Recipe.make(disabledRow, {
  // @ts-expect-error -- the part marks disabled, and a mark of no facts would let a reader read
  // :disabled of it
  base: Look.make({ mark: plainRow }),
});

Recipe.make(disabledRow, { base: Look.make({ mark: row }) });

Recipe.make(disabledRow, {
  base: Look.empty,
  variants: {
    // @ts-expect-error -- a flag's mark is drawn on the part too
    marked: Recipe.flag(Look.make({ mark: plainRow })),
  },
});

// A part whose states shadow nothing takes a mark of no facts.
Recipe.make(Part.make("part", Part.facts({ states: { selected: true, active: true } })), {
  base: Look.make({ mark: plainRow }),
});

// Round leftovers1: one mark drawn on two parts whose shadowing states differ, as a form marks its
// text field (disabled, readonly) and its select (disabled, open). The mark promises the states of
// both, more than each part writes, and a reader of the mark is refused each condition they
// shadow.
const fieldFacts = Part.facts({ states: { disabled: true, readonly: true } });

const selectFacts = Part.facts({ states: { disabled: true, open: true } });

const control = Cond.mark(
  "shadowedControl",
  Part.facts({ states: { disabled: true, readonly: true, open: true } }),
);

Recipe.make(Part.make("part", fieldFacts), { base: Look.make({ mark: control }) });

Recipe.make(Part.make("part", selectFacts), { base: Look.make({ mark: control }) });

Look.make({
  borderInlineStartColor: { rest: "#767676", [Cond.has(control, Cond.hover)]: "#0058c4" },
});

Look.make({
  borderInlineStartColor: {
    rest: "#767676",
    // @ts-expect-error -- the select marks open, where :open holds of select, details and dialog
    [Cond.has(control, Cond.open)]: "#0058c4",
  },
});

// @ts-expect-error -- the field marks readonly
Look.make({ cursor: { rest: "text", [Cond.within(control, Cond.readOnly)]: "default" } });

Recipe.make(Part.make("part", selectFacts), {
  // @ts-expect-error -- a mark of the field's facts does not promise the select's open
  base: Look.make({ mark: Cond.mark("shadowedFieldControl", fieldFacts) }),
});

// Of a state that shadows no condition, a mark promises what each part it is drawn on writes.
Recipe.make(Part.make("part", Part.facts({ states: { selected: true } })), {
  // @ts-expect-error -- the part writes no highlighted
  base: Look.make({
    mark: Cond.mark(
      "shadowedOption",
      Part.facts({ states: { selected: true, highlighted: true } }),
    ),
  }),
});
