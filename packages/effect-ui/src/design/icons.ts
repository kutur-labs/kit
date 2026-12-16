// The glyphs the components draw, so apps render none, and `Icon`, which draws an app's own the
// same way: stroked in currentColor, hidden from screen readers, in a box as tall and as wide as
// the line of the text beside it. One module, so they share a box and a stroke.
import type * as Html from "effect/ui/html/Html";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { icon } from "./icons.css.ts";

/** What an icon needs of a view's `h`: the two SVG elements it draws. */
export type Draws<Msg> = Pick<Html.H<Msg>, "svg" | "path">;

/**
 * A glyph from the `d` of each of its paths, drawn on a 16-unit grid. The stroke stays 1.5px
 * whatever the size of the line the glyph is scaled to.
 */
export const Icon = <Msg>(h: Draws<Msg>, ...paths: ReadonlyArray<string>) =>
  Style.on(h, "svg", icon)
    .attrs({
      "aria-hidden": "true",
      viewBox: "0 0 16 16",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "1.5",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
    })
    .children(paths.map((d) => h.path.attrs({ d, "vector-effect": "non-scaling-stroke" })));

export const Chevron = <Msg>(h: Draws<Msg>) => Icon(h, "m4 6 4 4 4-4");

export const Check = <Msg>(h: Draws<Msg>) => Icon(h, "m3.5 8.5 3 3 6-7");

export const Cross = <Msg>(h: Draws<Msg>) => Icon(h, "m4 4 8 8", "m12 4-8 8");

export const Minus = <Msg>(h: Draws<Msg>) => Icon(h, "M3.5 8h9");

export const Plus = <Msg>(h: Draws<Msg>) => Icon(h, "M8 3.5v9", "M3.5 8h9");

export const Upload = <Msg>(h: Draws<Msg>) =>
  Icon(
    h,
    "M8 10.5V2.75",
    "m4.75 6 3.25-3.25L11.25 6",
    "M2.75 10.25v1.5a1.5 1.5 0 0 0 1.5 1.5h7.5a1.5 1.5 0 0 0 1.5-1.5v-1.5",
  );

// A filled dot: the mark of a picked radio item.
export const Dot = <Msg>(h: Draws<Msg>) =>
  Icon(h, "M8 5.75a2.25 2.25 0 1 0 0 4.5 2.25 2.25 0 0 0 0-4.5Z").attr("fill", "currentColor");

// The arrows of a calendar and of an item that opens a submenu, drawn for a left-to-right page:
// the previous month on the left, the submenu on the right. Turn them over in a right-to-left one.
export const ChevronLeft = <Msg>(h: Draws<Msg>) => Icon(h, "m10 4-4 4 4 4");

export const ChevronRight = <Msg>(h: Draws<Msg>) => Icon(h, "m6 4 4 4-4 4");

// A page of a calendar, with its two rings: a date picker's trigger.
export const CalendarIcon = <Msg>(h: Draws<Msg>) =>
  Icon(
    h,
    "M3.75 3.25h8.5a1.25 1.25 0 0 1 1.25 1.25v8a1.25 1.25 0 0 1-1.25 1.25h-8.5A1.25 1.25 0 0 1 2.5 12.5v-8a1.25 1.25 0 0 1 1.25-1.25Z",
    "M5.25 1.75v3",
    "M10.75 1.75v3",
    "M2.5 7h11",
  );

// A clock face with its hands at four: a time field's.
export const ClockIcon = <Msg>(h: Draws<Msg>) =>
  Icon(h, "M13.75 8a5.75 5.75 0 1 1-11.5 0 5.75 5.75 0 0 1 11.5 0Z", "M8 4.75V8l2 1.25");
