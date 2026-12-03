// ToggleGroup: the elements of effect/ui/kit's ToggleGroup, drawn. Each takes the view's `h` and
// the parts `ToggleGroup` hands its view, applies its own part and returns the builder.

import type { Caps, Size, Tone } from "../design/looks.ts";
import type { Not, Styled } from "../mechanism/style.ts";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as ToggleGroup from "effect/ui/kit/ToggleGroup";

import * as stylex from "@stylexjs/stylex";

import { control, focus, pressed, segments, sizes, tones, variants } from "../design/looks.ts";

export { ToggleGroup } from "effect/ui/kit/ToggleGroup";

/** What `ToggleGroup`'s view gets: its parts, and its state as plain values. */
export type ToggleGroupParts = Component.Headless.Parts<typeof ToggleGroup.ToggleGroup>;

/** One item, as the group's `items` hold it. */
export type ToggleGroupItem = Readonly<{ value: string; disabled?: boolean | undefined }>;

/**
 * The `<div role="group">` around the items: a well as tall as a control, with the items inside
 * it in a row, or a column when the group is vertical. Name it with `aria-label`.
 */
export const ToggleGroupRoot = <Msg>(
  h: Html.H<Msg>,
  toggleGroup: Pick<ToggleGroupParts, "root" | "orientation">,
  options: Styled<Not<"boxShadow">> &
    Readonly<{
      /** Left out, the size around the group, and `md` on a page. */
      size?: Size | undefined;
    }> = {},
) =>
  toggleGroup.root(
    h.div.attrs(
      stylex.attrs(
        segments.well,
        toggleGroup.orientation === "vertical" && segments.vertical,
        options.size !== undefined && sizes[options.size],
        options.style,
      ),
    ),
  );

/**
 * One item, a `<button>` that `item` is the one of the group's `items` it draws: a segment of
 * the well, its label quiet while it is not pressed and raised out of the well while it is. The
 * focus ring is drawn inside it, where the next segment would cover one outside.
 */
export const ToggleGroupItem = <Msg>(
  h: Html.H<Msg>,
  toggleGroup: Pick<ToggleGroupParts, "item" | "value" | "disabled">,
  item: ToggleGroupItem,
  options: Styled<Not<"boxShadow">> &
    Readonly<{
      /** `neutral` (default), or the tone a pressed item's label takes. */
      tone?: Tone | undefined;
      /** Which ends hold an icon. Name an icon alone with `aria-label`. */
      icon?: Caps | undefined;
    }> = {},
) => {
  const isPressed = toggleGroup.value.includes(item.value);

  return toggleGroup.item({
    element: h.button.attrs(
      stylex.attrs(
        focus.ring,
        control.base,
        segments.item,
        options.icon !== undefined && segments[options.icon],
        tones[options.tone ?? "neutral"],
        isPressed ? [variants.outline, pressed.segment] : [variants.ghost, segments.off],
        // After the variant, whose outline is the ring under forced colors: inside there too.
        focus.inside,
        (toggleGroup.disabled || item.disabled === true) && control.disabled,
        options.style,
      ),
    ),
    value: item.value,
  });
};
