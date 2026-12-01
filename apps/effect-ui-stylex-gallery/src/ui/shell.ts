// The /ui section: @kutur-kit/ui on pages of its own, in a shell drawn with that package, beside
// the pages that show the theme it replaces. It holds the theme its picker chooses and writes it
// on <html> as `stylex.createTheme` classes.
import { Head, UiSchema, type View } from "@effect/ui";
import { Html, HtmlHead } from "@effect/ui/html";
import { Button, buttonStyles } from "@kutur-kit/ui/button";
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogPopup,
  DialogTitle,
  DialogViewport,
} from "@kutur-kit/ui/dialog";
import { focus } from "@kutur-kit/ui/looks";
import { color, font, radius, space } from "@kutur-kit/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Match, Schema } from "effect";

import { AppRoute, UiPage } from "../routes.ts";
import { ButtonPage } from "./button.ts";
import { DialogPage } from "./dialog.ts";
import { Sliders } from "./kit.ts";
import { OverviewPage } from "./overview.ts";
import { SelectPage } from "./select.ts";
import {
  Accent,
  Corner,
  Density,
  Scheme,
  Theme,
  bodyClass,
  htmlClass,
  initial,
  swatches,
} from "./theme.ts";

/** A page of the section: the overview at `/ui`, or one component's. */
export const Shown = Schema.Literals(["overview", ...UiPage.literals]);

export type Shown = typeof Shown.Type;

const titles = {
  overview: "Overview",
  button: "Button",
  dialog: "Dialog",
  select: "Select",
} satisfies Record<Shown, string>;

const hrefOf = (shown: Shown) =>
  AppRoute.print(
    shown === "overview" ? AppRoute.Ui() : AppRoute.UiComponent({ params: { page: shown } }),
  );

// Where the sticky header ends, which the theme panel's offset counts on.
const headerSize = "3.5rem";

