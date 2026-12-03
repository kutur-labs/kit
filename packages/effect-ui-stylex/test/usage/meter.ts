// Meter: a measure within a known range. `MeterContent` draws the label and the value over the
// track, and `valueText` is what the value reads as.

import type { Html } from "effect/ui/html";

import { Meter, MeterContent } from "@kutur-kit/effect-ui-stylex/meter";

export const Storage = <Msg>(h: Html.H<Msg>, used: number) =>
  Meter(h, {
    props: { value: used, max: 10, valueText: `${used} of 10 GB` },
    view: (meter) =>
      MeterContent(h, meter, { label: "Storage", tone: used > 9 ? "danger" : "neutral" }),
  });
