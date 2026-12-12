// Meter: the elements of effect/ui/kit's Meter, drawn: a label and the value on one line, over a
// thin round track the indicator fills in a tone.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiMeter from "effect/ui/kit/Meter";
import type * as View from "effect/ui/View";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { indicator, label, root, track, value } from "./meter.css.ts";

export { Meter } from "effect/ui/kit/Meter";

/** What `Meter`'s view gets: its parts, its `percentage` and its `valueText`. */
export type MeterParts = Component.Headless.Parts<typeof UiMeter.Meter>;

/** What a bar's root takes: the tone its indicator fills in, the size of its text, an override. */
export type BarOptions = Recipe.Options<typeof root>;

/** The `<div role="meter">` around the other parts. */
export const MeterRoot = <Msg>(
  h: Html.H<Msg>,
  meter: Pick<MeterParts, "root">,
  options: BarOptions = {},
) =>
  Style.on(h, "div", root, {
    props: { tone: options.tone, size: options.size },
    override: options.style,
    part: meter.root,
  });

/** The `<span>` that names the meter, at the start of its line. */
export const MeterLabel = <Msg>(
  h: Html.H<Msg>,
  meter: Pick<MeterParts, "label">,
  options: Recipe.Options<typeof label> = {},
) => Style.on(h, "span", label, { override: options.style, part: meter.label });

/** The `<span>` with the value's text, which effect/ui/kit writes, at the end of the label's line. */
export const MeterValue = <Msg>(
  h: Html.H<Msg>,
  meter: Pick<MeterParts, "value">,
  options: Recipe.Options<typeof value> = {},
) => Style.on(h, "span", value, { override: options.style, part: meter.value });

/** The `<div>` the indicator fills. It sets the bar's thickness. */
export const MeterTrack = <Msg>(
  h: Html.H<Msg>,
  meter: Pick<MeterParts, "track">,
  options: Recipe.Options<typeof track> = {},
) => Style.on(h, "div", track, { override: options.style, part: meter.track });

/** The `<div>` in the track whose width effect/ui/kit sets to the value's share of the range. */
export const MeterIndicator = <Msg>(
  h: Html.H<Msg>,
  meter: Pick<MeterParts, "indicator">,
  options: Recipe.Options<typeof indicator> = {},
) => Style.on(h, "div", indicator, { override: options.style, part: meter.indicator });

/**
 * The whole meter: `label` and the value's text on a line over the track. Left out, `label`
 * draws no element: name the meter with `aria-label` then.
 */
export const MeterContent = <Msg, R = never>(
  h: Html.H<Msg>,
  meter: Pick<MeterParts, "root" | "label" | "value" | "track" | "indicator">,
  options: BarOptions & {
    readonly label?: string | View.Content<Msg, R> | undefined;
    /** Shows the value's text. `true` when left out. */
    readonly value?: boolean | undefined;
  } = {},
) =>
  MeterRoot(h, meter, options).children(
    options.label !== undefined && MeterLabel(h, meter).children(options.label),
    options.value !== false && MeterValue(h, meter),
    MeterTrack(h, meter).children(MeterIndicator(h, meter)),
  );
