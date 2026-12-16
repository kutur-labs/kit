// Progress: the elements of effect/ui/kit's Progress, drawn as Meter is: a label and the value
// over a thin round track. While the value is unknown, a segment sweeps across the track.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiProgress from "effect/ui/kit/Progress";
import type * as View from "effect/ui/View";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { indicator, label, root, track, value } from "./progress.css.ts";

export { Progress } from "effect/ui/kit/Progress";

/** What `Progress`'s view gets: its parts, its `status`, `percentage` and `valueText`. */
export type ProgressParts = Component.Headless.Parts<typeof UiProgress.Progress>;

/** What a bar's root takes: the tone its indicator fills in, the size of its text, an override. */
export type BarOptions = Recipe.Options<typeof root>;

/** The `<div role="progressbar">` around the other parts. */
export const ProgressRoot = <Msg>(
  h: Html.H<Msg>,
  progress: Pick<ProgressParts, "root">,
  options: BarOptions = {},
) =>
  Style.on(h, "div", root, {
    props: { tone: options.tone, size: options.size },
    override: options.style,
    part: progress.root,
  });

/** The `<span>` that names the bar, at the start of its line. */
export const ProgressLabel = <Msg>(
  h: Html.H<Msg>,
  progress: Pick<ProgressParts, "label">,
  options: Recipe.Options<typeof label> = {},
) => Style.on(h, "span", label, { override: options.style, part: progress.label });

/**
 * The `<span>` with the value's text, which effect/ui/kit writes, at the end of the label's
 * line: `valueText`, or the percentage while the value is known. Chain children on it to show
 * other text, such as "Done", where a screen reader still hears `valueText`.
 */
export const ProgressValue = <Msg>(
  h: Html.H<Msg>,
  progress: Pick<ProgressParts, "value">,
  options: Recipe.Options<typeof value> = {},
) => Style.on(h, "span", value, { override: options.style, part: progress.value });

/** The `<div>` the indicator fills. It sets the bar's thickness. */
export const ProgressTrack = <Msg>(
  h: Html.H<Msg>,
  progress: Pick<ProgressParts, "track">,
  options: Recipe.Options<typeof track> = {},
) => Style.on(h, "div", track, { override: options.style, part: progress.track });

/**
 * The `<div>` in the track. While the value is known effect/ui/kit sets its width to the
 * value's share of the range; while it is not, a segment sweeps across the track, and fills it
 * and breathes under reduced motion.
 */
export const ProgressIndicator = <Msg>(
  h: Html.H<Msg>,
  progress: Pick<ProgressParts, "indicator" | "status">,
  options: Recipe.Options<typeof indicator, "sweeping"> = {},
) =>
  Style.on(h, "div", indicator, {
    props: { sweeping: progress.status === "indeterminate" },
    override: options.style,
    part: progress.indicator,
  });

/**
 * The whole bar: `label` and the value's text on a line over the track. Left out, `label`
 * draws no element: name the bar with `aria-label` then.
 */
export const ProgressContent = <Msg, R = never>(
  h: Html.H<Msg>,
  progress: Pick<ProgressParts, "root" | "label" | "value" | "track" | "indicator" | "status">,
  options: BarOptions & {
    readonly label?: string | View.Content<Msg, R> | undefined;
    /** Shows the value's text. `true` when left out. */
    readonly value?: boolean | undefined;
  } = {},
) =>
  ProgressRoot(h, progress, options).children(
    options.label !== undefined && ProgressLabel(h, progress).children(options.label),
    options.value !== false && ProgressValue(h, progress),
    ProgressTrack(h, progress).children(ProgressIndicator(h, progress)),
  );
