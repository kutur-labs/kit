// Select: a field that is pressed, and a raised list of options. `SelectContent` draws the popup
// in its positioner, and returns the popup for the items.

import type { Html } from "effect/ui/html";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectLabel,
  SelectTrigger,
} from "@kutur-kit/effect-ui-stylex/select";

const regions = [
  { value: "fra1", label: "Frankfurt" },
  { value: "iad1", label: "Washington, D.C." },
  { value: "hnd1", label: "Tokyo", disabled: true },
] as const;

export const Region = <Msg>(
  h: Html.H<Msg>,
  model: Readonly<{ open: boolean; region: string | null }>,
  on: Readonly<{ opened: Msg; closed: Msg; picked: (region: string) => Msg }>,
) =>
  Select(h, {
    props: {
      open: model.open,
      value: model.region,
      items: regions,
      placeholder: "Pick a region",
      sideOffset: 6,
    },
    onEmit: {
      RequestedOpen: () => on.opened,
      RequestedClose: () => on.closed,
      Picked: (event) => on.picked(String(event.value)),
      Settled: () => undefined,
    },
    view: (select) =>
      h.div.children(
        SelectLabel(h, select).children("Region"),
        SelectTrigger(h, select),
        SelectContent(h, select).children(regions.map((item) => SelectItem(h, select, item))),
      ),
  });
