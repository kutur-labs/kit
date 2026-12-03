// Slider: a value on a track under its label. `SliderContent` draws the control, the track, the
// indicator and a thumb for each input it is given: two inputs make a range.

import type { Html } from "effect/ui/html";

import {
  Slider,
  SliderContent,
  SliderLabel,
  SliderRoot,
  SliderValue,
} from "@kutur-kit/effect-ui-stylex/slider";

export const Volume = <Msg>(h: Html.H<Msg>, volume: number, moved: (volume: number) => Msg) =>
  Slider(h, {
    props: { value: volume },
    onEmit: { Moved: (event) => moved(Number(event.value)), Committed: () => undefined },
    view: (slider) =>
      SliderRoot(h, slider)
        .attr("aria-labelledby", "volume")
        .children(
          SliderLabel(h).attr("id", "volume").children("Volume"),
          SliderValue(h, slider).children(`${volume}%`),
          SliderContent(h, slider, [h.input.attr("aria-labelledby", "volume")]),
        ),
  });
