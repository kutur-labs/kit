// Progress: the elements of effect/ui/kit's Progress, drawn as Meter is: a label and the value
// over a thin round track. While the value is unknown, a segment sweeps across the track.

import type { BarOptions, Measured } from "./meter.ts";
import type { Not, Styled } from "@kutur-kit/effect-ui-stylex/style";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as Progress from "effect/ui/kit/Progress";
import type * as View from "effect/ui/View";

import * as stylex from "@stylexjs/stylex";

import { bar, sizes, tones } from "./looks.ts";

export { Progress } from "effect/ui/kit/Progress";

/** What `Progress`'s view gets: its parts, its `status`, `percentage` and `valueText`. */
export type ProgressParts = Component.Headless.Parts<typeof Progress.Progress>;

/** The `<div role="progressbar">` around the other parts. */
export const ProgressRoot = <Msg>(
  h: Html.H<Msg>,
  progress: Pick<ProgressParts, "root">,
  options: BarOptions = {},
) =>
  progress.root(
    h.div.attrs(
      stylex.attrs(
        bar.root,
        tones[options.tone ?? "accent"],
        options.size !== undefined && sizes[options.size],
        options.style,
      ),
    ),
  );

/** The `<span>` that names the bar, at the start of its line. */
export const ProgressLabel = <Msg>(
  h: Html.H<Msg>,
  progress: Pick<ProgressParts, "label">,
  options: Styled = {},
) => progress.label(h.span.attrs(stylex.attrs(bar.label, options.style)));

/**
 * The `<span>` with the value's text, which effect/ui/kit writes, at the end of the label's
 * line: `valueText`, or the percentage while the value is known. Chain children on it to show
 * other text, such as "Done", where a screen reader still hears `valueText`.
 */
export const ProgressValue = <Msg>(
  h: Html.H<Msg>,
  progress: Pick<ProgressParts, "value">,
  options: Styled = {},
) => progress.value(h.span.attrs(stylex.attrs(bar.value, options.style)));

/** The `<div>` the indicator fills. It sets the bar's thickness. */
export const ProgressTrack = <Msg>(
  h: Html.H<Msg>,
  progress: Pick<ProgressParts, "track">,
  options: Styled<Not<"overflow">> = {},
) => progress.track(h.div.attrs(stylex.attrs(bar.track, options.style)));

/**
 * The `<div>` in the track. While the value is known effect/ui/kit sets its width to the
 * value's share of the range; while it is not, a segment sweeps across the track, and fills it
 * and breathes under reduced motion.
 */
export const ProgressIndicator = <Msg>(
  h: Html.H<Msg>,
  progress: Pick<ProgressParts, "indicator" | "status">,
  options: Styled<Measured> = {},
) =>
  progress.indicator(
    h.div.attrs(
      stylex.attrs(
        bar.indicator,
        progress.status === "indeterminate" && bar.sweeping,
        options.style,
      ),
    ),
  );

/**
 * The whole bar: `label` and the value's text on a line over the track. Left out, `label`
 * draws no element: name the bar with `aria-label` then.
 */
export const ProgressContent = <Msg, R = never>(
  h: Html.H<Msg>,
  progress: Pick<ProgressParts, "root" | "label" | "value" | "track" | "indicator" | "status">,
  options: BarOptions &
    Readonly<{
      label?: string | View.Content<Msg, R> | undefined;
      /** Shows the value's text. `true` when left out. */
      value?: boolean | undefined;
    }> = {},
) => {
  const { label, value = true, ...root } = options;

  return ProgressRoot(h, progress, root).children(
    label !== undefined && ProgressLabel(h, progress).children(label),
    value && ProgressValue(h, progress),
    ProgressTrack(h, progress).children(ProgressIndicator(h, progress)),
  );
};
