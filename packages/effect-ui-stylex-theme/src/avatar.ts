// @effect/ui-kit's Avatar, styled by the theme, with `restyle`.
import { Avatar as UiAvatar } from "@effect/ui-kit/Avatar";
import { AvatarStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

import { themed } from "./internal/themed.ts";
import { color, fontSize, fontWeight, lineHeight, size } from "./tokens.stylex.ts";

const styles = stylex.create({
  // A circle as tall as a button, so the two line up in a row. The hairline keeps a pale image
  // apart from the page, and is the edge forced colors draw around the fallback, whose fill they
  // drop. It clips the image to the circle.
  root: {
    display: "inline-flex",
    flexShrink: 0,
    boxSizing: "border-box",
    inlineSize: size.control,
    blockSize: size.control,
    overflow: "hidden",
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.border,
    borderRadius: 9999,
    backgroundColor: color.subtle,
    verticalAlign: "middle",
    userSelect: "none",
  },
  // Fills the circle whatever the picture's shape.
  image: { inlineSize: "100%", blockSize: "100%", objectFit: "cover" },
  // Initials or an icon, centred.
  fallback: {
    display: "flex",
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    color: color.text,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    lineHeight: lineHeight.sm,
  },
});

// A circle with the picture, or initials on the subtle fill until it has loaded.
const look = {
  root: styles.root,
  image: styles.image,
  fallback: styles.fallback,
} satisfies AvatarStyle.Styles;

// `Avatar`'s call signature, as @effect/ui-kit types a function that wraps a component. Named, so
// that this package's declarations follow the installed @effect/ui-kit and do not spell out the
// props and events of the one it was built with.
type Call = <Msg, RV = never, RF = never>(
  h: Parameters<typeof UiAvatar<Msg, RV, RF>>[0],
  options: Parameters<typeof UiAvatar<Msg, RV, RF>>[1],
) => ReturnType<typeof UiAvatar<Msg, RV, RF>>;

const restyle = <const List extends ReadonlyArray<AvatarStyle.Styles>>(
  ...layers: AvatarStyle.Layers<List, [typeof look]>
): Call => AvatarStyle.styled(UiAvatar, look, ...layers);

/**
 * @effect/ui-kit's `Avatar`, styled by the theme: call it in a view as you would `Avatar`, and
 * keep `Avatar` from `@effect/ui-kit` for what names the component. A circle as tall as a button,
 * with the picture or, until it has loaded, the fallback's initials. For another size, layer
 * `inlineSize` and `blockSize` on `root`.
 */
export const Avatar = themed(restyle, {});
