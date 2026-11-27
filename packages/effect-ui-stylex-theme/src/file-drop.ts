// @effect/ui-kit's FileDrop, styled by the theme, with `restyle`.
import { FileDrop as UiFileDrop } from "@effect/ui-kit/FileDrop";
import { FileDropStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

import { base } from "./internal/base.ts";
import { field } from "./internal/field.ts";
import { themed } from "./internal/themed.ts";
import { color, fontSize, lineHeight, radius, space } from "./tokens.stylex.ts";

const styles = stylex.create({
  // Centres the trigger and the text beside it. That text says what the zone takes, so it is
  // drawn as a description; the trigger keeps a button's own color and size.
  zone: {
    display: "grid",
    alignContent: "center",
    justifyItems: "center",
    gap: space.xs,
    minBlockSize: "7rem",
    padding: space.lg,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: color.control,
    borderRadius: radius.panel,
    backgroundColor: color.surface,
    color: color.muted,
    fontSize: fontSize.sm,
    lineHeight: lineHeight.sm,
    textAlign: "center",
  },
  dragOver: { borderStyle: "solid", borderColor: color.accent },
  // A disabled zone still takes a drop, so the browser does not open the file: it keeps the
  // pointer. Its edge fades to a hairline; the trigger inside dims itself, so nothing dims twice.
  off: { borderColor: color.border, cursor: "not-allowed" },
});

// A dashed zone around a button, whose edge turns solid in the accent while files are dragged
// over it.
const look = {
  root: (state) => [styles.zone, state.dragOver && styles.dragOver, state.disabled && styles.off],
  trigger: (state) => [
    base.button,
    base.focusRing,
    field.ring,
    state.disabled && base.disabledButton,
  ],
} satisfies FileDropStyle.Styles;

// `FileDrop`'s call signature, as @effect/ui-kit types a function that wraps a component. Named,
// so that this package's declarations follow the installed @effect/ui-kit and do not spell out
// the props and events of the one it was built with.
type Call = <Msg, RV = never, RF = never>(
  h: Parameters<typeof UiFileDrop<Msg, RV, RF>>[0],
  options: Parameters<typeof UiFileDrop<Msg, RV, RF>>[1],
) => ReturnType<typeof UiFileDrop<Msg, RV, RF>>;

const restyle = <const List extends ReadonlyArray<FileDropStyle.Styles>>(
  ...layers: FileDropStyle.Layers<List, [typeof look]>
): Call => FileDropStyle.styled(UiFileDrop, look, ...layers);

/**
 * @effect/ui-kit's `FileDrop`, styled by the theme: call it in a view as you would `FileDrop`, and
 * keep `FileDrop` from `@effect/ui-kit` for what names the component. The root is a dashed zone
 * that centres what you put in it: the trigger, a button like any other, and text of yours that
 * says what the zone takes, which it draws muted.
 */
export const FileDrop = themed(restyle, {});
