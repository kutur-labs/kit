// A view that wraps another: it sets keys of its own and still takes a caller's override.
import type * as Part from "@kutur-kit/strict-css/Part";
import type * as Html from "effect/ui/html/Html";

import * as Override from "@kutur-kit/strict-css/Override";

import { Button, type ButtonOptions } from "./button.ts";
import { type dangerRoot, red } from "./danger.css.ts";

export type DangerOptions<Msg> = Omit<ButtonOptions<Msg>, "style" | "tone"> & {
  /** An override made for `dangerRoot`: it cannot set what the wrapper set. */
  readonly style?: Part.OverrideOf<typeof dangerRoot>;
};

export const DangerButton = <Msg>(
  h: Pick<Html.H<Msg>, "button">,
  options: DangerOptions<Msg> = {},
) =>
  // The two overrides as one. They share no key: the caller's was made for the narrowed contract.
  Button(h, { ...options, style: Override.compose(red, options.style) });
