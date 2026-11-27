// @effect/ui-kit's Meter, styled by the theme, with `restyle`.
import { Meter as UiMeter } from "@effect/ui-kit/Meter";
import { MeterStyle } from "@kutur-kit/effect-ui-stylex";

import { bar } from "./internal/bar.ts";
import { base } from "./internal/base.ts";
import { field } from "./internal/field.ts";
import { themed } from "./internal/themed.ts";

// A thin round track filled with the accent, under a label and the value at its end.
const look = {
  root: bar.root,
  label: field.label,
  value: [field.label, field.value, bar.value],
  track: [bar.track, base.borderFill],
  indicator: bar.fill,
} satisfies MeterStyle.Styles;

// `Meter`'s call signature, as @effect/ui-kit types a function that wraps a component. Named, so
// that this package's declarations follow the installed @effect/ui-kit and do not spell out the
// props and events of the one it was built with.
type Call = <Msg, RV = never, RF = never>(
  h: Parameters<typeof UiMeter<Msg, RV, RF>>[0],
  options: Parameters<typeof UiMeter<Msg, RV, RF>>[1],
) => ReturnType<typeof UiMeter<Msg, RV, RF>>;

const restyle = <const List extends ReadonlyArray<MeterStyle.Styles>>(
  ...layers: MeterStyle.Layers<List, [typeof look]>
): Call => MeterStyle.styled(UiMeter, look, ...layers);

/**
 * @effect/ui-kit's `Meter`, styled by the theme: call it in a view as you would `Meter`, and keep
 * `Meter` from `@effect/ui-kit` for what names the component. Draw `meter.label(h.span)` and
 * `meter.value(h.span)` in the root, then `meter.indicator(h.div)` inside `meter.track(h.div)`:
 * the label and the value share a line over the track.
 */
export const Meter = themed(restyle, {});
