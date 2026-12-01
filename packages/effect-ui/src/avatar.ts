// Avatar: the elements of @effect/ui-kit's Avatar, drawn. A circle as tall as a control of the
// size around it, so an avatar lines up with the buttons and fields in its row.

import type { Size } from "./looks.ts";
import type { View } from "@effect/ui";
import type { Avatar } from "@effect/ui-kit/Avatar";
import type * as Component from "@effect/ui/Component";
import type { Html } from "@effect/ui/html";
import type { Not, Styled } from "@kutur-kit/effect-ui-stylex/style";

import * as stylex from "@stylexjs/stylex";

import { sizes } from "./looks.ts";
import { box, color, font, radius, shadow, size, space } from "./tokens.stylex.ts";

export { Avatar } from "@effect/ui-kit/Avatar";

/** What `Avatar`'s view gets: its parts, and the image's `imageLoadingStatus`. */
export type AvatarParts = Component.Headless.Parts<typeof Avatar>;

// How far an avatar in a stack overlaps the one before it, and the gap cut around it.
const overlap = `calc(${size.drawn} / 4)`;

const s = stylex.create({
  // A circle that clips its picture. Its edge is a field's: a hairline of shadow, which keeps a
  // pale picture apart from the page, with a drop and a glow. Forced colors drop shadows, so
  // there an outline inside the box is the edge.
  root: {
    boxSizing: "border-box",
    position: "relative",
    display: "inline-flex",
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
    inlineSize: size.drawn,
    blockSize: size.drawn,
    overflow: "hidden",
    borderRadius: radius.full,
    outlineColor: "CanvasText",
    outlineOffset: -1,
    outlineStyle: { default: "none", "@media (forced-colors: active)": "solid" },
    outlineWidth: 1,
    backgroundColor: color.bgHover,
    boxShadow: shadow.edge,
    color: color.fg,
    fontFamily: font.sans,
    verticalAlign: "middle",
    userSelect: "none",
  },
  // In an `AvatarGroup`: each overlaps the one before it, which a mask cuts back around it, so the
  // gap between two shows whatever lies behind the group. The last is whole.
  stacked: {
    marginInline: { default: `calc(-1 * ${overlap}) 0`, ":first-child": 0 },
    maskImage: {
      default: `radial-gradient(circle at calc(100% + ${size.drawn} / 2 - ${overlap}) 50%, transparent calc(${size.drawn} / 2 + 2px), #000 calc(${size.drawn} / 2 + 2.5px))`,
      ":dir(rtl)": `radial-gradient(circle at calc(${overlap} - ${size.drawn} / 2) 50%, transparent calc(${size.drawn} / 2 + 2px), #000 calc(${size.drawn} / 2 + 2.5px))`,
      ":last-child": "none",
    },
  },
  // Fills the circle whatever the picture's shape: a wide one is cropped, not squeezed.
  image: { display: "block", inlineSize: "100%", blockSize: "100%", objectFit: "cover" },
  // Initials or an icon, centred, at the size of the text of the controls beside it.
  fallback: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    color: color.fg,
    fontSize: box.font,
    fontWeight: font.medium,
    lineHeight: box.line,
  },
  group: { display: "inline-flex", alignItems: "center", gap: space.x2 },
  // The group draws the overlap, so its avatars stand side by side.
  overlapping: { gap: 0 },
});

/** What `AvatarRoot` takes. */
export type AvatarRootOptions = Styled<Not<"overflow">> &
  Readonly<{
    /** Left out, the size around the avatar, and `md` on a page: 28, 36 or 44px. */
    size?: Size | undefined;
    /** Overlaps the avatar before it in an `AvatarGroup` with `stacked`. */
    stacked?: boolean | undefined;
  }>;

/** The `<span>` around the picture and the fallback: a circle as tall as a control. */
export const AvatarRoot = <Msg>(
  h: Html.H<Msg>,
  avatar: Pick<AvatarParts, "root">,
  options: AvatarRootOptions = {},
) =>
  avatar.root(
    h.span.attrs(
      stylex.attrs(
        s.root,
        options.size !== undefined && sizes[options.size],
        options.stacked === true && s.stacked,
        options.style,
      ),
    ),
  );

/**
 * The `<img>`, once its source has loaded, filling the circle. `undefined` until then. Give it
 * an `alt`, empty where a name beside the avatar says who it is.
 */
export const AvatarImage = <Msg>(
  h: Html.H<Msg>,
  avatar: Pick<AvatarParts, "image">,
  options: Styled = {},
) => avatar.image(h.img.attrs(stylex.attrs(s.image, options.style)));

/**
 * The `<span>` with initials or an icon, while the picture has not loaded. `undefined` while it
 * waits out `fallbackDelay` and once the picture shows.
 */
export const AvatarFallback = <Msg>(
  h: Html.H<Msg>,
  avatar: Pick<AvatarParts, "fallback">,
  options: Styled = {},
) => avatar.fallback(h.span.attrs(stylex.attrs(s.fallback, options.style)));

/**
 * The whole avatar: the picture in a circle, or `fallback` until it loads. With `label` the
 * avatar is an image of that name; without one, it says nothing, for an avatar beside the name
 * it stands for.
 */
export const AvatarContent = <Msg, R = never>(
  h: Html.H<Msg>,
  avatar: Pick<AvatarParts, "root" | "image" | "fallback">,
  options: AvatarRootOptions &
    Readonly<{
      /** Who the avatar is. Left out, the avatar is hidden from screen readers. */
      label?: string | undefined;
      /** Initials, or an icon. */
      fallback: string | View.Content<Msg, R>;
    }>,
) => {
  const { label, fallback, ...root } = options;

  return AvatarRoot(h, avatar, root)
    .attrs(label === undefined ? { "aria-hidden": "true" } : { role: "img", "aria-label": label })
    .children(
      AvatarImage(h, avatar)?.attr("alt", ""),
      AvatarFallback(h, avatar)?.attr("aria-hidden", "true").children(fallback),
    );
};

/**
 * A `<div>` that lays avatars in a row, a gap apart; with `stacked`, each overlaps the one before
 * it. Pass `stacked` to each `AvatarRoot` in it too.
 */
export const AvatarGroup = <Msg>(
  h: Html.H<Msg>,
  options: Styled & Readonly<{ stacked?: boolean | undefined }> = {},
) => h.div.attrs(stylex.attrs(s.group, options.stacked === true && s.overlapping, options.style));
