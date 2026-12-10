// The views of the same library: what `Style.on` returns is in their declarations.
import type * as Html from "effect/ui/html/Html";

import * as Drawing from "@kutur-kit/strict-css/Drawing";
import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { field as fieldLook, over, plain, recipe, two } from "./declared.css.ts";

export const view = <Msg>(h: Html.H<Msg>) =>
  Style.on(h, "div", recipe, {
    props: { size: undefined, kind: undefined, on: true, lits: "q", share: 3 },
  });

export const section = <Msg>(h: Html.H<Msg>) => Style.on(h, "section", plain);

export const drawing = <Msg>(h: Html.H<Msg>) => Style.on(h, "svg", two, { override: over });

export const field = <Msg>(h: Html.H<Msg>) => Style.on(h, "input", fieldLook);

export const head = [Style.htmlClass(plain), Style.bodyClass(two)];

// What a binding for another renderer draws with: the core alone.
export const drawn = Drawing.make(plain);
