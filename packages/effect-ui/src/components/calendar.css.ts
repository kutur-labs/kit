// A style module: everything Calendar's elements can be drawn with, a recipe each. The month
// between two arrows over a grid of days, seven controls of the size around it wide.
// RangeCalendar and DatePicker draw the same months, so their style modules read this one.
import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Contrast from "@kutur-kit/strict-css/Contrast";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Focus from "@kutur-kit/strict-css/Focus";
import * as Forced from "@kutur-kit/strict-css/Forced";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Motion from "@kutur-kit/strict-css/Motion";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Surface from "@kutur-kit/strict-css/Surface";

import { focused, hover, rtl } from "../design/conds.css.ts";
import * as Facts from "../design/facts.css.ts";
import { control, corner, focus, themes, tones } from "../design/looks.css.ts";
import {
  box,
  color,
  font,
  layers,
  pill,
  size,
  space,
  time,
  tone,
  type,
} from "../design/tokens.css.ts";
import { parts as buttonParts } from "./button.css.ts";

export const parts = {
  // A day's shadow holds its focus ring.
  day: Part.make("@kutur-kit/ui/Calendar.day", Facts.day, {
    deny: ["boxShadow"],
    tokens: [...themes, layers],
  }),
  root: Part.make("@kutur-kit/ui/Calendar.root", Part.noFacts, { tokens: themes }),
  heading: Part.make("@kutur-kit/ui/Calendar.heading", Part.noFacts, { tokens: themes }),
  grid: Part.make("@kutur-kit/ui/Calendar.grid", Part.noFacts, { tokens: themes }),
  weekday: Part.make("@kutur-kit/ui/Calendar.weekday", Part.noFacts, { tokens: themes }),
  cell: Part.make("@kutur-kit/ui/Calendar.cell", Part.noFacts, { tokens: themes }),
};

const is = Facts.day.states;

/**
 * The months side by side and as wide as they are, under each other where the line has no room
 * for the next. The gap between two is wider than a day's, so each grid reads as its own month.
 */
export const root = Recipe.make(parts.root, {
  base: Look.make({
    display: "flex",
    flexWrap: "wrap",
    alignItems: "start",
    gap: space.x6,
    inlineSize: "fit-content",
    maxInlineSize: "100%",
    color: color.fg,
    fontFamily: type.sans,
    fontSize: box.font,
    lineHeight: box.line,
  }),
  variants: {
    /** The fill of a picked day. `accent` when left out. */
    tone: Recipe.withDefault(tones, "accent"),
  },
});

/**
 * A month: the arrows hold the corners of its first line and its name the middle, over the grid,
 * wherever the view draws them in it. The corners keep an arrow's room and the line an arrow's
 * height in a month without one, so every month's name and grid line up. As wide as seven days,
 * so it keeps its width from month to month.
 */
export const month = Look.make({
  boxSizing: "border-box",
  display: "grid",
  gridTemplateColumns: Css.tracks([size.height, Css.minmax(0, "1fr"), size.height]),
  gridTemplateRows: Css.tracks([size.height, "auto"]),
  alignItems: "center",
  rowGap: space.x1,
  inlineSize: Css.times(size.height, 7),
});

/**
 * Usually an `<h2>`, whose margin and size the browser sets. One line, so the arrows stay put as
 * the month's name changes length.
 */
export const heading = Recipe.make(parts.heading, {
  base: Look.make({
    gridColumnStart: 2,
    gridRowStart: 1,
    marginBlock: 0,
    marginInline: 0,
    fontSize: box.font,
    fontWeight: font.medium,
    lineHeight: box.line,
    textAlign: "center",
    textWrapMode: "nowrap",
  }),
});

// An arrow at a bound's month, which stays focusable. In a disabled calendar it is `disabled`.
const atBound = Cond.and(Cond.aria("disabled", "true"), Cond.not(Cond.disabled));

// An arrow's corner is a day's. effect/ui/kit hands the view no value for an arrow that is
// disabled, so the arrow dims on the attribute.
const stepLook = Look.merge(
  corner.item,
  // It fades, as it takes no input (S4), but not while it shows the focus ring.
  Focus.shown({
    opacity: { [Cond.disabled]: 0.5, [atBound]: { rest: 0.5, [Cond.focusVisible]: 1 } },
  }),
  Look.make({
    gridRowStart: 1,
    contrast: { [Cond.disabled]: Contrast.inactive, [atBound]: Contrast.inactive },
    pointerEvents: { [Cond.disabled]: "none", [atBound]: "none" },
  }),
);

/**
 * What an arrow is over a ghost button with one icon: a day's corner, in a corner of its month's
 * first line.
 */
export const step = {
  previous: Part.override(
    buttonParts.button,
    Look.merge(stepLook, Look.make({ gridColumnStart: 1 })),
  ),
  next: Part.override(buttonParts.button, Look.merge(stepLook, Look.make({ gridColumnStart: 3 }))),
};

/** Turns an arrow over on a right-to-left page, where the previous month is on the right. */
export const arrow = Look.make({ display: "block", rotate: { [rtl]: "180deg" } });

/**
 * Seven columns of one width, whatever the days hold. Weeks stand 2px apart, so the bands of a
 * range on two weeks read as two.
 */
