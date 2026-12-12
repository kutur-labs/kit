// A style module: the day of a RangeCalendar. The rest of a range calendar is drawn with
// Calendar's recipes.
import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Forced from "@kutur-kit/strict-css/Forced";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Surface from "@kutur-kit/strict-css/Surface";

import { hover, squircle } from "../design/conds.css.ts";
import * as Facts from "../design/facts.css.ts";
import { themes } from "../design/looks.css.ts";
import { color, layers, radius, tone } from "../design/tokens.css.ts";
import { dayLook, muted } from "./calendar.css.ts";

export const parts = {
  // A day's shadow holds its focus ring, and its corners are the band's.
  day: Part.make("@kutur-kit/effect-ui/RangeCalendar.day", Facts.rangeDay, {
    deny: [
      "boxShadow",
      "borderStartStartRadius",
      "borderStartEndRadius",
      "borderEndStartRadius",
      "borderEndEndRadius",
    ],
    tokens: [...themes, layers],
  }),
};

const is = Facts.rangeDay.states;

// A day inside the band, at the side of it the band runs on from.
const afterStart = Cond.and(is["in-range"], Cond.not(is["range-start"]));

const beforeEnd = Cond.and(is["in-range"], Cond.not(is["range-end"]));

// A band from the range's first day to its last, which are filled in the tone. While another
// range is picked, the value's days keep a faint fill. Under forced colors the ends take the
// selection's system colors and the band a faint tint of them.
const band = Look.merge(
  Surface.own({
    label: "band",
    fill: {
      rest: "transparent",
      [is["in-range"]]: {
        rest: color.toneSoft,
        [is["range-start"]]: tone.base,
        [Cond.and(is["range-end"], Cond.not(is["range-start"]))]: tone.base,
      },
      [Cond.not(is["in-range"])]: {
        [is.selected]: color.bgSubtle,
        [Cond.and(hover, Cond.not(Cond.disabled), Cond.not(is.selected), Cond.not(is.unavailable))]:
          color.bgHover,
      },
    },
    ink: {
      rest: color.fg,
      [is["in-range"]]: {
        [is["range-start"]]: tone.on,
        [Cond.and(is["range-end"], Cond.not(is["range-start"]))]: tone.on,
      },
      [Cond.not(is["in-range"])]: {
        [is["outside-month"]]: muted,
        [Cond.and(is.unavailable, Cond.not(is["outside-month"]))]: muted,
      },
    },
    // Under forced colors the range is selected items: HighlightText on Highlight. The value's
    // days while another range is picked, which a faint fill marks otherwise, are LinkText on
    // Canvas: apart from the days out of both, and from the range being picked.
    forced: {
      rest: Forced.pair("canvas"),
      [is["in-range"]]: Forced.pair("highlight"),
      [Cond.and(Cond.not(is["in-range"]), is.selected)]: Forced.pair("link"),
    },
  }),
  Look.make({
    // The band runs square through the range, and round only at its two ends.
    borderStartStartRadius: {
      rest: radius.item,
      [squircle]: { rest: radius.itemSmooth, [afterStart]: 0 },
      [afterStart]: 0,
    },
    borderEndStartRadius: {
      rest: radius.item,
      [squircle]: { rest: radius.itemSmooth, [afterStart]: 0 },
      [afterStart]: 0,
    },
    borderStartEndRadius: {
      rest: radius.item,
      [squircle]: { rest: radius.itemSmooth, [beforeEnd]: 0 },
      [beforeEnd]: 0,
    },
    borderEndEndRadius: {
      rest: radius.item,
      [squircle]: { rest: radius.itemSmooth, [beforeEnd]: 0 },
      [beforeEnd]: 0,
    },
  }),
);

/**
 * A day's `<button>`, as Calendar's `day` draws it, in a band from the range's first day to its
 * last. Its corners are the band's, so an override sets no `borderRadius`.
 */
export const day = Recipe.make(parts.day, { base: Look.replace(dayLook, band) });
