/**
 * What this package refuses, as errors to match: `Predicate.isTagged`, `Effect.catchTag` or
 * `instanceof` (which is false across two copies of the package: match by `_tag` where two may
 * meet).
 *
 * A style module throws the first six when it runs, in Node, in Vitest and in a build alike.
 * The others are a build's, kept for the compiler: each has a code in `codes`.
 * `StyleError` is the runtime's, and is a module of its own.
 *
 * ```ts
 * import * as Refusal from "@kutur-kit/strict-css/Refusal"
 *
 * try {
 *   Look.make(input)
 * } catch (cause) {
 *   if (cause instanceof Refusal.InvalidValue) report(cause.where, cause.takes)
 * }
 * ```
 *
 * @since 0.1.0
 */

export {
  /**
   * A value its key or its constructor does not take.
   *
   * @since 0.1.0
   * @category errors
   */
  InvalidValue,
  /**
   * A declaration that can never draw.
   *
   * @since 0.1.0
   * @category errors
   */
  Unreachable,
  /**
   * A theme whose value reads the property it sets.
   *
   * @since 0.1.0
   * @category errors
   */
  SelfReference,
  /**
   * Two contents under one name.
   *
   * @since 0.1.0
   * @category errors
   */
  Clash,
  /**
   * Two branches of a property, or two rules of a recipe, of which neither says more. The types
   * refuse the same; this is what a cast or JavaScript meets.
   *
   * @since 0.1.0
   * @category errors
   */
  Ambiguous,
  /**
   * A recipe whose variants decide one key in more combinations than a table holds.
   *
   * @since 0.1.0
   * @category errors
   */
  TooManyRows,
  /**
   * A key a contract refuses a caller, drawn with a token any element around it can theme.
   *
   * @since 0.1.0
   * @category errors
   */
  Exposed,
  /**
   * A style module, or a module it imports, threw when it ran.
   *
   * @since 0.1.0
   * @category errors
   */
  ModuleThrew,
  /**
   * An export that holds both a compiled value and a build-time one.
   *
   * @since 0.1.0
   * @category errors
   */
  MixedExport,
  /**
   * A module that is no style module imports a name a compiled style module does not have.
   *
   * @since 0.1.0
   * @category errors
   */
  BuildOnlyImport,
  /**
   * A module that is no style module imports an authoring module as a value.
   *
   * @since 0.1.0
   * @category errors
   */
  AuthoringInBundle,
  /**
   * A style module first met after the build named its classes.
   *
   * @since 0.1.0
   * @category errors
   */
  NotScanned,
  /**
   * A build with short names that cannot know the names its stylesheet has.
   *
   * @since 0.1.0
   * @category errors
   */
  NamesMissing,
  /**
   * A short class that another stylesheet of the build has a rule for.
   *
   * @since 0.1.0
   * @category errors
   */
  NameTaken,
  /**
   * A library's manifest that this package cannot read.
   *
   * @since 0.1.0
   * @category errors
   */
  ManifestInvalid,
  /**
   * A package of compiled style modules that the build was not told of.
   *
   * @since 0.1.0
   * @category errors
   */
  LibraryNotListed,
  /**
   * An export that is text made of looks' classes, and no look.
   *
   * @since 0.1.0
   * @category errors
   */
  LookAsText,
  /**
   * An export no literal can hold as the style module made it: an object that holds itself, one
   * with a symbol for a key, one nested past 64 levels, a member whose getter throws, and an
   * export named `then`.
   *
   * @since 0.1.0
   * @category errors
   */
  NotKept,
  /**
   * A surface written as another is, at another place: the same definition, whatever its
   * label. Import that one.
   *
   * @since 0.1.0
   * @category errors
   */
  DuplicateSurface,
  /**
   * A token group written as another is at another place of one package: under its label, which
   * makes the two one group; or, for a group no theme sets (`Token.consts`, `Surface.ground`),
   * whatever its label. Import that one.
   *
   * @since 0.1.0
   * @category errors
   */
  DuplicateGroup,
  /**
   * One contract key given to `Part.make` at two places of one package, which makes the two one
   * component. Give each its own key, or make the second with `Part.also`.
   *
   * @since 0.1.0
   * @category errors
   */
  DuplicateKey,
  /**
   * Two overrides of the same classes that state apart (`on`, a `Contrast` statement), which an
   * element drawn with either cannot tell apart.
   *
   * @since 0.1.0
   * @category errors
   */
  OverridesAlike,
  /**
   * The code a diagnostic prints for each refusal, by tag.
   *
   * @since 0.1.0
   * @category errors
   */
  codes,
  /**
   * What a style module throws when it runs.
   *
   * @since 0.1.0
   * @category errors
   */
  type Thrown,
  /**
   * What a build refuses.
   *
   * @since 0.1.0
   * @category errors
   */
  type Refusal,
} from "./internal/errors.ts";
