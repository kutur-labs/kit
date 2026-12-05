// Switch. An ordinary module: it makes no style, and chooses none.
import type * as Recipe from "../../../src/Recipe.ts";
import type * as Html from "effect/ui/html/Html";

import * as UiSwitch from "effect/ui/kit/Switch";

import * as Style from "../../../src/Style.ts";
import { root, thumb } from "./switch.css.ts";

export type SwitchOptions<Msg> = Recipe.Options<typeof root, "checked" | "disabled"> & {
  readonly checked: boolean;
  readonly disabled?: boolean | undefined;
  readonly onToggle?: ((event: { readonly checked: boolean }) => Msg) | undefined;
};

export const Switch = <Msg>(h: Html.H<Msg>, options: SwitchOptions<Msg>) =>
  UiSwitch.Switch(h, {
    props: { checked: options.checked, disabled: options.disabled },
    onToggle: options.onToggle,
    view: (parts) =>
      Style.on(
        h.button.children(
          Style.on(h.span, thumb, { props: { checked: parts.checked }, part: parts.thumb }),
        ),
        root,
        {
          props: {
            size: options.size,
            tone: options.tone,
            checked: parts.checked,
            disabled: parts.disabled,
          },
          override: options.style,
          part: parts.root,
        },
      ),
  });
