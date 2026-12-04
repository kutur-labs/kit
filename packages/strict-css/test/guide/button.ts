// A component on a headless part of effect/ui/kit. The part owns the element: it writes the
// element's type, its `disabled` and its `data-disabled`.
import type * as Part from "@kutur-kit/strict-css/Part";
import type * as Html from "effect/ui/html/Html";

import * as Style from "@kutur-kit/strict-css/Style";
import * as UiButton from "effect/ui/kit/Button";

import { base, root } from "./button.css.ts";

export interface ButtonOptions {
  readonly disabled?: boolean | undefined;
  /** Looks of the caller's, applied after the button's: any property but `boxShadow`. */
  readonly style?: Part.Override<typeof root> | undefined;
}

export const Button = <Msg>(h: Html.H<Msg>, options: ButtonOptions = {}) =>
  // The element first, then the contract, the button's looks, the caller's and the part. The
  // part's function runs between the check of the bare element and the seal: what it writes is
  // kept, and what is written after it is refused.
  Style.part(h.button, root, [base], options.style, (element) =>
    UiButton.Button(h, { props: { disabled: options.disabled === true }, element }),
  );
