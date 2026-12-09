/**
 * The error of a view: a program the types reject, met where an element is drawn or built.
 *
 * One error, and what was wrong is its `reason`, as in `effect/PlatformError`. `Drawing.make`
 * throws it for what is drawn, and a renderer's binding for what an element was built with.
 * The errors a style module throws are in `Refusal`.
 *
 * @since 0.1.0
 */

import * as Data from "effect/Data";

/**
 * What was wrong.
 *
 * Of what is drawn, thrown by `Drawing.make`:
 *
 * - `Uncompiled`: what was drawn is no look or recipe: a class string, a look that reads a fact
 *   of a part, a value a build left out. Or a recipe with a dynamic prop, drawn where there is
 *   no inline style to hold its number, as the root of a document: `given` is then the
 *   declaration the recipe would need.
 * - `UnknownCase`: a prop is no case of its variant.
 * - `Denied`: the override sets a key its recipe's contract refuses. Thrown by
 *   `Override.compose` too, for two overrides that set one key.
 * - `NotFinite`: a dynamic prop is no finite number.
 *
 * Of an element, thrown by a renderer's binding:
 *
 * - `NotBare`: the element to draw on was written to before it was drawn, or is no element.
 * - `Resealed`: the element was built with a class, an inline style or a state that is not its
 *   recipe's or its part's. It says the class and the inline style that were written.
 * - `Unplaced`: the element was not placed where it was drawn.
 *
 * The binding's module says what each of the last three is for its renderer.
 *
 * @since 0.1.0
 * @category models
 */
export type Reason = Data.TaggedEnum<{
  NotBare: { readonly tag: string };
  Resealed: {
    readonly tag: string;
    readonly class: string | undefined;
    readonly style: string | undefined;
  };
  Unplaced: { readonly tag: string };
  // What was drawn in place of a look or a recipe: anything a cast or JavaScript gives.
  Uncompiled: { readonly given: unknown };
  UnknownCase: {
    readonly variants: ReadonlyArray<string>;
    readonly props: Readonly<Record<string, string | number | boolean | undefined>>;
  };
  Denied: { readonly override: string };
  NotFinite: { readonly prop: string };
}>;

/**
 * A program the types reject, met at runtime: through a cast, from JavaScript, or from a value
 * whose type was widened.
 *
 * It is thrown, and is no failure of an effect: a view is a function, and what draws it decides
 * what a view that threw comes to.
 *
 * @since 0.1.0
 * @category errors
 */
export class StyleError extends Data.TaggedError("StyleError")<{
  readonly reason: Reason;
  /**
   * The reason's name, then what it is about, as
   * `UnknownCase {"variants":["size"],"props":{"size":"xl"}}`. A sentence for each reason is in
   * the README and not in every page's bytes.
   */
  readonly message: string;
}> {}

/**
 * @since 0.1.0
 * @category guards
 */
export const isStyleError = (u: unknown): u is StyleError =>
  // By its tag and not by a type id or the class: an error of a second copy of this package, as
  // a library's own, is one too, and a field for an id is bytes of every page.
  // SAFETY: a read of one key, of anything: what is no object has none.
  (u as Partial<StyleError> | undefined)?._tag === "StyleError";

/**
 * Throws a `StyleError` for a reason, named by its tag, with what the reason is about. It
 * returns nothing, so it stands where a value is expected:
 *
 * ```ts
 * const element = bare ? made : StyleError.fail("NotBare", { tag })
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const fail = <T extends Reason["_tag"]>(
  _tag: T,
  about: Omit<Extract<Reason, { readonly _tag: T }>, "_tag">,
): never => {
  throw new StyleError({
    // SAFETY: the signature holds `about` to the fields of the reason named.
    reason: { _tag, ...about } as never,
    message: `${_tag} ${JSON.stringify(about)}`,
  });
};