const s = stylex.create({
  root: { minBlockSize: "100dvh", backgroundColor: color.bg, color: color.fg },
  // Below 40rem the header's links wrap to a second row, which would cover too much of a phone's
  // screen to stay in view.
  header: {
    position: { default: "sticky", "@media (max-width: 40rem)": "static" },
    insetBlockStart: 0,
    zIndex: 1,
    borderBlockEndWidth: 1,
    borderBlockEndStyle: "solid",
    borderBlockEndColor: color.border,
    backgroundColor: `color-mix(in oklab, ${color.bg} 80%, transparent)`,
    backdropFilter: "saturate(180%) blur(12px)",
  },
  bar: {
    boxSizing: "border-box",
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: space.x4,
    rowGap: space.x1,
    minBlockSize: headerSize,
    maxInlineSize: "76rem",
    marginInline: "auto",
    paddingBlock: space.x2,
    paddingInline: { default: space.x6, "@media (max-width: 40rem)": space.x4 },
  },
  wordmark: {
    display: "inline-flex",
    alignItems: "center",
    gap: space.x2,
    minBlockSize: { default: "2rem", "@media (pointer: coarse)": "2.75rem" },
    borderRadius: radius.control,
    color: color.fg,
    fontSize: font.md,
    fontWeight: font.semibold,
    letterSpacing: font.tight,
    lineHeight: font.lineMd,
    textDecorationLine: "none",
  },
  // The mark: the page's text color with a notch in the page's own.
  mark: {
    display: "grid",
    placeItems: "center",
    inlineSize: "1.25rem",
    blockSize: "1.25rem",
    borderRadius: radius.item,
    backgroundColor: { default: color.fg, "@media (forced-colors: active)": "CanvasText" },
    forcedColorAdjust: "none",
  },
  notch: {
    inlineSize: "0.375rem",
    blockSize: "0.375rem",
    borderRadius: radius.full,
    backgroundColor: { default: color.bg, "@media (forced-colors: active)": "Canvas" },
  },
  nav: { display: "flex", alignItems: "center", gap: space.x1, marginInlineEnd: "auto" },
  // A link to another page of the section rests muted, so the current one reads as the place.
  // Forced colors keep neither the fill nor the text color, so there the current page takes the
  // system's selection colors.
  link: {
    color: {
      default: color.fgMuted,
      ":hover": { default: null, "@media (hover: hover)": color.fg },
    },
  },
  current: {
    backgroundColor: { default: color.bgHover, "@media (forced-colors: active)": "Highlight" },
    color: { default: color.fg, "@media (forced-colors: active)": "HighlightText" },
    forcedColorAdjust: "none",
  },
  end: { display: "flex", alignItems: "center", gap: space.x1 },
  // The panel replaces the Theme dialog where it fits.
  themeButton: { display: { default: "inline-flex", "@media (min-width: 68rem)": "none" } },
  layout: {
    boxSizing: "border-box",
    display: { default: "block", "@media (min-width: 68rem)": "grid" },
    gridTemplateColumns: { default: null, "@media (min-width: 68rem)": "minmax(0, 1fr) 15rem" },
    columnGap: space.x12,
    maxInlineSize: "76rem",
    marginInline: "auto",
    paddingInline: { default: space.x6, "@media (max-width: 40rem)": space.x4 },
  },
  main: {
    boxSizing: "border-box",
    minInlineSize: 0,
    paddingBlock: { default: "3rem 6rem", "@media (max-width: 40rem)": "2rem 4rem" },
  },
  // Beside the page, below the header, and still while the page scrolls.
  aside: {
    display: { default: "none", "@media (min-width: 68rem)": "block" },
    position: "sticky",
    insetBlockStart: headerSize,
    alignSelf: "start",
    boxSizing: "border-box",
    maxBlockSize: `calc(100dvh - ${headerSize})`,
    paddingBlock: "3rem",
    overflowY: "auto",
  },
  panel: { display: "grid", gap: space.x5 },
  panelTitle: {
    margin: 0,
    fontSize: font.md,
    fontWeight: font.semibold,
    letterSpacing: font.tight,
    lineHeight: font.lineMd,
  },
  group: { display: "grid", gap: space.x2 },
  label: {
    color: color.fgMuted,
    fontSize: font.xs,
    fontWeight: font.medium,
    lineHeight: font.lineXs,
  },
  // A track of choices, the chosen one raised off it.
  segments: {
    boxSizing: "border-box",
    display: "grid",
    gridAutoColumns: "minmax(0, 1fr)",
    gridAutoFlow: "column",
    gap: 2,
    paddingBlock: 2,
    paddingInline: 2,
    borderRadius: `calc(${radius.control} + 2px)`,
    backgroundColor: color.bgHover,
  },
  segment: { minInlineSize: 0, paddingInline: space.x1 },
  // A choice not taken rests muted on the track.
  idle: {
    color: {
      default: color.fgMuted,
      ":hover": { default: null, "@media (hover: hover)": color.fg },
    },
  },
  // The chosen one. Forced colors draw every edge alike, so there it takes the system's
  // selection colors.
  chosen: {
    // Raised off the track: the page's color on a light page, a step above the track on a dark.
    backgroundColor: {
      default: `light-dark(${color.bg}, ${color.borderStrong})`,
      "@media (forced-colors: active)": "Highlight",
    },
    color: { default: color.fg, "@media (forced-colors: active)": "HighlightText" },
    forcedColorAdjust: "none",
  },
  swatches: { display: "flex", flexWrap: "wrap", gap: space.x1 },
  // An accent's own color, which forced colors would replace with the page's.
  dot: {
    inlineSize: "0.875rem",
    blockSize: "0.875rem",
    borderRadius: radius.full,
    forcedColorAdjust: "none",
  },
  note: {
    margin: 0,
    color: color.fgMuted,
    fontSize: font.xs,
    lineHeight: font.lineXs,
    textWrap: "pretty",
  },
  mono: { fontFamily: font.mono },
  // The Theme dialog rises from the screen's end edge, as wide as the screen.
  sheetViewport: { placeItems: "end center", paddingBlock: 0, paddingInline: 0 },
  sheet: {
    gap: space.x5,
    maxInlineSize: "none",
    borderEndStartRadius: 0,
    borderEndEndRadius: 0,
    paddingBlockEnd: `max(${space.x6}, env(safe-area-inset-bottom))`,
  },
  // It slides where a dialog grows: its own first frame and exit, after the library's.
  slides: { transitionProperty: "translate, opacity" },
  below: {
    translate: { default: "0 100%", "@media (prefers-reduced-motion: reduce)": "none" },
    scale: "none",
    opacity: { default: 1, "@media (prefers-reduced-motion: reduce)": 0 },
  },
});

