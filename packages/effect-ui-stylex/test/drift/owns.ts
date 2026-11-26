// A drift test lists the properties @effect/ui-kit's view writes inline on each part, and `writes`
// fails the type check where a list is not exactly what the part's family in `Owns`, in
// src/internal/owned.ts, says @effect/ui-kit writes. A property missing from the family is one the
// part's styles could set and lose to the inline style; a property the family has and
// @effect/ui-kit no longer writes makes `styled` reject it with a message that is no longer true.
// test/owned.test.ts checks that each family also lists every property that sets the same
// longhands. A Scene runs no mount, so what a mount writes in the browser is not checked here.
import type { Join } from "../../src/internal/join.ts";
import type { None, Owns } from "../../src/internal/owned.ts";

// Prefixed properties @effect/ui-kit writes inline that StyleX does not type, so no app's class
// sets them, each as the property that sets the same longhand.
type Unprefixed = { WebkitUserSelect: "userSelect" };

type Named<Property> = Property extends keyof Unprefixed ? Unprefixed[Property] : Property;

// The properties whose message in `Family` says @effect/ui-kit writes them inline.
type Written<Family> = {
  [
    Property in keyof Family & string
  ]: Family[Property] extends `@effect/ui-kit sets ${Property} inline on this part.${string}`
    ? Property
    : never;
}[keyof Family & string];

// A part's family: its entry in the component's `Owns`, and no property for a part without one.
type FamilyOf<Component extends keyof Owns, Part> = Part extends keyof Owns[Component]
  ? Owns[Component][Part]
  : None;

// The list as it is while it names exactly what the family says @effect/ui-kit writes, otherwise
// a message that names the fix.
type Checked<Family, List> =
  List extends ReadonlyArray<infer Property extends string>
    ? [Exclude<Named<Property>, Written<Family>>] extends [never]
      ? [Exclude<Written<Family>, Named<Property>>] extends [never]
        ? List
        : `The part's family in src/internal/owned.ts says @effect/ui-kit writes ${Join<Exclude<Written<Family>, Named<Property>>, " and ">} inline, and this list does not. If the view no longer writes it, take it out of the family, or the part out of Owns.`
      : `Add ${Join<Exclude<Named<Property>, Written<Family>>, " and ">} to the properties @effect/ui-kit writes in the part's family in src/internal/owned.ts, and map the part to that family in Owns. A prefixed name StyleX does not type goes in Unprefixed instead.`
    : never;

/**
 * `parts`, the properties @effect/ui-kit writes inline on each part of `Component`, each list
 * sorted. Fails the type check for a part whose list differs from what its family in
 * `Owns[Component]` says @effect/ui-kit writes; a part `Owns` leaves out writes nothing.
 */
export const writes =
  <Component extends keyof Owns>() =>
  <const Parts extends Readonly<Record<string, ReadonlyArray<string>>>>(
    parts: Parts &
      NoInfer<{ readonly [Part in keyof Parts]: Checked<FamilyOf<Component, Part>, Parts[Part]> }>,
  ): Readonly<Record<string, ReadonlyArray<string>>> =>
    Object.fromEntries(
      Object.entries<ReadonlyArray<string>>(parts).map(([part, properties]) => [
        part,
        [...properties].sort(),
      ]),
    );
