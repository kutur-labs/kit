// A view: a dynamic prop, a placement and the document's head. It makes no style.
import type * as Html from "effect/ui/html/Html";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { meter, page, rowLook, waiting } from "./meter.css.ts";

/** A meter in a row. `done` is a number from 0 to 1. */
export const Meter = <Msg>(h: Html.H<Msg>, done: number) =>
  Style.on(h, "div", rowLook).children(
    Style.on(h, "div", meter, {
      // `share` is the dynamic prop: any finite number, written to the element's inline style.
      props: { full: done >= 1, share: done * 100 },
      // The drawn element, sealed, placed in another: here a wrapper that clips it.
      wrap: (drawn) => h.div.attr("role", "presentation").children(drawn),
    }),
    // What else an element holds is written to what `Style.on` returns.
    ...(done < 1 ? [Style.on(h, "span", waiting).attr("role", "status")] : []),
  );

/** Entries for the document's head: the look's classes on `<html>`. */
export const head = [Style.htmlClass(page)];
