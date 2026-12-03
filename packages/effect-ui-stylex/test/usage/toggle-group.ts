// ToggleGroup: segments in a well that share one value. The group holds a list of the pressed
// values, of one at most unless it takes `multiple`.

import type { Html } from "effect/ui/html";

import {
  ToggleGroup,
  ToggleGroupItem,
  ToggleGroupRoot,
} from "@kutur-kit/effect-ui-stylex/toggle-group";

const alignments = [
  { value: "left", label: "Left" },
  { value: "centre", label: "Centre" },
  { value: "right", label: "Right" },
] as const;

export const Alignment = <Msg>(
  h: Html.H<Msg>,
  value: ReadonlyArray<string>,
  aligned: (value: ReadonlyArray<string>) => Msg,
) =>
  ToggleGroup(h, {
    props: { value, items: alignments },
    onEmit: { Toggled: (event) => aligned(event.value) },
    view: (toggleGroup) =>
      ToggleGroupRoot(h, toggleGroup)
        .attr("aria-label", "Alignment")
        .children(
          alignments.map((item) => ToggleGroupItem(h, toggleGroup, item).children(item.label)),
        ),
  });
