// A caller's view: it draws buttons, one with an override. It makes no style.
import type * as Html from "effect/ui/html/Html";

import * as Style from "@kutur-kit/strict-css/Style";

import { Button } from "./button.ts";
import { corner, toolbar } from "./page.css.ts";

export const view = <Msg>(h: Html.H<Msg>) =>
  h.div
    .pipe(Style.on(toolbar))
    .children(
      Button(h, {}).children("Save"),
      Button(h, { variant: "ghost", tone: "accent", style: corner }).children("Help"),
    );
