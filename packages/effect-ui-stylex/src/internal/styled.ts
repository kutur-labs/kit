import type { SxStyles } from "../sx.ts";
import type { PartStyle, PartValue } from "./part.ts";

import * as Predicate from "effect/Predicate";

import { sx } from "../sx.ts";
import { stylesOn } from "./class-list.ts";
import { hidden } from "./functional-styles.ts";
import { partsOf, staticPartsOf } from "./part.ts";

/**
 * A finished element's attributes: the app's and the ones @effect/ui-kit's view wrote. Attributes a
 * mount writes in the browser, and inline custom properties, are not in them.
 */
export type Attributes = Readonly<Record<string, string>>;

/**
 * The class of one styled element, from its attributes once they are final. `over` holds the
 * styles of the StyleX classes the element already has, which win over the part's own: the app's
 * `sx(...)` on it, and those of a styled part applied to it after this one.
 */
export type Slot = (attributes: Attributes, over: ReadonlyArray<SxStyles>) => string;

/**
 * This package's own rules for one part, from functional-styles.ts: `before` the app's styles,
 * which may replace them, and `after` them, which wins. A rule `after` either follows the state,
 * and then is a function of it, or holds in every state, and then its part's family in owned.ts is
 * a `Functional` one, so the app's styles cannot set what it sets.
 */
export type Rules<State> = Readonly<{
  before?: SxStyles;
  after?: SxStyles | ((state: State) => SxStyles);
}>;

/** The rules of a `StatelessPart`, which has no state for a rule to follow. */
export type StaticRules = Readonly<{ before?: SxStyles; after?: SxStyles }>;

// An author `display` beats the user agent's rule for `hidden`, so the element @effect/ui-kit hid
// would show. `hidden="until-found"` hides with content-visibility, which a `display` leaves alone.
const whileHidden = (attributes: Attributes) => attributes["hidden"] === "" && hidden.element;

/**
 * The slot of a part whose styles follow its state. `stateOf` reads the state from the attributes
 * @effect/ui-kit wrote, and `pick` names the part in a styles object.
 */
export const slot =
  <Styles, State>(
    layers: ReadonlyArray<Styles>,
    stateOf: (attributes: Attributes) => State,
    pick: (styles: Styles) => PartStyle<State> | undefined,
    rules: Rules<State> = {},
  ): Slot =>
  (attributes, over) => {
    const state = stateOf(attributes);
    const { after } = rules;

    return sx(
      rules.before,
      partsOf(layers, state)(pick),
      over,
      Predicate.isFunction(after) ? after(state) : after,
      whileHidden(attributes),
    );
  };

/** The slot of a `StatelessPart`: a part on which @effect/ui-kit writes no state. */
export const staticSlot =
  <Styles>(
    layers: ReadonlyArray<Styles>,
    pick: (styles: Styles) => PartValue | ((state: never) => string) | undefined,
    rules: StaticRules = {},
  ): Slot =>
  (attributes, over) =>
    sx(rules.before, staticPartsOf(layers)(pick), over, rules.after, whileHidden(attributes));

/**
 * What `withClass` needs a builder's type to say: @effect/ui's element builders chain through
 * `attr`, and it is all `View.PartTarget`, the type a headless part takes, declares. An options
 * object has none, so handing `withClass` a part's whole argument fails to compile.
 */
export type Chained = Readonly<{ attr: (...args: never) => object }>;

// What this package uses of an @effect/ui element builder. `forward` hands `place` the finished
// builder, with everything chained on it, and renders what `place` returns.
interface Finished {
  readonly elementAttrs: Attributes;
  readonly class: (...tokens: ReadonlyArray<string | undefined>) => Finished;
}

interface Forwarding extends Chained {
  readonly forward: (place: (node: Finished) => Finished) => Forwarding;
}

/**
 * `builder` with a hook that adds `slot`'s class once the element's attributes are final. Call it
 * on the builder before the part or view function gets it: Effect UI runs the hook set last first,
 * so this one runs after the part's own `forward` and sees the attributes of the state being
 * rendered, and after everything the app chains on the part's result, so a `.class(...)` there
 * cannot replace this class.
 *
 * The class joins the ones the element has. The StyleX ones among them that `sx` made, the app's
 * or another hook's, are resolved again with this part's styles in one call and win over them, so
 * the element never holds two classes for one property with the stylesheet's order to pick
 * between them. Of two styled parts on one element, the hook of the part applied last runs first,
 * so that part's styles win.
 */
export const withClass = <Builder extends Chained>(builder: Builder, slot: Slot): Builder =>
  // SAFETY: every builder a ui-kit part or view function takes is an @effect/ui Html element
  // builder. Its `forward` returns a builder of the same chain type, which is the type the part
  // derives its result from, and hands `place` the finished builder, which has `elementAttrs` and
  // `class`. test/contract proves it for each part against the installed @effect/ui.
  (builder as Builder & Forwarding).forward((node) => {
    const { styles, rest } = stylesOn(node.elementAttrs["class"]);
    const added = slot(node.elementAttrs, styles);

    return added === "" ? node : node.class(rest, added);
  }) as Builder & Forwarding;

declare const styledMark: unique symbol;

/**
 * What a namespace's `styled` returns for a view function: `Call`, marked so that `Unstyled`
 * rejects it. The mark is a type only.
 */
export type Styled<Call> = Call & Readonly<{ [styledMark]?: true }>;

/**
 * What `styled` takes: not the result of another `styled`, which is assignable to a view
 * function's type. Two calls would each add a class of their own, with no check between their
 * styles objects and the inner call's styles winning.
 */
export type Unstyled = Readonly<{
  [styledMark]?: "styled takes @effect/ui-kit's own component, and this one is already styled. Pass every styles object to one styled call: later ones win, and each is checked against the ones before.";
}>;
