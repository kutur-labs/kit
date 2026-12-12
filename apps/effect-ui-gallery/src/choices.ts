// What the pages of checkboxes, radios and switches share: a mark with the label beside it and a
// caption under the label, and the heading of a group. The gallery's own markup, drawn with the
// package's `choice` and `field` looks as an app draws its own.
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import { choice, field } from "@kutur-kit/effect-ui/looks";
import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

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
  Style.on(h, "div", choice.row)
    .key(id)
    .children(
      mark,
      Style.on(h, "label", choice.label).attr("for", id).children(label),
      caption !== undefined && Style.on(h, "p", choice.caption).id(captionOf(id)).children(caption),
    );

/** The heading of a group of marks, which starts where they do. Name the group by its `id`. */
export const groupHeading = <Msg>(h: Html.H<Msg>, id: string, text: string) =>
  Style.on(h, "div", field.label).id(id).children(text);
