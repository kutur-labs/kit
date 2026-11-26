import type { CheckedLayers, StatelessPart } from "./internal/part.ts";
import type { PartReads, Supported, Typed } from "./internal/supported.ts";
import type { Avatar, AvatarImg, AvatarSpan } from "@effect/ui-kit/Avatar";
import type * as Component from "@effect/ui/Component";

import { staticSlot, withClass } from "./internal/styled.ts";

/**
 * Styles for each part of an Avatar. @effect/ui-kit writes no state on them: the view draws the
 * image only once it has loaded and the fallback only while it shows. For a look that follows the
 * load, read `imageLoadingStatus` from the parts object in the view and add your own `sx(...)` to
 * the builder, which wins over the part's styles.
 */
export interface Styles {
  /** The `<span>` around the image and the fallback. Give it the avatar's size and shape. */
  readonly root?: StatelessPart;
  /** The `<img>`, drawn once its source has loaded. */
  readonly image?: StatelessPart;
  /**
   * The `<span>` with the initials or an icon, drawn while the image is not loaded and the
   * `fallbackDelay` has passed.
   */
  readonly fallback?: StatelessPart;
}

// Everything this module reads from @effect/ui-kit's Avatar, which `Supported` checks the
// installed one still has: the parts it wraps, each applied to one builder of the part's own type.
type Reads = Readonly<{
  Parts: PartReads<
    Styles,
    Readonly<{
      root: Typed<AvatarSpan<never>>;
      image: Typed<AvatarImg<never>>;
      fallback: Typed<AvatarSpan<never>>;
    }>
  >;
}>;

type Has = Readonly<{ Parts: Component.Headless.Parts<typeof Avatar> }>;

/**
 * Styles objects applied in order after the ones in `Before`, each checked against `Styles`, the
 * properties its parts cannot set and every styles object before it.
 */
export type Layers<
  List extends ReadonlyArray<Styles>,
  Before extends ReadonlyArray<Styles> = [],
> = CheckedLayers<List, Styles, "Avatar", Before>;

/**
 * `Avatar` whose parts add their styles as one class on the builder they get. Call it once at
 * module scope and use the result as you would `Avatar` in a view. Keep `Avatar` itself for what
 * names the component, such as `Story.parts`. Pass several styles objects to layer them: later
 * ones win property by property.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  avatar: Supported<"Avatar", Has, Reads, typeof Avatar>,
  ...layers: Layers<List>
) => {
  const root = staticSlot(layers, (styles: Styles) => styles.root);
  const image = staticSlot(layers, (styles: Styles) => styles.image);
  const fallback = staticSlot(layers, (styles: Styles) => styles.fallback);

  return <Msg, RV = never, RF = never>(
    h: Parameters<typeof Avatar<Msg, RV, RF>>[0],
    options: Parameters<typeof Avatar<Msg, RV, RF>>[1],
  ): ReturnType<typeof Avatar<Msg, RV, RF>> =>
    avatar(h, {
      ...options,
      view: (parts) =>
        options.view({
          ...parts,
          root: (element) => parts.root(withClass(element, root)),
          image: (element) => parts.image(withClass(element, image)),
          fallback: (element) => parts.fallback(withClass(element, fallback)),
        }),
    });
};
