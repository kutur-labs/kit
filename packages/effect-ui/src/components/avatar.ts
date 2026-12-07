// Avatar: the elements of effect/ui/kit's Avatar, drawn. A circle as tall as a control of the
// size around it, so an avatar lines up with the buttons and fields in its row.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiAvatar from "effect/ui/kit/Avatar";
import type * as View from "effect/ui/View";

import * as Style from "@kutur-kit/strict-css/Style";

import { fallback, group, image, root } from "./avatar.css.ts";

export { Avatar } from "effect/ui/kit/Avatar";

/** What `Avatar`'s view gets: its parts, and the image's `imageLoadingStatus`. */
export type AvatarParts = Component.Headless.Parts<typeof UiAvatar.Avatar>;

/** What `AvatarRoot` takes: a `size`, `stacked` in a stacked group, and an override. */
export type AvatarRootOptions = Recipe.Options<typeof root>;

/** The `<span>` around the picture and the fallback: a circle as tall as a control. */
export const AvatarRoot = <Msg>(
  h: Html.H<Msg>,
  avatar: Pick<AvatarParts, "root">,
  options: AvatarRootOptions = {},
) =>
  Style.on(h, "span", root, {
    props: { size: options.size, stacked: options.stacked },
    override: options.style,
    part: avatar.root,
  });

/**
 * The `<img>`, once its source has loaded, filling the circle. `undefined` until then. Give it
 * an `alt`, empty where a name beside the avatar says who it is.
 */
export const AvatarImage = <Msg>(
  h: Html.H<Msg>,
  avatar: Pick<AvatarParts, "image">,
  options: Recipe.Options<typeof image> = {},
) => Style.on(h, "img", image, { override: options.style, part: avatar.image });

/**
 * The `<span>` with initials or an icon, while the picture has not loaded. `undefined` while it
 * waits out `fallbackDelay` and once the picture shows.
 */
export const AvatarFallback = <Msg>(
  h: Html.H<Msg>,
  avatar: Pick<AvatarParts, "fallback">,
  options: Recipe.Options<typeof fallback> = {},
) => Style.on(h, "span", fallback, { override: options.style, part: avatar.fallback });

/**
 * The whole avatar: the picture in a circle, or `fallback` until it loads. With `label` the
 * avatar is an image of that name; without one, it says nothing, for an avatar beside the name
 * it stands for.
 */
export const AvatarContent = <Msg, R = never>(
  h: Html.H<Msg>,
  avatar: Pick<AvatarParts, "root" | "image" | "fallback">,
  options: AvatarRootOptions & {
    /** Who the avatar is. Left out, the avatar is hidden from screen readers. */
    readonly label?: string | undefined;
    /** Initials, or an icon. */
    readonly fallback: string | View.Content<Msg, R>;
  },
) =>
  AvatarRoot(h, avatar, options)
    .attrs(
      options.label === undefined
        ? { "aria-hidden": "true" }
        : { role: "img", "aria-label": options.label },
    )
    .children(
      AvatarImage(h, avatar)?.attr("alt", ""),
      AvatarFallback(h, avatar)?.attr("aria-hidden", "true").children(options.fallback),
    );

/**
 * A `<div>` that lays avatars in a row, a gap apart; with `stacked`, each overlaps the one before
 * it. Pass `stacked` to each `AvatarRoot` in it too.
 */
export const AvatarGroup = <Msg>(h: Html.H<Msg>, options: Recipe.Options<typeof group> = {}) =>
  Style.on(h, "div", group, { props: { stacked: options.stacked }, override: options.style });
