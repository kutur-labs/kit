// A part's state named like a condition of Cond: a look drawn on the part that reads the built-in
// condition is refused where the recipe or the override is written, and the look that reads the
// part's state compiles. The sentences are held in test/messages/errs.ts.
import * as Cond from "../../src/Cond.ts";
import * as Look from "../../src/Look.ts";
import * as Part from "../../src/Part.ts";
import * as Recipe from "../../src/Recipe.ts";

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

const holds = <T extends true>(): T | undefined => undefined;

const stepperFacts = Part.facts({ states: { disabled: true } });

const stepper = Part.make(stepperFacts);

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

Recipe.make(Part.make(Part.facts({ states: { selected: true } })), {
  base: Look.make({ cursor: { rest: "pointer", [Cond.disabled]: "not-allowed" } }),
});

Recipe.make(Part.make(Part.noFacts), {
  base: Look.make({ cursor: { rest: "pointer", [Cond.checked]: "not-allowed" } }),
});

// A state with values shadows too: the part says whether the element is open.
const disclosure = Part.facts({ states: { open: ["true", "false"] } });

Recipe.make(Part.make(disclosure), {
  // @ts-expect-error -- :open holds of details, dialog and select, and the part opens a disclosure
  base: Look.make({ rotate: { rest: "0deg", [Cond.open]: "90deg" } }),
});

Recipe.make(Part.make(disclosure), {
  base: Look.make({ rotate: { rest: "0deg", [disclosure.states.open.true]: "90deg" } }),
});

// A state spelt in kebab case shadows the pseudo-class of that name.
Recipe.make(Part.make(Part.facts({ states: { "read-only": true } })), {
  // @ts-expect-error -- :read-only holds of every element that cannot be edited
  base: Look.make({ cursor: { rest: "pointer", [Cond.readOnly]: "not-allowed" } }),
});

// The names each literal is shadowed by: its own, and the one opposed to it.
holds<Equal<Cond.ShadowedBy<":disabled">, "disabled" | "enabled">>();

holds<Equal<Cond.ShadowedBy<"!:invalid">, "invalid" | "valid">>();

holds<Equal<Cond.ShadowedBy<":checked">, "checked">>();

holds<Equal<Cond.ShadowedBy<"[hidden]">, "hidden">>();

holds<Equal<Cond.ShadowedBy<":has(:focus-visible)">, never>>();

holds<Equal<Cond.ShadowedBy<":state(busy)">, never>>();

holds<Equal<Cond.ShadowedBy<"[data-disabled]">, never>>();
