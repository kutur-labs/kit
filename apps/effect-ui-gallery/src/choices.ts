// What the pages of checkboxes, radios and switches share: a mark with the label beside it and a
// caption under the label, and the heading of a group. The gallery's own markup, drawn with the
// library's `choice` and `field` looks as an app draws its own.
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import { choice, field } from "@kutur-kit/effect-ui-stylex/looks";
import * as stylex from "@stylexjs/stylex";

/** One mark of a choice page: `id` is the mark's, which its label points at. */
export type Choice<Msg> = Readonly<{
  id: string;
  mark: View.Content<Msg, never>;
  label: string;
  /** A line under the label, which the mark is described by: pass `aria-describedby` on it. */
  caption?: string | undefined;
}>;

/** The id of a choice's caption, for the mark's `aria-describedby`. */
export const captionOf = (id: string) => `${id}-caption`;

/** A mark, its label beside it and its caption under the label, as tall as a control. */
export const choiceRow = <Msg>(h: Html.H<Msg>, { id, mark, label, caption }: Choice<Msg>) =>
  h.div
    .key(id)
    .attrs(stylex.attrs(choice.row))
    .children(
      mark,
      h.label.attrs({ for: id, ...stylex.attrs(choice.label) }).children(label),
      caption !== undefined &&
        h.p.attrs({ id: captionOf(id), ...stylex.attrs(choice.caption) }).children(caption),
    );

/** The heading of a group of marks, which starts where they do. Name the group by its `id`. */
export const groupHeading = <Msg>(h: Html.H<Msg>, id: string, text: string) =>
  h.div.attrs({ id, ...stylex.attrs(field.label) }).children(text);