export const grid = Recipe.make(parts.grid, {
  base: Look.make({
    gridColumnStart: 1,
    gridColumnEnd: -1,
    inlineSize: "100%",
    marginBlock: 0,
    marginInline: 0,
    borderCollapse: "separate",
    borderSpacing: Css.xy(0, "2px"),
    tableLayout: "fixed",
  }),
});

/** A day's name, quiet by its weight and color at the size of the days. */
export const weekday = Recipe.make(parts.weekday, {
  base: Look.make({
    paddingBlockStart: 0,
    paddingBlockEnd: space.x1,
    paddingInline: 0,
    color: color.fgMuted,
    fontSize: box.font,
    fontWeight: type.quiet,
    lineHeight: box.line,
    textAlign: "center",
  }),
});

export const cell = Recipe.make(parts.cell, {
  base: Look.make({ paddingBlock: 0, paddingInline: 0, textAlign: "center" }),
});

// A quiet day's text. Under forced colors it is the day's own text, CanvasText: GrayText reads as
// unavailable, so a day of another month is text like any other.
export const muted = color.fgMuted;

// A day under the pointer that can be picked: no picked one, and none the app rules out.
const pickable = Cond.and(
  hover,
  Cond.not(Cond.disabled),
  Cond.not(is.selected),
  Cond.not(is.unavailable),
);

/**
 * A day's look: a control as tall as the size around it, filling its column, with an item's
 * corner, so it is concentric with a popup's across its padding. Today is set by its weight, so
 * a fill means only the pointer or a pick. Forced colors keep the fills: every color here is a
 * system color there. RangeCalendar's day replaces its fill, its color and its corners.
 */
export const dayLook = Look.merge(
  focus.ring,
  corner.item,
  // Round corners take the pointer from the corners of the day, so a box of the target's size
  // inside it takes the pointer for it, as a control's does.
  control.target,
  Look.merge(
    Surface.own({
      label: "day",
      fill: {
        rest: "transparent",
        [is.selected]: tone.base,
        [pickable]: color.bgHover,
      },
      ink: {
        rest: color.fg,
        [is.selected]: tone.on,
        [Cond.not(is.selected)]: {
          [is["outside-month"]]: muted,
          [Cond.and(is.unavailable, Cond.not(is["outside-month"]))]: muted,
        },
      },
      // Under forced colors a picked day is a selected item: HighlightText on Highlight.
      forced: { rest: Forced.pair("canvas"), [is.selected]: Forced.pair("highlight") },
    }),
    // A disabled day fades: it takes no input.
    Focus.shown({ opacity: { [Cond.disabled]: 0.5 } }),
    Look.make({
      boxSizing: "border-box",
      position: "relative",
      display: "block",
      inlineSize: "100%",
      blockSize: size.height,
      marginBlock: 0,
      marginInline: 0,
      paddingBlock: 0,
      paddingInline: 0,
      borderStyle: "none",
      fontFamily: type.sans,
      fontSize: box.font,
      fontVariantNumeric: "tabular-nums",
      fontWeight: { rest: type.text, [is.today]: font.semibold },
      lineHeight: box.line,
      // Under forced colors the day the keyboard is at is underlined, as a pointer that opened
      // the calendar there shows no ring.
      textDecorationLine: {
        [is.unavailable]: {
          rest: "line-through",
          [Cond.and(Cond.forcedColors, is.focused)]: "line-through underline",
        },
        [Cond.and(Cond.not(is.unavailable), Cond.forcedColors, is.focused)]: "underline",
      },
      // A disabled day is one before `min`, after `max` or in a disabled calendar.
      cursor: {
        rest: "pointer",
        [Cond.disabled]: "default",
        [Cond.and(is.unavailable, Cond.not(Cond.disabled))]: "not-allowed",
      },
      // A disabled day takes no input: WCAG 2.2 asks no ratio of its number.
      contrast: { [Cond.disabled]: Contrast.inactive },
      // Today is set by its weight and a dot under its number, so a fill means only the pointer
      // or a pick. The dot is an element of its own, under the number and not behind it.
      "::after": {
        content: Css.str(""),
        position: "absolute",
        insetInlineStart: "50%",
        insetBlockEnd: Css.minus(Css.times(size.cap, 0.5), "0.09375rem"),
        display: { rest: "none", [is.today]: "block" },
        // A dot drawn by its edge: a pseudo-element paints no fill.
        inlineSize: 0,
        blockSize: 0,
        marginInlineStart: "-0.09375rem",
        borderStyle: "solid",
        borderWidth: "0.09375rem",
        borderColor: "currentColor",
        borderRadius: pill,
      },
      // The ring stands out over the days beside it, which come later in the page.
      zIndex: { [focused]: 1 },
      userSelect: "none",
    }),
    // The fill eases in under the pointer and snaps back, as a control's does.
    Motion.transitions({
      rest: [Motion.fade("backgroundColor", "0s", time.out)],
      [hover]: [Motion.fade("backgroundColor", time.instant, time.out)],
    }),
  ),
);

/**
 * A day's `<button>`: filled in the tone while picked, set by its weight while it is today, muted
 * in another month, struck through while unavailable and dimmed while disabled, as a copy of a
 * day another grid shows is. Its shadow holds its focus ring, so an override sets no `boxShadow`.
 */
export const day = Recipe.make(parts.day, { base: dayLook });
