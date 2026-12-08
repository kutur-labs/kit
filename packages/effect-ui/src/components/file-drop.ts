// FileDrop: the zone of effect/ui/kit's FileDrop, drawn. A well with a dashed edge that centres
// what it holds: an icon, a line that says what it takes, and the trigger, a `Button`.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiFileDrop from "effect/ui/kit/FileDrop";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { root } from "./file-drop.css.ts";

export { FileDrop } from "effect/ui/kit/FileDrop";

/** What `FileDrop`'s view gets: its parts, and its state as plain values. */
export type FileDropParts = Component.Headless.Parts<typeof UiFileDrop.FileDrop>;

/**
 * The `<div>` files are dropped on. It centres what it holds: put the trigger in it, as
 * `fileDrop.trigger(Button(h, { props: { disabled: fileDrop.disabled } }))`, and a line that
 * says what it takes. Its edge turns solid in the accent while files are dragged over it.
 */
export const FileDropRoot = <Msg>(
  h: Html.H<Msg>,
  fileDrop: Pick<FileDropParts, "root" | "dragOver" | "disabled">,
  options: Recipe.Options<typeof root, "over" | "disabled"> = {},
) =>
  Style.on(h, "div", root, {
    props: { over: fileDrop.dragOver, disabled: fileDrop.disabled },
    override: options.style,
    part: fileDrop.root,
  });
