/**
 * What this package refuses, as errors to match: `Predicate.isTagged`, `Effect.catchTag` or
 * `instanceof` (which is false across two copies of the package: match by `_tag` where two may
 * meet).
 *
 * A style module throws the first four when it runs, in Node, in Vitest and in a build alike.
 * The others are a build's: the Vite plugin and the `strict-css` command print each with the
 * code in `codes`. `Style.StyleViolation` is the runtime's, and is in `Style`.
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
   */
  InvalidValue,
  /**
   * A declaration that can never draw.
   *
   * @since 0.1.0
   */
  Unreachable,
  /**
   * A theme whose value reads the property it sets.
   *
   * @since 0.1.0
   */
  SelfReference,
  /**
   * Two contents under one name.
   *
   * @since 0.1.0
   */
  Clash,
  /**
   * A style module, or a module it imports, threw when it ran.
   *
   * @since 0.1.0
   */
  ModuleThrew,
  /**
   * An export that holds both a compiled value and a build-time one.
   *
   * @since 0.1.0
   */
  MixedExport,
  /**
   * A module that is no style module imports a name a compiled style module does not have.
   *
   * @since 0.1.0
   */
  BuildOnlyImport,
  /**
   * A module that is no style module imports an authoring module as a value.
   *
   * @since 0.1.0
   */
  AuthoringInBundle,
  /**
   * A style module first met after the build named its classes.
   *
   * @since 0.1.0
   */
  NotScanned,
  /**
   * A build with short names that cannot know the names its stylesheet has.
   *
   * @since 0.1.0
   */
  NamesMissing,
  /**
   * A short class that another stylesheet of the build has a rule for.
   *
   * @since 0.1.0
   */
  NameTaken,
  /**
   * A library's manifest that this package cannot read.
   *
   * @since 0.1.0
   */
  ManifestInvalid,
  /**
   * A package of compiled style modules that the build was not told of.
   *
   * @since 0.1.0
   */
  LibraryNotListed,
  /**
   * An export that is text made of looks' classes, and no look.
   *
   * @since 0.1.0
   */
  LookAsText,
  /**
   * The code a diagnostic prints for each refusal, by tag.
   *
   * @since 0.1.0
   */
  codes,
  /**
   * What a style module throws when it runs.
   *
   * @since 0.1.0
   */
  type Thrown,
  /**
   * What a build refuses.
   *
   * @since 0.1.0
   */
  type Refusal,
} from "./internal/errors.ts";
