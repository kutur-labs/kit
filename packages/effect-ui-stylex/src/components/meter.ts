// Meter: the elements of effect/ui/kit's Meter, drawn: a label and the value on one line, over a
// thin round track the indicator fills in a tone.

import type { Size, Tone } from "../design/looks.ts";
import type { Not, Styled } from "../mechanism/style.ts";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as Meter from "effect/ui/kit/Meter";
import type * as View from "effect/ui/View";

import * as stylex from "@stylexjs/stylex";

import { bar, sizes, tones } from "../design/looks.ts";

export { Meter } from "effect/ui/kit/Meter";

/** What `Meter`'s view gets: its parts, its `percentage` and its `valueText`. */
export type MeterParts = Component.Headless.Parts<typeof Meter.Meter>;

/** What a bar's root takes: the tone its indicator fills in and the size of its text. */
export type BarOptions = Styled &
  Readonly<{
    /** `accent` when left out; `danger` for a value that warns. */
    tone?: Tone | undefined;
    /** Left out, the size around the bar, and `md` on a page. It sets the text's size. */
    size?: Size | undefined;
  }>;

/**
 * Properties effect/ui/kit writes inline on an indicator, after the class: its width, its
 * height and its start.
 */
export type Measured = Not<
  | "width"
  | "height"
  | "inlineSize"
  | "blockSize"
  | "insetInline"
  | "insetInlineStart"
  | "left"
  | "right"
>;

/** The `<div role="meter">` around the other parts. */
export const MeterRoot = <Msg>(
  h: Html.H<Msg>,
  meter: Pick<MeterParts, "root">,
  options: BarOptions = {},
) =>
  meter.root(
    h.div.attrs(
      stylex.attrs(
        bar.root,
        tones[options.tone ?? "accent"],
        options.size !== undefined && sizes[options.size],
        options.style,
      ),
    ),
  );

/** The `<span>` that names the meter, at the start of its line. */
export const MeterLabel = <Msg>(
  h: Html.H<Msg>,
  meter: Pick<MeterParts, "label">,
  options: Styled = {},
) => meter.label(h.span.attrs(stylex.attrs(bar.label, options.style)));

/** The `<span>` with the value's text, which effect/ui/kit writes, at the end of the label's line. */
export const MeterValue = <Msg>(
  h: Html.H<Msg>,
  meter: Pick<MeterParts, "value">,
  options: Styled = {},
) => meter.value(h.span.attrs(stylex.attrs(bar.value, options.style)));

/** The `<div>` the indicator fills. It sets the bar's thickness. */
export const MeterTrack = <Msg>(
  h: Html.H<Msg>,
  meter: Pick<MeterParts, "track">,
  options: Styled<Not<"overflow">> = {},
) => meter.track(h.div.attrs(stylex.attrs(bar.track, options.style)));

/** The `<div>` in the track whose width effect/ui/kit sets to the value's share of the range. */
export const MeterIndicator = <Msg>(
  h: Html.H<Msg>,
  meter: Pick<MeterParts, "indicator">,
  options: Styled<Measured> = {},
) => meter.indicator(h.div.attrs(stylex.attrs(bar.indicator, options.style)));

/**
 * The whole meter: `label` and the value's text on a line over the track. Left out, `label`
 * draws no element: name the meter with `aria-label` then.
 */
export const MeterContent = <Msg, R = never>(
  h: Html.H<Msg>,
  meter: Pick<MeterParts, "root" | "label" | "value" | "track" | "indicator">,
  options: BarOptions &
    Readonly<{
      label?: string | View.Content<Msg, R> | undefined;
      /** Shows the value's text. `true` when left out. */
      value?: boolean | undefined;
    }> = {},
) => {
  const { label, value = true, ...root } = options;

  return MeterRoot(h, meter, root).children(
    label !== undefined && MeterLabel(h, meter).children(label),
    value && MeterValue(h, meter),
    MeterTrack(h, meter).children(MeterIndicator(h, meter)),
  );
};