export const UiMessage = UiSchema.TaggedEnum({
  ChoseScheme: { scheme: Scheme },
  ChoseAccent: { accent: Accent },
  ChoseCorner: { corner: Corner },
  ChoseDensity: { density: Density },
  OpenedTheme: {},
  ClosedTheme: {},
});

export type UiMessage = typeof UiMessage.Type;

type Choice<Value extends string> = Readonly<{ value: Value; label: string }>;

const schemes: ReadonlyArray<Choice<Scheme>> = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

const accents: ReadonlyArray<Choice<Accent>> = [
  { value: "blue", label: "Blue" },
  { value: "mono", label: "Mono" },
  { value: "violet", label: "Violet" },
  { value: "green", label: "Green" },
  { value: "amber", label: "Amber" },
  { value: "rose", label: "Rose" },
];

const corners: ReadonlyArray<Choice<Corner>> = [
  { value: "none", label: "0" },
  { value: "small", label: "4" },
  { value: "medium", label: "8" },
  { value: "large", label: "12" },
  { value: "full", label: "16" },
];

const densities: ReadonlyArray<Choice<Density>> = [
  { value: "compact", label: "Compact" },
  { value: "default", label: "Default" },
  { value: "roomy", label: "Roomy" },
];

// One choice of several as a row of buttons, the chosen one pressed.
const segmented = <Value extends string>(
  h: Html.H<UiMessage>,
  name: string,
  choices: ReadonlyArray<Choice<Value>>,
  chosen: Value,
  onChoose: (value: Value) => UiMessage,
) =>
  h.div.attrs({ role: "group", "aria-label": name, ...stylex.attrs(s.segments) }).children(
    choices.map(({ value, label }) =>
      Button(h, {
        element: h.button.key(value),
        variant: value === chosen ? "outline" : "ghost",
        size: "sm",
        style: [s.segment, value === chosen ? s.chosen : s.idle],
        onPress: onChoose(value),
      })
        .attr("aria-pressed", value === chosen ? "true" : "false")
        .children(label),
    ),
  );

const group = (h: Html.H<UiMessage>, name: string, control: View.Content<UiMessage, never>) =>
  h.div
    .attrs(stylex.attrs(s.group))
    .children(h.div.attrs(stylex.attrs(s.label)).children(name), control);

// The picker: the scheme, and one theme for each group of the package's knobs.
const themePanel = (h: Html.H<UiMessage>, theme: Theme) =>
  h.div.attrs(stylex.attrs(s.panel)).children(
    group(
      h,
      "Scheme",
      segmented(h, "Scheme", schemes, theme.scheme, (scheme) => UiMessage.ChoseScheme({ scheme })),
    ),
    group(
      h,
      "Accent",
      h.div.attrs({ role: "group", "aria-label": "Accent", ...stylex.attrs(s.swatches) }).children(
        accents.map(({ value, label }) =>
          Button(h, {
            element: h.button.key(value),
            variant: value === theme.accent ? "outline" : "ghost",
            size: "sm",
            icon: true,
            onPress: UiMessage.ChoseAccent({ accent: value }),
          })
            .attrs({
              "aria-label": label,
              "aria-pressed": value === theme.accent ? "true" : "false",
            })
            .children(h.span.attrs(stylex.attrs(s.dot, swatches[value]))),
        ),
      ),
    ),
    group(
      h,
      "Radius",
      segmented(h, "Radius", corners, theme.corner, (corner) => UiMessage.ChoseCorner({ corner })),
    ),
    group(
      h,
      "Density",
      segmented(h, "Density", densities, theme.density, (density) =>
        UiMessage.ChoseDensity({ density }),
      ),
    ),
    h.p
      .attrs(stylex.attrs(s.note))
      .children(
        "Each choice is a ",
        h.code.attrs(stylex.attrs(s.mono)).children("createTheme"),
        " class on <html>. Every page of the section follows, and what the top layer holds.",
      ),
  );

/**
 * The section's shell: a header with its pages' links, the page `page` names and the theme
 * picker, beside the page where there is room and in a dialog where there is not.
 */
