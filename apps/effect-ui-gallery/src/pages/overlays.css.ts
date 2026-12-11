// A style module: what the pages of the overlays lay their demos out with, and the overrides
// they show.
import { surface } from "@kutur-kit/effect-ui/looks";
import { color, font, pill, space, textSize, type } from "@kutur-kit/effect-ui/tokens";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Surface from "@kutur-kit/strict-css/Surface";

import { root as navigationRoot } from "@kutur-kit/effect-ui/navigation-menu.css";

// A sheet across a wide screen keeps its content to a reading width, centred.
const narrow = Look.make({ justifySelf: "center", inlineSize: "100%", maxInlineSize: "32rem" });

export const drawers = {
  narrow,
  // Three amounts side by side, as wide as each other.
  options: Look.merge(
    narrow,
    Look.make({
      display: "grid",
      gap: space.x2,
      gridTemplateColumns: Css.tracks([Css.minmax(0, "1fr")], 3),
    }),
  ),
  outline: Look.make({
    display: "grid",
    gap: space.x1,
    marginBlock: 0,
    marginInline: 0,
    paddingBlock: 0,
    paddingInline: 0,
    listStyleType: "none",
  }),
};

export const previews = {
  text: Look.make({
    marginBlock: 0,
    marginInline: 0,
    maxInlineSize: "34rem",
    color: color.fg,
    fontSize: textSize.lg,
    lineHeight: font.lineLg,
    textWrapStyle: "pretty",
  }),
  // A face, its name and handle beside it, the bio and a line of what it is known by under them.
  card: Look.make({ display: "grid", gap: space.x3, inlineSize: "17rem" }),
  who: Look.make({ display: "flex", alignItems: "center", gap: space.x3 }),
  face: Look.merge(
    Surface.own({ name: "avatarState", fill: color.bgHover, ink: color.fgMuted }),
    Look.make({
      display: "grid",
      placeItems: "center",
      inlineSize: space.x10,
      blockSize: space.x10,
      flexShrink: 0,
      borderRadius: pill,
      fontSize: textSize.sm,
      fontWeight: font.semibold,
    }),
  ),
  names: Look.make({ display: "grid" }),
  meta: Look.make({ color: color.fgMuted, fontSize: textSize.sm, fontWeight: type.quiet }),
};

export const tooltips = {
  // The keys of a shortcut, apart from the label. Not faded: the build reads text an opacity
  // fades over each surface, and the tooltip's own fill is none of them.
  keys: Look.make({ marginInlineStart: space.x2 }),
  toolbar: Look.make({ display: "flex", gap: space.x1 }),
};

export const menubars = {
  demo: Look.make({ display: "grid", justifyItems: "center", gap: space.x4 }),
};

export const navs = {
  // A column of links needs a width of its own.
  sidebar: Part.override(Recipe.part(navigationRoot), Look.make({ inlineSize: "13rem" })),
  header: Look.merge(
    surface.card,
    Look.make({
      display: "flex",
      flexWrap: "wrap",
      alignItems: "center",
      gap: space.x4,
      inlineSize: "100%",
      maxInlineSize: "40rem",
      paddingBlock: space.x2,
      paddingInlineStart: space.x4,
      paddingInlineEnd: space.x2,
    }),
  ),
  brand: Look.make({
    marginBlock: 0,
    marginInline: 0,
    fontSize: textSize.md,
    fontWeight: font.semibold,
    lineHeight: font.lineMd,
  }),
  grow: Part.override(Recipe.part(navigationRoot), Look.make({ flexGrow: 1 })),
  actions: Look.make({ display: "flex", gap: space.x2 }),
};
