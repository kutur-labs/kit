// Switch: the elements of effect/ui/kit's Switch, drawn. Each takes the view's `h` and the parts
// `Switch` hands its view, applies its own part and returns the element.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Html from "effect/ui/html/Html";
import type * as UiSwitch from "effect/ui/kit/Switch";

import * as Style from "@kutur-kit/strict-css/Style";

import { root, thumb } from "./switch.css.ts";

export { Switch } from "effect/ui/kit/Switch";

export type { SwitchParts } from "effect/ui/kit/Switch";

/** The knob inside the track, at its start while off and at its end while on. */
export const SwitchThumb = <Msg>(
  h: Html.H<Msg>,
  parts: Pick<UiSwitch.SwitchParts<Msg>, "thumb" | "checked">,
  options: Recipe.Options<typeof thumb, "slid"> = {},
) =>
  Style.on(h, "span", thumb, {
    props: { slid: parts.checked },
    override: options.style,
    part: parts.thumb,
  });

/** The `<button>` a part is given, for an option that takes one more part. */
type Lent<Msg> = Style.Lend<Html.H<Msg>["button"]>;

/**
 * The track, as tall as the line, with its thumb inside: a field's fill in a hairline while off,
 * the accent while on. Name it with a `<label>` whose `for` is its id, in `choice.row` beside it.
 * `part` is another part the track goes through first, as a field's `control`.
 */
export const SwitchRoot = <Msg>(
  h: Html.H<Msg>,
  parts: Pick<UiSwitch.SwitchParts<Msg>, "root" | "thumb" | "checked" | "disabled" | "readOnly">,
  options: Recipe.Options<typeof root, "on" | "readOnly" | "disabled"> & {
    readonly part?: ((element: Lent<Msg>) => Lent<Msg>) | undefined;
  } = {},
) =>
  Style.on(h, "button", root, {
    props: { on: parts.checked, readOnly: parts.readOnly, disabled: parts.disabled },
    override: options.style,
    part: (element) => parts.root(options.part === undefined ? element : options.part(element)),
  }).children(SwitchThumb(h, parts));
