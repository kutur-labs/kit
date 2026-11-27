/**
 * A themed component: what `restyle` returns when it gets no layer, which is @effect/ui-kit's
 * component styled by the theme, with `restyle` itself and the component's helpers as members.
 */
export type Themed<
  Restyle extends (...layers: never) => object,
  Helpers = unknown,
> = ReturnType<Restyle> &
  Readonly<{
    /**
     * The component with your styles objects layered over the theme's, part by part: later ones
     * win property by property, and each is checked against the theme's and the ones before it,
     * as the core's `styled` checks its own. Call it once at module scope and use the result as
     * you would the component. Write a layer kept apart from the call with `satisfies` and the
     * component's `Styles` from `@kutur-kit/effect-ui-stylex`, such as `ButtonStyle.Styles`.
     */
    restyle: Restyle;
  }> &
  Readonly<Helpers>;

/**
 * The themed component of a module: `restyle()` with `restyle` and `helpers` as its members. Call
 * it once per component, at module scope.
 */
export const themed = <Restyle extends () => object, const Helpers extends object>(
  restyle: Restyle,
  helpers: Helpers,
): Themed<Restyle, Helpers> =>
  // SAFETY: `restyle()` is what `ReturnType<Restyle>` names, and Object.assign adds the members.
  Object.assign(restyle(), { restyle }, helpers) as Themed<Restyle, Helpers>;
