// FileDrop: the zone of effect/ui/kit's FileDrop, drawn. A well with a dashed edge that centres
// what it holds: an icon, a line that says what it takes, and the trigger, a `Button`.

import type { Styled } from "../mechanism/style.ts";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as FileDrop from "effect/ui/kit/FileDrop";

import * as stylex from "@stylexjs/stylex";

import { corner, tones } from "../design/looks.ts";
import { color, device, font, layers, space } from "../design/tokens.stylex.ts";

export { FileDrop } from "effect/ui/kit/FileDrop";

/** What `FileDrop`'s view gets: its parts, and its state as plain values. */
export type FileDropParts = Component.Headless.Parts<typeof FileDrop.FileDrop>;

const s = stylex.create({
  // A dashed edge says files may be dropped here, where a solid one, or a shadow, says a surface.
  // It is the one border of the library, so it is a real one, which forced colors keep. The zone
  // sets the type of what it holds: the size of a control's text, quiet by weight and color.
  zone: {
    [layers.surface]: color.bgSubtle,
    boxSizing: "border-box",
    display: "grid",
    alignContent: "center",
    justifyItems: "center",
    gap: space.x3,
    minBlockSize: "10rem",
    paddingBlock: space.x6,
    paddingInline: space.x6,
    borderWidth: device.hair,
    borderStyle: "dashed",
    borderColor: color.borderStrong,
    backgroundColor: color.bgSubtle,
    color: color.fgMuted,
    fontSize: font.md,
    fontWeight: font.quiet,
    lineHeight: font.lineMd,
    textAlign: "center",
    textWrap: "balance",
  },
  // While files are dragged over it: a solid edge and a tint of the accent, which the eye finds
  // as the pointer brings them in.
  over: {
    borderStyle: "solid",
    borderColor: color.ring,
    backgroundColor: color.toneSoft,
    color: color.fg,
  },
  // A disabled zone still takes a drop, so the browser does not open the file: it keeps the
  // pointer, and says it takes nothing. Its edge fades to a hairline; the trigger inside dims
  // itself, so nothing dims twice.
  off: { borderColor: color.border, cursor: "not-allowed" },
});

/**
 * The `<div>` files are dropped on. It centres what it holds: put the trigger in it, as
 * `fileDrop.trigger(Button(h, { props: { disabled: fileDrop.disabled } }))`, and a line that
 * says what it takes. Its edge turns solid in the accent while files are dragged over it.
 */
export const FileDropRoot = <Msg>(
  h: Html.H<Msg>,
  fileDrop: Pick<FileDropParts, "root" | "dragOver" | "disabled">,
  options: Styled = {},
) =>
  fileDrop.root(
    h.div.attrs(
      stylex.attrs(
        s.zone,
        corner.card,
        fileDrop.dragOver && [tones.accent, s.over],
        fileDrop.disabled && s.off,
        options.style,
      ),
    ),
  );