export const UiGallery = Html.component({
  name: "UiGallery",
  props: Schema.Struct({ page: Shown }),
  model: Schema.Struct({ theme: Theme, themeOpen: Schema.Boolean }),
  message: UiMessage,
}).make({
  init: () => ({ theme: initial, themeOpen: false }),

  update: {
    ChoseScheme: ($, { scheme }) => $.evolve({ theme: (theme) => ({ ...theme, scheme }) }),
    ChoseAccent: ($, { accent }) => $.evolve({ theme: (theme) => ({ ...theme, accent }) }),
    ChoseCorner: ($, { corner }) => $.evolve({ theme: (theme) => ({ ...theme, corner }) }),
    ChoseDensity: ($, { density }) => $.evolve({ theme: (theme) => ({ ...theme, density }) }),
    OpenedTheme: ($) => $.evolve({ themeOpen: true }),
    ClosedTheme: ($) => $.evolve({ themeOpen: false }),
  },

  head: ({ model, props }) => [
    Head.title(`${titles[props.page]} · @kutur-kit/ui`),
    HtmlHead.htmlClass(htmlClass(model.theme)),
    HtmlHead.bodyClass(bodyClass),
  ],

  view: (h, model) =>
    h.div.attrs(stylex.attrs(s.root)).children(
      h.header.attrs(stylex.attrs(s.header)).children(
        h.div.attrs(stylex.attrs(s.bar)).children(
          h.a
            .attrs({ href: hrefOf("overview"), ...stylex.attrs(s.wordmark, focus.ring) })
            .children(
              h.span
                .attrs({ "aria-hidden": "true", ...stylex.attrs(s.mark) })
                .children(h.span.attrs(stylex.attrs(s.notch))),
              "kutur/ui",
            ),
          h.nav.attrs({ "aria-label": "Section", ...stylex.attrs(s.nav) }).children(
            Shown.literals.map((shown) =>
              h.a
                .key(shown)
                .attrs({
                  href: hrefOf(shown),
                  "aria-current": shown === h.props.page ? "page" : undefined,
                  ...stylex.attrs(
                    buttonStyles({ variant: "ghost", size: "sm" }),
                    shown === h.props.page ? s.current : s.link,
                  ),
                })
                .children(titles[shown]),
            ),
          ),
          h.div.attrs(stylex.attrs(s.end)).children(
            Dialog(h, {
              props: { open: model.themeOpen },
              onEmit: {
                RequestedOpen: () => UiMessage.OpenedTheme(),
                RequestedClose: () => UiMessage.ClosedTheme(),
                Settled: () => undefined,
              },
              view: (dialog) =>
                h.div.attrs(stylex.attrs(s.themeButton)).children(
                  dialog
                    .trigger(Button(h, { variant: "ghost", size: "sm", active: dialog.open }))
                    .children(Sliders(h), "Theme"),
                  dialog.portal(h.dialog)?.children(
                    DialogBackdrop(h, dialog),
                    DialogViewport(h, dialog, { style: s.sheetViewport }).children(
                      DialogPopup(h, dialog, {
                        style: [s.sheet, s.slides, dialog.transitionStatus !== null && s.below],
                      }).children(
                        DialogTitle(h, dialog).children("Theme"),
                        DialogClose(h, dialog),
                        themePanel(h, model.theme),
                      ),
                    ),
                  ),
                ),
            }),
            h.a
              .attrs({
                href: AppRoute.print(AppRoute.Home()),
                ...stylex.attrs(buttonStyles({ variant: "ghost", size: "sm" }), s.link),
              })
              .children("Classic theme"),
          ),
        ),
      ),
      h.div.attrs(stylex.attrs(s.layout)).children(
        h.main.attrs(stylex.attrs(s.main)).children(
          Match.value(h.props.page).pipe(
            Match.when("overview", () => OverviewPage(h, {})),
            Match.when("button", () => ButtonPage(h, {})),
            Match.when("dialog", () => DialogPage(h, {})),
            Match.when("select", () => SelectPage(h, {})),
            Match.exhaustive,
          ),
        ),
        h.aside
          .attrs({ "aria-labelledby": "theme-panel", ...stylex.attrs(s.aside) })
          .children(
            h.div
              .attrs(stylex.attrs(s.panel))
              .children(
                h.h2.id("theme-panel").attrs(stylex.attrs(s.panelTitle)).children("Theme"),
                themePanel(h, model.theme),
              ),
          ),
      ),
    ),
});
